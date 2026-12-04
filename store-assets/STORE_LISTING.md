# 各大浏览器扩展商店上架清单与审核填报指南

> 适用版本：无登翻译 (Modern Translator / short_name: ModernTrans) **v1.1.3**  
> 联系邮箱：`wh1018@gmail.com`  
> 主页与源码：`https://github.com/wesele/ModernTranslator`  
> 欧盟 DSA 身份声明：**Non-Trader**（非商业个人开源开发者）  
> 打包命令：`npm run pack:all` -> 生成 `release/modern-translator-v1.1.3.zip` & `release/modern-translator-firefox-v1.1.3.zip`

---

## 一、快速检查清单

- [x] `npm run pack` 生成根目录包含 `manifest.json` 的 `.zip`（无 `.map` 源码映射文件，且自动校验所有 `_locales/*/messages.json` 的 `description` <= 132 字符）
- [x] `short_name` 已设为 `ModernTrans`（11 字符 <= 12 字符推荐上限）
- [x] 规范尺寸图标：`public/icons/icon16.png`、`icon48.png`、`icon128.png`
- [x] 商店图标物料：`store-assets/chrome-icon-128.png`（Chrome 128×128）、`store-assets/edge-icon-300.png`（Edge 300×300）
- [x] 多语言 Manifest 描述（均 <= 132 字符，已加入视频字幕学习 / 生词本）：`zh_CN`、`en`、`de`、`es`、`fr`、`ja`、`ko`
- [x] 隐私政策：`PRIVACY.md` 与 `docs/privacy.html` 已更新至 v1.1.0（覆盖视频字幕接口、生词本、`scripting` 权限）。**推送到 GitHub `main` 后**通过 `https://wesele.github.io/ModernTranslator/privacy.html` 访问
- [x] 合规截图（1280×800，24bpp RGB 无透明通道）：`store-assets/screenshots/`，已齐备中英双语各 5 张完整商店组合：
  - **中文（Chrome 上传前 5 张；Edge 可选传第 6 张）**：`cn-01-bilingual-layout.jpg`（新版双语排版引擎）、`cn-02-classroom.jpg`（语言课堂黑板卡片）、`cn-03-wordbook.jpg`（单词本 6 词条网格 + Anki TSV 导出）、`cn-04-sponsor-config.jpg`（友情赞助商公益大模型 + 流式批量配置）、`cn-05-translation-popup.jpg`（弹窗控制面板 + 新闻双语）、`cn-06-subtitle-repeat.jpg`（播放器字幕复读控件）
  - **English（5 张全英文界面）**：`en-01-bilingual-layout.jpg`、`en-02-wordbook-card.jpg`、`en-03-wordbook-grid.jpg`、`en-04-translation-popup.jpg`、`en-05-config.jpg`
  - **备选展示图**：`bonus-cn-ruby-buttons.jpg`（展示按钮 Ruby 双行叠放与原译相同跳过）
- [x] 小型宣传图（`440×280`，24bpp RGB 无透明通道，无第三方 Logo）：`store-assets/chrome-promo-small-zh-440x280.jpg`（中文）、`store-assets/chrome-promo-small-en-440x280.jpg`（英文）

### 权限变化（相对线上 1.0.0）

| 变化 | 权限 | 说明 |
|---|---|---|
| 移除 | `webRequest` | 不再需要 |
| 新增 | `scripting` | 无额外安装警告（`<all_urls>` 已授予），老用户升级不会被自动停用；需在后台补填用途说明（见下表） |

---

## 二、商店详情页文案（可直接复制）

### 中文（zh_CN）
- **名称**：无登翻译
- **一句话简介（Summary，132 字内，与 `_locales/zh_CN` 一致）**：
  免费开源无广告的划词与网页双语翻译，支持 YouTube/B站 字幕学外语、生词本、大模型流式批量翻译、微软/谷歌及自定义 OpenAI 接口。
- **详细介绍（Description）**：

