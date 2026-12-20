import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import { limits, type Video } from "../../packages/shared";
export function run(
  bin: string,
  args: string[],
  signal?: AbortSignal,
  onData?: (s: string) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, {
      signal,
      timeout: 1800000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    let out = "";
    p.stdout.on("data", (b) => {
      out = (out + b).slice(-500000);
      onData?.(String(b));
    });
    p.on("error", reject);
    p.on("close", (code) =>
      code === 0 ? resolve(out) : reject(Error("Media processing failed")),
    );
  });
}
export const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
export async function probe(source: string, name: string): Promise<Video> {
  const info = JSON.parse(
    await run(process.env.FFPROBE_PATH || "ffprobe", [
      "-v",
      "error",
      "-threads", "1",
      "-protocol_whitelist",
      "file",
      "-format_whitelist",
      "mov,matroska,webm",
      "-show_format",
      "-show_streams",
      "-of",
      "json",
      source,
    ]),
  );
  const v = info.streams.find(
    (s: { codec_type: string; disposition?: { attached_pic: number } }) =>
      s.codec_type === "video" && !s.disposition?.attached_pic,
  );
  const duration = Number(info.format.duration);
  if (
    !v?.width ||
    !Number.isFinite(duration) ||
    duration <= 0 ||
    duration > limits.seconds
  )
    throw Error("Unsupported video or duration exceeds 60 minutes");
  return {
    name,
    duration,
    width: v.width,
    height: v.height,
    size: (await stat(source)).size,
    copySafe: v.codec_name === "h264" && v.pix_fmt === "yuv420p" &&
      info.format.format_name.split(",").includes("mp4") &&
      info.streams.every((s: {codec_type: string; codec_name: string}) =>
        s.codec_type !== "audio" || s.codec_name === "aac"),
    codec: v.codec_name,
    format: info.format.format_name,
  };
}
