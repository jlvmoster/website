import { expect, test } from "bun:test";
import { copyEmailAddress } from "./copyEmail";

const email = "jalo@moster.dev";

test("copyEmailAddress writes the address", async () => {
  let written = "";
  const result = await copyEmailAddress(email, {
    writeText: async (value) => {
      written = value;
    },
  });
  expect(result).toBe("copied");
  expect(written).toBe(email);
});

test("copyEmailAddress falls back when the clipboard is missing", async () => {
  expect(await copyEmailAddress(email, undefined)).toBe("mailto");
  expect(await copyEmailAddress(email, null)).toBe("mailto");
  expect(await copyEmailAddress(email, {})).toBe("mailto");
});

test("copyEmailAddress falls back when writeText fails", async () => {
  const rejected = await copyEmailAddress(email, {
    writeText: async () => {
      throw new Error("denied");
    },
  });
  expect(rejected).toBe("mailto");

  const thrown = await copyEmailAddress(email, {
    writeText: () => {
      throw new Error("unavailable");
    },
  });
  expect(thrown).toBe("mailto");
});
