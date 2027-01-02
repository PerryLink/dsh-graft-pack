<div align="center">

# dsh-graft-pack

**명령어 한 줄로 Cursor / Claude Code / Codex / Trae의 규칙·스킬·권한을 DeepSeek Harness(DSH 0.4.1+)로 무손실 이전 — 평문 시크릿 자동 제거 및 원콜 롤백.**

현재 버전 `v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · **한국어** · [हिन्दी](README-hi.md) · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> 호환성: DSH `>=0.4.0-alpha.1 <0.5.0-0`(`0.4.1-alpha.1` PTC 기본 모드 정렬) · Node `^24.22.3 || >=26.13.1` · `MIT` · 기본 읽기 전용·평문 시크릿 미기록
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack Thin Core + 온디맨드 Addon 아키텍처" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## 왜 `dsh-graft-pack`이 필요한가요?

새 에이전트 하네스로 갈아탈 때 가장 큰 장벽은 새 명령어가 아니라 **오래 쌓아온 기존 설정**(규칙, 커스텀 Skills, Subagents, Hooks, 권한 규칙, MCP 설정)입니다. 수동 복사는 파일 누락, 평문 키 유출, 기존 `cordis.patch.yml` 덮어쓰기 위험이 큽니다.

| 문제 상황 | 수동 이전 / 플러그인 개별 설치 | `dsh-graft-pack` 사용 시 |
| :--- | :--- | :--- |
| **다중 플러그인 탐색·조립** | 10개 이상의 플러그인을 일일이 검색·설치·수동 설정 | **1회 설치**로 Core 4 기본 포함, 4개 Addon 프리셋을 **1회 재시작**으로 활성화 |
| **평문 시크릿 유출 위험** | `.env` / `.mcp.json` 복사 시 `sk-...`, `ghp_...`가 그대로 복사됨 | 디스크 기록 전 `${KEYSEAM_REF:...}` 플레이스홀더로 자동 치환 |
| **설정 손상 우려** | 덮어쓴 `cordis.patch.yml`이나 규칙 파일을 되돌리기 어려움 | 기본 `readOnly: true`로 사전 미리보기, SHA-256 스냅샷 기반 **원콜 무손실 롤백** |
| **무거운 런타임 의존성** | 브라우저 / LSP / IM 의존성을 한꺼번에 끌어옴 | **Thin Core** 무거운 의존성 제로, 필요한 Addon만 온디맨드 활성화 |

**8개 주요 소스 하네스 자동 감지**(원본 디렉터리는 완전 읽기 전용으로 절대 수정하지 않음):
`Claude Code`(`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor`(`.cursor`, `.cursorrules`) · `Codex`(`.codex`, `AGENTS.md`) · `Trae`(`.trae`) · `OpenCode`(`.opencode`, `opencode.json`) · `WorkBuddy`(`.workbuddy`) · `OpenClaw`(`.openclaw`) · `Hermes`(`.hermes`)

## 3단계 빠른 시작

### 1. 설치 (기본 읽기 전용)

```bash
dsh plugin add dsh-graft-pack
```

최초 마운트 시 `readOnly: true`가 기본 적용되어 `graft_pack_probe`와 `graft_pack_plan`만 등록되며, 디스크에는 아무 파일도 쓰지 않습니다.

### 2. 첫 프롬프트 실행 (읽기 전용 스캔 + Diff 미리보기)

DSH에 아래 문장을 그대로 입력해 보세요:

> `graft_pack_probe`로 내 로컬과 현재 프로젝트의 Cursor / Claude Code / Codex / Trae 설정을 스캔하고, `graft_pack_plan`으로 이전할 파일 목록, 제거될 평문 시크릿 개수, 추천 Addon 프리셋을 미리 보여줘.

예시 미리보기 출력(디스크 쓰기 없음):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. 승인·적용 및 원콜 롤백

미리보기가 정확하면 설정에서 `readOnly: false`로 바꾼 뒤 **`graft_pack_apply`**를 호출하세요(필요 시 `addons: ["protocol", "workflow"]` 지정):

1. DSH 통합 승인 창이 한 번 표시됩니다(`tools/pre-execute` + `ctx.approval`, 중복 팝업 없음).
2. 기존 대상 파일과 `cordis.patch.yml`을 `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/`에 백업하고 SHA-256 `snapshot-manifest.json`을 원자적으로 기록합니다.
3. 평문 시크릿을 제거한 뒤 트랜잭션으로 기록하며, 중간 실패 시 자동 전체 롤백합니다.
4. DSH를 한 번 재시작하면 병합된 Addon 플러그인이 활성화됩니다.

되돌리고 싶다면 **`graft_pack_rollback`**(`snapshotId` 지정 또는 생략 시 최신 스냅샷)을 호출해 덮어쓴 파일을 바이트 단위로 복원하고 신규 파일을 삭제할 수 있습니다.

## 핵심 기능 및 도구 목록

### 기본 내장 Core 4 (설치 즉시 포함, 무거운 의존성 없음)

| 플러그인 | 역할 |
| :--- | :--- |
| `dsh-desk-migrate` | 다중 소스 자산 탐색, 충돌 미리보기, 시크릿 제거 및 백업/롤백 |
| `dsh-skill-graft` | 외부 Skill / `.mdc` 정적 감사, 분할 읽기 및 SHA-256 스크립트 승인 |
| `dsh-agent-graft` | 외부 Subagent 프리셋 파싱 및 3단계 격리 Hooks 컴파일 |
| `dsh-permission-rules` | 선언형 YAML 권한 규칙 체인, 단조 거부 및 로컬 네트워크 프록시 |

### 온디맨드 Addon 프리셋 4종 (`cordis.patch.yml` 병합, 1회 재시작)

| 프리셋 ID | 포함 플러그인 | 활용 시나리오 |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps(`ui://`), 다중 MCP 관리 |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | 스케줄/Webhook 트리거, 제어된 브라우저 자동화, IM 원격 승인 |
| `observe` | `dsh-memento`, `dsh-observe` | 세션 간 장기 메모리 및 OTLP / Langfuse / Harbor / SkillsBench 내보내기 |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | 실제 LSP 진단/리팩터링 및 OpenAPI / GraphQL 인터페이스 디버깅 |

