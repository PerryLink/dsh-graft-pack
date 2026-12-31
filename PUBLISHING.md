# Publishing

Releases run through `.github/workflows/release.yml` using npm Trusted Publishing (OIDC, `id-token: write`, `npm publish --provenance`).

## Bootstrap (first publish of a new package name)

npm only lets a Trusted Publisher be configured after the package name exists, and the workspace npm token cannot manage Trusted Publishers (`npm trust` returns 403). The first version is therefore published once with the maintainer npm token:

1. `pnpm install --frozen-lockfile && pnpm run check && npm pack --dry-run`
2. `npm publish --access public` with a credential for the `perrylink` npm account.
3. On npmjs.com: package `dsh-graft-pack` → Settings → Trusted Publishing → GitHub Actions.
   Repository `PerryLink/dsh-graft-pack`, Workflow `release.yml`, Environment empty, allow publish.
4. Push a `v*` tag; the workflow gates, publishes with provenance (skipping versions already on npm), and creates the GitHub Release.

Status (2026-12-31): `0.1.0` bootstrapped manually; Trusted Publisher configuration on npmjs.com still pending.
