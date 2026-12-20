import type { Video } from "../../packages/shared";
import { ffmpeg, probe, run } from "./media";

const input = ["-nostdin", "-y", "-v", "error", "-threads", "1",
  "-filter_threads", "1", "-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm"];
const tracks = ["-map", "0:V:0", "-map", "0:a:0?"];

// Only copy an entire compatible source. Arbitrary cuts need frame-accurate seeking.
export function canCopy(v: Video, start: number, length: number) {
  return start === 0 && length === v.duration && v.copySafe === true;
}

export async function exportClip(source: string, video: Video,
  part: {start: number; length: number}, target: string,
  signal: AbortSignal, progress: (data: string) => void) {
  if (canCopy(video, part.start, part.length)) {
    try {
      await run(ffmpeg, [...input, "-i", source, ...tracks, "-c", "copy",
        "-movflags", "+faststart", target], signal);
      const output = await probe(target, "clip.mp4");
      if (Math.abs(output.duration - part.length) < 0.15) return "copy";
    } catch {
      signal.throwIfAborted();
    }
  }
  // Limit long and short sides in either orientation. Never enlarge small inputs.
  const scale = "scale=w='min(iw,if(gte(iw,ih),1920,1080))':h='min(ih,if(gte(iw,ih),1080,1920))':force_original_aspect_ratio=decrease:force_divisible_by=2";
  await run(ffmpeg, [...input, "-progress", "pipe:1", "-ss", String(part.start),
    "-i", source, "-t", String(part.length), ...tracks, "-vf", scale,
    "-c:v", "libx264", "-threads", "1", "-preset", "superfast",
    "-x264-params", "rc-lookahead=0:ref=1", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-movflags", "+faststart", target], signal, progress);
  await probe(target, "clip.mp4");
  return "encode";
}

export async function thumbnail(clip: string, file: string, signal: AbortSignal) {
  await run(ffmpeg, [...input, "-i", clip, "-frames:v", "1", "-vf",
    "scale=400:400:force_original_aspect_ratio=decrease:force_divisible_by=2",
    "-threads", "1", file], signal);
}
