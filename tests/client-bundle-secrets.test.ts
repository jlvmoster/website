import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

const DUMMY_CLIENT_ID = "dummy-build-client-id-must-not-ship-7c21";
const DUMMY_PRIVATE_KEY = "dummy-build-private-key-must-not-ship-9e44";

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(path)));
    else files.push(path);
  }
  return files;
}

test("built client output contains neither App variable nor dummy values", async () => {
  const proc = Bun.spawn(["bun", "run", "build"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      CONTRIBUTIONS_APP_CLIENT_ID: DUMMY_CLIENT_ID,
      CONTRIBUTIONS_APP_PRIVATE_KEY: DUMMY_PRIVATE_KEY,
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ]);
  expect(code).toBe(0);
  expect(stdout + stderr).not.toContain(DUMMY_CLIENT_ID);
  expect(stdout + stderr).not.toContain(DUMMY_PRIVATE_KEY);

  const files = await walk("dist");
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const bytes = await Bun.file(file).arrayBuffer();
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    expect(text).not.toContain("CONTRIBUTIONS_APP_CLIENT_ID");
    expect(text).not.toContain("CONTRIBUTIONS_APP_PRIVATE_KEY");
    expect(text).not.toContain(DUMMY_CLIENT_ID);
    expect(text).not.toContain(DUMMY_PRIVATE_KEY);
    // GITHUB_CONTRIBUTIONS_TOKEN is kept on purpose, to catch the old name coming back.
    expect(text).not.toContain("GITHUB_CONTRIBUTIONS_TOKEN");
    expect(text).not.toContain("@vercel/functions");
  }
}, 120_000);
