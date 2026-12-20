import { defineConfig } from "vite";
import { readdirSync, readFileSync } from "node:fs";
import { createHash } from "node:crypto";
export default defineConfig({
  base: "./",
  server: { host: "0.0.0.0" },
  build: {
    outDir: "docs",
    target: "es2020",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("/phaser/")) return "phaser";
          if (id.includes("/leaflet/")) return "leaflet";
        },
      },
    },
  },
  plugins: [
    {
      name: "offline-manifest",
      generateBundle(_options, bundle) {
        const publicFiles = readdirSync("public/assets")
          .filter((f) => /\.(png|webp)$/.test(f))
          // Keep legacy files available at their old URLs without downloading
          // unused G01 atlases and PNG sprite variants on every installation.
          .filter(
            (f) =>
              !/^(biome-atlas|fishing-scene|study-catch|(?:bass|mandarin|topmouth|palechub|snakehead|yellowcheek)(?:-\w+)?)\.png$/.test(
                f,
              ),
          )
          .map((f) => `assets/${f}`);
        publicFiles.push("assets/bay-pier.svg",
          ...readdirSync("public/survey").map((f) => `survey/${f}`),
        );
        const hash = createHash("sha256").update(
          JSON.stringify(Object.keys(bundle)),
        );
        for (const f of publicFiles) hash.update(readFileSync("public/" + f));
        const buildId = hash.digest("hex").slice(0, 12);
        this.emitFile({
          type: "asset",
          fileName: "offline-assets.json",
          source: JSON.stringify([
            "./",
            "index.html",
            "manifest.webmanifest",
            "icon.svg",
            "icon-192.png",
            "icon-512.png",
            "fonts/pixel.woff2",
            ...publicFiles,
            ...Object.keys(bundle),
          ]),
        });
        this.emitFile({
          type: "asset",
          fileName: "sw.js",
          source: readFileSync("public/sw.js", "utf8").replace(
            "__BUILD_ID__",
            buildId,
          ),
        });
      },
    },
  ],
});
