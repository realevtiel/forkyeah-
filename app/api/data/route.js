import { prepare, units } from "../../shopping";
import { english } from "./english";
import { MongoClient } from "mongodb";
import fs from "node:fs";
import { initial } from "../../seed";
export const dynamic = "force-dynamic";
const file = ".data/kitchen.json";
async function data(next) {
  if (process.env.MONGODB_URI) {
    const client = (globalThis.kitchenClient ??= new MongoClient(
      process.env.MONGODB_URI,
    ));
    const c = client.db().collection("kitchen");
    if (next) {
      const result = await c.replaceOne(
        { _id: "shared", version: next.version - 1 },
        next,
      );
      return result.matchedCount ? next : null;
    }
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
export async function GET() {
  return Response.json(prepare(english(await data())));
}
const strings = (a) =>
  Array.isArray(a) &&
  a.every((s) => typeof s === "string" && s.trim() && s.length <= 150);
export async function PUT(req) {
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
