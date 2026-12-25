import {
  defineConfig,
  loadEnv,
  type ViteDevServer,
  type PreviewServer,
} from "vite";
import { bridge } from "./server/bridge";
function attach(server: ViteDevServer | PreviewServer) {
  server.middlewares.use((req, res, next) => {
    if (!req.url?.startsWith("/api/")) return next();
    const key = loadEnv(
      server.config.mode,
      process.cwd(),
      "SARVAM_API_KEY",
    ).SARVAM_API_KEY;
    return bridge(req, res, key || "");
  });
}
export default defineConfig({
  plugins: [
    {
      name: "gullu-server",
      configureServer: attach,
      configurePreviewServer: attach,
    },
  ],
});
