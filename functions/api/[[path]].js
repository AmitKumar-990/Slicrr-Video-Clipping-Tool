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
    const response = await fetch(target, {
      method: request.method, headers, body: request.body,
      redirect: "manual", cache: "no-store",
    });
    if (response.headers.get("content-type")?.includes("text/html") && response.ok)
      return unavailable();
    return response;
  } catch {
    return unavailable();
  }
}
function unavailable() {
  return Response.json({ error: "Server is waking up. Please try again shortly." },
    {status:503, headers:{"Retry-After":"5","Cache-Control":"no-store"}});
}
