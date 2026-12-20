import axios from "axios";

// Only retry readiness checks. Replaying a POST can duplicate an upload or split.
export async function waitForServer(signal?: AbortSignal) {
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    signal?.throwIfAborted();
    try {
      const {data} = await axios.get("/api/health", {timeout: 12000, signal});
      if (data?.ok === true) return;
    } catch (e) {
      if (axios.isCancel(e)) throw e;
      if (axios.isAxiosError(e) && e.response && e.response.status < 500) break;
    }
    await new Promise(resolve => setTimeout(resolve, 3000));
  }
  throw new Error("Server unavailable");
}
