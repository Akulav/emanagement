# Versions and releases

e-Management follows the same versioning and release convention as every Akulav web app (AkulavBox, AutoNode, Workshop, GirlfriendAI, e-Management, Michelle, University Archive).

## Versions

- **[Semantic Versioning](https://semver.org/)**: `MAJOR.MINOR.PATCH`. An incompatible change (data, configuration or API that no longer works as before) → major; a new feature → minor; a fix → patch.
- **A single version file**, the source of truth: `version` in `package.json` (`package-lock.json` carries the same number; `npm version X.Y.Z --no-git-tag-version` changes both). The MCP server reports it in `serverInfo`.
- **`CHANGELOG.md`** in the [Keep a Changelog](https://keepachangelog.com/) format. Work in progress sits under `## [Unreleased]`; on release the section becomes `## [X.Y.Z] - YYYY-MM-DD`, with the subsections `### Added`, `### Changed`, `### Fixed`, `### Removed` or `### Security`. The newest version is always on top.
- **The release commit** is called `vX.Y.Z: <what changed, in short>` and gets the tag **`vX.Y.Z`**.

## Releasing

1. Change the version and move the notes from `[Unreleased]` under a new `## [X.Y.Z] - YYYY-MM-DD` heading.
2. Check locally: `bash .github/scripts/version.sh` prints the version or says what does not match.
3. Commit `vX.Y.Z: …`, tag `vX.Y.Z`, then push the commit and the tag.

The tag starts [`.github/workflows/release.yml`](../.github/workflows/release.yml):

1. the CI checks run again ([`ci.yml`](../.github/workflows/ci.yml), called as a reusable workflow);
2. `version.sh vX.Y.Z` verifies that the tag equals `package.json` and that `CHANGELOG.md` has that version's section, which it prints;
3. `gh release create` publishes the version on GitHub with that section as its notes. GitHub attaches **Source code (zip)** and **Source code (tar.gz)** by itself (only files in git: without `data/` and `node_modules/`);
4. the two archives are downloaded exactly as the release page serves them, and their SHA-256 checksums are uploaded as **`emanagement-X.Y.Z-SHA256SUMS.txt`**.

Nothing is compiled on GitHub: the app runs from source (`npm install`, `npm start`).

## Verifying a download

```bash
sha256sum -c emanagement-X.Y.Z-SHA256SUMS.txt --ignore-missing
```

(On Windows: `Get-FileHash emanagement-X.Y.Z.zip -Algorithm SHA256`, then compare it with the line in the file.)

## CI

[`ci.yml`](../.github/workflows/ci.yml) runs on every push to `main` and on every pull request, with two jobs:

- **Version**: the same in every repository, `bash .github/scripts/version.sh`.
- **Checks**: this project's own checks: `npm ci`, the syntax of every source file (`src/`, `scripts/`, the modules in `public/`), the translations (`node scripts/check-i18n.js`), then the server, started on an empty data folder, must serve the page, `app.js`, `/lang.js` and `/vendor/vue.js`, and `/api/me` without a session must answer `401`.
