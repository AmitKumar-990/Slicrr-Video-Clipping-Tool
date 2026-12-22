import express from "express";
import { randomUUID } from "node:crypto";
import { appendFile, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { limits } from "../../packages/shared";
import { data, log } from "./config";

type Session = {
  owner: string;
  name: string;
  size: number;
  offset: number;
  updated: number;
  state: "uploading" | "saving" | "ready" | "failed";
  writing: boolean;
  controller: AbortController;
  error?: string;
};
export function largeUploads(
  save: (
    session: { id: string; owner: string; user: boolean; stage?: string },
    name: string,
    signal: AbortSignal,
  ) => Promise<unknown>,
) {
  const router = express.Router();
  const sessions = new Map<string, Session>();
  function discard(id: string) {
    const s = sessions.get(id);
    if (!s) return;
    sessions.delete(id);
    if (s.state !== "ready")
      void rm(path.join(data, id), { recursive: true, force: true }).catch(() =>
        log.warn("Temporary upload cleanup failed"),
      );
  }
  setInterval(() => {
    for (const [id, s] of sessions)
      if (
        !s.writing &&
        s.state !== "saving" &&
        Date.now() - s.updated > 20 * 60000
      )
        discard(id);
  }, 60000).unref();
  router.post("/", async (req, res) => {
    const { name, size } = z
      .object({
        name: z
          .string()
          .max(512)
          .regex(/\.(mov|mp4|mkv)$/i),
        size: z.number().int().positive().max(limits.bytes),
      })
      .parse(req.body);
    const active = [...sessions.values()].filter(
      (s) => s.state === "uploading" || s.state === "saving",
    );
    if (
      active.length >= 4 ||
      active.filter((s) => s.owner === res.locals.owner).length >= 2
    )
      return res
        .status(429)
        .json({ error: "Too many uploads in progress. Try again shortly." });
    const id = randomUUID();
    sessions.set(id, {
      owner: res.locals.owner,
      name: path.basename(name),
      size,
      offset: 0,
      updated: Date.now(),
      state: "uploading",
      writing: false,
      controller: new AbortController(),
    });
    try {
      await mkdir(path.join(data, id));
    } catch (e) {
      sessions.delete(id);
      throw e;
    }
    res.status(201).json({ id });
  });
  router.use("/:id", (req, res, next) => {
    const s = sessions.get(req.params.id);
    if (!s || s.owner !== res.locals.owner)
      return res
        .status(404)
        .json({ error: "Upload session ended. Please upload again." });
    res.locals.upload = s;
    next();
  });
  router.put(
    "/:id/:offset",
    express.raw({
      type: "application/octet-stream",
      limit: limits.chunk,
      inflate: false,
    }),
    async (req, res) => {
      const s: Session = res.locals.upload;
      const { id, offset } = req.params;
      const n = Number(offset);
      if (
        !Buffer.isBuffer(req.body) ||
        !Number.isSafeInteger(n) ||
        n < 0 ||
        n % limits.chunk !== 0 ||
        req.body.length !== Math.min(limits.chunk, s.size - n)
      )
        return res.sendStatus(400);
      if (sessions.get(id) !== s || s.controller.signal.aborted)
        return res.sendStatus(409);
      if (n < s.offset) return res.sendStatus(204);
      if (s.writing || s.state !== "uploading" || n !== s.offset)
        return res.sendStatus(409);
      s.writing = true;
      try {
        await appendFile(path.join(data, id, "source"), req.body);
        s.offset += req.body.length;
        s.updated = Date.now();
      } catch (e) {
        discard(id);
        throw e;
      } finally {
        s.writing = false;
      }
      if (s.controller.signal.aborted) {
        discard(id);
        return res.sendStatus(409);
      }
      if (s.offset === s.size) {
        s.state = "saving";
        // Poll separately so long storage transfers never hold a proxy request open.
        const ctx = {
          id,
          owner: s.owner,
          user: !!res.locals.user,
          stage: "validation",
        };
        void save(ctx, s.name, s.controller.signal)
          .then(() => {
            s.state = "ready";
          })
          .catch(async (err) => {
            s.state = "failed";
            const reason =
              String(err?.message ?? "").match(
                /invalid signature|invalid resource type|invalid public id|invalid file|not allowed|not enabled|unsupported|too large|quota|file size|incomplete storage part|invalid format|not permitted|permission denied|timeout|media processing failed|duration exceeds|disabled|missing required parameter/i,
              )?.[0] || "unknown";
            const code = Number(err?.http_code) || undefined;
            log.warn(
              { id, stage: ctx.stage, reason, code },
              "Large video preparation failed",
            );
            s.error =
              ctx.stage === "ffprobe"
                ? "Check that the file is readable and no longer than 60 minutes."
                : ctx.stage === "database"
                  ? "Database unavailable. Check My projects before retrying."
                  : "Storage failed (" +
                    [code, reason].filter(Boolean).join(" ") +
                    "). Please try again later.";
            await rm(path.join(data, id), {
              recursive: true,
              force: true,
            }).catch(() => {});
          })
          .finally(() => {
            s.updated = Date.now();
          });
      }
      res.sendStatus(204);
    },
  );
  router.get("/:id", (_req, res) =>
    res.json({
      state: res.locals.upload.state,
      error: res.locals.upload.error,
    }),
  );
  router.delete("/:id", (req, res) => {
    const s: Session = res.locals.upload;
    s.controller.abort();
    if (!s.writing && s.state !== "saving") discard(req.params.id);
    res.sendStatus(204);
  });
  return router;
}
