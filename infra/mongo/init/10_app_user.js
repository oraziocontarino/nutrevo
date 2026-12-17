// The application user of nutrevo on the shared MongoDB of this machine (container
// casita-mongodb), with readWrite and dbAdmin on db_nutrevo and nothing else, plus the nv_
// collections it writes.
//
// One database per project, named db_<project>: nutrevo has db_nutrevo and no second database.
// There is no test database on purpose: the unit tests run against mongodb-memory-server.
//
// Idempotent: it creates the user if missing and adds the roles it lacks; it never changes the
// password (a new password in infra/.env needs the user to be dropped by hand first), and it
// creates only the collections that are not there yet.
//
// Runs through `tools/stack mongo-init` with `docker exec -i casita-mongodb mongosh`, and
// authenticates as root itself. Names and passwords come from the environment of that exec,
// never from a command line; nothing secret is printed. The root password is typed by the user
// at the terminal, without echo, and is never read from any file.
//
// The databases of the other projects are off limits: the guards below refuse to run at all
// unless every name this script was given belongs to nutrevo, so a wrong infra/.env cannot reach
// them. Indexes are not created here: the backend declares them in plugins/mongo.ts and creates
// them at startup, where they live next to the queries that need them.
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

// The one database of this project. Anything else is refused below.
const APP_DB = "db_nutrevo";
const dbName = process.env.NV_APP_DB || APP_DB;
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
  "nv_additives",
  "nv_favorites",
  "nv_history",
  "nv_preferences",
  "nv_pets",
];

// Nothing outside nutrevo, whatever the environment says. One name, checked literally: db_runecat
// and db_runecat_test cannot be reached even by a typo in infra/.env.
if (dbName !== APP_DB) {
  throw new Error(`refusing to touch the database ${dbName}: nutrevo only owns ${APP_DB}`);
}
if (!/^nutrevo_[a-z0-9_]+$/.test(user)) {
  throw new Error(`refusing to touch the user ${user}: not a nutrevo user`);
}
for (const name of collections) {
  if (!/^nv_[a-z0-9_]+$/.test(name)) {
    throw new Error(`refusing to create the collection ${name}: not a nv_ collection`);
  }
}

// readWrite to use the data, dbAdmin to create the collections and the indexes the backend
// declares at startup. Nothing else, and nothing on any other database.
const roles = [
  { role: "readWrite", db: dbName },
  { role: "dbAdmin", db: dbName },
];
const appDb = db.getSiblingDB(dbName);
const existing = appDb.getUser(user);
let added = [];
if (!existing) {
  appDb.createUser({ user: user, pwd: pwd, roles: roles });
  added = roles.map((role) => role.role);
} else {
  const missing = roles.filter(
    (wanted) => !existing.roles.some((role) => role.role === wanted.role && role.db === wanted.db),
  );
  if (missing.length > 0) {
    appDb.grantRolesToUser(user, missing);
  }
  added = missing.map((role) => role.role);
}

// The collections of the app database, so the first request does not race the first write and
// `tools/stack reset` has something to list.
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
    database: dbName,
    created: !existing,
    rolesAdded: added,
    collectionsCreated: createdCollections,
    collections: collections,
  }),
);
