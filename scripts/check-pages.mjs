import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (name) => readFile("frontend/dist/" + name, "utf8");
const sitemap = await read("sitemap.xml");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
  (match) => new URL(match[1]),
);
assert.equal(urls.length, 10);
const home = await read("index.html");
const titles = new Set();
for (const url of urls) {
  const path = url.pathname;
  const html = path === "/" ? home : await read(path.slice(1) + ".html");
  const [head, body] = html.split("</head>");
  assert.ok(head.includes('rel="canonical" href="' + url.href + '"'));
  assert.ok(!head.includes("noindex"));
  assert.equal(head.match(/name="description"/g)?.length, 1);
  const data = JSON.parse(
    head.match(/type="application\/ld\+json">([^<]+)<\/script>/)[1],
  );
  assert.ok(data["@graph"].some((item) => item.url === url.href));
  assert.equal(body.match(/<h1\b/g)?.length, 1);
  assert.ok(home.includes('href="' + path + '"'));
  titles.add(head.match(/<title>(.+?)<\/title>/)[1]);
}
assert.equal(titles.size, urls.length);
assert.ok((await read("app.html")).includes('name="robots" content="noindex"'));
assert.ok(home.includes('name="google-site-verification"'));
console.log("Public HTML, metadata, links, sitemap and private shell passed");
