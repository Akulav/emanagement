# Changelog

Notable changes in e-Management. The format follows [Keep a Changelog](https://keepachangelog.com/) and the versions follow [Semantic Versioning](https://semver.org/) (see [docs/RELEASING.md](docs/RELEASING.md)).

## [Unreleased]

## [2.1.1] - 2026-12-27

### Fixed

- Changing **Settings → Default language** now also switches the administrator's own account. Before, a language picked earlier in the account menu kept winning, so the change seemed to do nothing, even after a reload.

## [2.1.0] - 2026-12-27

### Added

- **The whole app in English and Romanian**: pages, error messages, e-mails and MCP tools. Everyone picks their language on the sign-in page or in the account menu, and e-mails follow the recipient's choice. **Settings → Default language** covers the sign-in page and the audit log; a new installation takes it from `APP_LANG`.
- `scripts/check-i18n.js` (also in CI) fails when a text has no English translation.

### Changed

- The app and the repository are now simply called **e-Management** / `emanagement`. The database becomes `data/emanagement.db`: the existing file is renamed automatically at the first start, **after which an older version no longer finds it**, so make a backup before updating. New backups are `.embackup` files, new AI tokens start with `em_`, and the initial password is saved in `data/initial-admin-password.txt`. Old backups and tokens keep working.
- The README, the documentation and this changelog are in English.
- Importing many employees no longer blocks the server while their passwords are being prepared.

### Fixed

- File names longer than 200 characters keep their extension; before, a PDF with such a name could no longer be signed or opened. The same goes for long names inside the ZIP download.
- Importing a 1.x backup keeps the “for information” flag of the documents.
- An e-mail server that stops answering no longer keeps the saving of a document waiting indefinitely.
- A damaged signature in a PDF gives a clear message instead of an internal error.

### Security

- `/api/mcp` checks the token before reading the request, so nobody without a token can make the server load requests of up to 100 MB.
- Downloading a file while skipping its first byte (`Range`) is now recorded in the audit log.
- When administrators reset their own password on the accounts page, their other sessions are closed as well.
- Verifying a PDF with many forged signature ranges no longer uses hundreds of MB of memory; at most 100 signatures are examined.
- Content added to a PDF after its last signature is reported; before, the signature showed as valid without any remark.
- Spreadsheets with cells only in the last columns can no longer make text extraction produce huge amounts of padding.
- A refused backup import no longer leaves files behind in `data/uploads`, and an import invalidates pending signing tokens.
- Values starting with `=`, `+`, `-` or `@` in the exported list of temporary passwords are no longer run as formulas by Excel.

## [2.0.7] - 2026-12-21

### Changed

- **New document / Change document:** the window has the same height at every step, almost the whole screen (with a 32 px margin at the top and bottom), so it no longer jumps from one step to the next. The header with the steps and the “Back” / “Next” buttons stay in place, while long content (e.g. many tags) scrolls inside. Each step fills its height: the description grows, the file drop area takes the free space (and shrinks as the file list grows), the tag and signing panels have equal heights, and the four review cards share the screen evenly.

## [2.0.6] - 2026-12-21

### Fixed

- **New document, the “Tags and access” step:** a category with very many tags no longer leaves a large gap under the first column. A long category now continues in the next column (the title stays next to the first tags, and no tag is split in two), so all columns have the same height.

## [2.0.5] - 2026-12-21

### Changed

- **New document / Change document:** the window takes almost the full width of the screen (up to 2000 px, with a 32 px margin on each side). In the “Tags and access” step the tag categories are laid out in as many columns as fit (3 on a Full HD screen, 2 on a 1366 px laptop), each category staying whole, and the “Access” column has a fixed width (340–420 px), with the options, units and people one below the other.

## [2.0.4] - 2026-12-21

### Changed

- **New document / Change document:** the window is slightly wider (1260 px instead of 1080 px), and in the “Tags and access” step the tags get three fifths of the width, so that long tag lists take fewer rows.
- **Settings:** three equal, symmetrical columns: e-mail (SMTP), then AI assistants and the test e-mail, then export and import. The panels in each row have the same height, with their buttons at the bottom. The SMTP fields are no longer cramped: the server, the sender and the app address have their own row, “Security” is no longer cut off, and the e-mail test has its own panel.

### Security

- The indirect dependency `minimatch` (through `@fastify/static` → `glob`) updated to 11.0.20, for the advisories GHSA-cf2h-pxjq-68xw, GHSA-c859-jr93-m5j4 and GHSA-hqmv-qgp3-jx75.

## [2.0.3] - 2026-12-21

Documentation and release process only: the app does not change.

### Added

- [docs/API.md](docs/API.md): all `/api/*` routes and MCP tools, what each one does, how and why, with the required roles.

### Changed

- Versions follow the convention shared by all Akulav web apps ([docs/RELEASING.md](docs/RELEASING.md)): a `vX.Y.Z` tag runs the checks again, compares the tag with `package.json`, takes the notes from this file and publishes the source archives (.zip, .tar.gz) together with a file of SHA-256 checksums.
- CI (`ci.yml`) has the same two jobs as everywhere else: **Version** (`package.json` and this file have the same version) and **Checks** (`npm ci`, syntax, starting the server, `/api/me` requires a sign-in).
- The README uses the common format (badges, download link, list of documents).

## [2.0.2] - 2026-12-14

### Added
- **Versions on GitHub.** A `vX.Y.Z` tag publishes the version automatically, with the notes from this changelog and the
  source code. The README now has a “Download the latest version” link and version, download and build badges.

## [2.0.1] - 2026-12-07

### Fixed
- Long file names no longer stretch the document window or card: they are cut with “…”, and the full name appears on
  hover (the “Signing and information” step, files, signing, information, review).

## [2.0.0] - 2026-12-07

### Added
- **Signing per PDF.** Only PDF files are signed. When uploading, “To be signed” is ticked for each PDF and its signers
  and their order are chosen; PDFs have separate chains that run in parallel, and the same person can sign several PDFs
  of the same document (signing each one). Each PDF has its own signed version, state and signing buttons on the
  document card.
- **For information** (replaces reviewing): on Word / Excel files, anyone who sees the document uploads their own version
  and / or a comment of at most 256 characters, until an optional deadline. All contributions are visible in the
  document; the author can delete them, and people can delete their own while it is open.

### Changed
- Refusing to sign applies to one PDF: only that file's signatures are cancelled, and the author puts it back into
  circulation (with or without a new version); the document stays visible and the other PDFs carry on.
- Signing e-mails and reminders say which PDFs each person has to sign; a single e-mail per document.
- AI assistants (MCP): `signers` per file instead of `signer_ids`, `informare`, and `get_document` shows each file's
  chain, signed version and contributions.
- Existing data is converted automatically at startup (and when importing an old backup): a document's chain becomes the
  chain of each of its PDFs, a refusal moves to the files, and reviewing becomes “for information”.

### Removed
- Bundles of linked documents (“Add a linked document”, “Link to another document”); existing links disappear, the
  documents stay unchanged.
- The in-page document editor (ONLYOFFICE) and its settings. Versions saved by it can still be downloaded.

## [1.1.0] - 2026-11-30

### Added
- An MCP server for AI assistants (`/api/mcp`): searching and reading documents (including text from Word, Excel,
  PowerPoint and OpenDocument), verifying signatures, adding and changing documents, resending notifications. The
  assistant works on behalf of an employee, with their rights, through a personal token created from the “AI assistant”
  button. Access is off by default and is turned on in Settings; actions appear in the log with `[AI: …]`.
- The document form is now split into steps (general details, files, tags and access, signing and review, check), with a
  progress bar, validation of each step and a summary before saving. When changing a document you can jump straight to
  any step and save at any time.
- A discreet watermark with the name, username, date and time, repeated over the whole screen (also over windows and the
  editor): a screenshot shows who saw the information and when.

### Changed
- The account menu (AI assistant, changing the password, signing out) is a single button with the initials, in the top bar.
- Empty lists (documents, notifications) have an illustration, an explanation and an action (“Clear filters”, “New document”).

### Fixed
- When the FleetView signing bridge cannot be used, the message now gives the real cause instead of a general “not
  responding”: the agent refuses the site's address (a different `emanagement_url`), the browser blocks access to the
  local network, or the bridge is not enabled / has not started on that computer.

### Security
- Changing or resetting the password and deactivating the account revoke the person's AI tokens.
- **The audit log can no longer be altered unnoticed.** Every entry keeps the SHA-256 hash of the previous one and its
  own; an entry modified or removed from the middle, even directly in the database file, breaks the chain, and the Log
  page shows where. Today's entries can no longer be deleted even from outside the app. Older entries, from before this
  version, stay without a hash and are counted separately.
- A file opens in the browser only if its content, not just its name, is PDF, PNG or JPEG; otherwise it is downloaded.
- Programs and scripts (.exe, .msi, .bat, .cmd, .ps1, .vbs, .js, .hta, .lnk, .jar…) can no longer be uploaded, neither
  from the page nor through the AI assistant.
- Manual log clean-up can no longer fail right after midnight (times in the log are UTC).

### Performance
- New indexes for frequent lookups: a document's files, each person's documents to sign, the filters by tag, unit and
  person, one's own documents, sessions and log clean-up. On a test database with 50,000 documents, these queries are 4
  to 400 times faster.
- Files are sent in pieces on request (`Range` requests): the browser's PDF viewer shows the first page of a large file
  without waiting for the whole file. A download is logged once, not for every piece.

### Appearance
- The common palette of the Akulav apps: a blue-gray background and a blue accent (#2d6fe8, or #5b9dff in the dark
  theme), in both themes.

## [1.0.2] - 2026-11-21

### Security
- PDF signatures: intermediate certificates included in a signature count only if they are certification authority (CA)
  certificates; an ordinary certificate can no longer “issue” a certificate in someone else's name.
- The ONLYOFFICE editor can no longer overwrite a file after the document has received a signature.
- The audit log can no longer be modified (only cleaned up, and the clean-up is logged).
- Adding, changing and deleting categories and tags now appear in the audit log.

### Fixed
- A new document no longer loses its files if sending the e-mail to the signer fails.

### Changed
- The Geist font is served by the app (latin + latin-ext), without any request to other servers.
- Clean-up: unused styles and code removed.

### Removed
- The automatic upgrade of databases created before 1.0.1. Such a database must be started once with version 1.0.1, then
  with this one (the app explains this at startup).

## [1.0.1] - 2026-11-20

### Changed
- Documentation: a new architecture document (app structure, access rules, signing and backups), linked from the README.
