import { describe, it, expect } from "vitest";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { segments } from "../../packages/shared";
import { probe, run, ffmpeg } from "../src/media";
describe("clip boundaries", () => {
  it("retains the final eight seconds", () =>
    expect(segments(68, 60)).toEqual([
      { start: 0, length: 60 },
      { start: 60, length: 8 },
    ]));
  it("handles exact boundaries and short sources", () => {
    expect(segments(120, 60)).toHaveLength(2);
    expect(segments(3.5, 60)[0].length).toBe(3.5);
  });
});
describe("native media validation", () => {
  it("reads the sample source from its actual container", async () => {
    const video = await probe("backend/samples/alpine.mp4", "alpine.mp4");
    expect(video.duration).toBe(68);
    expect(video.width).toBe(640);
  });
  it("rejects invalid content and excessive durations", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "slicrr-test-"));
    try {
      const file = path.join(dir, "fake.mp4");
      await writeFile(file, "invalid container");
      await expect(probe(file, "example.mp4")).rejects.toThrow();
      await run(ffmpeg, [
        "-y",
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=s=16x16:r=1/3601",
        "-frames:v",
        "1",
        "-c:v",
        "libx264",
        file,
      ]);
      await expect(probe(file, "long.mp4")).rejects.toThrow();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
