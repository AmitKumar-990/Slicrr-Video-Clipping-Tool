import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  define: {
    SLICRR_CONTACT: JSON.stringify(process.env.VITE_SUPPORT_EMAIL || ""),
    SLICRR_GA_ID: JSON.stringify(process.env.VITE_GA_MEASUREMENT_ID || ""),
    SLICRR_BYTES: JSON.stringify(
      process.env.CF_PAGES
        ? 99000000
        : process.env.MEDIA_STORAGE === "cloudinary"
          ? Number(process.env.CLOUDINARY_MAX_MB || 100) * 1000000
          : 2 * 1024 ** 3,
    ),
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