```
🆕 v1.1.3 重大更新（含 v1.1.1 – v1.1.3 全部新特性）
• 新增「视频语言课堂 · 观影后 10 题智能测验」：看完 YouTube / B站 视频或任意章节后，AI 自动生成 10 道深蓝黑板互动测试题，支持即时判分、答案解析与错题巩固，配合课前难词预习与按句复读，形成“预习 → 精听 → 测验”完整闭环；单词本统一归入设置页管理与导出
• 全新「4 步首次安装引导向导」：安装后自动引导完成界面语言切换、双语翻译体验、公益/自定义大模型配置（新增模型选择器、健康度检测与实时连接测试）及视频课堂上手，开箱即用零门槛，全面支持 7 种界面语言
• YouTube 字幕提取引擎重构 & 大模型思考模式适配：采用全新主世界拦截与多策略回退机制，大幅提升 YouTube 字幕识别与加载成功率；智能适配主流推理/思考模型，翻译与课堂响应更快更稳
• 设置页响应式布局重构 & 公益额度升级：全新自适应设置工作区，公益大模型额度自动按语言显示人民币（CNY）或美元（USD），点击免费获取跳转门户自动同步界面语言

为什么叫「无登」？市面上的翻译插件太「老登」了——界面复杂、配置复杂、还要登录。本插件的第一目标就是去除登味：
完全免费、纯公益、开源，无广告、无付费项目、无需登录。

✨ 核心功能
1. 划词翻译：选中即译，支持朗读与一键复制
2. 网页全文双语对照：双语 / 原文 / 译文一键切换，空间预算排版引擎智能保护原网页排版
3. 视频语言课堂：YouTube / B站 字幕精听复读（快捷键 < / >）+ AI 课前难词预习卡片 + 观影后 10 题智能测验
4. 单词本：一键收藏难词、标记已掌握、设置页统一复习并导出 TSV（兼容 Anki / Excel）
5. 多引擎：微软翻译、谷歌翻译、友情赞助商公益大模型、任意 OpenAI 兼容接口

🚀 独家亮点
• 大模型超级流式批量调用：整页翻译更快、更省 token，智能适配思考/推理模型
• 开箱即用：4 步安装引导 + 友情赞助商免费大模型公益额度（支持多币种余额实时查看）
• 现代极简响应式界面，支持深色模式与 7 种界面语言

🔒 隐私
仅在你主动翻译或使用语言课堂时处理当前页面/视频内容；设置、密钥与单词本全部只保存在本地。

说明：本扩展为独立开源项目，与 Google、Microsoft、OpenAI、YouTube、哔哩哔哩均无关联，也未获其背书。
```

### English（en）
- **Name**：Modern Translator
- **Summary（<= 132 字符，与 `_locales/en` 一致）**：
  Free bilingual page & selection translator: YouTube/Bilibili subtitle learning, wordbook, streaming LLM, Google/Microsoft/OpenAI.
- **Description**：

```
🆕 What's New in v1.1.3 (Major Update)
• Post-Watch 10-Question AI Quiz in Language Classroom: After watching a YouTube / Bilibili video or chapter, generate a 10-question interactive quiz on a deep-blue chalkboard theme with instant grading and explanations — completing the Pre-Study → Subtitle Replay → Quiz learning loop; Wordbook management & TSV export are unified in Settings
• 4-Step Post-Install Onboarding Wizard: Guided setup for UI language (7 languages), bilingual webpage demo, Community Sponsor / custom LLM setup (with model selector, health status & live connection test), and Language Classroom tour
• Rebuilt YouTube Subtitle Engine & LLM Thinking-Mode Adaptation: New MAIN-world hook with multi-strategy fallback significantly improves YouTube caption reliability; smart reasoning/thinking-mode handling makes LLM translations and study cards faster and more stable
• Responsive Settings Layout & Multi-Currency Quota: Redesigned adaptive Settings workspace, automatic CNY/USD quota display for the Community Sponsor API, and automatic language sync when opening the sponsor portal

A completely free, non-profit, open-source, ad-free translator with no login required.

✨ Features
1. Selection translation with text-to-speech and one-click copy
2. Full-page bilingual view: bilingual / original / translation toggle with layout-preserving spatial-budget rendering
3. Language Classroom for YouTube and Bilibili: sentence-by-sentence subtitle replay (< / >), AI vocabulary pre-study cards, and 10-question post-watch quizzes
4. Wordbook with mastery tracking and TSV export (Anki / Excel compatible) in Settings
5. Engines: Microsoft Translator, Google Translate, a community-sponsored LLM API, and any OpenAI-compatible API

🚀 Highlights
• Super-streaming LLM batching — fast, token-efficient full-page translation with smart thinking-mode support
• Works out of the box with a 4-step setup wizard and community-sponsored free LLM quota
• Modern, minimalist responsive UI with dark mode and 7 UI languages

🔒 Privacy
Text is sent only when you trigger a translation or open the Language Classroom. Settings, API keys, and your wordbook stay on your device.

This extension is an independent open-source project and is not affiliated with or endorsed by Google, Microsoft, OpenAI, YouTube, or Bilibili.
```

