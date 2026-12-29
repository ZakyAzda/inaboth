import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// Workshop only. Same-origin /v1 requests are forwarded to the local API.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/v1": { target: "http://127.0.0.1:3070", changeOrigin: false } },
  },
  build: { sourcemap: false, outDir: "dist" },
  test: {
    environment: "jsdom",
    globals: true,
    restoreMocks: true,
  },
});
