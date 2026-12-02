---
name: store-publish
description: >-
  Publish, withdraw, or inspect Modern Translator extension releases on Chrome Web Store,
  Microsoft Edge Partner Center, and Firefox Add-ons (AMO) using Playwright MCP.
  Use when the user asks to release, republish, cancel review, upload packages, or check store status.
---

# 扩展商店发布与撤回手册（Modern Translator）

发布前准备：
- 确认代码已提交或构建无误；审核文本与测试步骤统一复用 [STORE_LISTING.md](../../../store-assets/STORE_LISTING.md)。
- 上传文件前先将产物复制至 `C:\Users\wh101\.playwright-mcp\output\`，完成后清理临时文件。
- 始终使用 `playwright` MCP 操作已登录或可交互登录的商店后台；若遇登录页，暂停并提示用户在 Playwright 浏览器窗口中完成登录。

## 1. Chrome Web Store（ID: `daoelmaehnfinaoppjgfjllkfgnfcgjd`）

1. 打开 `https://chrome.google.com/webstore/devconsole` 后进入商品编辑页，**在 URL 末尾加上 `?hl=en`**。
   - **安全铁律**：中文界面下 *Cancel Publish* 与 *Unpublish* 均被译为“取消发布”；务必在 `?hl=en` 下操作，仅点击 **`Cancel Publish`** 撤回待发布/审核中草稿，切勿误点 `Unpublish`。
2. 撤回后进入 `Package` 标签页，点击 `Upload new package` 上传 `release/modern-translator-v<version>.zip`。
3. 检查状态与必填项后点击 `Submit for review`（确认是否勾选自动发布）。

## 2. Microsoft Edge Partner Center（Product ID: `1d2bd03f-6c4a-4bc5-bfc5-86880d910d1d`）

1. 打开 `https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview` 进入「无登翻译」。
2. **版本号约束**：若当前线上版本已为 `Live`，Edge 禁止覆盖提交相同版本号（报错 `The Zip version number needs to be higher than previous version`）。必须先递增 `package.json` 与 `public/manifest.json` 中的 `version` 并重新运行 `npm run pack`。
3. 在 `Packages` 页面点击 `Replace` 上传新包并等待校验提示 `Your current package has been verified`。
4. 点击 `Continue` -> `Publish` 进入 `/submission` 页面，选中 `Yes, I need to provide credentials...` 并填入 `STORE_LISTING.md` 中的 `Notes for certification` 后点击 `Publish`。

## 3. Firefox Add-ons / AMO（ID: `modern-translator@wesele.github.io`）

1. 运行 `npm run pack:firefox` 生成 `release/modern-translator-firefox-v<version>.zip`。
2. 运行源码打包脚本 [pack-firefox-source.mjs](./scripts/pack-firefox-source.mjs) 生成 POSIX `/` 路径的源码包：
   `node .agents/skills/store-publish/scripts/pack-firefox-source.mjs`
   （输出 `release/modern-translator-firefox-v<version>-source.zip`；严禁使用 PowerShell `Compress-Archive`）。
3. 打开 `https://addons.mozilla.org/en-US/developers/addons` 进入 `Upload a New Version`：
   - 上传扩展包并等待出现 `0 errors` 校验结果；
   - 在 `Notes to Reviewer` 中填写构建指令（`Node.js >= 18`, `npm ci && npm run build:firefox`, 输出匹配 `dist-firefox/`）及测试步骤；
   - 在 Source Code 步骤选择 `Yes` 并上传 `-source.zip`，点击 `Continue` 完成提交，确认最终页显示 `Version Submitted`。