### Español（es）
```
🆕 Novedades de la versión v1.1.3 (Actualización importante)
• Cuestionario inteligente de 10 preguntas en el Aula de Idiomas: tras ver un vídeo de YouTube o Bilibili (o un capítulo), la IA genera 10 preguntas interactivas sobre una pizarra azul profundo con corrección instantánea y explicaciones, completando el ciclo Preestudio → Repetición de subtítulos → Examen; el cuaderno de vocabulario y la exportación TSV se unifican en Configuración
• Nuevo asistente inicial de 4 pasos: guía paso a paso tras la instalación para elegir el idioma de la interfaz (7 idiomas), probar la vista bilingüe, configurar el LLM comunitario o personalizado (con selector de modelos, estado de salud y prueba de conexión) y conocer el Aula de Idiomas
• Motor de subtítulos de YouTube reconstruido y adaptación de modelos con modo de razonamiento: nueva captura en el mundo principal con estrategias de respaldo que mejora enormemente la fiabilidad de los subtítulos; mejor compatibilidad con modelos de razonamiento para respuestas más rápidas y estables
• Diseño adaptable de Configuración y cuota multidivisa: espacio de trabajo responsivo renovado, visualización automática de saldo en CNY/USD y sincronización automática del idioma al abrir el portal del patrocinador

Un traductor completamente gratuito, sin ánimo de lucro, de código abierto, sin anuncios y sin inicio de sesión.

✨ Funciones principales
1. Traducción al seleccionar texto con lectura en voz alta (TTS) y copia en un clic
2. Traducción bilingüe de página completa: cambia entre bilingüe, original y traducido respetando el diseño original
3. Aula de Idiomas para YouTube y Bilibili: repetición frase a frase (< / >), tarjetas de vocabulario con IA y cuestionario de 10 preguntas
4. Cuaderno de vocabulario con seguimiento de dominio y exportación TSV (Anki / Excel)
5. Motores: Microsoft Translator, Google Translate, API LLM gratuita de patrocinador comunitario y cualquier API compatible con OpenAI

🔒 Privacidad
El texto solo se envía cuando traduces o abres el Aula de Idiomas. La configuración, claves API y vocabulario permanecen en tu dispositivo.

Proyecto independiente de código abierto, no afiliado ni respaldado por Google, Microsoft, OpenAI, YouTube ni Bilibili.
```

