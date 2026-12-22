import {largeUploads} from "./large-upload";
import { markServerReady, queueWake } from "./queue-wake";
import express, {
  type ErrorRequestHandler,
  type Request,
  type Response,
} from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import multer from "multer";
import {
  randomUUID,
  createHmac,
  timingSafeEqual,
  randomBytes,
} from "node:crypto";
import { mkdir, copyFile, rm, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createReadStream } from "node:fs";
import { downloadZip } from "./download";
import { z } from "zod";
import { data, init, local, log } from "./config";
import * as store from "./store";
import { limits, samples, type Job } from "../../packages/shared";
import { probe } from "./media";
import * as media from "./cloud";
import {cleanup,day,retire,visible} from "./retention";
await init();
if (local || process.env.RENDER || process.env.SLICRR_CLEANUP==="1") {
  void cleanup();
  setInterval(()=>void cleanup(), 30*60*1000).unref();
}
const app = express(),
  api = express.Router();

if (process.env.RENDER) {
  app.set("trust proxy", 1);
}

let secret = process.env.SESSION_SECRET;
if (!secret) {
  if (process.env.NODE_ENV === "production")
    throw Error("SESSION_SECRET required");
  const key = path.join(data, "session-key");
  try {
    await writeFile(key, randomBytes(32).toString("hex"), {
      flag: "wx",
      mode: 0o600,
    });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
  }
  secret = await readFile(key, "utf8");
}
const sign = (s: string) =>
  createHmac("sha256", secret!).update(s).digest("hex");
app.use(
  helmet({
    xFrameOptions: local ? false : { action: "sameorigin" },
    contentSecurityPolicy: {
      directives: {
        "frame-ancestors": local ? ["'self'", "https://chatgpt.com"] : ["'self'"],
        "script-src": ["'self'"],
        "media-src": ["'self'", "blob:"],
        "img-src": ["'self'", "data:"],
        "upgrade-insecure-requests": null,
      },
    },
  }),
);

import { auth, google, site } from "./auth"
import {
  fromNodeHeaders,
  toNodeHandler
} from "better-auth/node"

app.use("/api", (req, res, next) => {
  const start = Date.now();
  res.once("finish", () => {
    const ms = Date.now() - start;
    if (ms >= 10000 || res.statusCode >= 500) {
      log.warn({ms, status:res.statusCode, method:req.method, route:req.route?.path,
        stage:res.locals.stage, rssMB:Math.round(process.memoryUsage.rss()/1048576)},
        "Slow or failed API request");
    }
  });
  next();
});
app.get("/api/health", (_req, res) => res.set("Cache-Control", "no-store").json({ ok: true }));

if (auth) {
  app.all("/api/auth/*rest", toNodeHandler(auth))
}

app.use("/api",
  rateLimit({ windowMs: 60000, limit: 240 }),
  express.json({ limit: "8kb" }),
  api,
);

