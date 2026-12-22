import { v2 as sdk, type UploadApiResponse } from "cloudinary";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { limits, type Asset } from "../../packages/shared";
type Part = NonNullable<Asset["parts"]>[number];

export async function putParts(
  file: string,
  id: string,
  bytes: number,
  signal?: AbortSignal,
): Promise<Asset> {
  const parts: Part[] = [];
  try {
    for (let start = 0; start < bytes; start += limits.chunk) {
      signal?.throwIfAborted();
      const end = Math.min(start + limits.chunk, bytes) - 1;
      const key = id + "/part-" + parts.length + ".bin";
      const result = await new Promise<UploadApiResponse>((resolve, reject) => {
        const dest = sdk.uploader.upload_stream(
          {
            public_id: key,
            filename: "part.bin",
            disable_promises: true,
            resource_type: "raw",
            type: "authenticated",
            overwrite: false,
            timeout: 120000,
          },
          (error, data) => (data ? resolve(data) : reject(error)),
        );
        pipeline(createReadStream(file, { start, end }), dest).catch(reject);
      });
      parts.push({
        id: result.public_id,
        version: result.version,
        bytes: result.bytes,
      });
      if (result.bytes !== end - start + 1)
        throw Error("Incomplete storage part");
    }
    return { id, kind: "video", format: "mp4", version: 1, bytes, parts };
  } catch (error) {
    await removeParts(parts);
    throw error;
  }
}
export async function removeParts(parts: Part[]) {
  let complete = true;
  for (const part of parts) {
    try {
      const reply = await sdk.uploader.destroy(part.id, {
        resource_type: "raw",
        type: "authenticated",
        invalidate: true,
      });
      if (!["ok", "not found"].includes(reply.result)) complete = false;
    } catch {
      complete = false;
    }
  }
  return complete;
}
export function openParts(asset: Asset, range?: string, signal?: AbortSignal) {
  const total = asset.bytes!;
  const headers = new Headers({
    "accept-ranges": "bytes",
    "content-type": "video/mp4",
  });
  const match = range?.match(/^bytes=(\d*)-(\d*)$/);
  const start = match
    ? match[1]
      ? Number(match[1])
      : Math.max(0, total - Number(match[2]))
    : 0;
  const end =
    match?.[1] && match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
  if (start > end || start >= total) {
    headers.set("content-range", "bytes */" + total);
    return { headers, status: 416, stream: Readable.from([]) };
  }
  if (match) headers.set("content-range", `bytes ${start}-${end}/${total}`);
  headers.set("content-length", String(end - start + 1));
  async function* read() {
    let offset = 0;
    for (const part of asset.parts!) {
      if (offset > end) break;
      const base = offset;
      offset += part.bytes;
      if (offset <= start) continue;
      const url = sdk.url(part.id, {
        secure: true,
        sign_url: true,
        type: "authenticated",
        resource_type: "raw",
        version: part.version,
      });
      const response = await fetch(url, { signal });
      if (!response.ok) throw Error("Storage part unavailable");
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length !== part.bytes) throw Error("Storage part truncated");
      yield buffer.subarray(Math.max(0, start - base), end - base + 1);
    }
  }
  return {
    headers,
    status: match ? 206 : 200,
    stream: Readable.from(read(), { objectMode: false }),
  };
}