### Français（fr）
```
🆕 Nouveautés de la v1.1.3 (Mise à jour majeure)
• Quiz IA de 10 questions après visionnage dans la Classe de Langues : après une vidéo ou un chapitre YouTube / Bilibili, l'IA génère 10 questions interactives sur tableau bleu profond avec correction immédiate et explications, complétant le cycle Préparation → Répétition → Quiz ; le carnet de vocabulaire et l'export TSV sont centralisés dans les Paramètres
• Assistant de prise en main en 4 étapes : configuration guidée après l'installation pour la langue de l'interface (7 langues), aperçu bilingue, réglage du LLM communautaire ou personnalisé (sélecteur de modèles, indicateur de santé et test de connexion) et découverte de la Classe de Langues
• Moteur de sous-titres YouTube repensé et prise en charge du mode réflexion LLM : nouvelle interception fiable avec solutions de secours pour les sous-titres YouTube et gestion intelligente des modèles de raisonnement pour des réponses plus rapides et stables
• Paramètres responsives et quota multidevise : mise en page adaptative repensée, affichage automatique du quota en CNY ou USD et synchronisation de la langue sur le portail du sponsor

Une extension de traduction 100 % gratuite, à but non lucratif, open source, sans publicité et sans connexion obligatoire.

✨ Fonctionnalités clés
1. Traduction à la sélection avec synthèse vocale (TTS) et copie en un clic
2. Vue bilingue pleine page : bascule bilingue / original / traduction tout en préservant la mise en page
3. Classe de Langues YouTube et Bilibili : répétition phrase par phrase (< / >), fiches de vocabulaire IA et quiz de 10 questions
4. Carnet de vocabulaire avec suivi de maîtrise et export TSV (Anki / Excel)
5. Moteurs : Microsoft Translator, Google Traduction, API LLM communautaire gratuite et toute API compatible OpenAI

🔒 Confidentialité
Le texte n'est transmis que lorsque vous déclenchez une traduction ou ouvrez la Classe de Langues. Paramètres, clés API et vocabulaire restent sur votre appareil.

Projet open source indépendant, sans affiliation ni approbation de Google, Microsoft, OpenAI, YouTube ou Bilibili.
```

### Deutsch（de）
```
🆕 Neu in v1.1.3 (Großes Update)
• KI-Quiz mit 10 Fragen nach dem Video im Sprachklassenzimmer: Nach einem YouTube- oder Bilibili-Video bzw. Kapitel erstellt die KI 10 interaktive Fragen im tiefblauen Tafeldesign mit sofortiger Auswertung und Erklärungen – für den kompletten Lernzyklus (Vokabel-Vorschau → Untertitel-Wiederholung → Quiz); Vokabelheft & TSV-Export sind übersichtlich in den Einstellungen gebündelt
• Neuer 4-Schritte-Einrichtungsassistent: Geführter Start nach der Installation für UI-Sprache (7 Sprachen), zweisprachige Seitenansicht, Community-Sponsor- oder eigene LLM-API (mit Modellauswahl, Statusanzeige & Verbindungstest) sowie Einführung ins Sprachklassenzimmer
• Überarbeitete YouTube-Untertitelerkennung & LLM-Thinking-Modus: Neuer MAIN-World-Hook mit mehrstufigem Fallback für deutlich zuverlässigere YouTube-Untertitel sowie intelligente Anpassung an Reasoning-/Thinking-Modelle für schnellere, stabilere Antworten
• Responsives Einstellungs-Layout & Multi-Währungs-Kontingent: Adaptives Design für schmale Fenster, automatische Kontingentanzeige in CNY oder USD und automatische Sprachsynchronisation im Sponsor-Portal

Ein völlig kostenloser, gemeinnütziger, werbefreier Open-Source-Übersetzer ohne Login-Zwang.

✨ Hauptfunktionen
1. Textauswahl-Übersetzung mit Sprachausgabe (TTS) und Ein-Klick-Kopieren
2. Zweisprachige Vollseiten-Übersetzung: Umschalten zwischen Zweisprachig / Original / Übersetzung mit layoutschonender Darstellung
3. Sprachklassenzimmer für YouTube & Bilibili: Satzweise Untertitel-Wiederholung (< / >), KI-Vokabelkarten und 10-Fragen-Quiz
4. Vokabelheft mit Lernfortschritt und TSV-Export (kompatibel mit Anki / Excel)
5. Dienste: Microsoft Translator, Google Translate, kostenlose Community-Sponsor-LLM-API sowie beliebige OpenAI-kompatible APIs

🔒 Datenschutz
Texte werden nur bei aktiv ausgelöster Übersetzung oder im Sprachklassenzimmer verarbeitet. Einstellungen, API-Schlüssel und Vokabelheft bleiben lokal auf Ihrem Gerät.

Unabhängiges Open-Source-Projekt ohne Verbindung zu oder Unterstützung durch Google, Microsoft, OpenAI, YouTube oder Bilibili.
```

