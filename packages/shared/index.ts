export const limits = {
  bytes: 500_000_000,
  chunk: 8_000_000,
  seconds: 3600,
  minClip: 30,
  maxClip: 300,
};
export type Video = {
  name: string;
  duration: number;
  width: number;
  height: number;
  size: number;
  codec: string;
  copySafe?: boolean;
  format: string;
};

export type Asset = {
  id: string;
  kind: "image" | "video";
  format: string;
  version: number;
  bytes?: number;
  parts?: {id:string;version:number;bytes:number}[];
};

export type Job = {
  cloud?: {
    source: Asset;
    files: Record<string, Asset>;
  };

  id: string;
  owner: string;
  video: Video;
  created: number;
  expiresAt?: number;
  seconds: number;
  state:
    "ready" | "queued" | "processing" | "complete" | "failed" | "cancelled" | "deleting";
  progress: number;
  clips: number;
  error?: string;
};
export const samples = [
  { key: "alpine", name: "Alpine escape", category: "Landscape" },
  { key: "coast", name: "Ocean in motion", category: "Seascape" },
  { key: "forest", name: "Into the forest", category: "Nature" },
] as const;
export function segments(duration: number, seconds: number) {
  return Array.from({ length: Math.ceil(duration / seconds) }, (_, i) => ({
    start: i * seconds,
    length: Math.min(seconds, duration - i * seconds),
  }));
}
