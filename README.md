<p align="center"><img src="icon.png" alt="Maze Box Generator icon" width="96"></p>

# Maze Box Generator

[![Release](https://img.shields.io/github/v/release/StefanRiese/maze-box-generator?include_prereleases)](https://github.com/StefanRiese/maze-box-generator/releases)
[![Live demo](https://img.shields.io/badge/demo-GitHub%20Pages-2ea44f?logo=github)](https://stefanriese.github.io/maze-box-generator/)
[![Last commit](https://img.shields.io/github/last-commit/StefanRiese/maze-box-generator)](https://github.com/StefanRiese/maze-box-generator/commits/main)
[![Top language](https://img.shields.io/github/languages/top/StefanRiese/maze-box-generator)](https://github.com/StefanRiese/maze-box-generator)
[![Semantic Versioning](https://img.shields.io/badge/semver-2.0.0-blue)](https://semver.org/)

A two-part, 3D-printable cylindrical maze box (container for a rolled-up voucher): a cup with a maze cut into its wall and a sleeve with pins that ride in the maze. Designed for a Prusa MK3S.

- **Web generator:** [stefanriese.github.io/maze-box-generator](https://stefanriese.github.io/maze-box-generator/) – adjust parameters, preview in 3D, download STLs and maze PNGs. Everything runs in the browser.
- **Python generator:** `pip install manifold3d trimesh numpy matplotlib`, then `python mazebox.py`, `python sim.py`, `python draw.py`.

## Changelog

Full history: [CHANGELOG.md](CHANGELOG.md) (also shown on the web page).

**0.5.1 – 2026-12-09** – latest release (fixes small blobs on the groove ceilings after slicing); see the changelog for what changed since the first release.

**0.1.0 – 2026-12-07** – first release: Python and browser generators, 1–3 pins, all tolerances adjustable, seeded mazes with difficulty, 3D preview, STL/PNG export, six outside shapes with hollowed polygon sleeves.

Design notes live in `CLAUDE.md`.
