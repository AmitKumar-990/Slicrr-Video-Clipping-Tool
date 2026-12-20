import {readFile,writeFile} from "node:fs/promises";
import {renderToString} from "react-dom/server";
import {StaticRouter} from "react-router-dom";
import {QueryClient,QueryClientProvider} from "@tanstack/react-query";

const dir = "frontend/dist/";
const {SLICRR_SITE_URL, RENDER_EXTERNAL_URL,CF_PAGES} = process.env;
const origin = new URL(SLICRR_SITE_URL || (CF_PAGES && "https://slicrr.pages.dev") || RENDER_EXTERNAL_URL || "https://slicrr.onrender.com").origin;
if (!/^https:\/\/[a-z0-9.-]+$/.test(origin)) throw Error("Use a public HTTPS origin");
const shell = await readFile(dir+"index.html","utf8");
Object.assign(globalThis, {SLICRR_BYTES: CF_PAGES ? 99000000 :
  process.env.MEDIA_STORAGE === "cloudinary" ? Number(process.env.CLOUDINARY_MAX_MB || 100)*1000000 : 2*1024**3});
const {default:App} = await import("../frontend/src/App");
const html = renderToString(
  <QueryClientProvider client={new QueryClient()}>
    <StaticRouter location="/"><App/></StaticRouter>
  </QueryClientProvider>
);
const files:Record<string,string> = {
  "index.html":shell.replace("</head>",`<link rel="canonical" href="${origin}/"/><meta property="og:url" content="${origin}/"/><meta property="og:image" content="${origin}/alpine.jpg"/></head>`)
    .replace('<div id="root"></div>',()=>'<div id="root">'+html+'</div>'),
  "app.html":shell.replace("</head>",'<meta name="robots" content="noindex"/></head>'),
  "robots.txt":`User-agent: *\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`,
  "sitemap.xml":`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${origin}/</loc></url></urlset>`
};
if (CF_PAGES) {
  files["_routes.json"]=JSON.stringify({version:1,include:["/api/*"],exclude:[]});
  files["_redirects"]=["account","upload","samples","projects","help","editor/*"].map(route=>"/"+route+" /app 200").join("\n")+"\n";
  files["_headers"]="/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: SAMEORIGIN\n";
}
await Promise.all(Object.entries(files).map(([file,data])=>writeFile(dir+file,data)));
