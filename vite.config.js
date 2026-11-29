import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { studyPwa } from "./pwa-build.mjs";

export default defineConfig({
  plugins: [react(), studyPwa()],
  server: { host: "0.0.0.0", allowedHosts: true },
});
