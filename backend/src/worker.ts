import { queueWake, sharedServer } from "./queue-wake";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { init, data, log, local } from "./config";
import { claim, update, list, pool } from "./store";
import { run, ffmpeg } from "./media";
import { segments } from "../../packages/shared";
import * as media from "./cloud";
import { exportClip, thumbnail } from "./export";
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
      if (sharedServer && !local) {
        // Recover an interrupted deployment promptly. With no work, let
        // Neon suspend between occasional checks for out-of-process jobs.
        const active = await pool.query(
          "SELECT 1 FROM jobs WHERE body->>'state' IN ('queued','processing') LIMIT 1",
        );
        await queueWake.wait(active.rowCount ? 2500 : 30 * 60 * 1000);
      } else {
        await delay(2500);
      }
      continue;
    }
    const { j, token } = entry;
    const dir = path.join(data, j.id),
      out = path.join(dir, token);
    const signal = new AbortController();

    const files: Record<string, import("../../packages/shared").Asset> = {};

    const source = path.join(j.cloud ? out : dir, "source");

    // At most one cloud transfer overlaps the next encode. Always drain it
    // before committing metadata or removing staged files, including on cancel.
    let transfer = Promise.resolve();
    let failed = false;
    let failure: unknown;
    async function drain() {
      await transfer;
      if (failed) throw failure;
    }
    let published = false;
    let committing = false;
    let percent = 0;

    let renewing = false;
    const heartbeat = setInterval(async () => {
      if (renewing || signal.signal.aborted) return;
      renewing = true;
      try {
        if (!(await update({ ...j, progress: percent }, ["processing"], token)))
          signal.abort();
      } catch {
        signal.abort();
      } finally {
        renewing = false;
      }
    }, 3000);
    try {
      await mkdir(out, { recursive: true });

      if (j.cloud) {
        try {
          const { link } = await import("node:fs/promises");

          await link(path.join(dir, "source"), source);

          log.info("Reused uploaded video");
        } catch {
          await media.load(j.cloud.source, source, signal.signal);
        }
      }

      const pieces = segments(j.video.duration, j.seconds);
      for (const [i, p] of pieces.entries()) {
        const clip = path.join(out, i + ".mp4");
        const mode = await exportClip(
          source,
          j.video,
          p,
          clip,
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
        log.info({ mode, clip: i + 1 }, "Clip exported");
        await thumbnail(clip, path.join(out, i + ".jpg"), signal.signal);

        if (j.cloud) {
          await drain();
          transfer = (async () => {
            const results = await Promise.allSettled(
              ["mp4", "jpg"].map(async (ext) => {
                signal.signal.throwIfAborted();

                const name = i + "." + ext;

                files[name] = await media.put(
                  path.join(out, name),
                  "slicrr/" + j.id + "/" + token + "/" + i,
                  ext === "jpg" ? "image" : "video",
                );
              }),
            );

            for (const r of results) {
              if (r.status === "rejected") throw r.reason;
            }
            // The cloud copies are now available. Release this pair before transferring another.
            for (const file of [clip, path.join(out, i + ".jpg")]) {
              await rm(file, { force: true }).catch(() =>
                log.warn("Temporary clip cleanup failed"),
              );
            }
          })().catch((error) => {
            failed = true;
            failure = error;
          });
        }
      }
      await drain();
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
          cloud: j.cloud ? { source: j.cloud.source, files } : undefined,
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
      log.warn(
        {
          reason: signal.signal.aborted
            ? "cancelled or lease lost"
            : "media or storage failure",
        },
        "Split stopped",
      );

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
      await transfer;

      if (!published && !committing) {
        await media.remove(Object.values(files));
      }

      if (j.cloud || (!published && !committing)) {
        await rm(out, {
          recursive: true,
          force: true,
        });
      }
    }
  } catch (err) {
    log.error({ err }, "Worker iteration failed");
    await delay(2000);
  }
}
