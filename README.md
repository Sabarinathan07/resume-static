# Resume Static

**Live:** https://resume.sabari.dev

A fully static resume builder. People open this page, fill in or upload their resume, see it as HTML in one of
19 templates, and download it as a PDF. There are no accounts, no backend and no database: the resume is kept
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
- Header links: LinkedIn, GitHub, GitLab, portfolio or any other link, with its icon; the text shown defaults to
  the address without `https://`
- Descriptions as plain text: `- ` starts a bullet, `**bold**` for emphasis
- JSON tab for full control over every field (custom sections, layout, typography)
- 19 templates with filters (1 page, ATS-friendly)
- Design tab: any Google font for body and headings, sizes, line height, bold weight, text/accent/background
  colors, margins and spacing, sidebar width, date format, entry header layout, icons, and which column each
  section goes in (and its order)
- **Fit to one page**: shrinks text, line spacing, margins and gaps (never below 7.5 pt) until the PDF is exactly
  one page; if it still doesn't fit, no PDF is made and you're told to shorten it. Always on for one-page
  templates (Umbreon). Your own sizes stay as you set them; only the output is fitted.
- Upload / save as JSON (this app's format, or a [JSON Resume](https://jsonresume.org) file)
- Download as PDF (text-based, selectable, ATS-readable) or as a standalone HTML file

## Layout

```
app/       the static web app (Vite + React)
engine/    resume schema, templates and PDF/HTML renderers, from Reactive Resume (MIT) — see NOTICE.md
```

## Privacy

Nothing is sent anywhere except font downloads from Google Fonts (fonts.gstatic.com) when rendering.
