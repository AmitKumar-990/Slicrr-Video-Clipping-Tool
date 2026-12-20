import {expect, it} from "vitest";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {canCopy,exportClip,thumbnail} from "../src/export";
import {ffmpeg,probe,run} from "../src/media";
it("preserves a compatible short portrait video and transcodes a non-keyframe cut",async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),"slicrr-export-"));
  try {
    const src=path.join(dir,"in.mp4"), clip=path.join(dir,"out.mp4");
    const signal=new AbortController().signal;
    await run(ffmpeg,["-v","error","-f","lavfi","-i","color=purple:s=2160x3840:r=5:d=2","-f","lavfi","-i","sine=d=2","-c:v","libx264","-threads","1","-preset","ultrafast","-c:a","aac",src]);
    const video=await probe(src,"portrait.mp4");
    expect(canCopy(video,0,video.duration)).toBe(true);
    expect(canCopy(video,0,1)).toBe(false);
    expect(canCopy({...video,copySafe:false},0,video.duration)).toBe(false);
    expect(await exportClip(src,video,{start:0,length:video.duration},clip,signal,()=>{})).toBe("copy");
    expect((await probe(clip,"copy")).height).toBe(3840);
    await thumbnail(clip,path.join(dir,"out.jpg"),signal);
    expect(await exportClip(src,video,{start:0.4,length:1},clip,signal,()=>{})).toBe("encode");
    const cut=await probe(clip,"cut");
    expect([cut.width,cut.height]).toEqual([1080,1920]);
    expect(cut.duration).toBeCloseTo(1,1);
  } finally {await rm(dir,{recursive:true,force:true})}
},30000);
