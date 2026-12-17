import fs from "node:fs"
import path from "node:path"

const files = {}
const api = "backend/src/server.ts"
const db = "backend/src/store.ts"
const app = "frontend/src/App.tsx"
const auth = "backend/src/auth.ts"
const ui = "frontend/src/Account.tsx"

if (fs.existsSync(auth) || fs.existsSync(ui)) {
  throw Error("Account files already exist")
}

function edit(file, find, replacement) {
  const text = files[file] ??
    fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n")

  if (!text.match(find)) {
    throw Error("Unexpected version of " + file)
  }

  files[file] = text.replace(find, () => replacement)
}

// Backend authentication

files[auth] = `
import { betterAuth } from "better-auth"
import { pool } from "./store"
import { local } from "./config"

const env = process.env

export const site = new URL(
  env.BETTER_AUTH_URL ||
  "http://localhost:" + (env.PORT || 3000)
).origin

const secret =
  env.BETTER_AUTH_SECRET || env.SESSION_SECRET

if (!local && (!secret || secret.length < 32)) {
  throw Error("Set a 32+ character BETTER_AUTH_SECRET")
}

const clientId = env.GOOGLE_CLIENT_ID
const clientSecret = env.GOOGLE_CLIENT_SECRET

export const google = !!(clientId && clientSecret)

export const auth = local ? null : betterAuth({
  appName: "Slicrr",
  baseURL: site,
  database: pool,
  secret,

  advanced: {
    database: {
      generateId: "uuid"
    },
    cookiePrefix: "slicrr"
  },

  user: {
    modelName: "slicrr_user"
  },

  session: {
    modelName: "slicrr_session",
    expiresIn: 604800
  },

  account: {
    modelName: "slicrr_account",
    accountLinking: {
      enabled: false
    }
  },

  verification: {
    modelName: "slicrr_verification"
  },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128
  },

  rateLimit: {
    enabled: true
  },

  socialProviders:
    clientId && clientSecret
      ? {
          google: {
            clientId,
            clientSecret
          }
        }
      : {}
})
`

// Database configuration

edit(
  db,
  /const pool = new pg.Pool/,
  "export const pool = new pg.Pool"
)

edit(
  db,
  /SET body=\$1,lease/,
  "SET body=jsonb_set($1::jsonb,'{owner}',to_jsonb(owner)),lease"
)

// Authentication database migration

edit(
  "backend/src/migrate.ts",
  /const pool = new pg.Pool[\s\S]*$/,
  `
import { pool } from "./store"
import { auth } from "./auth"
import { getMigrations } from "better-auth/db/migration"

try {
  if (!auth) {
    throw Error("PostgreSQL required")
  }

  await pool.query(
    await readFile(
      "backend/migrations/0001_jobs.sql",
      "utf8"
    )
  )

  const plan = await getMigrations(auth.options)

  await plan.runMigrations()

  console.log("Accounts ready")
} finally {
  await pool.end()
}
`
)

// Connect Better Auth to Express

