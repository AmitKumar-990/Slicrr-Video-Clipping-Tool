// Keep cookies, OAuth redirects and byte ranges on one public origin.
// Never follow redirects with the user's cookies or buffer media here.
export async function onRequest({request, env}) {
  const url = new URL(request.url);
  const production = env.SLICRR_SITE_URL || "https://slicrr.pages.dev";
  if (url.origin !== new URL(production).origin)
    return new Response("API disabled on preview deployments", {status:403});
  const target = new URL("https://slicrr.onrender.com");
  target.pathname = url.pathname;
  target.search = url.search;
  const headers = new Headers(request.headers);
  for (const name of ["host","forwarded","x-forwarded-host","x-forwarded-for","x-real-ip"])
    headers.delete(name);
  try {
    const send = () => fetch(target, {
      method: request.method, headers, body: request.body,
      redirect: "manual", cache: "no-store",
    });
    let response = await send();
    const safeRead = request.method === "GET" &&
      /^\/api\/(?:health|me|jobs(?:\/[a-f0-9-]{36})?)$/.test(url.pathname);
    if (safeRead && [502,504].includes(response.status) && !response.headers.has("retry-after")) {
      console.warn("Render read interrupted", response.status, response.headers.get("rndr-id"));
      await response.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 1500));
      if (request.signal.aborted) return unavailable();
      response = await send();
    }
    if (response.headers.get("content-type")?.includes("text/html") &&
        (response.ok || response.status >= 500)) {
      console.warn("Unexpected Render HTML", response.status, response.headers.get("rndr-id"));
      await response.body?.cancel();
      return unavailable();
    }
    return response;
  } catch {
    return unavailable();
  }
}
function unavailable() {
  return Response.json({ error: "Server is waking up. Please try again shortly." },
    {status:503, headers:{"Retry-After":"5","Cache-Control":"no-store"}});
}