api.use(async (req, res, next) => {
  const session = await auth?.api.getSession({
    headers: fromNodeHeaders(req.headers)
  })

  res.locals.user = session?.user

  const match = req.headers.cookie?.match(
    /(?:^|; )guest=([a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/,
  );
  let owner = match?.[1];
  if (
    !match ||
    !timingSafeEqual(Buffer.from(sign(match[1])), Buffer.from(match[2]))
  ) {
    owner = randomUUID();
    res.cookie("guest", owner + "." + sign(owner), {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 86400000 * 30,
    });
  }
  
res.locals.guest = owner
res.locals.owner = session?.user.id ?? owner

  res.set("Cache-Control", "private, no-store");
  next();
});

api.get("/me", async (req, res) => {
  const user = res.locals.user

  const count = user
    ? await store.pool.query(
        "SELECT count(*)::int AS n FROM jobs WHERE owner=$1 AND body->>'state'<>'deleting' AND ((body->>'expiresAt')::bigint IS NULL OR (body->>'expiresAt')::bigint>$2)",
        [res.locals.guest,Date.now()]
      )
    : null

  res.json({
    enabled: !!auth,
    google,
    name: user?.name,
    email: user?.email,
    guestCount: count?.rows[0].n || 0
  })
})

api.post("/me/import", async (req, res) => {
  if (!res.locals.user) {
    return res.sendStatus(401)
  }

  if (
    req.headers.origin !== site ||
    req.body?.confirm !== true
  ) {
    return res.sendStatus(403)
  }

  const result = await store.pool.query(
    `UPDATE jobs SET owner=$2::uuid,body=jsonb_set(body,'{owner}',to_jsonb($2::uuid)) ||
       CASE WHEN body ? 'expiresAt' THEN jsonb_build_object('expiresAt',(body->>'created')::bigint+$3::bigint) ELSE '{}'::jsonb END
     WHERE owner=$1 AND body->>'state'<>'deleting'
       AND ((body->>'expiresAt')::bigint IS NULL OR (body->>'expiresAt')::bigint>$4)`,
    [res.locals.guest, res.locals.user.id, 7*day,Date.now()]
  )

  res.json({ moved: result.rowCount })
})


api.get("/jobs", async (_req, res) =>
  res.json(
    (await store.list(res.locals.owner)).filter(visible).sort((a, b) => b.created - a.created),
  ),
);
const jobDir = (id: string) => path.join(data, id);
const newDir = async (
  _req: Request,
  res: Response,
  next: express.NextFunction,
) => {
  res.locals.id = randomUUID();
  res.locals.stage = "staging";
  await mkdir(jobDir(res.locals.id));
  next();
};

const recent = new Map<string, NodeJS.Timeout>()

function expire(file: string) {
  clearTimeout(recent.get(file))
  recent.delete(file)

  void rm(file, { force: true })
    .catch(() => log.warn("Cache cleanup failed"))
}

async function saveProject(ctx:{id:string;owner:string;user:unknown;stage?:string}, name: string,signal?:AbortSignal) {
  const started = Date.now()
  const id = ctx.id;
  ctx.stage = "ffprobe";
  const video = await probe(path.join(jobDir(id), "source"), name);
  const created=Date.now();
  const j: Job = {
    id,
    owner: ctx.owner,
    created,
    expiresAt: created + (ctx.user ? 7 : 1)*day,
    video,
    seconds: 60,
    state: "ready",
    progress: 0,
    clips: 0,
  };
  
if (media.enabled) {
  ctx.stage = "cloudinary";
  j.cloud = {
    source: await media.put(
      path.join(jobDir(id), "source"),
      "slicrr/" + id + "/source",
      "video",signal
    ),
    files: {}
  };
}

try {
  ctx.stage = "database";
  signal?.throwIfAborted();
  await store.create(j);
} catch (error) {
  if (j.cloud && !(await store.get(id))) {
    await media.remove([j.cloud.source]);
  }
  throw error;
}




if (j.cloud) {
  const file = path.join(jobDir(id), "source")

  recent.set(
    file,
    setTimeout(() => expire(file), 600000).unref()
  )

  if (recent.size > 2) {
    expire([...recent.keys()][0])
  }
}

log.info(
  { ms: Date.now() - started },
  "Video preparation finished"
)

  return j;
}
api.use("/uploads",largeUploads(saveProject));
async function register(res:Response,name:string){
 const job=await saveProject(res.locals as {id:string;owner:string;user:unknown},name);
 delete res.locals.id;
 res.status(201).json(job);
}
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _f, cb) => cb(null, jobDir(req.res!.locals.id)),
    filename: (_r, _f, cb) => cb(null, "source"),
  }),
  limits: { fileSize: 99_000_001, files: 1, fields: 0 },
  fileFilter: (_r, file, cb) => {
    if (!/\.(mp4|mov|mkv)$/i.test(file.originalname))
      return cb(Error("Choose an MP4, MOV, or MKV video"));
    cb(null, true);
  },
});
api.post("/videos", newDir, upload.single("video"), async (req, res) => {
  if (!req.file) throw Error("Choose a video");
  await register(res, path.basename(req.file.originalname));
});
api.post("/samples/:key", newDir, async (req, res) => {
  const sample = samples.find((s) => s.key === req.params.key);
  if (!sample) throw Error("Unknown sample");
  res.locals.stage = "sample-copy";
  await copyFile(
    path.resolve("backend/samples", sample.key + ".mp4"),
    path.join(jobDir(res.locals.id), "source"),
  );
  await register(res, sample.name + ".mp4");
});
api.use("/jobs/:id", async (req, res, next) => {
  if (!z.uuid().safeParse(req.params.id).success) return res.sendStatus(404);
  res.locals.stage = "database";
  const j = await store.get(req.params.id);
  delete res.locals.stage;
  if (!j || !visible(j) || j.owner !== res.locals.owner) return res.sendStatus(404);
  if (j.state === "queued") queueWake.notify();
  res.locals.job = j;
  next();
});
api.delete("/jobs/:id", async (req,res)=>{
  const legacy=process.env.RENDER_EXTERNAL_URL;
  if ((req.headers.origin!==site && !(legacy && req.headers.origin===legacy)) || req.body?.confirm!==true)
    return res.sendStatus(403);
  if(!await retire(res.locals.job,res.locals.owner))
    return res.status(409).json({error:"Wait for the split to finish or cancel it before deleting."});
  void cleanup();
  return res.sendStatus(202);
});
api.get("/jobs/:id", (_req, res) => res.json(res.locals.job));

api.get("/jobs/:id/source", (req, res, next) => {
  const j: Job = res.locals.job;

  if(j.cloud?.source.parts && recent.has(path.join(jobDir(j.id),"source")))return next();
  if (j.cloud) {
    return media.serve(j.cloud.source, req, res);
  }

  next();
});

