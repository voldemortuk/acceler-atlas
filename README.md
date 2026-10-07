# Acceler Atlas — Documentation Hub

The public docs site for **Acceler Atlas**: the Knowledge Graph of every deal Acceler has ever pitched (61 clients · 1,072 files · 773 instructors), and the two Claude Code plugins that reason over it —
**Acceler Atlas** (`acceler-presales` — discovery through instructor staffing) and **Acceler Atlas · Delivery** (`acceler-post-sales` — session deck through stakeholder recap report).

This repo hosts one page: `index.html`. It's a self-contained, single-file static site — no build step, no dependencies, deployed as-is.

## What's on the page

- **Architecture** — the two-plugin split, one repo
- **Sample Outputs** — real, deployed examples of every artifact type (proposals, decks, recaps, the Build Lab picker)
- **Setup & Update** — install via Warp, any terminal, or Claude Desktop
- **Contribute** — how a change reaches every install
- **Build a Knowledge Graph** — the 5-script pipeline, plus the live interactive graphs
- **Build For Your Team** — the same pattern, for Finance, HR, Marketing, or any other team sitting on historical precedent
- **FAQ & Troubleshooting**
- **What's Next** — the active roadmap

## Source

The plugin repo this page documents: [voldemortuk/acceler-presales-plugin](https://github.com/voldemortuk/acceler-presales-plugin)

## Deploy

Static HTML, zero config. On Vercel: import this repo, no framework preset, no build command, output is the repo root.

```bash
vercel --prod
```

## Updating this page

`index.html` is edited and republished as a whole — images and downloads are inlined as data URIs so the file has no external asset dependencies. Edit, commit, push; Vercel redeploys automatically from `main`.

---

*Utkarsh Raj · Acceler / Interview Kickstart B2B*

## Site structure (Oct 2026)

Single-page app: `index.html` plus `assets/` (`site.css`, `atlas.js`, `fx.js`, `fonts/`, `img/`).
The three big tabs (Pre-Sales, Post-Sales, Knowledge Hub) live in `<template>` blocks and are built the first time they are opened.
`assets/site.css` is the minified bundle of `src/fonts.css` + `src/atlas.css` + `src/polish.css`. Edit the sources, then rebuild the bundle.
Motion effects are off by default and opt-in through the Motion button in the header.
