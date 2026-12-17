import { database } from "./db.mjs";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs";
export const profiles = ["Alex", "Rayne"];
export const lifetime = 30 * 86400;
export const cookieName = process.env.VERCEL ? "__Host-forkyeah" : "forkyeah";
const digest = (t) => createHash("sha256").update(t).digest("hex");
export const derive = (pw, salt) =>
  promisify(scrypt)(pw, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 67108864 });
const file = ".data/accounts.json";
function local() {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function persist(users) {
  fs.writeFileSync(file + ".tmp", JSON.stringify(users), { mode: 0o600 });
  fs.renameSync(file + ".tmp", file);
}
export async function setup(credentials) {
  const records = await Promise.all(
    profiles.map(async (name) => {
      const salt = randomBytes(16).toString("hex");
      return {
        _id: name,
        salt,
        hash: (await derive(credentials[name], salt)).toString("hex"),
        sessions: [],
        loginCount: 0,
      };
    }),
  );
  const db = await database();
  if (db) {
    const users = db.collection("fork_users");
    for (const user of records)
      await users.updateOne(
        { _id: user._id },
        { $setOnInsert: user },
        { upsert: true },
      );
  } else if (!fs.existsSync(file)) persist(records);
}
export async function current(token) {
  if (!token || !/^([a-f0-9]{64})$/.test(token)) return null;
  const id = digest(token),
    db = await database(),
    now = Date.now();
  const user = db
    ? await db
        .collection("fork_users")
        .findOne(
          { sessions: { $elemMatch: { id, until: { $gt: now } } } },
          { projection: { _id: 1 } },
        )
    : local().find((u) => u.sessions.some((s) => s.id === id && s.until > now));
  return profiles.includes(user?._id) ? user._id : null;
}
export async function login(name, pw) {
  if (
    !profiles.includes(name) ||
    typeof pw !== "string" ||
    !pw ||
    pw.length > 128
  )
    return null;
  const db = await database(),
    users = db?.collection("fork_users"),
    now = Date.now(),
    loginHour = Math.floor(now / 3600000);
  let u;
  if (users) {
    u = await users.findOneAndUpdate(
      {
        _id: name,
        $or: [{ loginHour: { $ne: loginHour } }, { loginCount: { $lt: 5 } }],
      },
      [
        {
          $set: {
            loginHour,
            loginCount: {
              $cond: [
                { $eq: ["$loginHour", loginHour] },
                { $add: ["$loginCount", 1] },
                1,
              ],
            },
          },
        },
      ],
      { returnDocument: "after" },
    );
  } else {
    const list = local();
    u = list.find((x) => x._id === name);
    if (u.loginHour !== loginHour) {
      u.loginHour = loginHour;
      u.loginCount = 0;
    }
    if (u.loginCount >= 5) return false;
    u.loginCount++;
    persist(list);
  }
  if (!u) return false;
  if (!timingSafeEqual(await derive(pw, u.salt), Buffer.from(u.hash, "hex")))
    return null;
  const token = randomBytes(32).toString("hex"),
    session = { id: digest(token), until: now + lifetime * 1000 };
  if (users)
    await users.updateOne(
      { _id: name, hash: u.hash },
      {
        $set: { loginCount: 0 },
        $push: { sessions: { $each: [session], $slice: -12 } },
      },
    );
  else {
    const list = local(),
      user = list.find((x) => x._id === name);
    user.loginCount = 0;
    user.sessions = [...user.sessions, session].slice(-12);
    persist(list);
  }
  return token;
}
export async function logout(token) {
  if (!token) return;
  const id = digest(token),
    db = await database();
  if (db)
    await db
      .collection("fork_users")
      .updateOne({ "sessions.id": id }, { $pull: { sessions: { id } } });
  else {
    const list = local();
    for (const u of list) u.sessions = u.sessions.filter((s) => s.id !== id);
    persist(list);
  }
}
