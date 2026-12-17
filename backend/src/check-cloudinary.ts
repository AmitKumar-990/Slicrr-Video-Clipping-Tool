
import { enabled, put, remove, clip } from "./cloud";
import { randomUUID } from "node:crypto";
import { buffer } from "node:stream/consumers";
import { readFile } from "node:fs/promises";

if (!enabled) {
  throw Error("Set MEDIA_STORAGE=cloudinary");
}

const sample = "backend/samples/coast.mp4";

const asset = await put(
  sample,
  "slicrr/check-" + randomUUID(),
  "video"
);

try {
  const downloaded = await buffer(await clip(asset));

  if (!downloaded.equals(await readFile(sample))) {
    throw Error("Download mismatch");
  }

  console.log("Cloudinary upload and download passed");
} finally {
  await remove([asset]);
}
