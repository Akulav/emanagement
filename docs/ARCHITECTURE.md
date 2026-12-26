# e-Management: architecture

How the app is built and where each part lives. What the app does for its users is described in the [README](../README.md).

## In short

A single Node.js process (≥ 22.13) with [Fastify](https://fastify.dev): the JSON API, the interface files and Vue 3
served locally (`/vendor/vue.js`, from `node_modules`). No CDN, no build step, no telemetry. All data is in `data/` (or
`DATA_DIR`): the SQLite database (the built-in `node:sqlite` module) and the uploaded files.

```mermaid
flowchart LR
    B[Browser<br/>public/app.js · Vue 3] -->|/api/*| S[src/server.js<br/>Fastify]
    S --> DB[(src/db.js<br/>SQLite)]
    S --> F[(data/uploads)]
    S --> M[src/mail.js<br/>SMTP]
    S --> P[src/pdfsig.js<br/>signature verification]
    S --> K[src/backup.js<br/>export / import]
    B -.->|signing with the token| FV[FleetView agent<br/>MoldSign]
```

## Files

| File | Role |
|---|---|
| `src/server.js` | The Fastify app: sign-in and sessions, roles, all `/api/*` routes, uploads, the signing chain, security headers and CSP |
| `src/db.js` | The schema, the migrations and the uploads folder |
| `src/backup.js` | Full `.embackup` export and import |
| `src/mail.js` | E-mail notifications (the SMTP settings are in the database) |
| `src/mcp.js` | The MCP server for AI assistants (`POST /api/mcp`) |
| `src/pdfsig.js` | PDF signature verification (PAdES / CMS), on the server and offline |
| `src/ancore-md.pem` | The public certificates of the certification authorities in the Republic of Moldova, for `pdfsig.js` |
| `src/i18n.js`, `src/en.json` | The language of a request and the server's English texts |
| `public/` | The interface: `index.html`, `app.js`, `style.css`, `i18n.js` and `en.js` (languages), the icons |
| `scripts/check-i18n.js` | Verifies the translations (also in CI) |
| `scripts/make-icons.js` | Generates the icons |

## Languages

The Romanian text in the code is the key; the English dictionaries (`src/en.json`, `public/en.js`) map it to English. A
missing translation therefore falls back to Romanian, and `scripts/check-i18n.js` (run in CI) fails on missing texts,
unused entries and mismatched placeholders (`{0}`, `{1}`…).

- **Server** (`src/i18n.js`): `tr` uses the language of the current request, kept in an `AsyncLocalStorage`: the `X-Lang`
  header, then the account's language (`users.lang`), then the default (`default_lang` in the settings). `trFor(lang)`
  is for e-mails, which are written in the recipient's language; `trd` uses the default language, for audit details and
  the console. Errors thrown with `fail(code, text)` are translated automatically.
- **Interface** (`public/i18n.js`): the language chosen in this browser, then the default served by `/lang.js`.
  Changing it reloads the page. `en.js` is only loaded for English.
- **Stored values** (audit actions, absence types) stay in Romanian in the database and are translated on display, so
  the same log can be read in both languages.

## Accounts, roles and access

- **Roles:** `admin` (everything), `editor` (adds documents and changes their own), `user` (views and signs).
- **Sessions:** the `sid` cookie, with only the token hashes kept in the database. Signing out, changing the password or
  deactivating the account closes the session immediately. The first start creates `admin` with a random password (in the
  log and in `data/initial-admin-password.txt`), which must be changed at the first sign-in.
- **Who sees a document** (`accessClause`): administrators see all of them; everyone else sees those visible to all,
  those they created, those they were added to as a person or a signer, and those addressed to their unit or one above
  it. **All** document and file reads go through this rule.
- **Changing and deleting:** editors only change their own documents; a document someone has already signed can only be
  deleted by an administrator.
- Every `/api/*` route has a `preHandler` (`requireUser`, `requireEditor` or `requireAdmin`), and important changes go
  into the audit log.

## Files and preview

Uploaded files get a generated storage name. Only PDF, PNG and JPEG open in the browser (`INLINE_TYPES`); any other type
is downloaded (`application/octet-stream`) with `nosniff`, so that an uploaded file cannot run code in the page. Versions
saved by the in-page editor of the 1.x versions can still be downloaded (`file_versions`), as history.

## Signing

Only PDFs are signed, each with **its own chain** (`document_signers.file_id`): when uploading, the author chooses for
each PDF whether it is signed, by whom and in what order. The chains run in parallel; the same person can be in several
and signs each file. The signed version of a PDF is a `document_files` row whose `source_id` is the original (only the
latest one is kept, as it contains the earlier signatures). A refusal is recorded per file (`document_files.refused_*`):
that file's chain stops and its signatures are cancelled, while the other files carry on. 1.x data (one chain per
document) is converted at startup and after importing an old backup (`migrateSigning` in `db.js`).

1. The author picks the signers of each PDF, in order.
2. Each signer, in turn, signs with their personal token through **MoldSign**, using the bridge of the **FleetView** agent
   on their computer (see [fleet-manager](https://github.com/Akulav/fleet-manager)); the app issues a short-lived signing
   token (`/api/sign/token`) that the agent validates.
3. `pdfsig.js` verifies on the server the integrity, the cryptographic signature, the certificate chain up to a trusted
   authority and the timestamp. Content added after the last signature is reported as a warning. Revocation (OCSP / CRL)
   is not checked: it would need internet access.

## For information

A document sent for information (`documents.informare`, with an optional deadline in `review_until`) collects, for each
Word / Excel file, contributions from those who see it (`file_contributions`): their own version (also Word or Excel,
respectively) and / or a comment of at most 256 characters. All contributions are visible to those who see the document
and are downloaded through `/api/contributions/:id` (the same access rule). The in-page editor (ONLYOFFICE) of the 1.x
versions was removed.

## AI assistants (MCP)

`mcp.js` implements MCP over the stateless “Streamable HTTP” transport: every `POST /api/mcp` carries a JSON-RPC request
and gets a JSON response (no SSE, no sessions). Authentication (`requireToken`) uses personal tokens from the
`api_tokens` table (hash only, as for sessions), with an expiry date and either “read only” or “read and write” rights. It
runs before the body is read, so nobody without a token can make the server parse large requests. The token sets
`req.user` to its owner, so the tools go through the same rules: `accessClause` / `listDocuments` for reading, `readDoc` +
`createDocument` / `updateDocument` (shared with the form on the page) for writing. `audit()` adds `[AI: <token>]` to
every action. Access is off until the administrator turns it on (the `mcp_enabled` setting); turning it off, revoking the
token, changing the password and deactivating the account block tokens immediately. Tokens are not exported in backups
and are deleted on import.

## Backups

An `.embackup` file is a Brotli archive with the database and all files; every entry has a SHA-256 checksum, and a final
marker proves that the archive is complete. The import verifies everything in a temporary folder and only then replaces
the data, in a single transaction. An interrupted import cleans up its temporary folder at the next start. Backups made
by older versions, under a different extension, can still be imported.

## Checks

There are no automated tests yet. CI (`.github/workflows/ci.yml`) runs `npm ci`, checks the syntax of the files and the
translations, and starts the server. Changes are verified by running the server with a temporary `DATA_DIR` and another
`PORT`, never on the real `data/` folder.
