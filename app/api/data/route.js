import { database } from "../../db.mjs";
import { current, cookieName } from "../../access.mjs";
import { prepare, units } from "../../shopping";
import { english } from "./english";
export const runtime = "nodejs";
import fs from "node:fs";
import { initial } from "../../seed";
export const dynamic = "force-dynamic";
const file = ".data/kitchen.json";
async function data(next) {
  const db = await database();
  if (db) {
    const c = db.collection("kitchen");
    if (next) {
      const result = await c.replaceOne(
        { _id: "shared", version: next.version - 1 },
        next,
      );
      return result.matchedCount ? next : null;
    }
    const existing = await c.findOne(
      { _id: "shared" },
      { projection: { _id: 0 } },
    );
    if (existing) return existing;
    await c.updateOne(
      { _id: "shared" },
      { $setOnInsert: initial },
      { upsert: true },
    );
    return c.findOne({ _id: "shared" }, { projection: { _id: 0 } });
  }
  const current = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : initial;
  if (!next) return current;
  if (next.version !== current.version + 1) return null;
  fs.mkdirSync(".data", { recursive: true });
  fs.writeFileSync(file + ".tmp", JSON.stringify(next));
  fs.renameSync(file + ".tmp", file);
  return next;
}
function failure(e) {
  let code = "DATA_ERROR";
  if (["DB_NOT_CONFIGURED", "DB_URI_INVALID"].includes(e.message))
    code = e.message;
  else if (e.name === "MongoParseError" || e.code === "ERR_INVALID_URL")
    code = "DB_URI_INVALID";
  else if (e.code === 18 || /authenticat|bad auth/i.test(e.message))
    code = "DB_AUTH";
  else if (e.code === 13) code = "DB_PERMISSION";
  else if (["ENOTFOUND", "EAI_AGAIN", "ENODATA", "ESERVFAIL"].includes(e.code))
    code = "DB_DNS";
  else if (
    e.name === "MongoServerSelectionError" ||
    e.name === "MongoNetworkError"
  )
    code = "DB_CONNECTION";
  else if (
    ["MODULE_NOT_FOUND", "ERR_MODULE_NOT_FOUND"].includes(e.code) ||
    /external module/.test(e.message)
  )
    code = "DB_DRIVER";
  else if (e.name?.startsWith("Mongo")) code = "DB_OPERATION";
  console.error("Kitchen API", code);
  return Response.json(
    { error: code },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
export async function GET(req) {
  try {
    const user = await current(req.cookies.get(cookieName)?.value);
    if (!user) return Response.json({ error: "SIGN_IN" }, { status: 401 });
    return Response.json(prepare(english(await data())), {
      headers: { "Cache-Control": "private, no-store", "X-Profile": user },
    });
  } catch (e) {
    return failure(e);
  }
}
const strings = (a) =>
  Array.isArray(a) &&
  a.every((s) => typeof s === "string" && s.trim() && s.length <= 150);
export async function PUT(req) {
  try {
    const user = await current(req.cookies.get(cookieName)?.value);
    if (!user) return new Response(null, { status: 401 });
    if (req.headers.get("x-profile") !== user)
      return new Response(null, { status: 403 });
    return await write(req, user);
  } catch (e) {
    if (e instanceof SyntaxError) return new Response(null, { status: 400 });
    return failure(e);
  }
}
async function write(req, user) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  const {
    version,
    recipes,
    pantry,
    catalog,
    plan,
    checked,
    icons = [],
    extras,
    note,
  } = await req.json();
  if (
    (note !== undefined && (typeof note !== "string" || note.length > 1500)) ||
    (extras !== undefined &&
      (!Array.isArray(extras) ||
        !extras.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 3 &&
            strings([a[0]]) &&
            Number.isFinite(a[1]) &&
            a[1] > 0 &&
            a[1] <= 1000000 &&
            units.includes(a[2]),
        ))) ||
    !Array.isArray(icons) ||
    !icons.every(
      (pair) => strings(pair) && pair.length === 2 && pair[1].length <= 12,
    ) ||
    !Number.isSafeInteger(version) ||
    ![pantry, catalog, plan, checked].every(strings) ||
    !Array.isArray(recipes) ||
    !recipes.every(
      (r) =>
        r &&
        strings([r.id, r.name, r.type]) &&
        strings(r.items) &&
        r.items.length &&
        (r.amounts === undefined ||
          (Array.isArray(r.amounts) &&
            r.amounts.every(
              (a) =>
                Array.isArray(a) &&
                a.length === 3 &&
                r.items.includes(a[0]) &&
                Number.isFinite(a[1]) &&
                a[1] > 0 &&
                a[1] <= 1000000 &&
                units.includes(a[2]),
            ))) &&
        Number.isInteger(r.time) &&
        r.time > 0 &&
        [r.a, r.b].every((n) => Number.isInteger(n) && n >= 0 && n <= 5) &&
        typeof r.photo === "string" &&
        /^(https?:\/\/|\/[a-z]+\.jpg$)/i.test(r.photo),
    )
  )
    return new Response(null, { status: 400 });
  const existing = await data();
  if (version !== existing.version + 1)
    return Response.json(null, { status: 409 });
  const other = user === "Alex" ? "b" : "a";
  const ratings = new Map(existing.recipes.map((r) => [r.id, r[other]]));
  if (recipes.some((r) => r[other] !== (ratings.get(r.id) ?? 0)))
    return new Response(null, { status: 403 });
  const saved = await data(
    prepare({
      version,
      recipes,
      pantry,
      catalog,
      icons,
      extras: extras ?? existing.extras ?? [],
      note: note ?? existing.note ?? "",
      plan,
      checked,
    }),
  );
  return Response.json(saved, { status: saved ? 200 : 409 });
}
