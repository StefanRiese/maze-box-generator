<p align="center"><img src="icon.png" alt="Maze Box Generator icon" width="96"></p>

# Maze Box Generator

[![Release](https://img.shields.io/github/v/release/StefanRiese/maze-box-generator?include_prereleases)](https://github.com/StefanRiese/maze-box-generator/releases)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github)](https://stefanriese.github.io/maze-box-generator/)
[![Last commit](https://img.shields.io/github/last-commit/StefanRiese/maze-box-generator)](https://github.com/StefanRiese/maze-box-generator/commits/main)
[![Top language](https://img.shields.io/github/languages/top/StefanRiese/maze-box-generator)](https://github.com/StefanRiese/maze-box-generator)
[![Semantic Versioning](https://img.shields.io/badge/semver-2.0.0-blue)](https://semver.org/)

A two-part, 3D-printable cylindrical maze box (container for a rolled-up voucher): a cup with a maze cut into its wall and a sleeve with pins that ride in the maze. Designed for a Prusa MK3S.

- **Web generator:** [stefanriese.github.io/maze-box-generator](https://stefanriese.github.io/maze-box-generator/) – adjust parameters, preview in 3D, download STLs and maze PNGs. Everything runs in the browser.
- **Geometry check (development):** `npm install`, then `npm run check` – builds the box for several parameter sets and checks meshes, fit and that the maze can be solved without collisions.

## Changelog

Full history: [CHANGELOG.md](CHANGELOG.md) (also shown on the web page).

**0.6.4 – 2026-12-09** – latest release (small flat chamfer on the bed-facing pin corner for cleaner printing; 0.6.1: cut-away preview goes through a sleeve pin; 0.6.0: closed box no longer rattles, tighter default fit with wider pins, geometry check script); see the changelog for what changed since the first release.

**0.1.0 – 2026-12-07** – first release: Python and browser generators, 1–3 pins, all tolerances adjustable, seeded mazes with difficulty, 3D preview, STL/PNG export, six outside shapes with hollowed polygon sleeves.

Design notes live in `CLAUDE.md`.
