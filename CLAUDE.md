# CLAUDE.md

Notes for working on **e-Management** (repo `emanagement`), an internal document-management web app for institutions,
made by Akulav. Runs on the internal network: no telemetry, no CDN, no build step. **The app is bilingual (Romanian and
English), the README, docs and changelog are in English, and code comments are in Romanian; keep them that way.** Do not
name a specific institution anywhere in the repository.

## Run

```bash
npm install
npm start          # http://localhost:3080 (HOST defaults to 0.0.0.0)
```

- First start creates `admin` with a random password, printed in the server log and saved to
  `data/initial-admin-password.txt`; it must be changed at first sign-in.
- All state lives in `data/` (or `DATA_DIR`): SQLite database and uploaded files. No `.env`.
- For testing, use a throwaway `DATA_DIR` and another `PORT`. **Never touch the real `data/` folder.**
- There is no automated test suite; CI (`.github/workflows/ci.yml`) runs `npm ci`, syntax checks and `scripts/check-i18n.js`.
  Verify changes by running the server against a scratch `DATA_DIR` and using the UI.

## Languages (i18n)

- The Romanian source text is the key; English lives in `src/en.json` (server) and `public/en.js` (UI). **Every new or
  changed text needs its English entry in the same change**; run `node scripts/check-i18n.js` (also in CI).
- UI: `tr('text')` or `` tr`…${x}…` `` from `public/i18n.js`. Never wrap identifiers (route names, roles, keys) in `tr`.
- Server: static `fail(400, 'text')` is translated automatically, with values use `` fail(400, tr`…${x}…`) ``. `trd` = the
  default language (audit details, console); `trFor(lang)` = a given person's language (e-mails).
- Audit actions and `ABSENCE_KINDS` are stored in Romanian and translated on display: do not translate them when writing.

## Release

Note changes under `## [Unreleased]` in `CHANGELOG.md`; for a release turn it into `## [X.Y.Z] - YYYY-MM-DD`, set the
same version in `package.json` (+ `package-lock.json`), check with `bash .github/scripts/version.sh`, commit as
`vX.Y.Z: <summary>`, then push a `vX.Y.Z` tag. `.github/workflows/release.yml` reruns the CI checks, verifies
tag = `package.json`, takes the notes from CHANGELOG and publishes the release with GitHub's source archives
(only git-tracked files, so `data/` and `node_modules/` are never in them) plus `emanagement-X.Y.Z-SHA256SUMS.txt`.
The convention is shared by every Akulav web app: `docs/RELEASING.md`. Keep `docs/API.md` in step with every route
or MCP tool you add or change.

## Layout

- `src/server.js` — Fastify app: auth (sessions in SQLite, cookie `sid`, hashed tokens), roles, all `/api/*` routes,
  uploads, signing chain, backup import/export, security headers / CSP
- `src/db.js` — schema and migrations; `src/backup.js` — `.embackup` export/import (older backups are still accepted); `src/mail.js` — SMTP
- `src/mcp.js` — MCP server for AI assistants (`POST /api/mcp`, personal bearer tokens in `api_tokens`, acting as
  the token's owner; tools must reuse `accessClause` / `listDocuments` / `readDoc` / `createDocument` / `updateDocument`)
- `public/` — Vue 3 frontend served as static files (`app.js`, `style.css`, `index.html`); Vue is served from
  `node_modules` at `/vendor/vue.js`
- Signing (2.0): only PDFs are signed, each with its own chain (`document_signers.file_id`; one person may be in
  several chains). A signed version is a `document_files` row with `source_id` = the original; refusal is per file
  (`document_files.refused_*`). "Spre informare" contributions (own Word/Excel version and/or comment ≤ 256 chars)
  live in `file_contributions`. 1.x data (document-level chain, document refusal) is converted by `migrateSigning()`
  in `db.js`, at startup and after importing an old backup. Pachete (bundles) and the ONLYOFFICE editor were removed.
- Themes: colors in `style.css` are variables (`--xb-…` backgrounds/borders, `--xt-…` text) with light values in
  `:root` and dark values under `[data-theme="dark"]` and `prefers-color-scheme: dark`. New colors need both;
  `public/theme.js` applies the user's choice before first paint.

## Security rules (keep them)

- Every `/api/*` route has a `preHandler` (`requireUser` / `requireEditor` / `requireAdmin`).
- Document and file reads go through `accessClause(req.user)` so visibility rules apply everywhere.
- Only PDF/PNG/JPEG are served inline (`INLINE_TYPES`); everything else downloads as `application/octet-stream`.
  Never add SVG or HTML to that list.
- Login compares against `DUMMY_HASH` when the user doesn't exist (timing-safe). Keep `nosniff`, `X-Frame-Options`
  and the CSP hook.
- Changes to users, documents and settings are written to the audit log (`audit(req, ...)`).
- The audit log is a hash chain (`auditAppend` / `verifyAudit` in `server.js`, columns `prev_hash` / `hash`): always
  write through `audit()` / `auditInsert.run()`, never with a raw `INSERT INTO audit_log`, or the chain breaks.
  Triggers keep rows read-only and refuse deleting today's rows.
- Files are served through `sendStored()` (Range requests, content-checked inline types via `MAGIC`); uploads refuse
  `BLOCKED_EXT` (also in `mcp.js`).
- New frequent lookups need an index (see the index block in `db.js`).
- Single-line input goes through `str()` (drops tabs/line breaks), multi-line text (description, refusal reason,
  comments) through `text()`, uploaded file names through `fileName()` (no path, no bidi controls, no trailing
  dots/spaces), also in `mcp.js`.
- A signed version must keep every signature of the current version and add one (`pdfsig.signatureIds`), so the
  signer at turn cannot swap in another PDF or re-upload the previous one unsigned.
- Parsing of uploaded content (`mcp.js` Office text) must stay linear: no `[\s\S]*?` / `[^>]+` regexes over
  attacker-controlled XML; use `elements()` and keep the inflate budget.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships. It is local only (`graphify-out/` is git-ignored).

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost). If graphify-out/ is missing, rebuild it the same way.