api.get("/jobs/:id/source", (_req, res) =>
  res
    .type(
      res.locals.job.video.format.includes("matroska")
        ? "video/x-matroska"
        : "video/mp4",
    )
    .sendFile(path.join(jobDir(res.locals.job.id), "source"), {
      dotfiles: "allow",
    }),
);
api.post("/jobs/:id/start", async (req, res) => {
  const seconds = z
    .number()
    .int()
    .min(limits.minClip)
    .max(limits.maxClip)
    .parse(req.body.seconds);
  const j = {
    ...res.locals.job,
    seconds,
    state: "queued",
    progress: 0,
    error: undefined,
    clips: 0,
  };
  if (!(await store.update(j, ["ready", "failed", "complete", "cancelled"])))
    return res.sendStatus(409);
  queueWake.notify();
  res.json(j);
});
api.post("/jobs/:id/cancel", async (_req, res) => {
  const j = { ...res.locals.job, state: "cancelled" };
  if (!(await store.update(j, ["processing", "queued"])))
    return res.sendStatus(409);
  res.json(j);
});
api.get("/jobs/:id/clips/:file", (req, res) => {
  const j = res.locals.job;
  const m = String(req.params.file).match(/^(\d+)\.(mp4|jpg)$/);
  if (j.state !== "complete" || !m || Number(m[1]) >= j.clips)
    return res.sendStatus(404);
  
if (j.cloud) {
  return media.serve(
    j.cloud.files[m[0]],
    req,
    res,
    req.query.download ? m[0] : undefined
  );
}

const f = path.join(jobDir(j.id), j.result, m[0]);
  if (req.query.download)
    res.download(f, "clip-" + (Number(m[1]) + 1) + ".mp4", {
      dotfiles: "allow",
    });
  else res.sendFile(f, { dotfiles: "allow" });
});
api.get("/jobs/:id/zip", async (req, res) => {
  const j = res.locals.job;
  if (j.state !== "complete") return res.sendStatus(409);
  const ids = req.query.clips
    ? String(req.query.clips).split(",").map(Number)
    : Array.from({ length: j.clips }, (_, i) => i);
  if (ids.some((i) => !Number.isInteger(i) || i < 0 || i >= j.clips))
    return res.sendStatus(400);
  res.locals.stage = j.cloud ? "cloudinary" : "download";
  await downloadZip(res, ids, async (i, signal) =>
    j.cloud
      ? media.clip(j.cloud.files[i + ".mp4"], signal)
      : createReadStream(path.join(jobDir(j.id), j.result, i + ".mp4"), {signal}),
  );
});
api.use((_req, res) => res.sendStatus(404));
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  void _next;
  if (res.locals.id)
    void rm(jobDir(res.locals.id), { recursive: true, force: true }).catch(
      () => {},
    );

  if (
    err?.code === "ERR_STREAM_PREMATURE_CLOSE" &&
    res.destroyed
  ) {
    log.debug(
      {route: _req.route?.path},
      "Stream closed early"
    )
    return
  }

  log.warn({
    stage: res.locals.stage || "request",
    code: err?.code || err?.cause?.code,
    http: err?.http_code || err?.error?.http_code,
    reason: String(err?.message || err?.error?.message).match(
      /invalid signature|unknown api key|invalid cloud name|disabled|timeout|quota|media processing failed|unsupported video|permission denied|fetch failed/i
    )?.[0]
  }, "Request failed");

  if (res.destroyed || res.writableEnded) return

  if (res.headersSent) return _next(err)
  if (res.locals.stage === "database" || res.locals.stage === "cloudinary") {
    return res.status(503).json({error:"Storage is temporarily unavailable. Check My projects before retrying."});
  }
  res
    .status(400)
    .json({
      error:
        err.code === "LIMIT_FILE_SIZE"
          ? "Video exceeds the storage limit."
          : "Could not complete this request. Use a readable MP4, MOV, or MKV up to 60 minutes.",
    });
};
app.use(errors);
const root = path.resolve("frontend/dist");

app.use((req,res,next) => {
  // Existing guest cookies are scoped to Render. Keep their project links and
  // static assets available. The API still verifies ownership for each request.
  const oldProject = (req.path === "/projects" || req.path.startsWith("/editor/")) &&
    /(?:^|; *)guest=/.test(req.headers.cookie ?? "");
  const asset = req.path.startsWith("/assets/") || /^\/(alpine|forest|coast)\.jpg$|^\/mark\.svg$/.test(req.path);
  if (!oldProject && !asset && process.env.SLICRR_SITE_URL && process.env.RENDER_EXTERNAL_URL &&
      site !== new URL(process.env.RENDER_EXTERNAL_URL).origin && req.method === "GET") {
    return res.redirect(302, site + req.originalUrl);
  }
  if (req.path !== "/") res.set("X-Robots-Tag", "noindex");
  next();
});
app.use(express.static(root));
app.get("/{*rest}", (_req, res) => res.sendFile(path.join(root, "app.html")));
markServerReady();
app.listen(Number(process.env.PORT || 3000), "0.0.0.0", () =>
  log.info("Slicrr listening"),
);
