import type { Response } from "express";
import archiver from "archiver";
import { finished } from "node:stream/promises";
import type { Readable } from "node:stream";

// Only one upstream clip at a time. Stop fetching when the browser closes.
export async function downloadZip(
  res: Response,
  ids: number[],
  open: (index: number, signal: AbortSignal) => Promise<Readable>,
) {
  const controller = new AbortController();
  const zip = archiver("zip", { store: true });
  const stop = () => {
    controller.abort();
    zip.abort();
  };
  res.once("close", stop);
  zip.on("error", () => res.destroy());
  res.attachment("slicrr-clips.zip");
  zip.pipe(res);
  try {
    for (const i of new Set(ids)) {
      if (res.destroyed) return;
      const stream = await open(i, controller.signal);
      if (res.destroyed) {
        stream.destroy();
        return;
      }
      const close = () => stream.destroy();
      res.once("close", close);
      try {
        const done = finished(stream, { cleanup: true });
        zip.append(stream, { name: "clip-" + (i + 1) + ".mp4" });
        await done;
      } finally {
        res.off("close", close);
      }
    }
    if (!res.destroyed) await zip.finalize();
  } catch (error) {
    zip.unpipe(res);
    stop();
    if (res.destroyed) return;
    if (res.headersSent) {
      res.destroy();
      return;
    }
    res.removeHeader("Content-Disposition");
    res.removeHeader("Content-Type");
    throw error;
  }
}
