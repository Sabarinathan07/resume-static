# Third-party code

`engine/` contains source code copied from [Reactive Resume](https://github.com/reactive-resume/reactive-resume)
(v6.1.2), by Amruth Pillai and contributors, under the MIT License (see `LICENSE`):

| Folder           | Upstream package              | What it does                                    |
| ---------------- | ----------------------------- | ----------------------------------------------- |
| `engine/schema`  | `packages/schema`             | Resume data format, defaults, template list     |
| `engine/pdf`     | `packages/pdf`                | Templates, in-browser PDF engine, HTML renderer |
| `engine/fonts`   | `packages/fonts`              | Font catalog (served from Google Fonts)         |
| `engine/resume`  | `packages/resume`             | Resume helpers used by the renderer             |
| `engine/import`  | `packages/import`             | JSON Resume / Reactive Resume JSON import       |
| `engine/utils`   | `packages/utils`              | Shared helpers                                  |
| `app/public/templates` | `apps/web/public/templates/thumb` | Template preview images             |

Tests and server-only files were left out. The package names (`@reactive-resume/*`) are kept so the copied
imports work unchanged.
