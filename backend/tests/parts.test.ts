import { expect, it } from "vitest";
import { limits } from "../../packages/shared";
import { splitForStorage, joinSegments } from "../src/parts";
import { probe } from "../src/media";
import { copyFile, rm } from "node:fs/promises";
it("keeps upload sizes within the part budget", () => {
  expect(limits.seconds).toBe(3600);
  expect(limits.bytes).toBe(500000000);
  expect(Math.ceil(limits.bytes / limits.chunk)).toBe(63);
});
it("creates playable storage segments and restores duration", async () => {
  const { dir, paths } = await splitForStorage(
    "backend/samples/coast.mp4",
    500000,
  );
  try {
    expect(paths.length).toBeGreaterThan(1);
    for (const [i, f] of paths.entries()) {
      expect((await probe(f, "part")).size).toBeLessThanOrEqual(500000);
      await copyFile(f, dir + "/" + i + ".mp4");
    }
    await joinSegments(dir, paths.length, dir + "/result");
    expect((await probe(dir + "/result", "coast")).duration).toBeCloseTo(68, 0);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
