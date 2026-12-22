import axios from "axios";
import { limits, type Job } from "../../packages/shared";
export async function upload(
  file: File,
  signal: AbortSignal,
  progress: (n: number) => void,
) {
  if (file.size <= 99_000_000) {
    const form = new FormData();
    form.append("video", file);
    return axios.post<Job>("/api/videos", form, {
      signal,
      onUploadProgress: (e) => progress(Math.round((e.progress || 0) * 100)),
    });
  }
  const {
    data: { id },
  } = await axios.post(
    "/api/uploads",
    { name: file.name, size: file.size },
    { signal },
  );
  const url = "/api/uploads/" + id;
  try {
    for (let pos = 0; pos < file.size; pos += limits.chunk) {
      const part = file.slice(pos, pos + limits.chunk);
      for (let attempt = 0; ; attempt++) {
        try {
          await axios.put(url + "/" + pos, part, {
            signal,
            headers: { "Content-Type": "application/octet-stream" },
            onUploadProgress: (e) =>
              progress(Math.floor(((pos + e.loaded) * 100) / file.size)),
          });
          break;
        } catch (e) {
          if (
            signal.aborted ||
            attempt >= 2 ||
            !axios.isAxiosError(e) ||
            (e.response && e.response.status < 500)
          )
            throw e;
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
    }
    let missed = 0;
    for (;;) {
      signal.throwIfAborted();
      const { data } = await axios
        .get(url, { signal, timeout: 15000 })
        .catch((e) => {
          if (
            signal.aborted ||
            ++missed > 3 ||
            (e.response && e.response.status < 500)
          )
            throw e;
          return { data: null };
        });
      if (!data) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        continue;
      }
      missed = 0;
      if (data.state === "ready")
        return axios.get<Job>("/api/jobs/" + id, { signal });
      if (data.state === "failed")
        throw Error(
          "Video preparation failed. Check the format and 60-minute limit, then retry.",
        );
      await new Promise((resolve) => setTimeout(resolve, 3000));
    }
  } catch (e) {
    void axios.delete(url).catch(() => {});
    throw e;
  }
}
