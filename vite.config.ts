import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";
import { spawn } from "node:child_process";
import { join } from "node:path";
import tsConfigPaths from "vite-tsconfig-paths";

const vercel = process.env["VERCEL"] === "1" || process.env["NITRO_PRESET"] === "vercel";

export default defineConfig(({ command, isPreview }) => ({
  // Keep the browser on the app origin so Render can keep its local CORS policy.
  define: vercel ? { "import.meta.env.VITE_API_URL": '""' } : {},
  server: {
    port: 8080,
    watch: { ignored: ["**/.output/**", "**/.vercel/**", "**/.venv/**", "**/.wrangler/**"] },
  },
  css: { transformer: "lightningcss" },
  resolve: {
    dedupe: [
      "react",
      "react-dom",
      "react/jsx-runtime",
      "react/jsx-dev-runtime",
      "@tanstack/react-query",
      "@tanstack/query-core",
    ],
  },
  plugins: [
    {
      name: "mpai-local-integrations",
      apply: "serve",
      configureServer(server) {
        const env = server.config.env;
        if (
          env["VITE_LOCAL_INTEGRATIONS"] !== "true" ||
          env["VITE_LOCAL_AUTH"] === "true" ||
          !server.httpServer
        )
          return;
        const python = join(
          process.cwd(),
          ".venv",
          process.platform === "win32" ? "Scripts/python.exe" : "bin/python",
        );
        const child = spawn(python, ["-m", "scripts.dev_integrations"], {
          stdio: ["pipe", "inherit", "inherit"],
          windowsHide: true,
        });
        child.on("error", (error) => server.config.logger.error(error.message));
        child.on("exit", (code) => {
          if (code)
            server.config.logger.error(
              "Local integrations exited. Check Python dependencies and port 8185.",
            );
        });
        server.httpServer.once("close", () => child.stdin.end());
      },
    },
    tailwindcss(),
    tsConfigPaths({ projects: ["./tsconfig.json"] }),
    tanstackStart({
      // Use src/server.ts (our SSR error wrapper) as the server entry.
      server: { entry: "server" },
      importProtection: {
        behavior: "error",
        client: { files: ["**/server/**"], specifiers: ["server-only"] },
      },
    }),
    (command === "build" || isPreview) &&
      nitro(
        vercel
          ? {
              preset: "vercel",
              // Bundle tslib so prebuilt Windows deployments don't depend on a directory junction.
              noExternals: ["tslib"],
              routeRules: {
                "/api/v1/**": {
                  proxy: "https://marketpulse-api-6e9k.onrender.com/api/v1/**",
                  headers: { "Cache-Control": "private, no-store" },
                },
              },
            }
          : { defaultPreset: "cloudflare-module" },
      ),
    viteReact(),
  ],
}));
