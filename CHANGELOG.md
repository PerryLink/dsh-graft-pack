# Changelog

## [0.1.3] - 2027-01-02

- Docs: standardize the 11-language READMEs, market docs, and documentation gate.
- Release: patch version bump.

## [0.1.2] - 2026-12-31

### Security

- Replace hardcoded decoy regexes with general secret scrubbing for JSON/YAML/TOML values, DSNs, PEM keys, JWTs, and Slack tokens.

### Fixed

- Make apply writes atomic and pre-register rollback manifests; reject snapshotId path traversal and preserve YAML indentation/comments when merging plugin rows.
- Report uninstalled plugins and truncated probes, and avoid duplicate approval prompts when the host handles `tools/pre-execute`.

### Changed

- Expose DSH 0.4.1 `defineTool` metadata (`parameters`, `output`, `isConcurrencySafe`) while keeping `inputSchema` compatibility.
- Standardize 11-language READMEs with dual-theme architecture SVGs and add the README sync gate.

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
