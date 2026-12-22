import {existsSync} from "node:fs";
import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  define: {
    SLICRR_QR:JSON.stringify(existsSync(new URL("./public/contribute-qr.png",import.meta.url))),
    SLICRR_CONTACT: JSON.stringify(process.env.VITE_SUPPORT_EMAIL || "amitguptaaa00@gmail.com"),
    SLICRR_GA_ID: JSON.stringify(process.env.VITE_GA_MEASUREMENT_ID || ""),
  },
  plugins: [tailwind()],
  build: {
    rollupOptions: {
      onwarn(warning, report) {
        if (
          warning.code === "MODULE_LEVEL_DIRECTIVE" &&
          warning.message.includes("use client")
        )
          return;
        report(warning);
      },
    },
  },
});
