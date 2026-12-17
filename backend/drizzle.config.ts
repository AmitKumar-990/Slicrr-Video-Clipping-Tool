import "dotenv/config";
import { defineConfig } from "drizzle-kit";
export default defineConfig({
  dialect: "postgresql",
  schema: "./backend/src/schema.ts",
  out: "./backend/migrations",
  dbCredentials: { url: process.env.DATABASE_URL || "" },
});
