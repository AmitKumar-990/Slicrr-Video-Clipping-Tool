import { afterEach, expect, it, vi } from "vitest";
import { openParts } from "../src/parts";
import { limits, type Asset } from "../../packages/shared";
vi.mock("cloudinary", () => ({ v2: { url: (id: string) => id } }));
const asset: Asset = {
  kind: "video",
  format: "mp4",
  id: "a",
  version: 1,
  bytes: 6,
  parts: [
    { id: "abc", bytes: 3, version: 1 },
    { id: "def", bytes: 3, version: 1 },
  ],
};
afterEach(() => {
  vi.unstubAllGlobals();
});
it("keeps upload sizes within the part budget", () => {
  expect(limits.seconds).toBe(3600);
  expect(limits.bytes).toBe(500000000);
  expect(Math.ceil(limits.bytes / limits.chunk)).toBe(63);
});
it("streams a full download and byte ranges across storage parts", async () => {
  vi.stubGlobal("fetch", async (id: string) => new Response(id));
  for (const [range, want] of [
    [undefined, "abcdef"],
    ["bytes=1-4", "bcde"],
    ["bytes=4-", "ef"],
    ["bytes=-1", "f"],
  ] as const) {
    const r = openParts(asset, range);
    expect(r.status).toBe(range ? 206 : 200);
    expect(r.headers.get("content-length")).toBe(String(want.length));
    const chunks = await r.stream.toArray();
    expect(Buffer.concat(chunks).toString()).toBe(want);
  }
  expect(openParts(asset, "bytes=8-").status).toBe(416);
});
it("fails if a part has missing bytes", async () => {
  vi.stubGlobal("fetch", async () => new Response("a"));
  await expect(openParts(asset).stream.toArray()).rejects.toThrow("truncated");
});
