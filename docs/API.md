# API reference

All HTTP routes of e-Management, checked against the code in `src/server.js` (the app's routes) and `src/mcp.js` (the MCP server for AI assistants). For each group: what the routes do, how they work and why they exist.

Contents: [Conventions](#conventions) · [Page and static files](#page-and-static-files) · [Session, password and language](#session-password-and-language) · [Tokens for AI assistants](#tokens-for-ai-assistants) · [Organization chart and absences](#organization-chart-and-absences) · [Units](#units-admin) · [Users](#users-admin) · [Categories and tags](#categories-and-tags) · [Documents](#documents) · [Seen and favorites](#seen-and-favorites) · [Files](#files) · [Signing PDFs](#signing-pdfs) · [Signing with the token (the FleetView bridge)](#signing-with-the-token-the-fleetview-bridge) · [For information](#for-information-contributions) · [Settings](#settings-admin) · [Audit log](#audit-log-admin) · [Backup](#backup-admin) · [MCP server](#mcp-server-ai-assistants) · [Automatic tasks](#automatic-tasks)

## Conventions

**Address.** The server listens on `HOST:PORT` (default `0.0.0.0:3080`). Bodies and responses are JSON, except for uploads (`multipart/form-data`), downloads and the backup import (a binary stream). Responses under `/api/` carry `Cache-Control: no-store`.

**Authentication.** The `sid` cookie (HttpOnly, `SameSite=Strict`, `Secure` over HTTPS), valid for 30 days and extended automatically while the user is active (at most once an hour). The database only keeps the SHA-256 hash of the session token (the `sessions` table), so a copy of the database cannot be used to take over sessions. Exceptions: `/api/login` and `/api/logout` (open), `/api/sign/validate` (the signing token in the body) and `/api/mcp` (a personal `Bearer` token).

**Roles** (the “Access” column):

| Access | Who | Check |
| --- | --- | --- |
| Open | anyone | — |
| Employee | any active account | `requireUser` |
| Editor | the `editor` and `admin` roles | `requireEditor` (the `user` role gets `403`) |
| Admin | the `admin` role | `requireAdmin` |

An account with an initial or reset password (`must_change`) gets `403 Change your password first.` on every route except `GET /api/me`, `PUT /api/me/lang` and `POST /api/password`.

**Language.** Messages come in Romanian (`ro`) or English (`en`), chosen in this order: the `X-Lang` request header, the language saved on the account, the default language in Settings. This document quotes the English messages.

**Document visibility.** Every read of a document or file goes through `accessClause(user)`: the administrator sees everything; everyone else sees a document if it is visible to all (`visibility = 'all'`), if they created it, are named in it, are one of its signers, if their unit (or one above it) is named, or if they are today's substitute for an absent signer. An invisible document answers `404`, exactly like a missing one, so that nobody can find out which documents exist. **Changing**: administrators can change any document, editors only the ones they created (`canEdit`).

**CSRF.** On top of `SameSite=Strict`, any request other than `GET`/`HEAD` that sends an `Origin` header with a host different from `Host` is refused (`403 Request refused: unknown origin.`).

**Errors** look like `{ "error": "<a sentence for the user>" }`: `400` wrong data, `401` not signed in / wrong password, `403` not allowed, `404` missing or invisible, `409` conflict, `413` file or request too large, `416` invalid byte range, `429` too many attempts, `500` internal error (the details stay in the server log).

**Input validation.** Single-line texts go through `str()` (no tabs, line breaks or control characters), long texts through `text()`, file names through `fileName()` (no path, no bidirectional characters, no trailing dots or spaces; long names are shortened but keep their extension). Dates are `YYYY-MM-DD` and must exist in the calendar.

**Security headers** on every response: a strict `Content-Security-Policy` (scripts only from the server; `connect-src` additionally allows only the local FleetView bridge `http://127.0.0.1:48625`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Cross-Origin-Opener-Policy`/`-Resource-Policy: same-origin`, a `Permissions-Policy` without camera, microphone and location, and HSTS over HTTPS. Downloaded files (`/api/files/…`) do not get the app's CSP, so that the browser's PDF viewer works.

**Audit log.** All changes (users, documents, signatures, settings), sign-ins (successful and failed) and file downloads are written to the audit log, a hash chain that cannot be altered unnoticed (see [Audit log](#audit-log-admin)).

## Page and static files

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/`, `/app.js`, `/i18n.js`, `/en.js`, `/style.css`, `/theme.js`, the icons | Open | the Vue app in `public/` (`@fastify/static`) |
| GET | `/lang.js` | Open | a script that sets `window.EM_DEFAULT_LANG` to the default language, for visitors who have not chosen one |
| GET | `/vendor/vue.js` | Open | Vue 3 (the ESM browser build) from `node_modules`, cached for a day |
| * | any other path | — | `404 { error: "The page or resource does not exist." }` |

**Why Vue is served locally:** the app runs on an internal network, without access to CDNs; nothing is loaded from other servers.

## Session, password and language

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/api/login` | Open | `{ username, password }` | `{ ok }` and the `sid` cookie |
| POST | `/api/logout` | Open | | `{ ok }`, deletes the session and the cookie |
| GET | `/api/me` | Employee (also with `must_change`) | | `{ id, username, full_name, position, email, unit_id, role, must_change, created_at, lang, mailEnabled }` |
| PUT | `/api/me/lang` | Employee (also with `must_change`) | `{ lang: "ro" \| "en" }` | `{ ok }` |
| POST | `/api/password` | Employee (also with `must_change`) | `{ current, next }` | `{ ok }` |

- **Signing in** compares the password (scrypt, random salt) in constant time; if the user does not exist, it compares with a dummy hash (`DUMMY_HASH`), so that the response time does not reveal which accounts exist. Wrong attempts are counted per *IP + username* (8) and per *IP* (60); past the limit there is a 10-minute pause (`429`). Deactivated accounts cannot sign in. Expired sessions are deleted at every sign-in.
- **`/api/me`** tells the page who the user is, their role, whether they must change their password and whether e-mail is configured (`mailEnabled`).
- **`/api/me/lang`** saves the language on the account (`400` for any other value). **Why**: e-mails are sent when the person is not in the app, so the server must know their language.
- **Changing the password** needs the current one (8 wrong attempts → a 10-minute pause, so that a session left open cannot be used to guess it); the new one must have 10–200 characters, differ from the current one and not be trivial. Then the user's other sessions are closed, **their AI tokens are revoked** and their signing tokens disappear (a password is often changed after a compromise). When `admin` changes the password for the first time, the file `data/initial-admin-password.txt` is deleted.

## Tokens for AI assistants

The personal tokens with which an AI assistant (Claude or another MCP client) works through [`/api/mcp`](#mcp-server-ai-assistants) on behalf of the user.

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/tokens` | Employee | | `{ enabled, url, tokens: [{ id, name, can_write, created_at, expires_at, last_used_at }], all? }` |
| POST | `/api/tokens` | Employee | `{ name, days?: 1–365, can_write?: boolean }` | `{ id, token, url }` |
| DELETE | `/api/tokens/:id` | Employee (their own) / Admin (any) | | `{ ok }` |

- `enabled` says whether the administrator allows AI assistants (creating a token answers `403` when not); `url` is the MCP server's address (from “App address” in Settings, or the address of the request). The administrator also gets `all`, everyone's tokens, to be able to revoke them.
- **Creating**: a name (e.g. “Claude on my laptop”), valid for 90 days by default, `can_write` only when asked for explicitly; at most 10 active tokens per person. The token (`em_…`) **is shown once**: the database only keeps its SHA-256 hash.
- Someone else's token answers `404` (except for the administrator). Creation and revocation appear in the audit log.

## Organization chart and absences

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/directory` | Employee | | `{ units, users, absences, absenceKinds, today }` |
| POST | `/api/absences` | Admin | `{ user_id, kind, from_date, to_date, note?, substitute_id? }` | `{ id, movedDocs }` |
| DELETE | `/api/absences/:id` | Admin | | `{ ok, movedDocs }` |

- **`/api/directory`** is the organization chart and the list of active employees (name, position, e-mail, phone, unit), visible to all employees, plus current and planned absences. Only the administrator sees an absence's note.
- **An absence** has a current or future period, a `kind` from the `absenceKinds` list (the Romanian values are the identifiers; the page translates them) and, optionally, a **substitute** (another active employee). **Why**: while a signer is away, the substitute sees the documents they have to sign and can sign instead. If adding or cancelling an absence changes whose turn it is to sign, the new signer is notified by e-mail; `movedDocs` says for how many documents the turn moved.

## Units (admin)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| POST | `/api/units` | `{ name, type?, parent_id?, sort? }` | `{ id }` |
| PUT | `/api/units/:id` | `{ name, type?, parent_id?, sort? }` | `{ ok }` |
| DELETE | `/api/units/:id` | | `{ ok }` |

Units form a tree (management, directorate, service, section…). The parent must exist and cycles are refused (`400`). A unit with units or employees under it cannot be deleted (`400`): move them first. Units matter for visibility: a document restricted to a unit is seen by its employees and by those of **all units under it**, because each user is matched through the `unitChain` (their unit and all those above it).

## Users (admin)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/users` | | `[{ id, username, full_name, position, email, phone, unit_id, role, active, must_change }]` |
| POST | `/api/users` | `{ username, full_name, password, role?, unit_id?, position?, email?, phone?, active? }` | `{ id }` |
| PUT | `/api/users/:id` | the same fields; `password` optional (reset) | `{ ok, blockedDocs }` |
| DELETE | `/api/users/:id` | | `{ ok }` |
| POST | `/api/admin/import-people` | `{ rows: [{ full_name, username, email?, phone?, position?, path: [...] }], parent_id?, dry_run? }` | `{ units, created, skipped, dry_run }` |

- **Validation**: username of 3–40 characters (lowercase Latin letters, digits, `.`, `-`, `_`), unique; role `admin`, `editor` or `user`; valid e-mail and phone. A new account and a reset password have `must_change`, so the password is changed at the first sign-in.
- **Safeguards**: you cannot deactivate or delete your own account; at least one active administrator must remain. Resetting a password or deactivating an account closes its sessions and revokes its AI and signing tokens (when administrators reset their own password here, only the current session stays open). `blockedDocs` says for how many documents it was the deactivated person's turn (their chains wait until reactivation or a substitute).
- **Deleting** is refused for anyone who has already signed documents: signatures must stay in the history, so the account can only be deactivated. Otherwise, files where it was that person's turn move to the next signer, who is notified.
- **The bulk import** takes the rows of a CSV read in the browser (at most 2000). The units in `path` (top to bottom) are matched by name, ignoring diacritics and case, and only the missing ones are created; existing accounts (same username or e-mail) stay untouched and appear in `skipped` with the reason. New accounts have the `user` role and a temporary 12-character password without easily confused characters (`0/O`, `1/l/I`), returned in `created`. **With `dry_run: true` nothing is saved**: everything runs in a transaction that is rolled back at the end, so that the administrator sees exactly what would happen.

## Categories and tags

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/categories` | Employee | | `[{ id, name, color, sort, tags: [{ id, category_id, name }] }]` |
| POST | `/api/categories` | Admin | `{ name, color? }` | `{ id }` (at the end of the list) |
| PUT | `/api/categories/:id` | Admin | `{ name, color?, sort? }` | `{ ok }` |
| POST | `/api/categories/order` | Admin | `{ ids: [...] }` | `{ ok }` |
| DELETE | `/api/categories/:id` | Admin | | `{ ok }` |
| POST | `/api/tags` | Admin | `{ name, category_id }` | `{ id }` |
| PUT | `/api/tags/:id` | Admin | `{ name }` | `{ ok }` |
| DELETE | `/api/tags/:id` | Admin | | `{ ok }` |

Categories (with a `#rrggbb` color) group the tags used to classify documents and order the sidebar. `categories/order` takes the **complete** list of ids in the new order; if a category was added or deleted in the meantime it answers `400` (“Reload the page”), so that an old order does not overwrite the new one.

## Documents

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| GET | `/api/documents` | Employee | | the list of visible documents |
| POST | `/api/documents` | Editor | `multipart`: the `data` field (JSON) + the files | the created document |
| PUT | `/api/documents/:id` | Editor (their own) / Admin | the same | the changed document |
| DELETE | `/api/documents/:id` | Editor (their own, without signatures) / Admin | | `{ ok }` |
| GET | `/api/documents/zip?ids=1,2,3` | Employee | | a ZIP archive |
| POST | `/api/documents/:id/remind` | Editor (their own) / Admin | | `{ mail }` |

- **The list** (`listDocuments`) contains, for each visible document: title, number, date, description, visibility, information and deadlines, author, tags, named units and people, files (with signed versions, refusals and contributions), signing chains with whose turn it is, and the personal state (seen, favorite). The page loads it once and filters it locally.
- **The fields in `data`**: `title` (required, ≤ 300), `number` (≤ 60), `doc_date` (or empty: forms, templates), `description` (≤ 5000), `visibility` (`all` or `restricted`, with `unitIds` and `userIds`), `tagIds`, `informare` (for information) with an optional `review_until`, `sign_until` (the signing deadline), `signers` and, when changing, `removeFileIds`.
- **`signers`** gives the signing chain of **each PDF**, in signing order: `{ "f12": [id, …] }` for the existing file 12, `{ "n0": [id, …] }` for the first file uploaded now. New signers must have an active account (otherwise the chain would block). **Why per file**: a case often has several PDFs signed by different people, and refusing one must not stop the others.
- **Files**: at most 10 per upload, 50 MB each; programs and scripts (`.exe`, `.js`, `.ps1`, `.lnk`, `.iso`… the `BLOCKED_EXT` list) are refused. They are written straight to disk under a random name (`data/uploads/<hex>`); on any error those already written are deleted. New signers whose turn it is get an e-mail.
- **Deleting** a document that already has signatures is allowed only for the administrator (`403`); its files are deleted from disk.
- **ZIP**: at most 500 visible documents, a folder for each (`<date> <number> <title>`), with unique names that keep their extension; if the archive would exceed the limits, `400`. The documents become “seen” and the download is logged. The archive is generated as a stream, without temporary files.
- **`remind`** resends the e-mail to the signers whose turn it is, at most once every 5 minutes for the same document (`429`), so that signers are not flooded. `400` if nobody is waiting.

## Seen and favorites

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/api/documents/:id/seen` | Employee | | `{ ok }` |
| POST | `/api/documents/seen-many` | Employee | `{ ids: [...] }` | `{ ok, count }` |
| POST | `/api/documents/seen-all` | Employee | | `{ ok }` |
| POST | `/api/documents/:id/favorite` | Employee | `{ on?: boolean }` | `{ ok }` |

“Unseen” is the app's notification: new documents, or those with a new version, are highlighted until the user opens them. Opening a file or signing marks the document as seen automatically. The star (favorite) is a personal preference that does not affect anyone else; `on: false` removes it. Invisible documents are ignored (`404` for a single one).

## Files

| Method | Path | Access | Response |
| --- | --- | --- | --- |
| GET | `/api/files/:id` | Employee (visible document) | the file (`?download=1` forces a download) |
| GET | `/api/files/:id/signatures` | Employee | `{ name, signatures: [...] }` |
| GET | `/api/files/:id/versions` | Employee | `[{ id, version, size, edited_by_name, created_at }]` |
| GET | `/api/file-versions/:id` | Employee | the old version, as a download |

- **Serving** (`sendStored`): only PDF, PNG and JPEG open in the browser, and only if the **content** really is of that type (the first bytes, `MAGIC`); anything else is downloaded as `application/octet-stream`. **Why**: an uploaded HTML or SVG can never run as a page of the app. Partial requests (`Range`) are accepted, so that the PDF viewer shows the first page without waiting for the whole file. A download is logged when its first byte is requested, or at the first piece asked for within 10 minutes, so that skipping the start of the file does not hide it; the following pieces are not logged again. The file name is sent as ASCII plus UTF-8 (`filename*`).
- **`signatures`** verifies a PDF's electronic signatures **on the server and offline** (`src/pdfsig.js`): for each signature, who signed, when, whether the document was changed after signing, whether the certificate is trusted (against the bundled certificates in `src/ancore-md.pem` and any `.pem`/`.cer`/`.crt`/`.der` files added in `data/ancore/`) and what the problems are. Data added after the last signature gives a warning; at most 100 signatures are examined. `400` for files that are not PDFs.
- **`versions`** are the earlier versions of files changed with the in-page editor of the 1.x versions (removed in 2.0), kept as history.

## Signing PDFs

Every PDF has its own chain of signers. The signer whose turn it is (or their substitute, while they are absent) downloads the current version, signs it with the token and uploads the signed PDF, which becomes the version the next one signs.

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/api/files/:id/sign` | whoever's turn it is | `multipart`: one file (+ `data: { method? }`) | `{ ok, mail }` |
| POST | `/api/files/:id/refuse` | whoever's turn it is | `{ reason, confirm: true }` | `{ ok, canceled, mail }` |
| POST | `/api/files/:id/resume` | Editor (their own) / Admin | optional `multipart` with the new PDF | `{ ok, mail }` |

- **Signing** checks, *before* writing anything to disk, that it is the user's turn (`403` otherwise). Then, for a PDF: the uploaded file must be a PDF by content, contain at least one signature and no invalid one, **keep every signature of the current version and add at least one** (`pdfsig.signatureIds`), and not be identical (SHA-256) to the original or the existing version. **Why**: the signer whose turn it is cannot replace the content with another PDF they signed, nor send back the earlier unsigned version. Trust in the certificate does not block the upload; it shows during verification. Everything is applied in a transaction that checks the turn again (the author may change the chain in the meantime). Only the latest signed version is kept (it contains the earlier ones). The next signer gets an e-mail (`mail` says who it was sent to).
- **Refusing** needs an explanation (≥ 5 characters, ≤ 2000) and a confirmation. The signatures on that file are cancelled (the signed version is deleted), its chain stops, and the author gets an e-mail with the reason and with the people whose signatures were cancelled. The document's other files carry on.
- **Putting back into circulation** (only for a refused file; `409` if already done) can replace the original with a new PDF; the document then shows up as “unseen” again for the others. Signing starts again from the file's first signer.
- Old files that are not PDFs, with a chain from the 1.x versions, can only be uploaded, without signature verification.

## Signing with the token (the FleetView bridge)

Signing with the physical token (MoldSign) goes through the FleetView agent on the user's computer, which listens locally on `http://127.0.0.1:48625`. The browser does not contact MoldSign directly.

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/api/sign/token` | Employee | | `{ token, bridge }` |
| POST | `/api/sign/validate` | the signing token | `{ token }` | `{ ok, user: { username, name } }` |

**How**: the page requests a signing token (32 random bytes, valid for 15 minutes, bound to the user; at most 5 active per person, the oldest are dropped) and sends it to the FleetView agent at the `bridge` address as a `Bearer`. The agent, which does not have the user's cookie, confirms it server-to-server through `/api/sign/validate`, then signs the PDF with the hardware token, and the page uploads the result through `/api/files/:id/sign` with `method: "moldsign"`. The tokens are kept only in memory, as hashes, and disappear when the password changes, when the account is deactivated or deleted, and after a backup import. **Why**: the local agent can learn who is signing without ever receiving the user's session.

## For information (contributions)

A document sent “for information” (with an optional deadline, the last day included) lets anyone who sees it upload their own version of a Word or Excel file and/or a short comment.

| Method | Path | Access | Body | Response |
| --- | --- | --- | --- | --- |
| POST | `/api/files/:id/contributions` | Employee (visible document) | `multipart` (one file + `data: { comment }`) or JSON `{ comment }` | `{ id }` |
| GET | `/api/contributions/:id` | Employee | | the uploaded version, as a download |
| DELETE | `/api/contributions/:id` | the contributor (while it is open) / the document's author / Admin | | `{ ok }` |

The file must be of the same family as the original (Word: `.docx .doc .odt .rtf`; Excel: `.xlsx .xls .ods .csv`); the comment has at most 256 characters; at most 10 contributions per person for a file, so that the disk cannot be filled up. After the deadline contributions are refused (`400`). All contributions are visible to those who see the document; the download carries the contributor's name.

## Settings (admin)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/admin/settings` | | `{ smtp_host, smtp_port, smtp_secure, smtp_user, smtp_from, app_url, has_password, mcp_enabled, default_lang }` |
| PUT | `/api/admin/settings` | the same fields + `smtp_pass?`, `clear_password?`, `mcp_enabled?`, `default_lang?` | the settings |
| POST | `/api/admin/settings/test` | `{ to }` | `{ ok }` |

The settings are kept in the database, so they survive app updates (there is no `.env`). **The SMTP password is never sent back** (`has_password` only says whether there is one) and changes only when filled in. `app_url` (`http(s)://…`) is the address in e-mail links; without it, the address last seen in an administrator's browser is used, never the `Host` header of other users (it could be forged, and e-mails to colleagues would lead to another site). `mcp_enabled` allows or stops AI assistants for the whole institution. `default_lang` (`ro` or `en`) is the language of the sign-in page, of the details in the audit log and of anyone who has not chosen one. The test sends a real e-mail through the saved SMTP server.

## Audit log (admin)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/admin/audit` | | `{ rows: [{ id, at, username, ip, action, details }], total, oldest, retentionDays, integrity }` |
| POST | `/api/admin/audit/prune` | `{ until: "YYYY-MM-DD" }` | `{ deleted }` |

- **Integrity**: every entry contains the hash of the previous one (`prev_hash` → `hash`), and `integrity` (`verifyAudit`) recomputes the chain: `{ ok, checked, legacy }` or, if an entry was modified or is missing, `{ ok: false, brokenAt, reason }`. Database triggers make the rows read-only and refuse deleting today's. The latest 2000 entries are returned.
- **Language**: `action` is always the Romanian identifier stored in the database (the page translates it); `details` is written in the default language at the time of the action.
- **Clean-up** deletes entries up to and including a date before today; today always stays, and the clean-up itself is logged. The last 90 days are kept automatically.

## Backup (admin)

| Method | Path | Body | Response |
| --- | --- | --- | --- |
| GET | `/api/admin/export` | | `emanagement-backup-<date>.embackup` (a stream) |
| POST | `/api/admin/import` | `Content-Type: application/octet-stream`, the archive itself | `{ documents, users, created_at, … }` |

The export contains the whole database and all files (`src/backup.js`), generated as a stream. The import reads the archive as a stream (it can be many GB), verifies it and applies it; only one import at a time (`409`). If the archive is damaged or is not an e-Management backup: `400`, **nothing was changed** and no files are left behind. An import signs everyone out and removes all AI and signing tokens. Backups made by older versions are accepted, and 1.x data (one signing chain per document) is converted after the import (`migrateSigning()`). An interrupted import leaves an `import-…` folder, deleted at the next start.

## MCP server (AI assistants)

### POST `/api/mcp`
- **Access:** `Authorization: Bearer em_…` (a personal token, see [Tokens](#tokens-for-ai-assistants)), as long as the administrator allows AI assistants. The token is checked before the body is read. Tokens created by older versions, with a different prefix, stay valid until they expire. `GET` and `DELETE` answer `405` (the server opens no streams and keeps no sessions).
- **Body:** JSON-RPC 2.0 (one request or a batch of at most 50), the stateless MCP “Streamable HTTP” transport, protocol versions `2025-06-18`, `2025-03-26`, `2024-11-05`. The body can have up to 100 MB (attached files come as base64). A notification gets `202` without a body.
- **Errors:** `401` invalid, expired or revoked token (with `WWW-Authenticate`; 30 wrong attempts from one IP → a 10-minute pause, `429`), `403` AI assistants are off or the owner must change their password; JSON-RPC errors use the standard codes (`-32600`, `-32601`, `-32602`).
- **How:** the assistant acts **on behalf of the token's owner, with exactly the same rights**: documents go through `accessClause`, changes through the same functions as the form on the page (`createDocument`, `updateDocument`), and the audit log records every action with the token's name. A “read only” token cannot change anything. Tool descriptions and messages come in the owner's language (or the one in `X-Lang`).
- **What an assistant cannot do:** sign (it needs the physical token), delete documents, manage accounts or settings.

**The tools** (`tools/list`, `tools/call`):

| Tool | Type | What it does |
| --- | --- | --- |
| `whoami` | read | The user, role, unit, whether the token allows changes, the server's date |
| `search_documents` | read | Searches visible documents by text (ignoring diacritics and case), tags, periods and states (`my_turn`, `waiting_others`, `unseen`, `mine`, `unsigned`) |
| `get_document` | read | A document with its files, signing chains and contributions |
| `read_file` | read | A file's content: the text of Word/Excel/PowerPoint (extracted with the app's own ZIP reader, with a decompression budget against archive “bombs”), plain text, or whole PDFs and images up to 10 MB |
| `verify_signatures` | read | Verifies a PDF's signatures, like `/api/files/:id/signatures` |
| `list_people`, `list_units`, `list_categories` | read | The employees, the organization chart and the categories with their tags |
| `create_document`, `update_document` | write | Creates or changes a document (the form's fields, files as base64, at most 10 × 50 MB) |
| `remind_signer` | write | Resends the e-mail to the signers whose turn it is |
| `mark_seen` | write | Marks documents as seen |

## Automatic tasks

No routes, but part of the server's behavior:

- **Signing reminders**: on working days, between 9:00 and 18:00, from the day before the signing deadline and then daily while it is overdue, the person whose turn it is (or their substitute) gets an e-mail, at most one a day (checked every 30 minutes).
- **The audit log** keeps the last 90 days (cleaned up at startup and then daily, and logged).
- **At startup**: the folders of an interrupted import are deleted; files without a document and files missing from `data/uploads` are reported in the server log (they are not deleted automatically).
- **Clean shutdown** (`SIGINT`/`SIGTERM`): requests in progress finish, then the database is closed.
