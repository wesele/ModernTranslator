---
name: promote
description: >-
  Generate platform-tailored promotional copy and automatically submit or draft posts for
  Modern Translator (无登翻译) across Domestic (掘金/知乎/CSDN/小红书/V2EX) and
  Global (Dev.to/Hashnode/Reddit/Medium/X/AlternativeTo) platforms using Playwright MCP.
  Use when the user asks to promote the extension, run domestic/global promotion, or run a scheduled promotion cycle.
---

# 全网推广执行手册（Playwright MCP + 平台风控分层）

> **核心原则**：直接由 Agent 根据最新功能与目标平台风控规范生成差异化文案，通过系统已配置的 **`playwright` MCP** 浏览器完成上传配图、填表与投递/存草稿；不额外安装独立脚本或数据库，历史记录仅保存在同目录 [history.json](./history.json)。

---

## 一、产品事实与官方商店链接（严禁虚构功能）

- **项目名称**：无登翻译 / Modern Translator（开源、完全免费、无广告、无需登录；**文案铁律：永远不要出现 `GPL-3.0` 字样**）
- **GitHub 仓库**：`https://github.com/wesele/ModernTranslator`
- **Chrome Web Store**：`https://chromewebstore.google.com/detail/daoelmaehnfinaoppjgfjllkfgnfcgjd`（ID: `daoelmaehnfinaoppjgfjllkfgnfcgjd`）
- **Microsoft Edge Add-ons**：`https://microsoftedge.microsoft.com/addons/detail/1d2bd03f-6c4a-4bc5-bfc5-86880d910d1d`（Product ID: `1d2bd03f-6c4a-4bc5-bfc5-86880d910d1d`）
- **Firefox Add-ons (AMO)**：ID `modern-translator@wesele.github.io`（发文附 AMO 链接前先在 `addons.mozilla.org` 确认已上架公开页 URL）
- **核心卖点库**（发帖前先核对 `package.json` 版本号与 [STORE_LISTING.md](../../../store-assets/STORE_LISTING.md)）：
  1. **反“老登”极简体验**：开源免费、零广告、无需登录，不强迫注册。
  2. **全新双语排版引擎**：空间预算决策 + 导航栏/按钮智能 Ruby 双行叠放，不挤乱原网页排版；原文译文相同自动跳过。
  3. **YouTube / B站「视频语言课堂」**：播放器内 `<` / `>` 按句跳转复读，AI 按章节提取难词黑板卡片（音标、CEFR 难度、时间戳跳转、自测模式）。
  4. **生词本 + Anki 导出**：课堂一键收藏生词，导出 TSV 直接导入 Anki / Excel。
  5. **多引擎与流式批量**：微软/谷歌翻译、任意 OpenAI 兼容接口、友情赞助商公益免费额度，大模型超高速流式批量调度。
- **现成截图素材**：
  - 中文：`store-assets/screenshots/cn-01-bilingual-layout.jpg` ~ `cn-06-subtitle-repeat.jpg`、`bonus-cn-ruby-buttons.jpg`
  - 英文：`store-assets/screenshots/en-01-bilingual-layout.jpg` ~ `en-05-config.jpg`
  - **Playwright MCP 上传铁律**：调用 `browser_file_upload` 前，必须先将截图复制到 `C:\Users\wh101\.playwright-mcp\output\` 下再传入该路径，上传完成后立即删除该临时副本。

---

## 二、分区域平台风控标准与文案规范

**每次发文前必须读取 [history.json](./history.json)**：同一平台严禁在冷却期内重复发帖，严禁连续两次使用相同的切入角度或相似标题。

### A. 国内阵地（`domestic` — 简体中文）

| 平台 | 入口 URL | 冷却期 | 风控等级 & 投递模式 | 文案与风控规范 |
|---|---|---|---|---|
| **掘金** | `https://juejin.cn/editor/drafts/new?v=2` | 7 天 | 低风险 · 可直接发布 | **技术拆解文**（800-1500 字 Markdown）：聚焦 MV3 Service Worker 流式批量、Shadow DOM 样式隔离、Ruby 空间预算排版；文末自然附 GitHub 与商店地址。 |
| **CSDN** | `https://editor.csdn.net/md/` | 7 天 | 低风险 · 可直接发布 | **教程指南文**（800-1200 字 Markdown）：结构化小标题+安装配置步骤+双语截图，适合搜“网页翻译插件/YouTube字幕翻译”。 |
| **知乎专栏** | `https://zhuanlan.zhihu.com/write` | 7 天 | **高风险 · 存草稿** | **实测/痛点对比文**（700-1200 字）：忌营销号口吻与密集外链（易被折叠/删帖），文末仅保留纯文本项目名或 GitHub 地址；填完存草稿由用户确认发布。 |
| **小红书** | `https://creator.xiaohongshu.com/publish/publish?target=image` | 4 天 | **高风险 · 存草稿** | **学习种草图文**（标题 <= 20 字，正文 250-400 字 + 3-5 张 `cn-*.jpg`）：**严禁出现 URL 网址、二维码、引流词（“私信”“加群”“下载链接”）或极限词（“最强/第一”）**，仅提示“浏览器商店搜「无登翻译」”。 |
| **V2EX** | `https://www.v2ex.com/write?node=share` | 30 天 | **极高风险 · 存草稿** | **独立开发者诚意分享**：仅大版本更新发布，第一人称交代技术选型与开源动机（免费开源、无登录、无广告，不提协议名称），严禁高频刷屏；填完停在预览/草稿交由用户点击发布。 |

