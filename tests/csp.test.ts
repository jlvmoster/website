import { expect, test } from "bun:test";

function inlineThemeScript(html: string): string {
  const open = "<script>";
  const close = "</script>";
  const start = html.indexOf(open);
  const end = html.indexOf(close, start + open.length);
  if (start === -1 || end === -1) {
    throw new Error("src/index.html is missing the inline theme script");
  }
  return html.slice(start + open.length, end);
}

test("vercel.json script-src hash matches the inline theme script", async () => {
  const html = await Bun.file("src/index.html").text();
  const hash = new Bun.CryptoHasher("sha256")
    .update(inlineThemeScript(html))
    .digest("base64");
  const token = `'sha256-${hash}'`;
  const config = await Bun.file("vercel.json").json();
  const headers = config.headers[0].headers as { key: string; value: string }[];
  const csp = headers.find(
    (header) => header.key === "Content-Security-Policy",
  );
  if (!csp) throw new Error("vercel.json is missing Content-Security-Policy");
  const scriptSrc = csp.value
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith("script-src "));

  expect(scriptSrc).toBe(`script-src 'self' ${token}`);
});