### 日本語（ja）
```
🆕 v1.1.3 メジャーアップデート（新機能まとめ）
• 動画語学教室に「視聴後 10 問 AI クイズ」を追加：YouTube / Bilibili の動画やチャプター視聴後に、ディープブルー黒板デザインの 10 問インタラクティブクイズを自動生成。即時採点と解説で「予習 → 字幕リピート → 確認テスト」の学習サイクルを実現。単語帳の管理と TSV エクスポートは設定ページに統合
• 新規 4 ステップ初回セットアップウィザード：インストール直後に 7 言語 UI 切り替え、バイリンガル翻訳体験、スポンサー無料 LLM／カスタム LLM 設定（モデル選択・稼働状態・接続テスト対応）、動画語学教室の使い方をわかりやすくガイド
• YouTube 字幕抽出エンジン刷新＆推論（Thinking）モデル最適化：新しいメインワールドフックと多段階フォールバックにより YouTube 字幕の取得安定性を大幅向上。推論モデルへのスマート対応で翻訳と語学教室の応答をより高速・安定化
• 設定画面のレスポンシブ刷新＆残高の多通貨表示：画面幅に合わせて最適化される設定レイアウトを採用。スポンサー LLM の残高を中国語 UI では人民元（CNY）、その他言語では米ドル（USD）で自動表示し、取得ポータル遷移時の言語も自動同期

完全無料・非営利・オープンソース・広告なし・ログイン不要のブラウザ翻訳拡張機能です。

✨ 主な機能
1. 選択テキスト翻訳：ドラッグするだけですぐ翻訳、音声読み上げ（TTS）・ワンクリックコピー対応
2. ページ全体バイリンガル対訳：バイリンガル／原文／訳文をワンクリック切替、元レイアウトを崩さない描画エンジン搭載
3. 動画語学教室：YouTube / Bilibili の字幕文単位リピート（< / >）＋ AI 予習単語カード ＋ 視聴後 10 問クイズ
4. 単語帳：難単語の保存、習得管理、TSV エクスポート（Anki / Excel 対応）
5. マルチエンジン：Microsoft Translator、Google 翻訳、コミュニティスポンサー無料 LLM、任意の OpenAI 互換 API

🔒 プライバシー
テキストは翻訳または語学教室を実行したときのみ処理されます。設定・API キー・単語帳はすべて端末内にローカル保存されます。

※本拡張機能は独立したオープンソースプロジェクトであり、Google、Microsoft、OpenAI、YouTube、Bilibili とは提携・承認関係にありません。
```

