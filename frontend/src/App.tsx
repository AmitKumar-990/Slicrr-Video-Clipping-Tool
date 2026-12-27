import {upload} from "./upload";
import {Contribute} from "./Contribute";
import {Policy,policies} from "./Policies";
import {Analytics} from "./Analytics";
import {ProjectActions} from "./ProjectActions";
import {GuideLinks,GuidePage,Questions} from "./GuidesView";
import {guides, pageInfo} from "./guides";
import {warmServer,waitForServer} from "./ready";
import WaitNote from "./WaitNote"
import { useEffect, useRef, useState } from "react";
import {
  Routes,
  Route,
  Link,
  NavLink,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { useQuery,useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import {
  PanelsTopLeft,
  FolderClosed,
  Clapperboard,
  CircleHelp, Heart,
  PanelLeft,
  ChevronRight,
  Sun,
  Moon,
  Menu,
  X,
  ArrowUpRight,
  UploadCloud,
  FolderOpen,
  SlidersHorizontal,
  Scissors,
  Play,
  Pause,
  ArrowRight,
  Film,
  Clock3,
  MonitorPlay,
  LoaderCircle,
  Layers3,
} from "lucide-react";
import { limits, samples, type Job } from "../../packages/shared";
import Editor from "./Editor";
import metadata from "../../package.json";
const maxBytes=limits.bytes;
const uploadLimit="500 MB · 60 minutes";
const nav = [
  { name: "Studio overview", path: "/", icon: PanelsTopLeft },
  { name: "My projects", path: "/projects", icon: FolderClosed },
  { name: "Sample library", path: "/samples", icon: Clapperboard },
];
function Logo() {
  return (
    <Link className="brand" to="/">
      <img src="/mark.svg" alt="" />
      Slicrr<span>.</span>
    </Link>
  );
}
import Account,{useAccount} from "./Account"
function Sidebar({ close }: { close: () => void }) {
  return (
    <>
      <div className="sidebrand">
        <Logo />
        <button
          className="mobile icon"
          aria-label="Close navigation"
          onClick={close}
        >
          <X />
        </button>
      </div>
      <div className="navblock">
        <small>WORKSPACE</small>
        {nav.map(({ name, path, icon: Icon }) => (
          <NavLink end key={path} onClick={close} className="navitem" to={path}>
            <Icon size={18} />
            {name}
          </NavLink>
        ))}
      </div>
      <div className="navblock resources">
        <small>RESOURCES</small>
        <NavLink className="navitem" onClick={close} to="/help">
          <CircleHelp size={18} />
          Help & guide
        </NavLink>
        <NavLink className="navitem" onClick={close} to="/contribute"><Heart size={18}/>Contribute</NavLink>
      </div>
      <Identity/>
    </>
  );
}
export function UploadBox({preset}:{preset?:number} = {}) {
  const input = useRef<HTMLInputElement>(null),
    abort = useRef<AbortController | null>(null);
  const [drag, setDrag] = useState(false),
    [error, setError] = useState(""),
    [waking, setWaking] = useState(false),
    [progress, setProgress] = useState<number | null>(null);
  const navigate = useNavigate();
  const cache=useQueryClient();
  useEffect(() => () => abort.current?.abort(), []);
  async function submit(file?: File) {
    if (!file || abort.current) return;
    setError("");
    if (!/\.(mp4|mov|mkv)$/i.test(file.name) || file.size > maxBytes) {
      setError("Choose an MP4, MOV, or MKV up to " + uploadLimit + ".");
      return;
    }

    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    setWaking(true);
    try {
      await waitForServer(controller.signal);
      controller.signal.throwIfAborted();
      setWaking(false);
      const { data } = await upload(file,controller.signal,setProgress);
      cache.setQueryData(["job",data.id],data);
      void cache.invalidateQueries({queryKey:["projects"]});
      navigate("/editor/" + data.id, {state:{preset}});
    } catch (e) {
      if (!controller.signal.aborted && !axios.isCancel(e))
        setError(
          axios.isAxiosError(e)
            ? e.response?.data?.error ||
                "Upload interrupted. Choose the file to retry."
            : e instanceof Error && e.message.startsWith("Video preparation")?e.message:"The server is still starting. Please try again shortly.",
        );
    } finally {
      setWaking(false);
      setProgress(null);
      abort.current = null;
      if (input.current) input.current.value = "";
    }
  }
  return (
    <section className="card uploadcard" id="upload">
      <h2>
        <UploadCloud />
        New split
      </h2>
      <p>New projects expire after 24 hours for guests or 7 days for signed-in users. <a className="policy-link" href="/privacy">Privacy</a></p>
      <div
        className={"drop " + (drag ? "drag" : "")}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void submit(e.dataTransfer.files[0]);
        }}
      >
        <span className="uploadicon">
          <UploadCloud size={26} />
        </span>
        <h3>
          {progress === null
            ? "Drop your video here"
            : waking ? "Connecting to the video server…" : progress === 100
              ? "Preparing your video…"
              : "Uploading " + progress + "%"}
        </h3>
        {waking ? <span role="status">First visit after a break? This can take a minute.</span> : progress !== null ? (
    <WaitNote
      phase={progress < 100 ? "upload" : "prepare"}
    />
  ) : <span className="tiny">
          MP4, MOV, MKV <i>·</i> Up to {uploadLimit}
        </span>}
        {progress === null ? (
          <button className="primary" onClick={() => {warmServer();input.current?.click()}}>
            <FolderOpen size={15} />
            Browse files
          </button>
        ) : (
          <button className="secondary" onClick={() => abort.current?.abort()}>
            Cancel upload
          </button>
        )}
        <input
          type="file"
          hidden
          ref={input}
          accept=".mp4,.mov,.mkv"
          onChange={(e) => void submit(e.target.files?.[0])}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
const steps = [
  {
    icon: UploadCloud,
    title: "Upload your video",
    desc: "Choose a file or drop it into the studio.",
  },
  {
    icon: SlidersHorizontal,
    title: "Set your clip duration",
    desc: "Choose a length that fits your content.",
  },
  {
    icon: Scissors,
    title: "Split and export",
    desc: "Preview your clips and download them.",
  },
];
function GuideCard() {
  return (
    <section className="card guide">
      <h2>
        <Layers3 />
        How it works
      </h2>
      <p>From source video to finished clips.</p>
      <div className="steps">
        {steps.map(({ icon: Icon, title, desc }) => (
          <div className="step" key={title}>
            <span>
              <Icon size={18} />
            </span>
            <div>
              <h4>{title}</h4>
              <p>{desc}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
function ProcessingBanner() {
  const [paused, setPaused] = useState(false);
  const message = "Slicrr runs on free servers and a lot of coffee. ☕ Processing can take a little longer, so thanks for your patience!";
  return (
    <div className="processing-banner" role="note" aria-label="Processing times">
      <div className="banner-window">
        <div className="banner-track" style={{ animationPlayState: paused ? "paused" : "running" }}>
          {[0, 1, 2, 3].map(i => (
            <span key={i} aria-hidden={i !== 0}>{message}</span>
          ))}
        </div>
      </div>
      <button type="button" onClick={() => setPaused(!paused)}
        aria-label={paused ? "Resume scrolling" : "Pause scrolling"}>
        {paused ? <Play size={13} /> : <Pause size={13} />}
      </button>
    </div>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="heroCopy">
        <div className="kicker">
          <b /> ONLINE VIDEO SPLITTER
        </div>
        <h1>
          One video.
          <br />
          <em>Endless possibilities.</em>
        </h1>
        <p>
          Split MP4, MOV or MKV videos online.
          <br />
          Choose a length and download your clips.
        </p>
      </div>
      <div className="viewfinder">
        <i />
        <i />
        <i />
        <i />
        <span>
          <b /> SOURCE PREVIEW
        </span>
        <div className="heroTime">
          00:01:08 <strong>/</strong> ALPINE ESCAPE
        </div>
      </div>
    </section>
  );
}
function Samples({ full = false }: { full?: boolean }) {
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const navigate = useNavigate();
  const cache=useQueryClient();
  async function open(key: string) {
    setBusy(key);
    setError("");
    try {
      await waitForServer();
      const { data } = await axios.post<Job>("/api/samples/" + key);
      cache.setQueryData(["job",data.id],data);
      void cache.invalidateQueries({queryKey:["projects"]});
      navigate("/editor/" + data.id);
    } catch {
      setError("Could not open the sample. Please try again.");
    } finally {
      setBusy("");
    }
  }
  return (
    <section className="sampleSection">
      <div className="sectionTitle">
        <div>
          <h2>{full ? "Sample library" : "Sample projects"}</h2>
          <p>Explore the editor with a ready-to-split video.</p>
        </div>
        {!full && (
          <Link to="/samples">
            View library <ArrowRight size={15} />
          </Link>
        )}
      </div>
      <div className="samplegrid">
        {samples.map((s) => (
          <button
            className="sample"
            key={s.key}
            disabled={!!busy}
            onClick={() => void open(s.key)}
          >
            <div
              className="thumb"
              style={{ backgroundImage: "url(/" + s.key + ".jpg)" }}
            >
              <span className="play">
                {busy === s.key ? (
                  <LoaderCircle />
                ) : (
                  <Play size={15} fill="currentColor" />
                )}
              </span>
              <span className="duration">01:08</span>
            </div>
            <div className="sampletext">
              <div>
                <h3>{s.name}</h3>
                <span>
                  {s.category} <i>·</i> MP4
                </span>
              </div>
              <ArrowUpRight size={17} />
            </div>
          </button>
        ))}
      </div>
      {busy && <p role="status">Opening your sample. The server may take a minute to wake up.</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
function Projects() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["projects"],
    queryFn: async () => (await axios.get<Job[]>("/api/jobs")).data,
  });
  return (
    <>
      <h1 className="pagetitle">My projects</h1>
      <p className="subtitle">Videos and splits in your workspace.</p>
      {isLoading ? (
        "Loading projects…"
      ) : isError ? (
        "Projects could not be loaded."
      ) : data?.length ? (
        <div className="card projectlist">
          {data.map((j) => (
            <div className="project-row" key={j.id}><Link to={"/editor/" + j.id}>
              <Film />
              <div>
                <b>{j.video.name}</b>
                <p>
                  {j.state} · {Math.ceil(j.video.duration)} seconds
                </p>
              </div>
              <ChevronRight />
            </Link><ProjectActions job={j}/></div>
          ))}
        </div>
      ) : (
        <div className="card empty">
          <FolderClosed />
          <h2>Your projects will appear here</h2>
          <Link className="primary" to="/upload">
            Upload a video
          </Link>
        </div>
      )}
    </>
  );
}
function Help() {
  return (
    <>
      <h1 className="pagetitle">Help & guide</h1>
      <section className="card">
        <h2>Download the Slicrr project</h2>
        <p>Get the source code, sample videos, tests, and local setup instructions.</p>
      </section>
      <GuideCard />
      <section className="card faq">
        <h2>Common questions</h2>
        {[
          [
            "Which files can I upload?",
            "Choose an MP4, MOV, or MKV video up to " + uploadLimit + " and 60 minutes long.",
          ],
          [
            "What happens to the last clip?",
            "The final clip keeps the remaining footage, even when it is shorter than your selected duration.",
          ],
          [
            "How do I download my clips?",
            "Open a completed project to preview clips, download individual MP4 files, or export a ZIP archive.",
          ],
          [
            "Where are my projects saved?",
            "New projects expire 24 hours after upload for guests and 7 days after upload for accounts. Moving a guest project to your account extends its deadline to 7 days from upload. Use My projects to delete a project sooner.",
          ],
        ].map(([q, a]) => (
          <details key={q}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </section>
    </>
  );
}

function Identity() {
  const { data } = useAccount()

  return (
    <Link
      className="identity"
      to={data?.enabled ? "/account" : "/"}
    >
      <span className="avatar">
        {data?.name?.slice(0, 1).toUpperCase() || "G"}
      </span>

      <div>
        <b>{data?.name || "Guest workspace"}</b>

        <span>
          {data?.email
            ? "Account settings"
            : data?.enabled
              ? "Sign in or register"
              : "Personal studio"}
        </span>
      </div>
    </Link>
  )
}

export default function App() {
  const { data: me } = useAccount()

  const [dark, setDark] = useState(
      () => {
        try { return localStorage.getItem("theme") === "dark"; }
        catch { return false; }
      },
    ),
    [menu, setMenu] = useState(false);
  const { pathname } = useLocation();
  const name = pathname==="/contribute"?"Contribute":
    policies.find(p=>pathname==="/"+p.slug)?.title || guides.find(g=>pathname==="/"+g.slug)?.label ||
    nav.find((n) => n.path === pathname)?.name ||
    (pathname.startsWith("/editor")
      ? "Clip editor"
      : pathname === "/upload"
        ? "Upload"
        : pathname==="/account"?"Account":"Help & guide");
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    try { localStorage.setItem("theme", dark ? "dark" : "light"); }
    catch { /* Embedded browsers may limit persistence to the current page. */ }
  }, [dark]);
  useEffect(() => {
    // Internal router navigation must clear public metadata on private routes.
    const info=pageInfo(pathname.replace(/\/$/,"") || "/",location.origin);
    document.title=info?.title ?? "Slicrr Studio";
    document.head.querySelectorAll('link[rel="canonical"],meta[name="robots"],meta[property^="og:"],meta[name="description"],script[data-slicrr]').forEach(el=>el.remove());
    function meta(key:string,value:string) {
      const el=document.createElement("meta");
      el.setAttribute(key.startsWith("og:")?"property":"name",key);
      el.content=value;
      document.head.append(el);
    }
    if(info){
      const link=document.createElement("link");
      link.rel="canonical";
      link.href=info.url;
      document.head.append(link);
      meta("description",info.description);
      meta("og:title",info.title);
      meta("og:description",info.description);
      meta("og:url",info.url);
      meta("og:type","website");
      meta("og:image",location.origin+"/alpine.jpg");
      const schema=document.createElement("script");
      schema.type="application/ld+json";
      schema.dataset.slicrr="";
      schema.textContent=JSON.stringify(info.schema);
      document.head.append(schema);
    } else meta("robots","noindex");
    window.scrollTo(0, 0);
    setMenu(false);
  }, [pathname]);
  return (
    <div className="shell">
      {menu && (
        <button
          aria-label="Close navigation"
          className="scrim"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={menu ? "opened" : ""}>
        <Sidebar close={() => setMenu(false)} />
      </aside>
      <div className="main">
        <header>
          <div className="crumb">
            <button
              className="mobile icon"
              onClick={() => setMenu(true)}
              aria-label="Open navigation"
            >
              <Menu />
            </button>
            <PanelLeft size={17} className="desktop" />
            <i />
            Workspace <ChevronRight size={13} />
            <b>{name}</b>
          </div>
          
{me?.enabled && (
  <Link className="account-link" to="/account">
    {me.email ? "Account" : "Sign in"}
  </Link>
)}

<button className="theme icon"
            onClick={() => setDark(!dark)}
            aria-label={dark ? "Use light theme" : "Use dark theme"}
          >
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </header>
        <main>
          <Routes><Route path="/account" element={<Account/>}/>
            <Route
              path="/"
              element={
                <>
                  <ProcessingBanner />
                  <Hero />
                  <div className="workgrid">
                    <UploadBox />
                    <GuideCard />
                  </div>
                  <Samples />
                  <GuideLinks/>
                  <Questions/>
                </>
              }
            />
            {policies.map(page=><Route key={page.slug} path={"/"+page.slug} element={<Policy page={page}/>}/>)}
            {guides.map(guide=><Route key={guide.slug} path={"/"+guide.slug}
              element={<GuidePage key={guide.slug} guide={guide} upload={preset=><UploadBox preset={preset}/>}/>}/>)}
            <Route path="/upload" element={<UploadBox />} />
            <Route path="/samples" element={<Samples full />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/editor/:id" element={<Editor />} />
            <Route path="/contribute" element={<Contribute/>}/>
            <Route path="/help" element={<Help />} />
            <Route
              path="*"
              element={
                <>
                  <h1>Page unavailable</h1>
                  <Link to="/">Return to studio</Link>
                </>
              }
            />
          </Routes>
        </main>
        <footer>
          <span><a href="/privacy">Privacy</a><a href="/terms">Terms</a><Analytics path={pathname}/></span>
          <span>
            <MonitorPlay size={14} /> Slicrr Studio
          </span>
          <span>
            <Clock3 size={13} /> v{metadata.version}
          </span>
        </footer>
      </div>
    </div>
  );
}
