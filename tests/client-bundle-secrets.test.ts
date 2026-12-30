import { expect, test } from "bun:test";
import { readdir } from "node:fs/promises";
import { join } from "node:path";

const DUMMY = "dummy-build-token-must-not-ship-7c21";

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

test("built client output contains neither the token variable nor a dummy token", async () => {
  const proc = Bun.spawn(["bun", "run", "build"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      GITHUB_CONTRIBUTIONS_TOKEN: DUMMY,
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
  expect(stdout + stderr).not.toContain(DUMMY);

  const files = await walk("dist");
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const bytes = await Bun.file(file).arrayBuffer();
    const text = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    expect(text).not.toContain("GITHUB_CONTRIBUTIONS_TOKEN");
    expect(text).not.toContain(DUMMY);
  }
}, 120_000);