### 한국어（ko）
```
🆕 v1.1.3 대규모 업데이트 (주요 변경 사항)
• 동영상 언어 교실 「시청 후 10문제 AI 퀴즈」 추가: YouTube / Bilibili 영상 또는 챕터 시청 후 딥블루 칠판 테마의 10문제 인터랙티브 퀴즈를 자동 생성하며, 즉시 채점과 해설을 제공해 ‘예습 → 자막 반복 → 퀴즈’ 학습 루프를 완성합니다. 단어장 관리 및 TSV 내보내기는 설정 페이지로 통합되었습니다.
• 새로운 4단계 최초 설치 온보딩 마법사: 설치 후 7개 UI 언어 선택, 웹페이지 이중 언어 체험, 커뮤니티 후원/사용자 지정 LLM 설정(모델 선택기·상태 표시·실시간 연결 테스트 포함) 및 언어 교실 안내를 단계별로 제공합니다.
• YouTube 자막 추출 엔진 전면 개편 및 LLM 추론(Thinking) 모드 최적화: 새로운 메인 월드 훅과 다중 폴백 전략으로 YouTube 자막 인식 안정성을 크게 높였으며, 추론 모델을 스마트하게 처리해 번역과 학습 카드 응답 속도를 개선했습니다.
• 반응형 설정 화면 개편 및 다통화 할당량 표시: 화면 크기에 맞춰 유연하게 동작하는 설정 레이아웃을 적용하고, 후원 LLM 잔여 한도를 중국어 UI는 CNY, 그 외 언어는 USD로 자동 표시하며 포털 이동 시 언어를 자동 동기화합니다.

완전 무료, 비영리, 오픈 소스, 광고 없음, 로그인 불필요한 브라우저 번역 확장 프로그램입니다.

✨ 주요 기능
1. 드래그 선택 번역: 텍스트 선택 즉시 번역, 음성 읽기(TTS) 및 원클릭 복사 지원
2. 웹페이지 전체 이중 언어 보기: 이중 언어 / 원문 / 번역문 원클릭 전환 및 원본 레이아웃 보존 렌더링
3. 동영상 언어 교실: YouTube / Bilibili 자막 문장 단위 반복(< / >) + AI 예습 단어 카드 + 시청 후 10문제 퀴즈
4. 단어장: 어려운 단어 저장, 암기 체크, TSV 내보내기(Anki / Excel 호환)
5. 다중 엔진: Microsoft Translator, Google 번역, 커뮤니티 후원 무료 LLM API 및 모든 OpenAI 호환 API

🔒 개인정보 보호
번역이나 언어 교실을 직접 실행할 때만 텍스트를 처리합니다. 설정, API 키, 단어장은 모두 기기 로컬에만 저장됩니다.

본 확장 프로그램은 독립적인 오픈 소스 프로젝트이며 Google, Microsoft, OpenAI, YouTube 또는 Bilibili와 제휴하거나 보증받지 않았습니다.
```

---

## 三、Chrome Web Store / Edge 审核填报模板

### 1. 账号与基础信息（Account / Store Listing）
- **Support Email / Contact Email**：`wh1018@gmail.com`
- **Homepage / Support URL**：`https://github.com/wesele/ModernTranslator`
- **Privacy Policy URL**：`https://wesele.github.io/ModernTranslator/privacy.html`
- **EU Digital Services Act (DSA)**：选择 **Non-Trader**（非商业个人开发者）

### 2. 单一用途声明（Single Purpose）
- **中文**：本扩展仅有一个核心用途：把用户正在浏览的网页文本和视频字幕翻译成用户的目标语言；语音朗读和本地生词本只是翻译结果的配套功能。
- **English**：This extension has a single purpose: translating webpage text and video subtitles the user is viewing into the user's target language. Optional text-to-speech playback and a local wordbook only operate on those translation results.

### 3. 权限用途逐项说明（Permission Justifications）

> 提示：Chrome 审核后台为英文界面时，直接粘贴下方 **English** 文案即可。

