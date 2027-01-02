<div align="center">

# dsh-graft-pack

**एक कमांड में Cursor, Claude Code, Codex और Trae के नियम, स्किल्स और अनुमतियाँ DeepSeek Harness (DSH 0.4.1+) में सुरक्षित रूप से माइग्रेट करें — स्वचालित सीक्रेट स्ट्रिपिंग और वन-कॉल रोलबैक के साथ।**

वर्तमान संस्करण `v0.1.2` · `DSH ^0.4.1-alpha.1` · `Node ^24.22.3 || >=26.13.1` · `Default: readOnly: true` · `MIT`

[简体中文](README.md) · [English](README-en.md) · [繁體中文](README-zh-TW.md) · [日本語](README-ja.md) · [한국어](README-ko.md) · **हिन्दी** · [Español](README-es.md) · [Português](README-pt.md) · [Français](README-fr.md) · [Deutsch](README-de.md) · [Русский](README-ru.md)

</div>

<!-- automd:compat -->
> संगतता: DSH `>=0.4.0-alpha.1 <0.5.0-0` (`0.4.1-alpha.1` डिफ़ॉल्ट PTC मोड संरेखित) · Node `^24.22.3 || >=26.13.1` · `MIT` · डिफ़ॉल्ट रीड-ओनली, शून्य प्लेनटेक्स्ट सीक्रेट लेखन
<!-- /automd:compat -->

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/dsh-graft-pack-flow-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/dsh-graft-pack-flow-light.svg">
  <img alt="dsh-graft-pack Thin Core + On-Demand Addon आर्किटेक्चर" src="docs/assets/dsh-graft-pack-flow-light.svg" width="100%">
</picture>

## `dsh-graft-pack` क्यों?

नए एजेंट हार्नेस पर स्विच करने में सबसे बड़ी बाधा कमांड सीखना नहीं, बल्कि **पुराने संचित कॉन्फ़िगरेशन** (रूल्स, कस्टम Skills, Subagents, Hooks, अनुमतियाँ और MCP सेटअप) होते हैं। मैन्युअल कॉपी से फ़ाइलें छूट सकती हैं, प्लेनटेक्स्ट कीज़ लीक हो सकती हैं या `cordis.patch.yml` ओवरराइट हो सकती है।

| चुनौती | मैन्युअल माइग्रेशन / अलग-अलग इंस्टॉल | `dsh-graft-pack` के साथ |
| :--- | :--- | :--- |
| **प्लगइन खोज और सेटअप** | 10+ प्लगइन खोजें, इंस्टॉल करें और मैन्युअल लिखें | **1 इंस्टॉल** में Core 4 शामिल; 4 Addon प्रीसेट चुनें और **1 रीस्टार्ट** में चालू करें |
| **प्लेनटेक्स्ट सीक्रेट लीक** | `.env` / `.mcp.json` कॉपी करने पर `sk-...`, `ghp_...` लीक हो सकते हैं | डिस्क पर लिखने से पहले स्वचालित रूप से `${KEYSEAM_REF:...}` में बदलता है |
| **कॉन्फ़िग टूटने का डर** | ओवरराइट हुई `cordis.patch.yml` वापस लाना कठिन | डिफ़ॉल्ट `readOnly: true` से ड्राई-रन प्रीव्यू; SHA-256 स्नैपशॉट से **1-कॉल रोलबैक** |
| **भारी रनटाइम निर्भरताएँ** | ब्राउज़र / LSP / IM निर्भरताएँ पहले से लोड हो जाती हैं | **Thin Core** बिना भारी निर्भरताओं के; Addon केवल आवश्यकतानुसार चालू |

**8 प्रमुख सोर्स हार्नेस की स्वचालित पहचान** (सोर्स डायरेक्टरी पूरी तरह रीड-ओनली रहती हैं):
`Claude Code` (`.claude`, `CLAUDE.md`, `.mcp.json`) · `Cursor` (`.cursor`, `.cursorrules`) · `Codex` (`.codex`, `AGENTS.md`) · `Trae` (`.trae`) · `OpenCode` (`.opencode`, `opencode.json`) · `WorkBuddy` (`.workbuddy`) · `OpenClaw` (`.openclaw`) · `Hermes` (`.hermes`)

## 3 चरणों में शुरुआत

### 1. इंस्टॉल करें (डिफ़ॉल्ट रीड-ओनली)

```bash
dsh plugin add dsh-graft-pack
```

पहली बार माउंट होने पर `readOnly: true` सक्रिय रहता है। केवल `graft_pack_probe` और `graft_pack_plan` रजिस्टर होते हैं; डिस्क पर कोई फ़ाइल नहीं लिखी जाती।

### 2. पहला प्रॉम्प्ट आज़माएँ (रीड-ओनली स्कैन + डिफ़ प्रीव्यू)

DSH को सीधे यह भेजें:

