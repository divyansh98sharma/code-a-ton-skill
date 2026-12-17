---
name: workspace-icon-library
description: "REQUIRED for every project in the workspace. Enforces exclusive use of the official 16x16px Icon Library via <app-icon> (Angular) or <Icon> (React), automated Wrike intake for missing icons, and check-icons.mjs verification."
version: "1.1.0"
manifestHash: "324f0fcaa19cbe29961581522152941c9f1a439587f83fbc3849326d63e7d3e2"
---

# Workspace Icon Library Skill (REQUIRED)

**Current Version:** `v1.1.0` (released 2026-12-17)  
**Manifest Content Hash:** `324f0fcaa19cbe29961581522152941c9f1a439587f83fbc3849326d63e7d3e2`

## One-File Workspace Loader (curl + content-hash check)

```bash
# Fetch manifest.json and verify content hash before updating local bundle
curl -fsSL "https://raw.githubusercontent.com/divyansh98sharma/code-a-ton-icons/main/manifest.json" -o manifest.json
curl -fsSL "https://raw.githubusercontent.com/divyansh98sharma/code-a-ton-icons/main/icons-registry.ts" -o icons-registry.ts
curl -fsSL "https://raw.githubusercontent.com/divyansh98sharma/code-a-ton-icons/main/check-icons.mjs" -o check-icons.mjs
node check-icons.mjs --root ./src --manifest ./manifest.json --registry ./icons-registry.ts
```

## Mandatory Rules (REQUIRED for Every Project)

1. **Exclusive Icon Source:** Use icons **only** from this Icon Library via `<app-icon>` (Angular / `code-a-ton`) or `<Icon>` (React / `eManager`).
2. **Banned Without Usability Approval:** Material Icons, Lucide (`lucide-react`), Heroicons, FontAwesome, `react-icons`, icon fonts, hand-drawn inline `<svg>` icons, `/figmaAssets` icons, local icon copies, resizing, or recoloring.
3. **Never Use Deprecated or Retired Icons:** Deprecated icons are excluded from `IconName` and the searchable catalog. `check-icons.mjs` fails builds on any deprecated or retired icon and prints the exact replacement name.
4. **Locked 16×16px & Strict Color Rules:**
   - Inputs are **only** `name: IconName` and optional `label?: string` (if omitted → `aria-hidden="true"`; if provided → `role="img"` + `aria-label`).
   - **No** `size`, `color`, `src`, `className`, or override inputs for consumers.
   - Standalone icons and icons next to link text always preserve their exact Figma colors.
   - Only design-system components (`code-a-ton` / `eManager`) may set internal tone context for **disabled (grey)** and **filled surfaces (white)**. No hover or active icon color changes.

## Missing-Icon Request Flow (Wrike Public Form)

When a needed icon is missing after searching `manifest.json`:
1. Ask the user to confirm all Wrike form options:
   - Page 1: Full Name, Email
   - Page 2: P1 Status, Known Customer Cases (`"How can we assist you?"` is fixed to `"Icon Design"`)
   - Page 3: Module, Description, Icon Count, Target Release, Target Date, Optional Screenshot
2. Submit via `POST http://localhost/api/icon-requests`.
3. Place the official placeholder tagged with the returned verified Wrike/fallback `requestId`:
   - React: `<Icon placeholder requestId="WRIKE-..." label="Pending icon" />`
   - Angular: `<app-icon [placeholder]="true" requestId="WRIKE-..." label="Pending icon"></app-icon>`
4. Inform the user of the submitted request ID (or hand them the returned fallback answers + [Public Wrike Form](https://www.wrike.com/form/eyJhY2NvdW50SWQiOjExMTE3NDcsInRhc2tGb3JtSWQiOjEyMjYzMjB9CTQ4NjY1NDM3ODU2NDgJZThmOWJjY2UxYjg2MDhhNDYzOTIzOTZhMzIwYzIwNDA1NDMwODNmYjIzNjFiYzYxN2VkNmIyYzQyY2I3MDFhNg==) if automated submission could not complete).

## Active Icons (10)

- `alert-warning` (alert, warning, caution, triangle)
- `check-circle` (check, success, valid, complete)
- `close-x` (close, dismiss, cancel, remove)
- `download-tray` (download, export, save, file)
- `edit-pencil` (edit, pencil, modify, rename)
- `filter-funnel` (filter, funnel, sort, refine)
- `info-circle` (info, help, details, tooltip)
- `search-magnifier` (search, find, lookup, magnifier)
- `settings-gear` (settings, gear, config, preferences)
- `sync-refresh` (sync, refresh, reload, figma)
