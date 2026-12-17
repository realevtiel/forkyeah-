import { NextResponse } from "next/server";
import { cookieName, lifetime, login, logout } from "../../access.mjs";
async function session(req, remove) {
  if (
    req.headers.get("origin") !== new URL(req.url).origin &&
    new URL(req.headers.get("origin") || "https://invalid.local").host !==
      req.headers.get("host")
  )
    return new Response(null, { status: 403 });
  let token = "";
  if (remove) await logout(req.cookies.get(cookieName)?.value);
  else {
    if (!req.headers.get("content-type")?.startsWith("application/json"))
      return new Response(null, { status: 415 });
    const { name, password } = await req.json();
    token = await login(name, password);
    if (!token)
      return new Response(null, { status: token === false ? 429 : 401 });
  }
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  res.cookies.set(cookieName, token, {
    httpOnly: true,
    secure: !!process.env.VERCEL || req.nextUrl.protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: remove ? 0 : lifetime,
  });
  return res;
}
export async function POST(req) {
  try {
    return await session(req, false);
  } catch {
    return new Response(null, { status: 503 });
  }
}
export async function DELETE(req) {
  try {
    return await session(req, true);
  } catch {
    return new Response(null, { status: 503 });
  }
}
