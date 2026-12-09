import path from "node:path";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 3000 },
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  plugins: [
    // resvg ships a native .node binary (share card); load it with Node's own
    // require instead of letting any environment's dependency optimizer
    // (client, ssr, nitro) try to bundle it.
    {
      name: "external-native-deps",
      configEnvironment: () => ({
        optimizeDeps: { exclude: ["@resvg/resvg-js"] },
        resolve: { external: ["@resvg/resvg-js"] },
      }),
    },
    tanstackStart(), // must come before react()
    nitro(),
    viteReact(),
  ],
});
