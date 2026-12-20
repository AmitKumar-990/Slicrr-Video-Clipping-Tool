import { expect, it } from "vitest";
import { PassThrough, Readable } from "node:stream";
import type { Response } from "express";
import { downloadZip } from "../src/download";

function connection() {
  const stream = new PassThrough();
  const res = Object.assign(stream, {
    attachment: () => {},
    removeHeader: () => {},
  });
  return res as unknown as Response;
}

it("keeps a bounded listener count across a 30-clip archive", async () => {
  const res = connection();
  const chunks: Buffer[] = [];
  res.on("data", (c) => chunks.push(c));
  let max = 0;
  let opened = 0;
  await downloadZip(
    res,
    [0, ...Array.from({ length: 30 }, (_, i) => i)],
    async () => {
      max = Math.max(max, res.listenerCount("close"));
      opened++;
      return Readable.from([Buffer.from("video")], { objectMode: false });
    },
  );
  expect(max).toBeLessThan(8);
  expect(opened).toBe(30);
  expect(Buffer.concat(chunks).includes(Buffer.from("clip-30.mp4"))).toBe(true);
});

it("aborts an in-flight fetch when the browser disconnects", async () => {
  const res = connection();
  let opened = 0;
  await downloadZip(res, [0, 1], async (_, signal) => {
    opened++;
    return new Promise((_, reject) => {
      signal.addEventListener("abort", () => reject(Error("closed")));
      res.destroy();
    });
  });
  expect(opened).toBe(1);
});

it("propagates an upstream failure before any ZIP bytes are sent", async () => {
  const res = connection();
  await expect(
    downloadZip(res, [0], async () => {
      throw Error("offline");
    }),
  ).rejects.toThrow("offline");
  res.destroy();
});

it("stops the archive when a clip stream fails", async () => {
  const res = connection();
  res.on("data", () => {});
  let opened = 0;
  const result = downloadZip(res, [0, 1], async () => {
    opened++;
    const stream = new PassThrough();
    setImmediate(() => stream.destroy(Error("upstream disconnected")));
    return stream;
  });
  await expect(result).rejects.toThrow("upstream disconnected");
  expect(opened).toBe(1);
  res.destroy();
});
