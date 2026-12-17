import { prepare, units } from "../../shopping";
import { english } from "./english";
export const runtime = "nodejs";
import fs from "node:fs";
import { initial } from "../../seed";
export const dynamic = "force-dynamic";
const file = ".data/kitchen.json";
async function data(next) {
  const raw = process.env.MONGODB_URI?.trim();
  if (!raw && process.env.VERCEL) throw new Error("DB_NOT_CONFIGURED");
  if (raw) {
    const uri = raw
      .replace(/^MONGODB_URI\s*=\s*/, "")
      .replace(/^(['"])(.*)\1$/, "$2")
      .trim();
    if (!/^mongodb(\+srv)?:\/\//.test(uri)) throw new Error("DB_URI_INVALID");
    const { MongoClient } = await import("mongodb");
    const client = (globalThis.kitchenClient ??= new MongoClient(uri, {
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 5,
    }));
    const c = client.db().collection("kitchen");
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
export async function GET() {
  try {
    return Response.json(prepare(english(await data())));
  } catch (e) {
    return failure(e);
  }
}
const strings = (a) =>
  Array.isArray(a) &&
  a.every((s) => typeof s === "string" && s.trim() && s.length <= 150);
export async function PUT(req) {
  try {
    return await write(req);
  } catch (e) {
    if (e instanceof SyntaxError) return new Response(null, { status: 400 });
    return failure(e);
  }
}
async function write(req) {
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
  } = await req.json();
  if (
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
  const saved = await data(
    prepare({
      version,
      recipes,
      pantry,
      catalog,
      icons,
      plan,
      checked,
    }),
  );
  return Response.json(saved, { status: saved ? 200 : 409 });
}