edit(
  api,
  /app.use\(\s*"\/api",/,
  `
import { auth, google, site } from "./auth"
import {
  fromNodeHeaders,
  toNodeHandler
} from "better-auth/node"

if (auth) {
  app.all("/api/auth/*rest", toNodeHandler(auth))
}

app.use("/api",`
)

// Session identification

edit(
  api,
  /api.use\(\(req, res, next\) => \{/,
  `
api.use(async (req, res, next) => {
  const session = await auth?.api.getSession({
    headers: fromNodeHeaders(req.headers)
  })

  res.locals.user = session?.user
`
)

edit(
  api,
  /res.locals.owner = owner;/,
  `
res.locals.guest = owner
res.locals.owner = session?.user.id ?? owner
`
)

// Account and guest migration endpoints

edit(
  api,
  /api.get\("\/health",/,
  `
api.get("/me", async (req, res) => {
  const user = res.locals.user

  const count = user
    ? await store.pool.query(
        "SELECT count(*)::int AS n FROM jobs WHERE owner=$1",
        [res.locals.guest]
      )
    : null

  res.json({
    enabled: !!auth,
    google,
    name: user?.name,
    email: user?.email,
    guestCount: count?.rows[0].n || 0
  })
})

api.post("/me/import", async (req, res) => {
  if (!res.locals.user) {
    return res.sendStatus(401)
  }

  if (
    req.headers.origin !== site ||
    req.body?.confirm !== true
  ) {
    return res.sendStatus(403)
  }

  const result = await store.pool.query(
    "UPDATE jobs SET owner=$2::uuid,body=jsonb_set(body,'{owner}',to_jsonb($2::uuid)) WHERE owner=$1",
    [res.locals.guest, res.locals.user.id]
  )

  res.json({ moved: result.rowCount })
})

api.get("/health",`
)

// Frontend account page

files[ui] = `
import { useState } from "react"
import axios from "axios"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"

export function useAccount() {
  return useQuery({
    queryKey: ["me"],

    queryFn: async () =>
      (await axios.get<{
        name?: string
        email?: string
        enabled: boolean
        google: boolean
        guestCount: number
      }>("/api/me")).data,

    staleTime: 10000
  })
}

export default function Account() {
  const { data: me, isError } = useAccount()

  const [register, setRegister] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  async function send(route: string, body: object) {
    setBusy(true)
    setError("")

    try {
      const { data } = await axios.post(
        "/api/" + route,
        body
      )

      if (route === "auth/sign-in/social") {
        const url = new URL(data.url)

        if (url.origin !== "https://accounts.google.com") {
          throw Error()
        }

        location.assign(url.href)
      } else {
        location.replace(
          route === "auth/sign-out" ? "/" : "/account"
        )
      }
    } catch {
      setError(
        "Request failed. Check your details and try again."
      )
      setBusy(false)
    }
  }

  if (isError) {
    return <p>Account unavailable. Refresh to retry.</p>
  }

  if (!me) {
    return <p>Loading…</p>
  }

  if (!me.enabled) {
    return <p>Accounts require PostgreSQL.</p>
  }

  const signed = !!me.email

  const action = signed
    ? "Save name"
    : register
      ? "Create account"
      : "Sign in"

  return (
    <section className="card account">

      <h1>
        {signed ? "Account settings" : action}
      </h1>

      {signed && <p>{me.email}</p>}

      <form onSubmit={e => {
        e.preventDefault()

        const fields = Object.fromEntries(
          new FormData(e.currentTarget)
        )

        const route = signed
          ? "update-user"
          : register
            ? "sign-up/email"
            : "sign-in/email"

        void send("auth/" + route, fields)
      }}>

        {(signed || register) && (
          <label>
            {signed ? "Display name" : "Name"}

            <input
              name="name"
              required
              maxLength={80}
              defaultValue={me.name}
            />
          </label>
        )}

        {!signed && (
          <>
            <label>
              Email

              <input
                name="email"
                type="email"
                required
                autoComplete="email"
              />
            </label>

            <label>
              Password

              <input
                type="password"
                name="password"
                required
                minLength={10}
                maxLength={128}
                autoComplete={
                  register
                    ? "new-password"
                    : "current-password"
                }
              />
            </label>

            {register && (
              <small>Use at least 10 characters.</small>
            )}
          </>
        )}

        <button
          className="primary"
          disabled={busy}
        >
          {action}
        </button>

      </form>

      {error && <p role="alert">{error}</p>}

      {signed ? (
        <>
          {me.guestCount > 0 && (
            <>
              <p>
                Move all {me.guestCount} guest projects
                on this browser into your account?
                This removes guest access.
              </p>

              <button
                disabled={busy}
                className="secondary"
                onClick={() =>
                  send("me/import", { confirm: true })
                }
              >
                Move guest projects
              </button>
            </>
          )}

          <Link to="/projects">
            My projects →
          </Link>

          <button
            disabled={busy}
            className="secondary"
            onClick={() => send("auth/sign-out", {})}
          >
            Sign out
          </button>
        </>
      ) : (
        <>
          {me.google && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                send("auth/sign-in/social", {
                  provider: "google",
                  callbackURL: location.origin + "/account"
                })
              }
            >
              Continue with Google
            </button>
          )}

          <button
            className="secondary"
            onClick={() => {
              setRegister(!register)
              setError("")
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "Create an account"}
          </button>

          <Link to="/">
            Continue as guest
          </Link>
        </>
      )}

    </section>
  )
}
`

// Add account navigation

edit(
  app,
  /function Sidebar\(/,
  'import Account,{useAccount} from "./Account"\nfunction Sidebar('
)

edit(
  app,
  /<div className="identity">[\s\S]*?<\/div>\s*<\/div>/,
  "<Identity/>"
)

edit(
  app,
  /export default function App\(\) \{/,
  `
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
`
)

edit(
  app,
  /<button\s+className="theme icon"/,
  `
{me?.enabled && (
  <Link className="account-link" to="/account">
    {me.email ? "Account" : "Sign in"}
  </Link>
)}

<button className="theme icon"`
)

edit(
  app,
  /<Routes>/,
  '<Routes><Route path="/account" element={<Account/>}/>'
)

edit(
  app,
  /: "Help & guide"\);/,
  ': pathname==="/account"?"Account":"Help & guide");'
)

edit(
  app,
  /in your guest workspace/,
  "in your workspace"
)

// Account styling

edit(
  "frontend/src/style.css",
  /$/,
  `
.account {
  max-width: 430px;
  margin: 5vh auto;
  overflow-wrap: anywhere;
}

.account,
.account form,
.account label {
  display: grid;
  gap: 14px;
}

.account label {
  gap: 6px;
}

.account input {
  width: 100%;
  min-width: 0;
  padding: 12px;
  border: 1px solid var(--border);
  background: var(--soft);
  color: var(--ink);
  border-radius: 8px;
  font-size: 16px;
}

.account button {
  min-height: 44px;
}

.account a,
.account-link {
  color: var(--accent);
  font-weight: 600;
}

.account-link {
  margin-left: auto;
  margin-right: 14px;
  white-space: nowrap;
}

.identity div {
  min-width: 0;
  overflow-wrap: anywhere;
}

@media (max-width: 520px) {
  header {
    padding: 0 12px;
  }

  .crumb {
    font-size: 0;
    gap: 4px;
  }

  .crumb b {
    font-size: 12px;
  }

  .crumb svg.desktop {
    display: none;
  }
}
`
)

// Back up existing files

const backup = path.resolve(
  "..",
  "slicrr-backup-" + Date.now()
)

for (const file of [
  ...Object.keys(files),
  "backend/package.json",
  "package-lock.json"
]) {
  if (!fs.existsSync(file)) continue

  const copy = path.join(backup, file)

  fs.mkdirSync(path.dirname(copy), {
    recursive: true
  })

  fs.copyFileSync(file, copy)
}

console.log("Backup:", backup)

// Apply changes

for (const [file, text] of Object.entries(files)) {
  fs.writeFileSync(file, text)
}

console.log("Accounts code installed")