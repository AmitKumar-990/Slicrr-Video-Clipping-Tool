import fs from "node:fs";

const files = {};

function edit(path, before, after) {
    const text =
        files[path] ??
        fs.readFileSync(path, "utf8").replaceAll("\r\n", "\n");

    if (!text.includes(before)) {
        throw Error("Version mismatch in " + path);
    }

    files[path] = text.replace(before, () => after);
}

const server = "backend/src/server.ts";
const worker = "backend/src/worker.ts";
const cloud = "backend/src/cloud.ts";
const check = "backend/src/check-cloudinary.ts";

if (fs.existsSync(cloud) || fs.existsSync(check)) {
    throw Error("Cloud files already exist");
}

const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));

pkg.scripts["check:cloudinary"] = "tsx " + check;

files["package.json"] = JSON.stringify(pkg, null, 2);

edit("packages/shared/index.ts", "export type Job = {", `
export type Asset = {
  id: string;
  kind: "image" | "video";
  format: string;
  version: number;
};

export type Job = {
  cloud?: {
    source: Asset;
    files: Record<string, Asset>;
  };
`);

files[cloud] = `
import "dotenv/config";
import { v2 as sdk } from "cloudinary";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import type { Request, Response } from "express";
import type { Asset } from "../../packages/shared";

const env = process.env;

export const enabled =
  env.MEDIA_STORAGE === "cloudinary";

const config = {
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET
};

if (enabled && !Object.values(config).every(Boolean)) {
  throw Error("Missing Cloudinary settings");
}

sdk.config({ ...config, secure: true });

export const maxMB = Number(
  env.CLOUDINARY_MAX_MB || 100
);

if (enabled && (!Number.isInteger(maxMB) || maxMB < 1)) {
  throw Error("Invalid CLOUDINARY_MAX_MB");
}

export async function put(
  file: string,
  id: string,
  kind: Asset["kind"]
): Promise<Asset> {
  const result = await sdk.uploader.upload(file, {
    public_id: id,
    type: "authenticated",
    resource_type: kind,
    overwrite: false,
    timeout: 180000
  });

  return {
    id: result.public_id,
    kind,
    format: result.format,
    version: result.version
  };
}

export async function remove(assets: Asset[]) {
  for (const asset of assets) {
    try {
      await sdk.uploader.destroy(asset.id, {
        type: "authenticated",
        resource_type: asset.kind,
        invalidate: true
      });
    } catch {
      console.warn("Check Cloudinary cleanup", asset.id);
    }
  }
}

async function open(
  asset: Asset,
  range?: string,
  signal?: AbortSignal
) {
  const url = sdk.url(asset.id, {
    secure: true,
    sign_url: true,
    type: "authenticated",
    resource_type: asset.kind,
    format: asset.format,
    version: asset.version
  });

  const response = await fetch(url, {
    headers: range ? { Range: range } : {},
    signal
  });

  if (!response.ok || !response.body) {
    throw Error("Media unavailable");
  }

  return {
    headers: response.headers,
    status: response.status,
    stream: Readable.fromWeb(
      response.body as import("node:stream/web").ReadableStream
    )
  };
}

export async function load(
  asset: Asset,
  path: string,
  signal: AbortSignal
) {
  await pipeline(
    (await open(asset, undefined, signal)).stream,
    createWriteStream(path),
    { signal }
  );
}

export async function serve(
  asset: Asset,
  req: Request,
  res: Response,
  name?: string
) {
  const result = await open(asset, req.headers.range);

  res.status(result.status);

  if (name) res.attachment(name);

  for (const header of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges"
  ]) {
    const value = result.headers.get(header);
    if (value) res.set(header, value);
  }

  await pipeline(result.stream, res);
}

export async function clip(asset: Asset) {
  return (await open(asset)).stream;
}
`;

files[check] = `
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
`;

for (const file of [server, worker]) {
    edit(
        file,
        "await init();",
        'import * as media from "./cloud";\nawait init();'
    );
}

