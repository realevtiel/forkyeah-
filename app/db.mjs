export async function database() {
  const raw = process.env.MONGODB_URI?.trim();
  if (!raw) {
    if (process.env.VERCEL) throw new Error("DB_NOT_CONFIGURED");
    return null;
  }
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
  return client.db();
}
