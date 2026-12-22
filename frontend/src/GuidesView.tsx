import { useState, type ReactNode } from "react";
import {
  ArrowUpRight,
  Film,
  MessagesSquare,
  MonitorPlay,
  Scissors,
  Timer,
} from "lucide-react";
import { faq, guides } from "./guides";
import { segments,limits } from "../../packages/shared";

const time = (s: number) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const icons = [Scissors, Film, MessagesSquare, MonitorPlay, Timer, Film, MonitorPlay];

export function GuideLinks({ exclude = "" }) {
  return (
    <section className="guide-links">
      <h2>
        {exclude ? "More ways to split a video" : "Video splitting guides"}
      </h2>
      <div>
        {guides.map((g, i) => {
          const Icon = icons[i];
          return (
            g.slug !== exclude && (
              <a className="card" href={"/" + g.slug} key={g.slug}>
                <Icon size={19} />
                <b>{g.label}</b>
                <ArrowUpRight size={16} />
              </a>
            )
          );
        })}
      </div>
    </section>
  );
}

export function Questions() {
  return (
    <section className="card questions">
      <h2>Frequently asked questions</h2>
      {faq.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}

export function GuidePage({
  guide,
  upload,
}: {
  guide: (typeof guides)[number];
  upload: (seconds: number) => ReactNode;
}) {
  const [seconds, set] = useState(guide.seconds);
  const parts = segments(guide.length, seconds);
  return (
    <>
      <a href="/" className="back">
        ← Slicrr studio
      </a>
      <h1 className="pagetitle">{guide.title}</h1>
      <p className="guide-intro">{guide.intro}</p>
      <div className="workgrid">
        <section className="card planner">
          <h2>
            <Timer />
            Clip planner
          </h2>
          <p>
            {guide.example} · {time(guide.length)} example
          </p>
          <label>
            Clip length <strong>{seconds} seconds</strong>
            <input
              aria-label="Example clip length in seconds"
              type="range"
              min={limits.minClip}
              max="300"
              value={seconds}
              onChange={(e) => set(Number(e.target.value))}
            />
          </label>
          <div className="plan-strip" aria-hidden="true">
            {parts.map((p) => (
              <i key={p.start} style={{ flex: p.length }} />
            ))}
          </div>
          <div className="plan-parts">
            {parts.map((p) => (
              <span key={p.start}>
                {time(p.start)} – {time(p.start + p.length)}
              </span>
            ))}
          </div>
          <p aria-live="polite">
            {parts.length} {parts.length === 1 ? "clip" : "clips"} · Final clip{" "}
            {time(parts[parts.length - 1].length)}
          </p>
          <p>
            Your upload opens with this clip length. You can adjust it in the
            editor.
          </p>
        </section>
        {upload(seconds)}
      </div>
      <section className="card guide-notes">
        <h2>{guide.heading}</h2>
        <div>
          {guide.tips.map(([title, body], i) => (
            <section key={title}>
              <h3>
                <span>0{i + 1}</span>
                {title}
              </h3>
              <p>{body}</p>
            </section>
          ))}
        </div>
      </section>
      <GuideLinks exclude={guide.slug} />
    </>
  );
}
