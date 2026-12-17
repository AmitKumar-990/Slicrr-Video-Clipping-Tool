// Package only project sources and bundled samples. Runtime data stays private.
import archiver from "archiver";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const root = fileURLToPath(new URL("../", import.meta.url));
const release = path.join(root, "release");
await mkdir(release, { recursive: true });
const temporary = path.join(release, randomUUID() + ".tmp");
const archive = archiver("zip", { zlib: { level: 6 } });
archive.on("warning", (error) => archive.destroy(error));
try {
  const write = pipeline(archive, createWriteStream(temporary, { flags: "wx" }));
  const files = [
    ".env.example", ".github/workflows/check.yml", ".gitignore", ".prettierignore",
    "README.md", "package.json", "package-lock.json", "tsconfig.json", "eslint.config.js",
    "scripts/package-source.mjs", "backend/package.json", "backend/drizzle.config.ts",
    "frontend/package.json", "frontend/index.html", "frontend/vite.config.ts",
    "packages/shared/package.json", "docs/browser-smoke.py",
  ];
  for (const file of files) archive.file(path.join(root, file), { name: "slicrr/" + file });
  const patterns = [
    "backend/src/**/*.ts", "backend/tests/**/*.ts", "backend/migrations/*.sql",
    "backend/samples/*.mp4", "frontend/src/**/*.{ts,tsx,css}",
    "frontend/public/*.{jpg,svg}", "packages/shared/*.ts",
  ];
  for (const pattern of patterns) archive.glob(pattern, { cwd: root }, { prefix: "slicrr" });
  await Promise.all([write, archive.finalize()]);
  await rename(temporary, path.join(release, "slicrr-source.zip"));
  console.log("Packaged release/slicrr-source.zip");
} finally {
  await rm(temporary, { force: true });
}
