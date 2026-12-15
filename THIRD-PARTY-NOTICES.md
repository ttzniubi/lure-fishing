# Third-party notices

LURE FISHING project art is reused from the user's Figma project for this delivery. This is not a grant to redistribute that art independently.

## Runtime dependencies

- Phaser 4.3.0 — MIT. Copyright Phaser Studio Inc. / Richard Davey and contributors. Full license: `node_modules/phaser/LICENSE.md`.
- Leaflet 1.9.4 — BSD-2-Clause. Copyright Vladimir Agafonkin and contributors. Full license: `node_modules/leaflet/LICENSE`.
- eventemitter3 — MIT. Copyright primus / 3rd-Eden and contributors.

Bundled third-party code retains applicable license comments. Full installed dependency licenses are available after `npm ci`; runtime licenses are also copied to `licenses/` in the delivery.

## Font

Fusion Pixel Font 2026.11.10, 12px proportional simplified Chinese — SIL Open Font License 1.1. See `public/fonts/OFL.txt` and the font authors' additional notices in `licenses/font/`. Source: <https://github.com/TakWolf/fusion-pixel-font>.

## Map data and tiles

© OpenStreetMap contributors. Map data: ODbL. Attribution appears on the map. Standard OSM tile requests are made only while the real map is open; third-party tiles are not included in the PWA cache or offline bundles. <https://www.openstreetmap.org/copyright>

## Development tools

Vite, Vitest, TypeScript, Playwright, Prettier and their dependencies are development tools and keep their respective licenses in `node_modules`. They are not part of the runtime UI.
