import path from "node:path";
import express from "express";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { root, storage } from "./environment.mjs";

export async function buildClient(web) {
  const dir = path.join(storage, "public");
  await build({
    configFile: false,
    root: path.join(root, "client"),
    envDir: storage,
    envPrefix: "SARAS_DEMO_PUBLIC_",
    logLevel: "error",
    plugins: [
      react(),
      tailwindcss(),
      {
        name: "demo-offline",
        transformIndexHtml(html) {
          return html
            .replace(/<link\b[^>]*https:\/\/fonts\.[^>]*>/g, "")
            .replace("<title>SARAS", "<title>SARAS Demo");
        },
      },
    ],
    resolve: {
      alias: {
        "@": path.join(root, "client/src"),
        "@shared": path.join(root, "shared"),
        "@assets": path.join(root, "attached_assets"),
      },
    },
    build: { outDir: dir, emptyOutDir: false },
  });
  web.use(express.static(dir));
  web.get("*", (_req, res) => res.sendFile(path.join(dir, "index.html")));
}
