# Slicrr from local prototype to public beta

Slicrr splits an uploaded video into equal-length clips and keeps the shorter final piece. The editor supports previews, individual MP4 downloads and ZIP export. A 12 minute 31 second input split every 180 seconds should produce four 3 minute clips and a final 31 second clip. An 11 second input with a 50 second setting should produce one 11 second clip.

## What changed and why

| Stage | Code and infrastructure | Benefit and trade-off |
| --- | --- | --- |
| Local studio | React and Vite serve the workspace. Express accepts uploads, FFprobe inspects the media, and a Node worker runs FFmpeg. | A user can leave the editor and return to a project. PostgreSQL job leases let a worker reclaim interrupted jobs. |
| Public beta | Removed the production source download. The Render Blueprint runs the API and worker on one free service. Neon holds job and account data. Cloudinary stores authenticated media. | A Render restart can discard temporary files while saved projects remain available. The API and worker share memory and both can sleep. |
| Diagnostics | Added error stages and guards for interrupted streams in server.ts. | A Cloudinary 401 pointed to authentication. A local Neon ENOTFOUND pointed to DNS. Neither establishes what caused every 502. |
| Waiting experience | WaitNote.tsx rotates playful messages every 60 seconds during upload and preparation, and every 8 seconds during queueing and splitting. | The messages explain the wait without changing processing speed. |
| Transfers | server.ts caches up to two recent source files for ten minutes. worker.ts tries a hard link before downloading and uploads MP4 and JPG pairs concurrently. | A cache hit saves a full source download. The initial transfer to Cloudinary still takes time. |
| Encoding | export.ts copies compatible whole H.264 videos without re-encoding. Other cuts use limited threads and fit within 1920×1080 or 1080×1920. | Compatible short videos can preserve 4K. Real cuts can lose resolution and still require memory for decoding. |
| Startup and polling | render.yaml moves migrations into the build and starts compiled server code. Editor.tsx polls active jobs every four seconds instead of every 800 milliseconds. | 80% fewer scheduled status reads. The editor can take longer to show a new status. |
| Cloudflare Pages | The frontend loads at https://slicrr.pages.dev/. Pages Functions forward API requests to Render. The public address is also used for Google sign-in. | The homepage is available during backend cold starts. Uploads are capped at 99 MB on Pages. Old guest cookies stay on Render. Open https://slicrr.onrender.com/projects in the original browser to access them while valid. |
| Search | scripts/pages.tsx renders the homepage HTML and generates a canonical URL, robots.txt and a one-page sitemap. The Google verification tag is in frontend/index.html. | Google’s live inspection fetched the XML successfully. The Sitemaps report and homepage indexing status are separate checks. |
| Resource use | The worker releases temporary clip pairs after both uploads succeed and prevents overlapping lease renewals. Downloads stop upstream requests when clients disconnect. The proxy retries selected gateway failures once for read-only status calls. | Reduces temporary disk usage, redundant transfers and database pressure. Upload and split requests are never automatically replayed by the proxy. |

## Operating the beta

- After a 502, correlate the timestamp and Render request ID from Cloudflare logs with Render Events and memory metrics. A no-deploy response means there was no available deployment at that moment. It does not identify why. The Node memory value logged on slow requests excludes FFmpeg child processes.
- Run `npm.cmd run storage:report` from PowerShell with the intended DATABASE_URL configured. It only reads aggregate data. It groups jobs by creation age and state and counts missing asset sizes. It cannot measure orphaned assets, provider backups or bandwidth. Check Cloudinary for billable totals.
- Temporary cleanup leaves current original videos and published clips in cloud storage. There is no age-based deletion of saved projects. Decide retention and notify users before enabling destructive cleanup.
- Free service quotas and cold starts still apply. Test guest and signed-in uploads, clip downloads and ZIP export after changing storage or hosting settings.
