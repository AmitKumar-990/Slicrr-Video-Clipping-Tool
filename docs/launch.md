# Slicrr free beta

## Render first

Keep the current Neon and Cloudinary settings. Stop the local worker before testing so it cannot claim the same queue. Use a separate Neon branch for development. After merging, confirm the Blueprint sync applied both build and start commands from render.yaml. Migrations now run at build time using the service database. Changes must remain backwards compatible while the previous release is online. If the build fails, keep the previous release running.

Check /api/health and /api/me, run an 11-second portrait sample and then a longer split. Use Render Events and Memory at the time of a 502 to check for a restart or an out-of-memory event. A slow startup and a failed encoding require different fixes. Free instances can still sleep after 15 minutes idle. Readiness checks run only on demand. Never blindly retry a failed upload or split.

Compatible single H.264/YUV420p MP4-family videos with AAC or no audio can be remuxed without encoding. Other exports use one encoder thread and fit within 1920x1080 or 1080x1920. The input must still be decoded, so high-resolution footage can exceed free memory. Existing records without copySafe take the encoding path. Check the Clip exported log field mode.

## Cloudflare Pages

1. Connect the repository to Workers & Pages → Pages → Git. Use main, root directory at repository root, build command `npm run build`, output `frontend/dist`, Node 24. Use the free plan. The first build gives you the actual project URL. The API accepts only https://slicrr.pages.dev by default. Pages Functions must be enabled. Do not use static drag-and-drop.
2. For a different Pages URL, set SLICRR_SITE_URL to that exact HTTPS origin (no trailing slash) in the Pages production environment for build and functions. Set NODE_VERSION to 24. Redeploy. Do not add database, Google or media secrets to Pages. Verify /api/health and view source on the homepage. The canonical link and sitemap must use the Pages host. Preview hosts cannot call the production proxy.
3. In Google Auth Platform add that origin as an authorized JavaScript origin and append /api/auth/callback/google for the authorized redirect URI. Keep the old entries for rollback.
4. The Render Blueprint sets SLICRR_SITE_URL to https://slicrr.pages.dev. For a different host, update render.yaml after registering its Google callback, then sync the Blueprint. Render now redirects frontend traffic to Pages. The /api/* function streams requests and responses to the fixed Render service, keeping authentication first-party. Test login, a sample, a real upload, seeking and ZIP download. Cloudflare traffic can increase the number of requests sharing Render's proxy IP. Monitor 429s. Cloudflare has request and time limits, so this is for light use.
5. Existing browser cookies do not transfer between hosts. For older guest projects, open https://slicrr.onrender.com/projects in the original browser while its guest cookie is still valid. Users must sign in again. If needed, set SLICRR_SITE_URL to https://slicrr.onrender.com in render.yaml and sync the Blueprint to return to the original site.
6. Verify the Pages URL in Search Console and submit /sitemap.xml. Check index coverage. Search ranking cannot be guaranteed.

The public homepage is pre-rendered, independent of Render startup. Private app routes use a noindex shell. Uploads above 99 MB use 8 MB parts. The server accepts up to 500 MB and 60 minutes. Use a single API instance because active upload sessions live in memory.