### B. 国外阵地（`global` — English）

| 平台 | 入口 URL | 冷却期 | 风控等级 & 投递模式 | 文案与风控规范 |
|---|---|---|---|---|
| **Dev.to** | `https://dev.to/new` | 7 天 | 低风险 · 可直接发布 | **Engineering Post** (Markdown, 700-1200 words): MV3 streaming LLM batching, layout-preserving Ruby stacking, open-source architecture + GitHub/Store links. |
| **Hashnode** | `https://hashnode.com/create/story` | 10 天 | 低风险 · 可直接发布 | **Technical Deep Dive** (Markdown): Focus on browser extension engineering, Shadow DOM isolation, BYOK + Chrome/Edge/Firefox cross-browser MV3. |
| **Medium** | `https://medium.com/new-story` | 14 天 | 中风险 · 可直接发布 | **Indie Story** (600-1000 words): Narrative about building a bloat-free, no-login open-source alternative to paid translators. |
| **X (Twitter)** | `https://x.com/compose/post` | 3 天 | 中风险 · 可直接发布 | **Build-in-Public Short Post** (< 260 chars + 1-2 `en-*.jpg` images + 2-3 hashtags `#opensource #languagelearning` + direct store/GitHub link). |
| **Reddit** | `https://www.reddit.com/r/chrome_extensions/submit`（可轮换 `r/languagelearning`、`r/Anki`、`r/opensource`） | 14 天 | **高风险 · 存草稿** | **Strict Anti-Self-Promo**: 匹配版规语气（如在 `r/languagelearning` 重点讲 YouTube `< / >` 字幕复读 + Anki TSV 导出，不要像广告）；写完点 `Save Draft` 交由用户确认再发。 |
| **AlternativeTo** | `https://alternativeto.net/manage/add/` | 60 天 | **高风险 · 存草稿** | 仅首次收录或重大版本更新时填写，定位为 Google Translate / Immersive Translate 的免费开源替代品。 |

---

## 三、标准执行流程（每次被调用或定时触发时）

1. **检查历史与筛选平台**：
   - 读取 [history.json](./history.json)，按当前目标区域（`domestic` / `global` / 指定平台）筛选已过冷却期的平台。
   - 每次定期执行最多投递 **1~2 个平台**，避免短时间高频跨站发帖。
2. **生成差异化文案**：
   - 从以下 4 个维度轮换选择本期切入角度（避开该平台最近用过的角度）：
     1. 无登录免费开源体验（Chrome / Edge / Firefox）
     2. YouTube / B站语言课堂 + Anki 生词本
     3. MV3 大模型流式批量 + Ruby 空间预算排版架构
     4. 最新版本亮点与隐私本地化实践
   - 严格按上方对应平台的字数、禁词、外链规则撰写标题、正文、标签与配图列表。
3. **Playwright MCP 浏览器投递**：
   - `browser_navigate` 打开目标编辑器页面，然后 `browser_snapshot` 检查页面状态。
   - **登录/验证码处理**：若跳转到登录页或出现滑块/人机验证，立即停止自动操作，向用户报告并请用户在 Playwright 浏览器窗口中手动登录/验证，完成后再继续（**绝不尝试绕过 CAPTCHA**）。
   - 若需要配图：将目标截图复制到 `C:\Users\wh101\.playwright-mcp\output\`，用 `browser_file_upload` 上传后**立即删除临时副本**。
   - 填入标题、正文与标签；低/中风险平台点击发布并获取结果 URL，高风险平台点击保存草稿并 `browser_take_screenshot` 截图确认。
4. **回写记录**：
   - 将本次 `{ date, region, platform, angle, title, status, url }` 追加到 [history.json](./history.json)，向用户汇报简明结果。
