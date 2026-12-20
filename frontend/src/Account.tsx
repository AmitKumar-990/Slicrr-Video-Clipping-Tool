
import { useState } from "react"
import axios from "axios"
import { useQuery } from "@tanstack/react-query"
import { Link } from "react-router-dom"

export function useAccount() {
  return useQuery({
    queryKey: ["me"],

    queryFn: async () => {
      const me = (await axios.get<{
        name?: string
        email?: string
        enabled: boolean
        google: boolean
        guestCount: number
      }>("/api/me")).data;
      if(typeof me?.enabled !== "boolean") throw Error("Service starting");
      return me;
    },

    retry: 2,
    retryDelay: 5000,
    staleTime: 60000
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
