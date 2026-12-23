<p align="center"><img src="public/logo.svg" alt="Maze Box Generator logo" width="120" height="120"></p>

# Maze Box Generator

[![Release](https://img.shields.io/github/v/release/StefanRiese/maze-box-generator?include_prereleases)](https://github.com/StefanRiese/maze-box-generator/releases)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github)](https://stefanriese.github.io/maze-box-generator/)
[![Last commit](https://img.shields.io/github/last-commit/StefanRiese/maze-box-generator)](https://github.com/StefanRiese/maze-box-generator/commits/main)
[![Top language](https://img.shields.io/github/languages/top/StefanRiese/maze-box-generator)](https://github.com/StefanRiese/maze-box-generator)
[![Semantic Versioning](https://img.shields.io/badge/semver-2.0.0-blue)](https://semver.org/)

A two-part, 3D-printable cylindrical maze box (container for a rolled-up voucher): a cup with a maze cut into its wall and a sleeve with pins that ride in the maze. Designed for a Prusa MK3S.

- **Web generator:** [stefanriese.github.io/maze-box-generator](https://stefanriese.github.io/maze-box-generator/) – adjust parameters, preview in 3D, download STLs and maze PNGs. Everything runs in the browser.
- **Development:** `npm install`, then `npm run dev` for a local server, `npm run build` for the static site in `dist/`. Pushes to `main` are checked and deployed to GitHub Pages by `.github/workflows/deploy.yml`.
- **Your own web server:** each [release](https://github.com/StefanRiese/maze-box-generator/releases) has the built site as `maze-box-generator-<version>.zip`, with `index.html` at the top: unpack it into any folder of a web server, or upload it as it is on the settings page of [lan-overview](https://github.com/StefanRiese/lan-overview).
- **Geometry check:** `npm test` builds the box for several parameter sets and checks meshes, fit and that the maze can be solved without collisions.
- The page, settings form and 3D view come from [3d-generator](https://github.com/StefanRiese/3d-generator), shared with the [Skadis Generator](https://stefanriese.github.io/skadis-generator/).

## Changelog

Full history: [CHANGELOG.md](CHANGELOG.md).

**0.8.0 – 2026-12-23** – latest release: simpler settings, the less common ones folded into groups.

**0.7.0 – 2026-12-22** – new look shared with the other generators, the model is rebuilt after every change, reset buttons, new logo, built site as a zip.

**0.6.5 – 2026-12-09** – 45° slope at the pin root so the pins print without a ledge; 0.6.1: cut-away preview goes through a sleeve pin; 0.6.0: closed box no longer rattles, tighter default fit with wider pins, geometry check script.

**0.1.0 – 2026-12-07** – first release: Python and browser generators, 1–3 pins, all tolerances adjustable, seeded mazes with difficulty, 3D preview, STL/PNG export, six outside shapes with hollowed polygon sleeves.

Design notes live in `CLAUDE.md`.

## License

[MIT](LICENSE)
