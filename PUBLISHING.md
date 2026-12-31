# Publishing

Releases run through `.github/workflows/release.yml` using npm Trusted Publishing (OIDC). No `NPM_TOKEN` secret is used; the workflow only needs `id-token: write` and runs on GitHub-hosted runners.

## One-time npmjs.com configuration (web UI)

Package `dsh-graft-pack` → **Settings** → **Trusted publishing** → **Add trusted publisher** → **GitHub Actions**:

| Field | Value |
|---|---|
| Organization or user | `PerryLink` |
| Repository | `dsh-graft-pack` |
| Workflow filename | `release.yml` |
| Environment name | leave empty |
| Allowed actions | **Allow npm publish** (must be checked) |

`release.yml` is the filename only (not a path), and it must match `.github/workflows/release.yml` exactly. Since September 2026, new trusted publishers only allow staged publishing by default, so **Allow npm publish** is required for the workflow's direct `npm publish`. `Environment name` must stay empty because the workflow does not declare a GitHub environment. `npm trust` cannot manage these settings with a normal npm token (it returns 403); use the npmjs.com web UI.

## Release checklist

1. Add a `## [X.Y.Z] - YYYY-MM-DD` section to `CHANGELOG.md`.
2. Bump `version` in `package.json` to `X.Y.Z`.
3. Commit and push `main`; wait for the `ci` workflow to pass.
4. Tag and push the release:

   ```sh
   git tag -a vX.Y.Z -m vX.Y.Z
   git push origin vX.Y.Z
   ```

5. `.github/workflows/release.yml` runs `pnpm run check`, `npm pack --dry-run`, rejects a tag that does not match `package.json`, publishes via OIDC with provenance (skipping versions already on npm), and creates the GitHub Release.
6. Verify on the registry:

   ```sh
   npm view dsh-graft-pack@X.Y.Z version dist.attestations repository
   ```

## History

- `0.1.0` — first publish, bootstrapped manually with the maintainer npm token (no provenance).
- `0.1.1` — first release intended to publish through npm Trusted Publishing (OIDC) with provenance.
