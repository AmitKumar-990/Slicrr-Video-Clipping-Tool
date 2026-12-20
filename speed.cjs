/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS updater */
const fs = require("fs")
const changes = {}

function edit(file, pattern, value) {
  const s = changes[file] ?? fs.readFileSync(file, "utf8")

  if (!pattern.test(s)) {
    throw Error("Unexpected code in " + file)
  }

  changes[file] = s.replace(pattern, value)
}

const ui = "frontend/src/WaitNote.tsx"
const api = "backend/src/server.ts"
const worker = "backend/src/worker.ts"

// Update message timing

edit(
  ui,
  /  useEffect\(\(\) => \{[\s\S]*?\}, \[\]\)/,
  `
  const delay =
    phase === "upload" || phase === "prepare"
      ? 60000
      : 8000

  useEffect(() => {
    const timer = setInterval(() => {
      set(n => n + 1)
    }, delay)

    return () => clearInterval(timer)
  }, [delay])`
)

// Add temporary video caching

edit(
  api,
  /async function register\(res: Response, name: string\) \{/,
  `
const recent = new Map<string, NodeJS.Timeout>()

function expire(file: string) {
  clearTimeout(recent.get(file))
  recent.delete(file)

  void rm(file, { force: true })
    .catch(() => log.warn("Cache cleanup failed"))
}

$&
  const started = Date.now()`
)

// Keep recent source files for ten minutes

edit(
  api,
  /if \(j.cloud\) \{\s*await rm\(path.join\(jobDir\(id\), "source"\)[\s\S]*?Check staging files"\)\);\s*\}/,
  `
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
)`
)

// Reuse the original uploaded video

edit(
  worker,
  /await media.load\(j.cloud.source, source, signal.signal\);/,
  `
  try {
    const { link } = await import("node:fs/promises")

    await link(
      path.join(dir, "source"),
      source
    )

    log.info("Reused uploaded video")
  } catch {
    $&
  }`
)

// Upload clips and thumbnails concurrently

edit(
  worker,
  /for \(const ext of \["mp4", "jpg"\]\) \{([\s\S]*?)\n    \}/,
  `const results = await Promise.allSettled(
    ["mp4", "jpg"].map(async ext => {$1
    })
  )

  for (const r of results) {
    if (r.status === "rejected") throw r.reason
  }`
)

// Save updated files

for (const [file, s] of Object.entries(changes)) {
  fs.writeFileSync(file, s)
}

console.log("Slicrr speed update installed successfully!")