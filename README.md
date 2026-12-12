# Resume Static

**Live:** https://resume.sabari.dev

A fully static resume builder. People open the page, fill in or upload their resume, see it as HTML in one of
18 templates, and download it as a PDF. There are no accounts, no backend and no database: the resume is kept
only in the visitor's browser (localStorage), and the PDF is generated in the browser with WebAssembly.

## Run locally

Requires Node 22+ and pnpm.

```sh
pnpm install
pnpm dev        # http://localhost:5173
```

## Build and host

```sh
pnpm build      # writes app/dist/: plain static files
pnpm preview    # serve the build at http://localhost:4173
```

Upload `app/dist/` to any static host. No R2, database or server code is needed.

Live at **https://resume.sabari.dev**, served as Cloudflare Workers static assets (see `wrangler.jsonc`):

```sh
pnpm deploy     # build + wrangler deploy (set CLOUDFLARE_ACCOUNT_ID if your login has several accounts)
```

To host your own copy, change the `routes` pattern in `wrangler.jsonc` to your domain (or remove it and set
`"workers_dev": true`).

## Features

- Form editor for basics, summary, experience, projects, skills, education, certifications, awards, profiles,
  languages, volunteering, publications, interests and references
- Descriptions as plain text: `- ` starts a bullet, `**bold**` for emphasis
- JSON tab for full control over every field (custom sections, layout, typography)
- 18 templates (several marked ATS-friendly), accent color, paper size and text size
- Upload / save as JSON (this app's format, or a [JSON Resume](https://jsonresume.org) file)
- Download as PDF (text-based, selectable, ATS-readable) or as a standalone HTML file

## Layout

```
app/       the static web app (Vite + React)
engine/    resume schema, templates and PDF/HTML renderers, from Reactive Resume (MIT) — see NOTICE.md
```

## Privacy

Nothing is sent anywhere except font downloads from Google Fonts (fonts.gstatic.com) when rendering.
