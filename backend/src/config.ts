import "dotenv/config";
import path from "node:path";
import { mkdir } from "node:fs/promises";
import pino from "pino";
export const log = pino();
export const data = path.resolve(process.env.DATA_DIR || ".data");
export const dbUrl = process.env.DATABASE_URL;
export const local =
  process.env.LOCAL_PREVIEW === "1" &&
  process.env.NODE_ENV !== "production" &&
  !dbUrl;
export async function init() {
  if (!dbUrl && !local)
    throw Error(
      "Set DATABASE_URL or explicitly enable LOCAL_PREVIEW=1 for a single-worker development preview.",
    );
  await mkdir(data, { recursive: true });
}
