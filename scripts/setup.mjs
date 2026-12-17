import { setup, profiles } from "../app/access.mjs";
import env from "@next/env";
import fs from "node:fs";
import { randomBytes } from "node:crypto";
env.loadEnvConfig(process.cwd(), true);
const path = ".data/access.txt";
fs.mkdirSync(".data", { recursive: true });
if (!fs.existsSync(path))
  fs.writeFileSync(
    path,
    profiles
      .map((name) => name + ": " + randomBytes(15).toString("base64url"))
      .join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
const credentials = Object.fromEntries(
  fs
    .readFileSync(path, "utf8")
    .trim()
    .split("\n")
    .map((line) => line.split(": ")),
);
try {
  await setup(credentials);
  console.log("Account setup complete. Existing accounts were left unchanged.");
} catch (e) {
  console.error("Setup failed", e.name, Number.isInteger(e.code) ? e.code : "");
  process.exitCode = 1;
} finally {
  await globalThis.kitchenClient?.close();
}