edit(server, "await store.create(j);", `
if (media.enabled) {
  j.cloud = {
    source: await media.put(
      path.join(jobDir(id), "source"),
      "slicrr/" + id + "/source",
      "video"
    ),
    files: {}
  };
}

try {
  await store.create(j);
} catch (error) {
  if (j.cloud && !(await store.get(id))) {
    await media.remove([j.cloud.source]);
  }
  throw error;
}

delete res.locals.id;

if (j.cloud) {
  await rm(path.join(jobDir(id), "source"), {
    force: true
  }).catch(() => log.warn("Check staging files"));
}
`);

edit(
    server,
    "fileSize: limits.bytes",
    "fileSize: media.enabled ? Math.min(limits.bytes, media.maxMB * 1000000) : limits.bytes"
);

edit(
    server,
    "Video exceeds the 2 GB limit.",
    "Video exceeds the storage limit."
);

edit(server, 'api.get("/jobs/:id/source",', `
api.get("/jobs/:id/source", (req, res, next) => {
  const j: Job = res.locals.job;

  if (j.cloud) {
    return media.serve(j.cloud.source, req, res);
  }

  next();
});

api.get("/jobs/:id/source",`);

edit(server, "const f = path.join(jobDir(j.id)", `
if (j.cloud) {
  return media.serve(
    j.cloud.files[m[0]],
    req,
    res,
    req.query.download ? m[0] : undefined
  );
}

const f = path.join(jobDir(j.id)`);

edit(
    server,
    '"/jobs/:id/zip", (req',
    '"/jobs/:id/zip", async (req'
);

edit(server, "for (const i of new Set(ids))", `
if (j.cloud) {
  try {
    for (const i of new Set(ids)) {
      if (res.destroyed) break;

      const stream = await media.clip(
        j.cloud.files[i + ".mp4"]
      );

      res.once("close", () => stream.destroy());

      stream.on("error", () => res.destroy());

      zip.append(stream, {
        name: "clip-" + (i + 1) + ".mp4"
      });

      await import("node:stream/promises")
        .then(m => m.finished(stream));
    }
  } catch {
    res.destroy();
    return;
  }
} else for (const i of new Set(ids))`);

edit(worker, "let percent = 0;", `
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
`);

edit(worker, "await mkdir(out);", `
await mkdir(out, { recursive: true });

if (j.cloud) {
  await media.load(j.cloud.source, source, signal.signal);
}
`);

edit(
    worker,
    'path.join(dir, "source"),',
    "source,"
);

edit(
    worker,
    "      }\n      clearInterval(heartbeat);\n      await update(",
    `
  if (j.cloud) {
    for (const ext of ["mp4", "jpg"]) {
      signal.signal.throwIfAborted();

      const name = i + "." + ext;

      files[name] = await media.put(
        path.join(out, name),
        "slicrr/" + j.id + "/" + token + "/" + i,
        ext === "jpg" ? "image" : "video"
      );
    }
  }
}

clearInterval(heartbeat);
signal.signal.throwIfAborted();

committing = true;

published = await update(`
);

edit(
    worker,
    "result: token,",
    `result: token,
   cloud: j.cloud
     ? { source: j.cloud.source, files }
     : undefined,`
);

edit(
    worker,
    "    } catch {\n      await rm(out, { recursive: true, force: true });",
    `
committing = false;

if (published && j.cloud) {
  await media.remove(Object.values(j.cloud.files));
}

} catch (error) {
  if (committing) throw error;
`
);

edit(
    worker,
    "} finally {\n      clearInterval(heartbeat);",
    `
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
`
);

const backup = "../slicrr-backup-" + Date.now();

for (const path of Object.keys(files)) {
    if (fs.existsSync(path)) {
        const folder =
            backup + "/" + path.split("/").slice(0, -1).join("/");

        fs.mkdirSync(folder, { recursive: true });

        fs.copyFileSync(path, backup + "/" + path);
    }
}

for (const [path, text] of Object.entries(files)) {
    fs.writeFileSync(path, text);
}

console.log("Cloudinary integration installed.");
console.log("Backup location:", backup);