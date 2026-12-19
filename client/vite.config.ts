import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { localApi } from "./devApi";

export default defineConfig({
  plugins: [react(), localApi()],
  server: {
    port: 3000,
    host: true,
  },
  build: {
    outDir: "../dist",
    sourcemap: true,
  },
  resolve: {
    alias: {
      "@": "/src",
    },
  },
});
