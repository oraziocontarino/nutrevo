// The application user of nutrevo on the MongoDB instance of ../runecat, with readWrite on the
// app database and on the test database and nothing else, plus the nv_ collections it writes.
// Idempotent: it creates the user if missing and adds the roles it lacks; it never changes the
// password (a new password in infra/.env needs the user to be dropped by hand first), and it
// creates only the collections that are not there yet.
//
// Runs through `tools/stack mongo-init` (also run by `tools/stack up`) with
// `docker exec -i runecat-mongo mongosh`, and authenticates as root itself. Names and passwords
// come from the environment of that exec, never from a command line; nothing secret is printed.
//
// runecat's and trip-planner's databases and users are off limits: the guards below refuse to run
// at all unless every name this script was given belongs to nutrevo, so a wrong infra/.env cannot
// reach them. Indexes are not created here: the backend declares them in plugins/mongo.ts and
// creates them at startup, where they live next to the queries that need them.
const admin = db.getSiblingDB("admin");
const authenticated =
  admin.runCommand({ connectionStatus: 1 }).authInfo.authenticatedUsers.length > 0;
if (!authenticated) {
  const rootUser = process.env.NV_MONGO_ROOT_USER;
  const rootPassword = process.env.NV_MONGO_ROOT_PASSWORD;
  if (!rootUser || !rootPassword) {
    throw new Error("NV_MONGO_ROOT_USER and NV_MONGO_ROOT_PASSWORD must be set");
  }
  admin.auth(rootUser, rootPassword);
}

const dbName = process.env.NV_APP_DB || "nutrevo_dev";
const testDbName = process.env.NV_TEST_DB || "nutrevo_test";
const user = process.env.NV_APP_USER || "nutrevo_app";
const pwd = process.env.NV_APP_PASSWORD;
if (!pwd) {
  throw new Error("NV_APP_PASSWORD must be set");
}

// Every collection nutrevo writes, as the backend names them in repositories/collections.ts.
const collections = [
  "nv_products",
  "nv_evaluations",
  "nv_lookups",
  "nv_review_edits",
  "nv_users",
  "nv_sessions",
  "nv_ai_calls",
];

// Nothing outside nutrevo, whatever the environment says.
for (const name of [dbName, testDbName]) {
  if (!/^nutrevo_[a-z0-9_]+$/.test(name)) {
    throw new Error(`refusing to touch the database ${name}: not a nutrevo database`);
  }
}
if (!/^nutrevo_[a-z0-9_]+$/.test(user)) {
  throw new Error(`refusing to touch the user ${user}: not a nutrevo user`);
}
for (const name of collections) {
  if (!/^nv_[a-z0-9_]+$/.test(name)) {
    throw new Error(`refusing to create the collection ${name}: not a nv_ collection`);
  }
}

const roles = [dbName, testDbName].map((name) => ({ role: "readWrite", db: name }));
const appDb = db.getSiblingDB(dbName);
const existing = appDb.getUser(user);
let added = [];
if (!existing) {
  appDb.createUser({ user: user, pwd: pwd, roles: roles });
  added = roles.map((role) => role.db);
} else {
  const missing = roles.filter(
    (wanted) => !existing.roles.some((role) => role.role === wanted.role && role.db === wanted.db),
  );
  if (missing.length > 0) {
    appDb.grantRolesToUser(user, missing);
  }
  added = missing.map((role) => role.db);
}

// The collections of the app database, so the first request does not race the first write and
// `tools/stack reset` has something to list. The test database stays empty: MongoDB creates it on
// its first write, and the unit tests run against mongodb-memory-server, not against this host.
const present = appDb.getCollectionNames();
const createdCollections = [];
for (const name of collections) {
  if (!present.includes(name)) {
    appDb.createCollection(name);
    createdCollections.push(name);
  }
}

print(
  JSON.stringify({
    user: user,
    authSource: dbName,
    databases: [dbName, testDbName],
    created: !existing,
    rolesAdded: added,
    collectionsCreated: createdCollections,
    collections: collections,
  }),
);
