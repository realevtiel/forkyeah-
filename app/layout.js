import "@fontsource/playfair-display/latin-600.css";
import "./style.css";
export const metadata = { title: "Fork Yeah! ♡ Recipe book" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
