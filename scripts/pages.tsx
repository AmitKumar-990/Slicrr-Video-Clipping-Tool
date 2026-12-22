import {policies} from "../frontend/src/Policies";
import { guides, pageInfo } from "../frontend/src/guides";
import { readFile, writeFile } from "node:fs/promises";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const dir = "frontend/dist/";
const { SLICRR_SITE_URL, RENDER_EXTERNAL_URL, CF_PAGES } = process.env;
const origin = new URL(
  SLICRR_SITE_URL ||
    (CF_PAGES && "https://slicrr.pages.dev") ||
    RENDER_EXTERNAL_URL ||
    "https://slicrr.onrender.com",
).origin;
if (!/^https:\/\/[a-z0-9.-]+$/.test(origin))
  throw Error("Use a public HTTPS origin");
const shell = await readFile(dir + "index.html", "utf8");
Object.assign(globalThis, {
  SLICRR_CONTACT: process.env.VITE_SUPPORT_EMAIL || "",
  SLICRR_BYTES: CF_PAGES
    ? 99000000
    : process.env.MEDIA_STORAGE === "cloudinary"
      ? Number(process.env.CLOUDINARY_MAX_MB || 100) * 1000000
      : 2 * 1024 ** 3,
});
const { default: App } = await import("../frontend/src/App");
const pages = ["/", ...[...guides,...policies].map((g) => "/" + g.slug)];
function renderPage(path: string) {
  const info = pageInfo(path, origin)!;
  const html = renderToString(
    <QueryClientProvider client={new QueryClient()}>
      <StaticRouter location={path}>
        <App />
      </StaticRouter>
    </QueryClientProvider>,
  );
  const escape = (s: string) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;");
  const title = escape(info.title),
    description = escape(info.description);
  return shell
    .replace(/<title>.*?<\/title>/, "<title>" + title + "</title>")
    .replace(
      /<meta (?:name="description"|property="og:(?:title|description)") [^>]*>/g,
      "",
    )
    .replace(
      "</head>",
      `<meta name="description" content="${description}"/>
      <link rel="canonical" href="${info.url}"/>
      <meta property="og:title" content="${title}"/>
      <meta property="og:description" content="${description}"/>
      <meta property="og:url" content="${info.url}"/>
      <meta property="og:image" content="${origin}/alpine.jpg"/>
      <script data-slicrr type="application/ld+json">${JSON.stringify(info.schema).replaceAll("<", "\\u003c")}</script></head>`,
    )
    .replace(
      '<div id="root"></div>',
      () => '<div id="root">' + html + "</div>",
    );
}
const files: Record<string, string> = {
  ...Object.fromEntries(
    pages.map((path) => [
      path === "/" ? "index.html" : path.slice(1) + ".html",
      renderPage(path),
    ]),
  ),
  "app.html": shell.replace(
    "</head>",
    '<meta name="robots" content="noindex"/></head>',
  ),
  "robots.txt": `User-agent: *\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`,
  "sitemap.xml": `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((path) => `<url><loc>${origin}${path}</loc></url>`).join("")}</urlset>`,
};
if (CF_PAGES) {
  files["_routes.json"] = JSON.stringify({
    version: 1,
    include: ["/api/*"],
    exclude: [],
  });
  files["_redirects"] =
    ["account", "upload", "samples", "projects", "help", "editor/*"]
      .map((route) => "/" + route + " /app 200")
      .join("\n") + "\n";
  files["_headers"] =
    "/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n";
}
await Promise.all(
  Object.entries(files).map(([file, data]) => writeFile(dir + file, data)),
);