> `graft_pack_probe` से मेरे लोकल और प्रोजेक्ट के Cursor / Claude Code / Codex / Trae कॉन्फ़िग स्कैन करें, फिर `graft_pack_plan` चलाकर फ़ाइल मैपिंग, हटाए जाने वाले प्लेनटेक्स्ट सीक्रेट्स की संख्या और अनुशंसित Addon प्रीसेट दिखाएँ।

उदाहरण रीड-ओनली आउटपुट (कोई डिस्क राइट नहीं):

```text
Detected sources: claude-code (4 files), cursor (3 files)
Secrets to strip before write: 2 (replaced with ${KEYSEAM_REF:...})
Recommended addons: protocol (found .mcp.json), workflow (found hooks)
cordis.patch.yml preview: +4 rows merged, 0 existing rows overwritten
```

### 3. स्वीकृति, लागू करना और वन-कॉल रोलबैक

प्रीव्यू सही लगने पर कॉन्फ़िग में `readOnly: false` सेट करें और **`graft_pack_apply`** चलाएँ (वैकल्पिक रूप से `addons: ["protocol", "workflow"]` के साथ):

1. DSH एकीकृत अनुमोदन प्रॉम्प्ट दिखाता है (`tools/pre-execute` + `ctx.approval`, बिना दोहरे प्रॉम्प्ट के)।
2. मौजूदा लक्ष्य फ़ाइलें और `cordis.patch.yml` को `<targetDshDir>/.graft-pack-snapshots/<snapshotId>/` में बैकअप कर एटॉमिक SHA-256 `snapshot-manifest.json` लिखा जाता है।
3. प्लेनटेक्स्ट सीक्रेट्स हटाकर ट्रांज़ैक्शनल रूप से फ़ाइलें लिखी जाती हैं; बीच में त्रुटि होने पर स्वतः रोलबैक होता है।
4. नए मर्ज किए गए Addon प्लगइन्स सक्रिय करने के लिए DSH को एक बार रीस्टार्ट करें।

वापस लौटना हो? **`graft_pack_rollback`** (`snapshotId` दें या नवीनतम के लिए खाली छोड़ें) चलाकर ओवरराइट फ़ाइलें बाइट-दर-बाइट पुनर्स्थापित करें।

## मुख्य क्षमताएँ और टूल्स

### बंडल किए गए Core 4 (इंस्टॉल के साथ शामिल, कोई भारी निर्भरता नहीं)

| प्लगइन | भूमिका |
| :--- | :--- |
| `dsh-desk-migrate` | मल्टी-हार्नेस एसेट खोज, कॉन्फ़्लिक्ट प्रीव्यू, सीक्रेट स्ट्रिपिंग और बैकअप/रोलबैक |
| `dsh-skill-graft` | बाहरी Skill / `.mdc` सुरक्षा ऑडिट, चंकिंग और SHA-256 स्क्रिप्ट अनुमोदन |
| `dsh-agent-graft` | बाहरी Subagent प्रीसेट पार्सिंग और 3-स्तरीय आइसोलेटेड Hooks कंपाइलेशन |
| `dsh-permission-rules` | डिक्लेरेटिव YAML अनुमति नियम, मोनोटोनिक डेनाय और लोकल नेटवर्क प्रॉक्सी |

### 4 ऑन-डिमांड Addon प्रीसेट (`cordis.patch.yml` में मर्ज, 1 रीस्टार्ट)

| प्रीसेट ID | शामिल प्लगइन | कब सक्षम करें |
| :--- | :--- | :--- |
| `protocol` | `dsh-acp-a2a`, `dsh-mcp-iframe`, `dsh-mcp-panel`, `dsh-mcp-extras` | Zed ACP, A2A v1.0.1, MCP Apps (`ui://`), या मल्टी-MCP प्रबंधन |
| `workflow` | `dsh-cronkit`, `dsh-browserbox`, `dsh-reach` | शेड्यूल्ड/Webhook ट्रिगर, सुरक्षित ब्राउज़र ऑटोमेशन या IM रिमोट अनुमोदन |
| `observe` | `dsh-memento`, `dsh-observe` | क्रॉस-सेशन मेमोरी और OTLP / Langfuse / Harbor / SkillsBench एक्सपोर्ट |
| `dev` | `dsh-lsp-actions`, `dsh-api-lab` | वास्तविक LSP डायग्नोस्टिक्स/रीफ़ैक्टरिंग और OpenAPI / GraphQL परीक्षण |

### रजिस्टर्ड टूल्स (DSH 0.4.1 `parameters` / `output` / `isConcurrencySafe` अनुरूप)

| टूल | डिफ़ॉल्ट स्थिति (`readOnly: true`) | उद्देश्य |
| :--- | :--- | :--- |
| `graft_pack_probe` | सक्रिय (कॉनकरेंसी-सेफ़) | सभी 8 सोर्स हार्नेस स्कैन करता है, `truncated` फ़्लैग व अनुशंसित Addon लौटाता है |
| `graft_pack_plan` | सक्रिय (कॉनकरेंसी-सेफ़) | ड्राई-रन योजना, सीक्रेट गिनती, `uninstalledPlugins` और `cordis.patch.yml` प्रीव्यू बनाता है |
| `graft_pack_apply` | छिपा हुआ (`readOnly: false` + अनुमोदन) | एटॉमिक स्नैपशॉट बैकअप, सीक्रेट स्ट्रिपिंग और ट्रांज़ैक्शनल माइग्रेशन/Addon मर्ज |
| `graft_pack_rollback` | छिपा हुआ (`readOnly: false` + अनुमोदन) | सत्यापित `snapshotId` से ओवरराइट फ़ाइलें पुनर्स्थापित व नई फ़ाइलें हटाता है |

