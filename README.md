<div align="center">

<img src="assets/icon.png" alt="e-Management" width="128" height="128">

# e-Management

**Internal document management for an institution: a registry, signing chains and notifications. Made by Akulav.**

A web app for the internal network, in English and Romanian. No telemetry. No CDN. No build step.

[![Version](https://img.shields.io/github/package-json/v/Akulav/emanagement?style=for-the-badge&label=version&color=1d4e89)](CHANGELOG.md)
[![Commits](https://img.shields.io/github/last-commit/Akulav/emanagement/main?style=for-the-badge&label=updated)](https://github.com/Akulav/emanagement/commits/main)
[![Build](https://img.shields.io/github/actions/workflow/status/Akulav/emanagement/ci.yml?branch=main&style=for-the-badge&label=build)](https://github.com/Akulav/emanagement/actions/workflows/ci.yml)

![Node.js](https://img.shields.io/badge/Node.js-22.13+-5FA04E?style=flat-square&logo=nodedotjs&logoColor=white)
![Fastify](https://img.shields.io/badge/server-Fastify-000000?style=flat-square&logo=fastify&logoColor=white)
![Vue](https://img.shields.io/badge/UI-Vue%203-4FC08D?style=flat-square&logo=vuedotjs&logoColor=white)
![SQLite](https://img.shields.io/badge/DB-SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)
![License](https://img.shields.io/badge/license-source--available-5c6270?style=flat-square)

[Features](#-features) · [Getting started](#-getting-started) · [Languages](#-languages) · [AI assistants](#-ai-assistants-mcp) · [Where the data lives](#-where-the-data-lives) · [Security](#-security) · [Documentation](#-documentation)

### [⬇ Download the latest version](https://github.com/Akulav/emanagement/releases/latest)

<sub>Every version is a <a href="https://github.com/Akulav/emanagement/releases">GitHub release</a> with the source archives (.zip, .tar.gz) and their SHA-256 checksums.</sub>

</div>

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 📄 Documents
- Listed by **document date** (not by the date they were added), grouped by month, with filters by category, tag and
  year, and search.
- **Categories and tags** defined by the administrator (e.g. “Human resources” → “Leave”).
- **Visibility** for all employees or only for the chosen units and people (a unit includes the units under it).
  The author and the administrators always see the document.
- **Home**: the start page shows what you have to sign (with deadlines), your documents being signed, favorites, new
  documents, documents for information and the colleagues absent today.
- **Favorites**: the star on a document keeps it at hand (a personal preference).
- **Light or dark theme**: from the account menu (by default, the system setting); the choice is kept in the browser.
- **Multiple selection**: “Select” on the Documents page downloads several documents as one ZIP archive (a folder for
  each document) or marks them as seen.
- Documents **without a date** (forms, templates) have their own group and their own option in the year filter.
- **Notifications**: the mailbox icon shows unseen documents and those waiting for your signature.
- **For information** (Word / Excel files): until an optional deadline, anyone who sees the document can upload their
  own version of the file and / or a comment (at most 256 characters). All versions and comments appear in the
  document, next to the file; the author can delete them, and people can delete their own while it is open.

</td>
<td width="50%" valign="top">

### ✍️ Signing chains, one per PDF
- **Only PDF files are signed.** When uploading, the author ticks “To be signed” for each PDF and picks the signers and
  their order. Each PDF has its own chain; different PDFs are signed in parallel, and the same person can be in the
  chains of several PDFs (and signs each one).
- Each signer, in turn, signs the PDF with the hardware token (MoldSign) or uploads the PDF signed in another app.
  The uploaded version must contain a valid signature; the original and the latest signed version are kept.
- The people whose turn it is get an **e-mail** (one per document, listing the PDFs they have to sign).
- A **refusal** applies to one PDF and needs a reason: that PDF's signatures are cancelled and the author puts it back
  into circulation (with or without a new version); the document's other PDFs carry on.
- **Absences**: on the “Employees” page the administrator records leave and business trips (type, from, to). While away,
  a person moves to the end of the signing order and colleagues see them marked “Absent until …”. With a
  **substitute**, the order does not change: the substitute sees the documents and signs instead.
- **Signing deadline** (optional): overdue documents are marked in red, and those whose turn it is get an e-mail
  reminder the day before the deadline and then daily (on working days, 9:00–18:00).

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🏢 Organization
- An **organization chart** everyone can see, as a diagram (a tree with collapsible branches, zoom, panning, search) or
  as a list; the administrator edits it right on the page.
- **Roles**: Administrator (manages everything), Editor (adds documents and changes their own), Employee (view only).
- **Users**: anyone who has signed documents cannot be deleted, only deactivated; a deactivated signer whose turn it is
  marks the chain as blocked.

</td>
<td width="50%" valign="top">

### 🛠️ Administration
- **Audit log**: the last 90 days, with manual clean-up that is itself logged.
- **Settings**: the e-mail server (SMTP), AI assistants, the default language and backup, on one page.
- Full **backup** in a single `.embackup` file (Brotli, SHA-256 for every entry); an import verifies the whole archive
  before replacing any data.

</td>
</tr>
</table>

## 🚀 Getting started

Requires [Node.js](https://nodejs.org) **22.13 or newer**. Download the source archive from the
[latest version](https://github.com/Akulav/emanagement/releases/latest) (or clone the repository), unpack it and run:

```bash
npm install
npm start
```

The app starts at `http://localhost:3080`. The first start creates the `admin` account with a random password, shown in
the server log and saved in `data/initial-admin-password.txt`. The app asks for a new password at the first sign-in and
then deletes that file.

At startup the server removes temporary folders left by an interrupted import and reports in its log any files that are
missing or belong to no document. On shutdown (Ctrl+C / SIGTERM) it finishes the requests in progress and closes the
database.

### Updating

From a new version's archive: stop the server, unpack over the app folder (`data/` is not part of the archive, so it
stays untouched), then run `npm install`. From a git clone:

```bash
git pull
npm install
```

Then restart the server. The data in `data/` (including the SMTP settings, kept in the database) stays as it was.

**From 2.0.7 or older:** the database file is renamed to `data/emanagement.db` at the first start. Make a backup first,
because an older version would no longer find it. Old backup files can still be imported, and existing AI tokens and
sessions keep working.

## 🌍 Languages

The whole app (pages, error messages, e-mails, MCP tools) exists in **English** and **Romanian**.

- Everyone picks their language on the sign-in page or in the account menu; the choice is saved with the account, and
  e-mails to that person use it too.
- **Settings → Default language** applies to the sign-in page, the details in the audit log and anyone who has not
  chosen. On a new installation it comes from the `APP_LANG` variable (`ro` if missing).
- Data entered by users (titles, categories, units) is never translated.

## 🤖 AI assistants (MCP)

The app is also an [MCP](https://modelcontextprotocol.io) (Model Context Protocol) server, at
`https://<app address>/api/mcp`. A compatible AI assistant (Claude Code, Claude Desktop, other MCP clients) can search,
read and, if allowed, add or change documents **on behalf of an employee, with exactly that employee's rights**.

1. The administrator turns access on in **Settings → AI assistants (MCP)** (off by default).
2. The employee opens **AI assistant** in the account menu and creates a personal token: read only, or read and write,
   valid from 1 to 365 days. The token is shown once, together with a configuration ready to copy.
3. The MCP client sends the token in the `Authorization: Bearer …` header. For Claude Code:

   ```powershell
   claude mcp add --transport http e-management https://documents.example.com/api/mcp --header "Authorization: Bearer em_…"
   ```

   Clients that only accept local (stdio) servers can use the bridge `npx mcp-remote <address> --header "Authorization: Bearer em_…"`.

| Tool | What it does |
| :-- | :-- |
| `whoami` | the user, the role and whether the token allows changes |
| `search_documents` | search by text, tags, category, period and state (mine to sign, unseen, created by me…) |
| `get_document` | all data of a document: files, tags, visibility, each PDF's signing chain, contributions for information |
| `read_file` | the text of Word, Excel, PowerPoint, OpenDocument and text files; whole PDFs and images (≤ 10 MB) |
| `verify_signatures` | verifies the signatures in a PDF |
| `list_people`, `list_units`, `list_categories` | employees, organization chart, categories and tags (for their ids) |
| `create_document`, `update_document` | add and change documents (editors and administrators, with a write token), with attached files and each PDF's signers |
| `remind_signer`, `mark_seen` | resend the signing e-mail; mark as seen |

An assistant **cannot** sign (signing needs the physical token), delete documents, manage accounts or change settings.
Every action appears in the audit log with `[AI: <token name>]`. Tokens can be revoked at any time (the administrator
sees all of them); changing or resetting the password and deactivating the account revoke them automatically.

## 📁 Where the data lives

Everything is in the app's `data/` folder (or in `DATA_DIR`):

| Path | Content |
| :-- | :-- |
| `data/emanagement.db` | the SQLite database (users, organization chart, tags, documents, signatures, SMTP settings) |
| `data/uploads/` | uploaded files, signed versions and contributions, under random names (the original name is in the database); they are not encrypted on disk |

The app uses no `.env` file. SMTP settings are not part of the backup export, because they belong to the server.

| Variable | Default | Purpose |
| :-- | :-- | :-- |
| `PORT` | `3080` | the server's port |
| `HOST` | `0.0.0.0` | the address it listens on |
| `DATA_DIR` | `./data` | the database (`emanagement.db`) and the uploaded files (`uploads/`) |
| `APP_LANG` | `ro` | the default language of a new installation: `ro` or `en` (later changed in Settings) |
| `TRUST_PROXY` | `loopback` | the trusted HTTPS proxy (nginx, IIS): its IP/CIDR address, `1` = a single proxy in front, `true` = any |

## 🔐 Security

Built in: scrypt passwords (at least 10 characters), 30-day sessions (extended while in use) in an `HttpOnly` +
`SameSite=Strict` cookie, origin checks on requests that change data, CSP / HSTS / anti-clickjacking / COOP headers,
temporary lockout after failed sign-ins and password changes, an audit log, an access check on every file download,
unauthorized uploads refused before anything is written to disk, and at most one signing e-mail resend every 5 minutes.
Account data disappears from the page as soon as you sign out or the session expires.

The audit log is a hash chain (SHA-256): every entry contains the hash of the one before it, so an entry modified or
removed from the middle, even directly in the database file, shows up on the Log page. Today's entries cannot be deleted
even from outside the app. A file opens in the browser only if its content (not just its name) is PDF, PNG or JPEG.
Programs and scripts (.exe, .msi, .bat, .ps1, .js, .vbs…) cannot be uploaded.

To take care of when installing:

- **HTTPS is required**, through a proxy (the app itself only speaks HTTP). A proxy on the same machine is recognized
  automatically; for one on another machine, set `TRUST_PROXY` to its address.
- An **encrypted disk** for the `data/` folder: the app does not encrypt the files, the database or the SMTP password.
- An **antivirus** on the server: uploaded files are not scanned.
- The **app address** filled in under Settings, so that links in e-mails do not depend on the address in the request.
- Backup files kept safe: they contain all documents and the password hashes.
- There is no two-factor sign-in; administrator accounts need long, unique passwords.
- Certificate **revocation is not checked** when verifying signatures (that needs internet access), and a signature from
  an unknown certification authority is accepted with a warning. Check the signer's name in the signature details.

<details>
<summary><b>🛠️ For developers: structure and checks</b></summary>

### Structure

- `src/db.js`: the SQLite schema (`node:sqlite`), initial data, passwords (scrypt).
- `src/server.js`: the Fastify server and all `/api` routes.
- `src/backup.js`: full export and import.
- `src/mail.js`: signing e-mails (nodemailer).
- `src/mcp.js`: the MCP server for AI assistants (`/api/mcp`, personal tokens, text extraction from Office files).
- `src/i18n.js`, `src/en.json`: the server's language layer and its English texts.
- `public/`: the interface (Vue 3 without a build step, served locally, no CDN), its language layer (`i18n.js`, `en.js`)
  and the icons (`favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-512.png`, listed in `manifest.webmanifest`).
- `scripts/check-i18n.js`: verifies that every text has an English translation (`npm run check:i18n`).
- `scripts/make-icons.js`: regenerates the icons (`node scripts/make-icons.js`), without dependencies.

### Automated checks

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every push and pull request: it checks the version
(`package.json` and CHANGELOG.md agree, `bash .github/scripts/version.sh`), installs the dependencies from
`package-lock.json`, checks the syntax of every source file and the translations, then starts the server on an empty data
folder and verifies that the page, the scripts and the API respond.

### Publishing a version

The convention is the same in every Akulav web app ([docs/RELEASING.md](docs/RELEASING.md)):

1. Note the changes under `## [Unreleased]` in [CHANGELOG.md](CHANGELOG.md), then turn the section into
   `## [X.Y.Z] - YYYY-MM-DD` and set the same version in `package.json` (`npm version X.Y.Z --no-git-tag-version`).
2. Check: `bash .github/scripts/version.sh` prints the version or says what does not match.
3. Commit (`vX.Y.Z: …`), then push a `vX.Y.Z` tag (`git tag vX.Y.Z && git push origin main vX.Y.Z`).
4. [`.github/workflows/release.yml`](.github/workflows/release.yml) runs the checks again, confirms that the tag matches
   `package.json`, takes the notes from the changelog and publishes the version on GitHub with the source archives
   (.zip, .tar.gz; only files in git, without `data/` and `node_modules/`) and `emanagement-X.Y.Z-SHA256SUMS.txt`.

</details>

## 📚 Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): how the app is built, access rules, signing and backups
- [docs/API.md](docs/API.md): the full API reference: every route with its input, response and errors, what it does, how and why, including the MCP server
- [docs/RELEASING.md](docs/RELEASING.md): versions, the changelog and how a tag becomes a GitHub release with checksums
- [CHANGELOG.md](CHANGELOG.md): what changed in each version
- [Releases](https://github.com/Akulav/emanagement/releases): the source code of every published version, with SHA-256 checksums
- [CLAUDE.md](CLAUDE.md): notes and rules for working on the code

## 🙏 Thanks

Built with [Fastify](https://fastify.dev), [Vue 3](https://vuejs.org) and [nodemailer](https://nodemailer.com). The
[Geist](https://vercel.com/font) font (SIL OFL 1.1, `public/fonts/OFL.txt`) is served by the app, without a CDN.

---

<div align="center">

**Made with ❤️ by [Akulav](https://github.com/Akulav)**

<sub>© 2026 Akulav. Source-available under the <a href="LICENSE">Akulav Source-Available License</a>.</sub>

</div>
