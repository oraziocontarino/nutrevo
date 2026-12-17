#!/usr/bin/env node
// Preflight for the native commands of the mobile app.
//
// Why it exists: `expo run:android` without an Android SDK fails deep inside
// Gradle, with a stack trace that names neither the missing tool nor the way
// to get it; `expo run:ios` without Xcode fails inside CocoaPods. A person who
// has never built a mobile application reads either of those and stops. This
// script runs first, finds what is missing, and says it in a short paragraph
// that points at docs/tech/ANDROID.md.
//
// It only reads: no download, no install, no write, no change to the
// environment. It is not a substitute for the build — a green answer here only
// means the tools are present, not that the build works.
//
// Usage: node tools/nativePreflight.mjs --platform android|ios [--quiet]
// Exit codes: 0 = the toolchain is there, 2 = something is missing (the same
// meaning `tools/stack` gives to 2: an environment problem, not a failed run).

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const argv = process.argv.slice(2);
const quiet = argv.includes("--quiet");
const platformIndex = argv.indexOf("--platform");
const platform = platformIndex === -1 ? undefined : argv[platformIndex + 1];

if (platform !== "android" && platform !== "ios") {
  process.stderr.write(
    "uso: node tools/nativePreflight.mjs --platform android|ios [--quiet]\n",
  );
  process.exit(2);
}

const isDirectory = (candidate) => {
  try {
    return statSync(candidate).isDirectory();
  } catch {
    return false;
  }
};

const listDirectory = (candidate) => {
  try {
    return readdirSync(candidate);
  } catch {
    return [];
  }
};

const hasCommand = (command) => {
  try {
    execFileSync("command", ["-v", command], { stdio: "ignore", shell: true });
    return true;
  } catch {
    return false;
  }
};

/** @returns {string[]} what is missing, in the order it has to be fixed */
const checkAndroid = () => {
  /** @type {string[]} */
  const missing = [];

  // ANDROID_HOME is the name Gradle and the Expo CLI read; ANDROID_SDK_ROOT is
  // the older spelling and is still honoured.
  const sdkRoot =
    process.env["ANDROID_HOME"] ?? process.env["ANDROID_SDK_ROOT"];

  if (sdkRoot === undefined || sdkRoot === "") {
    missing.push(
      "ANDROID_HOME non è impostata: la shell non sa dove sta l'SDK Android.",
    );
    return missing;
  }
  if (!isDirectory(sdkRoot)) {
    missing.push(
      `ANDROID_HOME punta a ${sdkRoot}, che non è una cartella esistente.`,
    );
    return missing;
  }

  if (!existsSync(path.join(sdkRoot, "platform-tools", "adb"))) {
    missing.push("manca il pacchetto platform-tools (è quello che porta adb).");
  }

  const platforms = listDirectory(path.join(sdkRoot, "platforms")).filter(
    (entry) => entry.startsWith("android-"),
  );
  if (platforms.length === 0) {
    missing.push(
      "nessuna piattaforma installata: manca una voce platforms;android-NN.",
    );
  }

  if (listDirectory(path.join(sdkRoot, "build-tools")).length === 0) {
    missing.push("manca il pacchetto build-tools.");
  }

  // Gradle refuses to download anything until the licences are accepted, and
  // the error it prints is about a missing package, not about a licence.
  if (!existsSync(path.join(sdkRoot, "licenses", "android-sdk-license"))) {
    missing.push(
      "le licenze dell'SDK non risultano accettate (manca licenses/android-sdk-license).",
    );
  }

  // Gradle 9.4 runs the build; without a java on the PATH it stops before
  // reading a single line of the project.
  if (!hasCommand("java")) {
    missing.push("java non è sul PATH: serve un JDK (17 o più recente).");
  }

  return missing;
};

/** @returns {string[]} what is missing, in the order it has to be fixed */
const checkIos = () => {
  /** @type {string[]} */
  const missing = [];

  // The Command Line Tools alone are not enough: `expo run:ios` needs a full
  // Xcode, and `xcode-select -p` pointing at it.
  let developerDir = "";
  try {
    developerDir = execFileSync("xcode-select", ["-p"], {
      encoding: "utf8",
    }).trim();
  } catch {
    developerDir = "";
  }
  if (
    !developerDir.endsWith("/Developer") ||
    developerDir.includes("CommandLineTools")
  ) {
    missing.push(
      "Xcode non è installato, o xcode-select punta ai soli Command Line Tools.",
    );
  }
  if (!hasCommand("pod")) {
    missing.push("CocoaPods non è installato (comando pod assente).");
  }
  return missing;
};

const missing = platform === "android" ? checkAndroid() : checkIos();

if (missing.length === 0) {
  if (!quiet) {
    process.stdout.write(`Toolchain ${platform}: a posto.\n`);
  }
  process.exit(0);
}

const subject =
  platform === "android" ? "l'app Android" : "l'app iOS (non ancora preparata)";

process.stderr.write(
  [
    "",
    `Non posso costruire ${subject}: la macchina non ha ancora gli strumenti.`,
    "",
    ...missing.map((line) => `  • ${line}`),
    "",
    "Cosa installare e in che ordine è scritto, passo per passo, in:",
    "  docs/tech/ANDROID.md",
    "",
    "Questo comando non ha installato né modificato niente.",
    "",
  ].join("\n"),
);
process.exit(2);
