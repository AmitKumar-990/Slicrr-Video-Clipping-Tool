import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import axios from "axios";
import type { Job } from "../../packages/shared";

export function ProjectActions({
  job,
  editor = false,
}: {
  job: Job;
  editor?: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const [now, setNow] = useState(Date.now);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const cache = useQueryClient();
  const until = job.expiresAt;
  const busy = job.state === "queued" || job.state === "processing";
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, [until]);
  const remaining = until ? Math.ceil((until - now) / 60000) : 0;
  const countdown =
    remaining <= 0
      ? "Expired"
      : remaining >= 1440
        ? Math.floor(remaining / 1440) +
          "d " +
          Math.floor((remaining % 1440) / 60) +
          "h left"
        : Math.floor(remaining / 60) + "h " + (remaining % 60) + "m left";
  async function remove() {
    if (pending) return;
    setPending(true);
    try {
      const response = await axios.delete("/api/jobs/" + job.id, {
        data: { confirm: true },
      });
      if (response.status !== 202) throw Error();
      modal.current?.close();
      if (editor) navigate("/projects", { replace: true });
      cache.setQueryData<Job[]>(["projects"], (old) =>
        old?.filter((j) => j.id !== job.id),
      );
      cache.removeQueries({ queryKey: ["job", job.id], exact: true });
      void cache.invalidateQueries({ queryKey: ["projects"] });
    } catch (e) {
      setError(
        axios.isAxiosError(e) && e.response?.status === 409
          ? "Cancel the split or wait for it to finish first."
          : "Could not confirm deletion. Refresh My projects before trying again.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="project-actions">
      {until ? (
        <time dateTime={new Date(until).toISOString()}>
          {countdown} · {remaining > 0 ? "Expires " : ""}
          {new Date(until).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </time>
      ) : (
        <span>No automatic expiry</span>
      )}
      <button
        className="remove-project"
        disabled={busy}
        aria-label={"Delete " + job.video.name}
        onClick={() => {
          setError("");
          modal.current?.showModal();
        }}
      >
        <Trash2 size={15} />
        {busy ? "Split active" : "Delete"}
      </button>
      <dialog
        ref={modal}
        aria-label="Delete project"
        onCancel={(e) => {
          if (pending) e.preventDefault();
        }}
      >
        <h2>Delete this project?</h2>
        <p>{job.video.name}</p>
        <p>
          This permanently removes the original, all clips and thumbnails from
          your workspace. Download anything you need first.
        </p>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div>
          <button
            className="secondary"
            autoFocus
            disabled={pending}
            onClick={() => modal.current?.close()}
          >
            Keep project
          </button>
          <button className="primary" disabled={pending} onClick={remove}>
            {pending ? "Deleting…" : "Delete permanently"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