> **ईमानदार सीमा (Non-goals)**: DSH एक एजेंट रनटाइम है, IDE फ़ोर्क नहीं। इनलाइन एडिटर टैब-ऑटोकम्प्लीट (जैसे Cursor Tab) आपके एडिटर में ही रहता है; एडिटर वर्कफ़्लो जोड़ने के लिए `dev` या `protocol` प्रीसेट सक्षम करें।

## कॉन्फ़िगरेशन

आवश्यकतानुसार `cordis.patch.yml` में विकल्प ओवरराइड करें:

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

| कुंजी | प्रकार | डिफ़ॉल्ट | विवरण |
| :--- | :--- | :--- | :--- |
| `enabled` | `boolean` | `true` | मुख्य स्विच; `false` होने पर कोई टूल रजिस्टर नहीं होता |
| `readOnly` | `boolean` | `true` | `true` होने पर केवल `graft_pack_probe` और `graft_pack_plan` रजिस्टर होते हैं |
| `autoDetectSources` | `boolean` | `true` | `sources` न देने पर सभी 8 सोर्स पाथ स्वतः स्कैन करता है |
| `defaultAddons` | `AddonPresetId[]` | `[]` | डिफ़ॉल्ट Addon प्रीसेट (`protocol` / `workflow` / `observe` / `dev`) |
| `skipUninstalledPlugins` | `boolean` | `false` | `true` होने पर लोकल में न मिलने वाली Addon पंक्तियाँ छोड़ता है (`uninstalledPlugins` में दर्ज) |
| `hostHandlesPreExecuteApproval` | `boolean` | `false` | `true` होने पर अनुमोदन होस्ट `tools/pre-execute` को सौंपता है ताकि दोहरा प्रॉम्प्ट न आए |
| `homeDir` / `projectDir` / `targetDshDir` | `string` | स्वतः निर्धारित | वैकल्पिक पाथ ओवरराइड (आइसोलेटेड प्रोफ़ाइल व परीक्षण हेतु) |

## सुरक्षा सीमाएँ

1. **डिफ़ॉल्ट रीड-ओनली (Fail-Closed)**: `readOnly: true` डिफ़ॉल्ट है; स्पष्ट रूप से चालू किए बिना राइट टूल्स रजिस्टर नहीं होते।
2. **शून्य प्लेनटेक्स्ट सीक्रेट लेखन**: `.pem`/`.key`/`.crt`/`id_rsa`/`id_ed25519` और NUL-रहित टेक्स्ट कॉन्फ़िग स्कैन कर `.env` / JSON / YAML / TOML सीक्रेट, DSN/URL यूज़रइन्फ़ो, PEM प्राइवेट की, JWT, Slack टोकन, `Bearer`/`Basic`, API की (`sk-...`, `ghp_...`, `AKIA...`) को `${KEYSEAM_REF:...}` से बदलता है।
3. **लॉसलेस `cordis.patch.yml` मर्ज**: `- insert:` इंडेंटेशन स्वतः पहचानता है, `#` कमेंट और नेस्टेड `config:` को अनदेखा करता है और `id` व `name` दोनों से डुप्लिकेट हटाता है।
4. **एटॉमिक स्नैपशॉट और पाथ सुरक्षा**: फ़ाइल लिखने से पहले `snapshot-manifest.json` एटॉमिक रूप से सहेजा जाता है और `snapshotId` व डायरेक्टरी सीमाओं की सख्त जाँच होती है।
5. **एकीकृत अनुमोदन गेट**: DSH 0.4.1 `tools/pre-execute` और `ctx.approval` दोनों का समर्थन करता है और दोहरे प्रॉम्प्ट रोकता है।

## FAQ और विकास

**क्या इंस्टॉल या स्कैन करने से मेरे पुराने Cursor / Claude Code / Codex / Trae कॉन्फ़िग बदलेंगे?**
नहीं। सोर्स डायरेक्टरी पूरी तरह रीड-ओनली रहती हैं।

**अगर गलती से अनचाही फ़ाइलें माइग्रेट हो जाएँ तो क्या करें?**
`graft_pack_rollback` चलाएँ; यह SHA-256 स्नैपशॉट के आधार पर लक्ष्य डायरेक्टरी को ठीक पहले जैसी स्थिति में लौटा देगा।

**विकास और सत्यापन**: Node.js `^24.22.3 || >=26.13.1` और pnpm आवश्यक हैं।

```bash
pnpm install --ignore-scripts
pnpm run check
```

[MIT](LICENSE) लाइसेंस के अंतर्गत प्रकाशित।