| 权限 / Permission | English Justification (可直接复制填表) | 中文说明 |
|---|---|---|
| `host_permissions: <all_urls>` | Required to inject the selection translation UI and full-page bilingual translation into any webpage the user visits, to send translation requests to built-in translation engines and user-configured OpenAI-compatible API endpoints, and to request subtitles of the currently watched video from YouTube/Bilibili when the user opens the Language Classroom. | 用于在任意网页注入划词浮窗与全文双语译文，向内置引擎及用户自定义接口发起翻译请求，并在用户打开语言课堂时向 YouTube / B站 请求当前视频字幕。 |
| `storage` | Used to persist user preferences (target language, selected engines, UI theme, custom OpenAI endpoint configurations) and the user's saved wordbook locally in `chrome.storage.local`, and transient per-tab/window auto-translate state in `chrome.storage.session`. | 本地保存翻译偏好、自定义接口配置、生词本及临时会话状态。 |
| `contextMenus` | Used to add right-click context menu items for translating selected text or translating the current webpage. | 右键菜单提供“翻译选中文本”“全文翻译”等入口。 |
| `clipboardWrite` | Required alongside `offscreen` (`Reason.CLIPBOARD`) to copy translated text to the clipboard when the user clicks the copy button or enables auto-copy. | 配合 `offscreen` 在用户复制译文时写入剪贴板。 |
| `offscreen` | Used by the Manifest V3 service worker to create an offscreen document (`offscreen.html`) for clipboard writing and audio (TTS) playback, which are unavailable directly in service workers. | 通过 `offscreen.html` 完成复制与语音朗读。 |
| `declarativeNetRequestWithHostAccess` | Used with `net_request_rules.json` strictly to remove `Cross-Origin-Resource-Policy` on `translate.googleapis.com/translate_tts` so TTS audio playback works cleanly. | 通过静态规则移除谷歌 TTS 音频跨域限制头。 |
| **`scripting`（新增）** | Used to (1) re-inject the extension's own bundled content scripts (`c.js` / `ca.js`) into tabs that were already open before the extension was installed or updated, so translation works without requiring a page reload; and (2) when the user opens the Language Classroom on YouTube, run a packaged function in the page's MAIN world to read the video player's subtitle track metadata, which is not accessible from the isolated content-script world. Only functions and files bundled in the extension package are executed; no remote code is ever injected. | (1) 向安装/更新前已打开的标签页重新注入扩展自带内容脚本，免刷新；(2) 用户打开 YouTube 语言课堂时，在页面主环境执行扩展自带函数读取播放器字幕轨道信息。只执行包内代码，不注入远程代码。 |
| **Remote Code** | **No, I am not using Remote code.** All JavaScript/CSS is bundled locally into the extension package via esbuild at build time. `scripting.executeScript` is only called with bundled files or bundled functions. (`google.js` fetches `translate_a/element.js` purely as plain text to extract a token via regex and `JSON.parse`; it never evaluates or executes any fetched script.) | **不使用远程代码**。 |

### 4. Chrome Web Store 数据使用声明（Data Usage）
在“Privacy practices -> Data usage”中：
- 勾选 **Website content**（说明：仅在用户主动触发划词、全文翻译或打开视频语言课堂时，才将所选文本、页面段落或当前视频字幕发送至用户选定的翻译引擎；不会在后台收集浏览历史）。
- 勾选以下三项承诺声明：
  1. I do not sell or transfer user data to third parties, outside of the approved use cases.
  2. I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
  3. I do not use or transfer user data to determine creditworthiness or for lending purposes.

### 5. 给审核员的测试说明（Notes for reviewers / Notes for certification）

```
No account is required. Test steps:
1. Select any text on a webpage -> a translation popover appears (Microsoft/Google engines work without configuration).
2. Click the toolbar icon -> "Translate page" to see the full-page bilingual view; toggle bilingual / original / translation.
3. Open any YouTube video that has captions (e.g. a TED talk) -> use the subtitle counter & prev/next controls in the player bar, or click the "Language Classroom" button to open the subtitle vocabulary study modal. Bilibili videos with CC subtitles work the same way.
4. Inside the Language Classroom study card, click "Add to Wordbook" to save a word; open Settings -> Wordbook to review or export (TSV).
5. LLM engines (Community Sponsor / custom OpenAI-compatible) are optional and require the user's own API key.
```

---

## 四、提审前最终操作步骤

1. **推送最新代码与隐私政策**：提交并 `git push` 到 `origin/main`，确认 `https://wesele.github.io/ModernTranslator/privacy.html` 已显示“适用于 v1.1.0”。
2. **生成发布包**：执行 `npm run pack`，得到 `release/modern-translator-v1.1.0.zip`。
3. **本地验收**：`chrome://extensions/` 与 `edge://extensions/` 加载 `dist/`；**先装 1.0.0 再覆盖升级**，确认设置与缓存保留、旧标签页可直接使用。
4. **上传提审（先 Edge、后 Chrome）**：
   - Microsoft Edge Add-ons：上传 zip + `store-assets/edge-icon-300.png` + `store-assets/screenshots/*` + 隐私政策 URL + 上方审核测试说明。
   - Chrome Web Store：上传 zip + `store-assets/chrome-icon-128.png` + `store-assets/screenshots/*` + 隐私政策 URL + 新增 `scripting` 权限说明 + 更新单一用途声明；**取消勾选“审核通过后自动发布”**，以便与 Edge 同日上线。
