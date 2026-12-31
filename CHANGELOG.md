# Changelog

## [0.1.1] - 2026-12-31

### Changed

- Harden npm release packaging: `package.json` metadata cleanup, explicit npmjs.org `publishConfig.registry`, automatic `prepack` build, and `CHANGELOG.md` included in the tarball.
- Release workflow now rejects a `v*` tag whose version does not match `package.json`, and publishes via npm Trusted Publishing (OIDC) with provenance once the npmjs.com trusted publisher is configured.

## [0.1.0] - 2026-12-31

### Added

- First public release of `dsh-graft-pack`: single-entrypoint migration & onboarding meta-plugin for DeepSeek Harness (DSH 0.4.1+).
- Bundles the Core 4 migration/grafting plugins (`dsh-desk-migrate`, `dsh-skill-graft`, `dsh-agent-graft`, `dsh-permission-rules`) as dependencies.
- Registers only `graft_pack_probe` and `graft_pack_plan` in the default fail-closed `readOnly: true` mode; `graft_pack_apply` and `graft_pack_rollback` require `readOnly: false` plus explicit approval.
- Zero-plaintext secret stripping, lossless `cordis.patch.yml` merging, transactional snapshots, and byte-for-byte rollback.
- Optional Addon presets merged on demand: `protocol`, `workflow`, `observe`, and `dev`.
