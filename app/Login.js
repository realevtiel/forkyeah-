"use client";
import { useState } from "react";
import { Eye, EyeOff, Heart } from "lucide-react";
export default function Login() {
  const [name, choose] = useState("Alex"),
    [visible, show] = useState(false),
    [busy, set] = useState(false),
    [error, E] = useState("");
  async function enter(e) {
    e.preventDefault();
    if (busy) return;
    set(true);
    E("");
    const password = new FormData(e.currentTarget).get("password");
    try {
      const r = await fetch("/api/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      if (r.ok) {
        location.reload();
        return;
      }
      E(
        r.status === 401
          ? "Check your profile and PIN."
          : r.status === 429
            ? "Too many attempts. Try again at the start of the next hour (UTC)."
            : "Can’t sign in right now. Please try again.",
      );
    } catch {
      E("Check your connection and try again.");
    }
    set(false);
  }
  return (
    <main className="welcome">
      <div>
        <img src="/kitty.svg" alt="" />
        <form method="post" action="/api/session" onSubmit={enter}>
          <h1>
            Fork Yeah! <img className="titleSkull" src="/icon.svg" alt="" />
          </h1>
          <p>Who’s cooking today?</p>
          <div className="profiles">
            {["Alex", "Rayne"].map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={n === name}
                onClick={() => {
                  choose(n);
                  show(false);
                  E("");
                }}
              >
                <Heart size={16} fill={name === n ? "currentColor" : "none"} />
                {n}
              </button>
            ))}
          </div>
          <input
            type="hidden"
            autoComplete="username"
            value={name}
            name="username"
          />
          <label htmlFor="pw">PIN</label>
          <div className="password">
            <input
              key={name}
              id="pw"
              inputMode="numeric"
              required
              type={visible ? "text" : "password"}
              autoComplete="current-password"
              name="password"
              maxLength={128}
            />
            <button
              type="button"
              aria-label={visible ? "Hide PIN" : "Show PIN"}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <button className="pink" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </main>
  );
}