### 등록 도구 (DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe` 준수)

| 도구명 | 기본 상태 (`readOnly: true`) | 용도 |
| :--- | :--- | :--- |
| `graft_pack_probe` | 활성화 (동시성 안전) | 8개 소스 설정 스캔, `truncated` 플래그 반환 및 Addon 프리셋 추천 |
| `graft_pack_plan` | 활성화 (동시성 안전) | 무기록 이전 계획, 시크릿 수, `uninstalledPlugins`, `cordis.patch.yml` 미리보기 생성 |
| `graft_pack_apply` | 숨김 (`readOnly: false` + 승인) | 원자적 스냅샷 백업, 시크릿 제거 및 트랜잭션 이전/Addon 병합 적용 |
| `graft_pack_rollback` | 숨김 (`readOnly: false` + 승인) | 검증된 `snapshotId` 기준으로 덮어쓴 파일 복원 및 신규 파일 삭제 |

> **범위 외(Non-goals)**: DSH는 에이전트 런타임이지 IDE 포크가 아닙니다. 에디터 인라인 Tab 자동완성(Cursor Tab 등)은 기존 에디터에 유지되며, 워크플로 연동에는 `dev` 또는 `protocol` 프리셋을 사용하세요.

## 설정

`cordis.patch.yml`에서 필요한 옵션을 덮어쓸 수 있습니다:

```yaml
- insert:
    - id: perrylink-graft-pack
      name: dsh-graft-pack
      config:
        enabled: true
        readOnly: true
        autoDetectSources: true
        defaultAddons: []
```

| 키 | 타입 | 기본값 | 설명 |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | 전체 스위치 (`false` 시 도구를 등록하지 않음) |
| `readOnly` | `boolean` | `true` | `true`일 때 `graft_pack_probe`와 `graft_pack_plan`만 등록 |
| `autoDetectSources` | `boolean` | `true` | `sources` 생략 시 8개 소스 경로 자동 스캔 |
| `defaultAddons` | `AddonPresetId[]` | `[]` | 기본 Addon 프리셋 (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | `true`일 때 로컬에서 해석할 수 없는 Addon 행 건너뜀 (`uninstalledPlugins`에 기록) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | `true`일 때 호스트 `tools/pre-execute`로 승인 위임하여 `ctx.approval` 중복 팝업 방지 |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | 자동 해석 | 선택적 경로 재정의 (격리 프로필 및 테스트용) |

## 보안 경계

1. **기본 읽기 전용 (Fail-Closed)**: 출하 기본값 `readOnly: true`로, 명시적 활성화 전에는 쓰기 도구가 등록되지 않습니다.
2. **평문 시크릿 무저장**: `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` 및 NUL 없는 텍스트 설정을 검사하며, `.env` / JSON / YAML / TOML 시크릿 키-값, 모든 스킴 DSN/URL 인증 정보, PEM 개인키, JWT, Slack 토큰, `Bearer`/`Basic`, API 키(`sk-...`, `ghp_...`, `AKIA...`)를 기록 전 `${KEYSEAM_REF:...}`로 치환합니다.
3. **무손실 `cordis.patch.yml` 병합**: `- insert:` 들여쓰기를 자동 감지하고 인라인 `#` 주석 및 중첩 `config:` 키를 무시하며 `id`/`name` 이중 중복 제거를 수행합니다.
4. **원자적 스냅샷 및 경로 탐색 차단**: 대상 파일 쓰기 전 `snapshot-manifest.json`을 원자적으로 기록하고, `snapshotId` 및 디렉터리 경계를 엄격히 검증합니다.
5. **통합 승인 게이트**: DSH 0.4.1 `tools/pre-execute`와 `ctx.approval`을 모두 지원하며 시간 창과 `hostHandlesPreExecuteApproval`로 중복 확인을 방지합니다.

## FAQ 및 개발

**설치나 스캔 시 기존 Cursor / Claude Code / Codex / Trae 설정이 수정되나요?**
아니요. 원본 디렉터리는 완전 읽기 전용이므로 기존 도구와 병행할 수 있습니다.

**원치 않는 파일이 이전되었다면 어떻게 되돌리나요?**
`graft_pack_rollback`을 호출하면 SHA-256 스냅샷 매니페스트 기준으로 이전 직전 상태로 정확히 복원됩니다.

**로컬 개발 및 검증**: Node.js `^24.22.3 || >=26.13.1` 및 pnpm이 필요합니다.

```bash
pnpm install --ignore-scripts
pnpm run check
```

[MIT](LICENSE) 라이선스로 배포됩니다.
