import {afterEach,expect,it,vi} from "vitest";
import {onRequest} from "../../functions/api/[[path]].js";
const env = {SLICRR_SITE_URL:"https://example.pages.dev"};
afterEach(()=>vi.unstubAllGlobals());
it("preserves media ranges, guest sessions and upstream status without following redirects",async()=>{
  const proxied = new Response("part",{status:206, headers:{"Content-Range":"bytes 0-3/8"}});
  const fetch = vi.fn().mockResolvedValue(proxied);
  vi.stubGlobal("fetch",fetch);
  const request = new Request(env.SLICRR_SITE_URL+"/api/jobs/test/source?t=10",
    {headers:{cookie:"guest=demo",range:"bytes=0-3"}});
  const result=await onRequest({request,env});
  expect(result).toBe(proxied);
  const [url,init]=fetch.mock.calls[0];
  expect(String(url)).toBe("https://slicrr.onrender.com/api/jobs/test/source?t=10");
  expect(init.redirect).toBe("manual");
  expect(init.headers.get("range")).toBe("bytes=0-3");
  expect(init.headers.get("cookie")).toBe("guest=demo");
});
it("rejects preview hosts and handles a Render interstitial without replaying a POST",async()=>{
  const fetch = vi.fn().mockResolvedValue(new Response("wake",{headers:{"Content-Type":"text/html"}}));
  vi.stubGlobal("fetch",fetch);
  expect((await onRequest({request:new Request("https://preview.example.pages.dev/api/me"),env})).status).toBe(403);
  const request = new Request(env.SLICRR_SITE_URL+"/api/videos",{method:"POST",body:"data"});
  expect((await onRequest({request,env})).status).toBe(503);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][1].body).toBe(request.body);
});
it("enables the deployed Pages origin by default while rejecting previews",async()=>{
  const fetch=vi.fn().mockResolvedValue(Response.json({ok:true}));
  vi.stubGlobal("fetch",fetch);
  for(const host of ["preview.slicrr.pages.dev","other.pages.dev","slicrr.pages.dev"]){
    const request=new Request("https://"+host+"/api/health");
    expect((await onRequest({request,env:{}})).status).toBe(host==="slicrr.pages.dev"?200:403);
  }
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("retries a gateway error once for job reads and never repeats a split",async()=>{
  const fetch=vi.fn().mockResolvedValueOnce(new Response(null,{status:502}))
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(new Response("bad gateway",{status:502,headers:{"content-type":"text/html"}}));
  vi.stubGlobal("fetch",fetch);
  vi.useFakeTimers();
  try {
    const read=onRequest({request:new Request(env.SLICRR_SITE_URL+"/api/jobs"),env});
    await vi.advanceTimersByTimeAsync(1500);
    expect((await read).status).toBe(200);
    const request=new Request(env.SLICRR_SITE_URL+"/api/jobs/demo/start",{method:"POST"});
    expect((await onRequest({request,env})).status).toBe(503);
    expect(fetch).toHaveBeenCalledTimes(3);
  } finally { vi.useRealTimers(); }
});
