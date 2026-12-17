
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
