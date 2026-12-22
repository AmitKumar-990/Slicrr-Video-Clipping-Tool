import { stat, mkdir, mkdtemp, rm, rename } from "node:fs/promises";
import { createReadStream } from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { data } from "./config";
import { splitForStorage, joinSegments } from "./parts";

import "dotenv/config";
import { v2 as sdk } from "cloudinary";
import { createWriteStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import type { Request, Response } from "express";
import type { Asset } from "../../packages/shared";

const env = process.env;

export const enabled = env.MEDIA_STORAGE === "cloudinary";

const config = {
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
};

if (enabled && !Object.values(config).every(Boolean)) {
  throw Error("Missing Cloudinary settings");
}

sdk.config({ ...config, secure: true });

export const maxMB = Number(env.CLOUDINARY_MAX_MB || 100);

if (enabled && (!Number.isInteger(maxMB) || maxMB < 1)) {
  throw Error("Invalid CLOUDINARY_MAX_MB");
}

export async function put(
  file: string,
  id: string,
  kind: Asset["kind"],
  signal?: AbortSignal,
): Promise<Asset> {
  if (kind === "video") {
    const { size } = await stat(file);
    const limit = Math.min(99, maxMB) * 1e6;
    if (size > limit) {
      const { dir, paths } = await splitForStorage(file, limit, signal);
      const parts: Asset[] = [];
      try {
        for (const f of paths) {
          signal?.throwIfAborted();
          parts.push(await put(f, id + "/segment-" + parts.length, "video"));
        }
        return {
          id,
          kind,
          format: "mp4",
          version: 1,
          bytes: parts.reduce((sum, a) => sum + (a.bytes ?? 0), 0),
          parts,
        };
      } catch (e) {
        await remove(parts);
        throw e;
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    }
  }
  const result = await sdk.uploader.upload(file, {
    public_id: id,
    type: "authenticated",
    resource_type: kind,
    overwrite: false,
    timeout: 180000,
  });

  return {
    id: result.public_id,
    kind,
    format: result.format,
    bytes: result.bytes,
    version: result.version,
  };
}

export async function remove(assets: Asset[]) {
  let complete = true;
  for (const asset of assets) {
    if (asset.parts) {
      if (
        asset.parts.some(
          (p, i) => p.id !== asset.id + "/segment-" + i || p.parts,
        ) ||
        !(await remove(asset.parts))
      )
        complete = false;
      continue;
    }
    try {
      const reply = await sdk.uploader.destroy(asset.id, {
        type: "authenticated",
        resource_type: asset.kind,
        invalidate: true,
      });
      if (!["ok", "not found"].includes(reply.result)) complete = false;
    } catch {
      complete = false;
      console.warn("Check Cloudinary cleanup", asset.id);
    }
  }
  return complete;
}

async function open(asset: Asset, range?: string, signal?: AbortSignal) {
  const url = sdk.url(asset.id, {
    secure: true,
    sign_url: true,
    type: "authenticated",
    resource_type: asset.kind,
    format: asset.format,
    version: asset.version,
  });

  const response = await fetch(url, {
    headers: range ? { Range: range } : {},
    signal,
  });

  if (!response.ok || !response.body) {
    throw Error("Media unavailable");
  }

  return {
    headers: response.headers,
    status: response.status,
    stream: Readable.fromWeb(
      response.body as import("node:stream/web").ReadableStream,
    ),
  };
}

export async function load(asset: Asset, target: string, signal: AbortSignal) {
  if (asset.parts) {
    const dir = await mkdtemp(path.join(path.dirname(target), "restore-"));
    try {
      for (const [i, part] of asset.parts.entries()) {
        await load(part, path.join(dir, i + ".mp4"), signal);
      }
      const merged = path.join(dir, "merged.mp4");
      await joinSegments(dir, asset.parts.length, merged, signal);
      await rename(merged, target);
      return;
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
  await pipeline(
    (await open(asset, undefined, signal)).stream,
    createWriteStream(target),
    { signal },
  );
}

// Coalesce simultaneous browser range requests on a cache miss.
const restores = new Map<string, Promise<void>>();
async function cached(asset: Asset) {
  const owner = asset.id.split("/")[1];
  if (!/^[0-9a-f-]{36}$/.test(owner)) throw Error("Unexpected project");
  const dir = path.join(data, owner);
  const file = path.join(
    dir,
    createHash("sha256").update(asset.id).digest("hex") + ".mp4",
  );
  if (await stat(file).catch(() => null)) return file;
  let pending = restores.get(file);
  if (!pending) {
    pending = (async () => {
      await mkdir(dir, { recursive: true });
      await load(asset, file, AbortSignal.timeout(600000));
      setTimeout(
        () => void rm(file, { force: true }).catch(() => {}),
        300000,
      ).unref();
    })().finally(() => restores.delete(file));
    restores.set(file, pending);
  }
  await pending;
  return file;
}

export async function serve(
  asset: Asset,
  req: Request,
  res: Response,
  name?: string,
) {
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  res.locals.stage = "cloudinary";
  if (asset.parts) {
    const file = await cached(asset);
    if (name) res.attachment(name);
    if (!res.destroyed) res.sendFile(file, { dotfiles: "allow" });
    return;
  }
  const result = await open(asset, req.headers.range, controller.signal);

  res.status(result.status);

  if (name) res.attachment(name);

  for (const header of [
    "content-type",
    "content-length",
    "content-range",
    "accept-ranges",
  ]) {
    const value = result.headers.get(header);
    if (value) res.set(header, value);
  }

  await pipeline(result.stream, res);
}

export async function clip(asset: Asset, signal?: AbortSignal) {
  if (asset.parts) return createReadStream(await cached(asset), { signal });
  return (await open(asset, undefined, signal)).stream;
}
