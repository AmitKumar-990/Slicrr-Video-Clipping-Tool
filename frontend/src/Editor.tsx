import {ProjectActions} from "./ProjectActions";
import WaitNote from "./WaitNote"
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  Scissors,
  Download,
  SlidersHorizontal,
  Video,
  ArrowLeft,
} from "lucide-react";
import { limits, segments, type Job } from "../../packages/shared";
const stamp = (s: number) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
export default function Editor() {
  const { id } = useParams(),
    url = "/api/jobs/" + id;
  const preset=useLocation().state?.preset;
  const qc = useQueryClient();
  const { data: j, isError } = useQuery({
    queryKey: ["job", id],
    staleTime: 1500,
    queryFn: async () => (await axios.get<Job>(url)).data,
    retry: (count, e) => count < 2 && axios.isAxiosError(e) && (e.response?.status ?? 500) >= 500,
    retryDelay: 3000,
    refetchInterval: (q) =>
      ["queued", "processing"].includes(q.state.data?.state || "")
        ? 4000
        : false,
  });
  const [seconds, setSeconds] = useState("60"),
    [preview, setPreview] = useState<number | null>(null),
    [selected, setSelected] = useState<number[]>([]),
    [err, setErr] = useState(""),
    [sending, setSending] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (j) setSeconds(String(j.state==="ready" && Number.isInteger(preset) && preset>=limits.minClip && preset<=300 ? preset : j.seconds));
  }, [j?.seconds, j?.id, preset, j?.state]);
  if (!j)
    return (
      <p role="status">
        {isError
          ? "This project could not be opened in this workspace."
          : "Opening project…"}
      </p>
    );
  const value = Number(seconds),
    valid = Number.isInteger(value) && value >= limits.minClip && value <= 300,
    parts = segments(j.video.duration, valid ? value : 60),
    busy = ["queued", "processing"].includes(j.state);
  async function action(op: string) {
    setSending(true);
    setErr("");
    try {
      const r = await axios.post(url + "/" + op, { seconds: value });
      qc.setQueryData(["job", id], r.data);
      void qc.invalidateQueries({ queryKey: ["projects"] });
      setSelected([]);
      setPreview(null);
    } catch (e) {
      void qc.invalidateQueries({queryKey:["job", id]});
      setErr(axios.isAxiosError(e) && (e.response?.status ?? 500) >= 500
        ? "Server interrupted. Check the project status before trying again."
        : "Action unsuccessful. Refresh the project and try again.");
    } finally {
      setSending(false);
    }
  }
  return (
    <>
      <Link className="back" to="/projects">
        <ArrowLeft size={15} />
        My projects
      </Link>
      {isError && <p role="alert">Could not refresh this project. Showing the last known status.</p>}
      <h1 className="pagetitle">{j.video.name}</h1>
      <p className="subtitle">
        {j.video.width} × {j.video.height} · {stamp(j.video.duration)} ·{" "}
        {j.video.codec.toUpperCase()} · {(j.video.size / 1048576).toFixed(1)} MB
      </p>
      <ProjectActions job={j} editor/>
      <div className="editorgrid">
        <section className="card source">
          <h2>
            <Video />
            {preview === null ? "Source preview" : "Clip " + (preview + 1)}
          </h2>
          <video
            ref={video}
            controls
            playsInline
            src={
              preview === null
                ? url + "/source"
                : url + "/clips/" + preview + ".mp4"
            }
          />
          {preview !== null && (
            <button className="secondary" onClick={() => setPreview(null)}>
              Back to source
            </button>
          )}
          <h4>Split timeline</h4>
          <div className="timeline">
            {parts.map((p, i) => (
              <button
                key={i}
                title={"Seek to " + stamp(p.start)}
                aria-label={"Seek to " + stamp(p.start)}
                style={{ flex: p.length }}
                onClick={() => {
                  setPreview(null);
                  const v = video.current;
                  if (v) {
                    if (preview !== null)
                      v.addEventListener(
                        "loadedmetadata",
                        () => {
                          v.currentTime = p.start;
                        },
                        { once: true },
                      );
                    else v.currentTime = p.start;
                  }
                }}
              />
            ))}
          </div>
          <div className="timelabel">
            <span>0:00</span>
            <span>{stamp(j.video.duration)}</span>
          </div>
        </section>
        <section className="card settings">
          <h2>
            <SlidersHorizontal />
            Split settings
          </h2>
          <label>
            Clip duration{" "}
            <span>
              <input
                type="number"
                value={seconds}
                min={limits.minClip}
                max={300}
                disabled={busy}
                onChange={(e) => setSeconds(e.target.value)}
              />{" "}
              sec
            </span>
          </label>
          <input
            type="range"
            aria-label="Clip duration in seconds"
            min={limits.minClip}
            max={300}
            value={value}
            disabled={busy}
            onChange={(e) => setSeconds(e.target.value)}
          />
          <div className="presets">
            {[30, 60, 90, 120, 180, 300].map((s) => (
              <button
                disabled={busy}
                className={s === value ? "selected" : ""}
                onClick={() => setSeconds(String(s))}
                key={s}
              >
                {s}s
              </button>
            ))}
          </div>
          <p>
            {valid
              ? parts.length +
                (parts.length===1?" clip · Final clip ":" clips · Final clip ") +
                stamp(parts.at(-1)!.length)
              : "Choose 30 to 300 seconds."}
          </p>
          {Math.max(j.video.width,j.video.height)>1920 || Math.min(j.video.width,j.video.height)>1080 ?
            <p>Re-encoded clips are limited to 1080p. Compatible single clips keep their original resolution.</p> : null}
          <div className="split-action">
          <button
            className="primary"
            disabled={sending || (!busy && !valid)}
            onClick={() => action(busy ? "cancel" : "start")}
          >
            <Scissors size={15} />
            {busy
              ? "Cancel split"
              : j.state === "failed"
                ? "Retry split"
                : "Split video"}
          </button>
          {busy && <p>Processing may take longer because we’re using free services until we have more funding. 🥲</p>}
          </div>
          <p role="status">
            {busy
              ? j.state + " · " + j.progress + "%"
              : j.state === "failed"
                ? j.error
                : j.state === "cancelled"
                  ? "Split cancelled."
                  : ""}
          </p>
          {busy && <>
    <progress max="100" value={j.progress} />
    <WaitNote
      key={j.id}
      phase={j.state === "queued" ? "queue" : "split"}
    />
  </>}{" "}
          {err && <p role="alert">{err}</p>}
        </section>
      </div>
      {j.state === "complete" && (
        <section className="card results">
          <div className="sectionTitle">
            <h2>Generated clips ({j.clips})</h2>
            <a
              className="primary"
              href={
                url +
                "/zip" +
                (selected.length ? "?clips=" + selected.join(",") : "")
              }
            >
              <Download size={15} />
              Download {selected.length ? "selected" : "all"}
            </a>
          </div>
          <div className="samplegrid">
            {Array.from({ length: j.clips }, (_, i) => (
              <article className="sample" key={i}>
                <button
                  className="clipPreview"
                  onClick={() => {
                    setPreview(i);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  aria-label={"Preview clip " + (i + 1)}
                >
                  <img src={url + "/clips/" + i + ".jpg"} alt="" />
                </button>
                <div className="sampletext">
                  <label>
                    <input
                      type="checkbox"
                      checked={selected.includes(i)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, i]
                            : selected.filter((n) => n !== i),
                        )
                      }
                    />{" "}
                    Clip {i + 1}
                  </label>
                  <a
                    aria-label={"Download clip " + (i + 1)}
                    href={url + "/clips/" + i + ".mp4?download=1"}
                  >
                    <Download size={17} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
