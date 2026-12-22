import axios from "axios";

let readyUntil = 0;
let warmup: Promise<void> | undefined;
export function warmServer() {
  if (!warmup && Date.now() >= readyUntil)
    warmup = check(undefined, true)
      .catch(() => {})
      .finally(() => {
        warmup = undefined;
      });
}
export async function waitForServer(signal?: AbortSignal) {
  if (warmup) await warmup;
  signal?.throwIfAborted();
  if (Date.now() >= readyUntil) await check(signal);
}

// Only retry readiness checks. Replaying a POST can duplicate an upload or split.
async function check(signal?: AbortSignal, preflight = false) {
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    signal?.throwIfAborted();
    try {
      const { data } = await axios.get("/api/health", {
        timeout: 12000,
        signal,
      });
      if (data?.ok === true) {
        readyUntil = Date.now() + 20000;
        return;
      }
    } catch (e) {
      if (axios.isCancel(e)) throw e;
      if (axios.isAxiosError(e) && e.response && e.response.status < 500) break;
    }
    if (preflight) return;
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  throw new Error("Server unavailable");
}
