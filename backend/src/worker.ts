import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { init, data, log, local } from "./config";
import { claim, update, list } from "./store";
import { run, ffmpeg, probe } from "./media";
import { segments } from "../../packages/shared";
import * as media from "./cloud";
await init();
await run(ffmpeg, ["-version"]);
await run(process.env.FFPROBE_PATH || "ffprobe", ["-version"]);
if (local)
  for (const j of await list())
    if (j.state === "processing")
      await update({ ...j, state: "queued" }, ["processing"]);
for (;;) {
  try {
    const entry = await claim();
    if (!entry) {
      await delay(600);
      continue;
    }
    const { j, token } = entry;
    const dir = path.join(data, j.id),
      out = path.join(dir, token);
    const signal = new AbortController();
    
const files: Record<
  string,
  import("../../packages/shared").Asset
> = {};

const source = path.join(
  j.cloud ? out : dir,
  "source"
);

let published = false;
let committing = false;
let percent = 0;

    const heartbeat = setInterval(async () => {
      try {
        if (!(await update({ ...j, progress: percent }, ["processing"], token)))
          signal.abort();
      } catch {
        signal.abort();
      }
    }, 1000);
    try {
      
await mkdir(out, { recursive: true });

if (j.cloud) {
  
  try {
    const { link } = await import("node:fs/promises")

    await link(
      path.join(dir, "source"),
      source
    )

    log.info("Reused uploaded video")
  } catch {
    await media.load(j.cloud.source, source, signal.signal);
  }
}

      const pieces = segments(j.video.duration, j.seconds);
      for (const [i, p] of pieces.entries()) {
        const clip = path.join(out, i + ".mp4");
        await run(
          ffmpeg,
          [
            "-nostdin",
            "-y",
            "-v",
            "error",
            "-progress",
            "pipe:1",
            "-protocol_whitelist",
            "file",
            "-format_whitelist",
            "mov,matroska,webm",
            "-ss",
            String(p.start),
            "-i",
            source,
            "-t",
            String(p.length),
            "-map",
            "0:v:0",
            "-map",
            "0:a:0?",
            "-vf",
            "pad=ceil(iw/2)*2:ceil(ih/2)*2",
            "-c:v",
            "libx264",
            "-threads",
            "2",
            "-preset",
            "veryfast",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            clip,
          ],
          signal.signal,
          (s) => {
            const m = s.match(/out_time_us=(\d+)/);
            if (m)
              percent = Math.min(
                99,
                Math.floor(
                  ((p.start + Number(m[1]) / 1e6) / j.video.duration) * 100,
                ),
              );
          },
        );
        await probe(clip, i + ".mp4");
        await run(
          ffmpeg,
          [
            "-v",
            "error",
            "-i",
            clip,
            "-vframes",
            "1",
            "-vf",
            "scale=400:-2",
            path.join(out, i + ".jpg"),
          ],
          signal.signal,
        );

  if (j.cloud) {
    const results = await Promise.allSettled(
    ["mp4", "jpg"].map(async ext => {
      signal.signal.throwIfAborted();

      const name = i + "." + ext;

      files[name] = await media.put(
        path.join(out, name),
        "slicrr/" + j.id + "/" + token + "/" + i,
        ext === "jpg" ? "image" : "video"
      );
    })
  )

  for (const r of results) {
    if (r.status === "rejected") throw r.reason
  }
  }
}

clearInterval(heartbeat);
signal.signal.throwIfAborted();

committing = true;

published = await update(
        {
          ...j,
          state: "complete",
          progress: 100,
          clips: pieces.length,
          result: token,
   cloud: j.cloud
     ? { source: j.cloud.source, files }
     : undefined,
        } as typeof j,
        ["processing"],
        token,
      );

committing = false;

if (published && j.cloud) {
  await media.remove(Object.values(j.cloud.files));
}

} catch (error) {
  if (committing) throw error;

      await update(
        {
          ...j,
          state: "failed",
          error: "Processing stopped. You can retry this split.",
        },
        ["processing"],
        token,
      );
    
} finally {
  clearInterval(heartbeat);

  if (!published && !committing) {
    await media.remove(Object.values(files));
  }

  if (j.cloud || (!published && !committing)) {
    await rm(out, {
      recursive: true,
      force: true
    });
  }

    }
  } catch (err) {
    log.error({ err }, "Worker iteration failed");
    await delay(2000);
  }
}
