import { cookies } from "next/headers";
import { cookieName, current } from "./access.mjs";
import Kitchen from "./Kitchen";
import Login from "./Login";
export default async function Page() {
  const token = (await cookies()).get(cookieName)?.value;
  try {
    const user = await current(token);
    return user ? <Kitchen user={user} /> : <Login />;
  } catch {
    return (
      <main className="welcome">
        <a href="/">Can’t connect to the kitchen. Try again.</a>
      </main>
    );
  }
}
