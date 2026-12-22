import {stat} from "node:fs/promises";
import {openParts,putParts,removeParts} from "./parts";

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
  kind: Asset["kind"],signal?:AbortSignal
): Promise<Asset> {
  if(kind==="video"){
   const {size}=await stat(file);
   if(signal || size>Math.min(99,maxMB)*1e6)return putParts(file,id,size,signal);
  }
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
    bytes: result.bytes,
    version: result.version
  };
}

export async function remove(assets: Asset[]) {
  let complete=true;
  for (const asset of assets) {
    if(asset.parts){
      if(asset.parts.some((p,i)=>p.id!==asset.id+"/part-"+i+".bin")||!await removeParts(asset.parts))complete=false;
      continue;
    }
    try {
      const reply=await sdk.uploader.destroy(asset.id, {
        type: "authenticated",
        resource_type: asset.kind,
        invalidate: true
      });
      if(!["ok","not found"].includes(reply.result)) complete=false;
    } catch {
      complete=false;
      console.warn("Check Cloudinary cleanup", asset.id);
    }
  }
  return complete;
}

async function open(
  asset: Asset,
  range?: string,
  signal?: AbortSignal
) {
  if(asset.parts)return openParts(asset,range,signal);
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
  const controller = new AbortController();
  res.once("close", () => controller.abort());
  res.locals.stage = "cloudinary";
  const result = await open(asset, req.headers.range, controller.signal);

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

export async function clip(asset: Asset, signal?: AbortSignal) {
  return (await open(asset, undefined, signal)).stream;
}
