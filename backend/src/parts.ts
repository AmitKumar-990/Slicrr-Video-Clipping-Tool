import { mkdtemp, rm, writeFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { ffmpeg, run, probe } from "./media";

// Store ordinary playable videos. Try stream copy first and only transcode
// when an input codec or unusually long GOP prevents safe segmentation.
export async function splitForStorage(
  file: string,
  limit: number,
  signal?: AbortSignal,
) {
  const dir = await mkdtemp(path.join(path.dirname(file), "split-"));
  try {
    const video = await probe(file, "source");
    const interval = Math.max(
      0.1,
      video.duration / Math.max(2, Math.ceil(video.size / (limit * 0.55))),
    );
    for (const copy of [true, false]) {
      signal?.throwIfAborted();
      const codec = copy
        ? ["-c", "copy"]
        : [
            "-c:v",
            "libx264",
            "-threads",
            "1",
            "-preset",
            "superfast",
            "-pix_fmt",
            "yuv420p",
            "-maxrate",
            "6M",
            "-bufsize",
            "6M",
            "-force_key_frames",
            "expr:gte(t,n_forced*10)",
            "-vf",
            "scale=w='min(iw,1920)':h='min(ih,1920)':force_original_aspect_ratio=decrease:force_divisible_by=2",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
          ];
      try {
        await run(
          ffmpeg,
          [
            "-v",
            "error",
            "-nostdin",
            "-threads",
            "1",
            "-filter_threads",
            "1",
            "-protocol_whitelist",
            "file",
            "-format_whitelist",
            "mov,matroska,webm",
            "-i",
            file,
            "-map",
            "0:V:0",
            "-map",
            "0:a:0?",
            ...codec,
            "-f",
            "segment",
            "-segment_time",
            String(
              copy
                ? interval
                : Math.max(1, Math.min(60, Math.floor(limit / 1500000))),
            ),
            "-reset_timestamps",
            "1",
            path.join(dir, "%06d.mp4"),
          ],
          signal,
        );
        const paths = (await readdir(dir))
          .sort()
          .map((name) => path.join(dir, name));
        if (
          paths.length &&
          paths.length < 500 &&
          (await Promise.all(paths.map((f) => stat(f)))).every(
            (s) => s.size > 0 && s.size <= limit,
          )
        )
          return { dir, paths };
      } catch (e) {
        if (!copy) throw e;
      }
      for (const f of await readdir(dir)) await rm(path.join(dir, f));
    }
    throw Error("Storage segment too large");
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    throw e;
  }
}

export async function joinSegments(
  dir: string,
  count: number,
  target: string,
  signal?: AbortSignal,
) {
  const list = path.join(dir, "list.txt");
  await writeFile(
    list,
    Array.from({ length: count }, (_, i) => "file " + i + ".mp4").join("\n") +
      "\n",
  );
  await run(
    ffmpeg,
    [
      "-nostdin",
      "-v",
      "error",
      "-protocol_whitelist",
      "file",
      "-f",
      "concat",
      "-safe",
      "1",
      "-i",
      list,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      "-f",
      "mp4",
      target,
    ],
    signal,
  );
}
