import { useEffect, useState } from "react";
import { pageInfo } from "./guides";
declare const SLICRR_GA_ID: string;
const id = typeof SLICRR_GA_ID === "string" ? SLICRR_GA_ID : "";
const key = "slicrr-analytics";
export function Analytics({ path }: { path: string }) {
  const [choice, setChoice] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    function read() {
      let saved = null;
      try {
        saved = localStorage.getItem(key);
      } catch {
        saved = "no";
      }
      setChoice(saved);
      setOpen(saved === null);
    }
    read();
    const sync = (e: StorageEvent) => {
      if (e.key === key || !e.key) read();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  if (!/^G-[A-Z0-9]+$/.test(id) || typeof window === "undefined") return null;
  const info = pageInfo(path, window.location.origin);
  if (!info) return null;
  function save(value: string) {
    setOpen(false);
    setChoice(value);
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Session choice only */
    }
    if (value === "no") {
      for (const name of ["_ga", "_ga_" + id.slice(2)])
        document.cookie = name + "=; Max-Age=0; Path=/; SameSite=Lax";
    }
  }
  // Unmount the tag on private routes, isolating it from SPA history events.
  const hit = JSON.stringify({
    page_location: info.url,
    page_title: info.title,
    page_referrer: "",
  }).replaceAll("<", "\\u003c");
  return (
    <>
      <button onClick={() => setOpen(true)}>Analytics settings</button>
      {open && (
        <section className="card consent" aria-label="Analytics choice">
          <p>
            Allow Google Analytics cookies to measure visits to public pages?
            The studio works either way.
          </p>
          <button className="secondary" onClick={() => save("no")}>
            Decline
          </button>
          <button className="primary" onClick={() => save("yes")}>
            Allow analytics
          </button>
        </section>
      )}
      {choice === "yes" && (
        <iframe
          hidden
          key={path}
          referrerPolicy="no-referrer"
          title="Public page analytics"
          srcDoc={`<!doctype html><meta name="referrer" content="no-referrer">
 <script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
 <script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}
 gtag('js',new Date());gtag('config','${id}',{cookie_domain:'none',send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false});
 gtag('event','page_view',${hit});</script>`}
        />
      )}
    </>
  );
}
