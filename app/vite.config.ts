import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// A static site: `vite build` writes plain files to dist/ that any static host
// (Cloudflare Pages, Workers Static Assets, S3, nginx) can serve. No server, no API.
export default defineConfig({
	base: "./",
	build: { chunkSizeWarningLimit: 10 * 1024 },
	worker: { format: "es" },
	server: { port: Number.parseInt(process.env.PORT ?? "5173", 10) },
	plugins: [react()],
});
