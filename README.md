# ThoughtGraph v0.4 — AI Dialogue Workbench

Chrome / Edge Manifest V3 extension. Capture the current ChatGPT conversation and turn it into an offline, dialogue-style HTML article. No backend is required.

![ThoughtGraph workbench](docs/workbench.png)

<sub>Demo data: the left pane previews the exported AI-enhanced article while the side panel keeps revisions.</sub>

## Install / update

Download the latest `thoughtgraph-v0.4.1.zip` from [Releases](../../releases), unzip it, and load the folder via Developer mode → Load unpacked at `chrome://extensions/`. Alternatively, unzip and load the source directory directly. To preserve locally saved API configuration where possible, overwrite the files in the *existing unpacked extension directory* and press Reload on that extension's card. Loading a different path may create a new extension ID and require re-entering credentials. Disable duplicate old versions. The extension requests read access to `*.oaiusercontent.com` only to download conversation images at their original resolution (Chrome may show a permission notice on reload).

## Workflow

1. Open ChatGPT and click ThoughtGraph → 捕获并增强. Do not change conversations while it captures; the workbench opens automatically.
2. Configure the API before capturing: click API 设置 in the popup. It opens a persistent options tab (also reachable from the extension's Details → Extension options), so it does not close when you switch windows. Enter the OpenAI-compatible endpoint and model (the domain-only form adds `/v1/chat/completions`), tick the consent box, and click 保存并授权. The same settings are restored inside the workbench, so a capture starts enhancing without another setup step. Remember Key is opt-in; the plaintext key stays in extension-local storage, bound to the endpoint. Do not enable on shared devices. Consent is remembered for the same endpoint; changing the endpoint revokes it.
3. On later captures, the first enhancement starts by itself as soon as the workbench loads, using the saved scope, style and concurrency (defaults: both roles, light editing, 3 parallel). Concurrency means simultaneous API requests, not simultaneous messages: long answers are split into batches and share one request pool, so the next message starts as soon as any slot frees. If no endpoint, key or consent is stored, the sidebar asks for it and 开始润色 remains available. The preview reflects the current draft after each run.
4. Use the right-hand AI 编辑助手 to keep refining. Select 文字编辑 or 网页排版. For text, select the whole article, all questions, all answers, or one numbered message. Type a request and click 应用修改 (Ctrl/Cmd+Enter also works). Each revision uses the current draft rather than the original capture. 消息管理 lists every message: 修改回答 selects that answer for revision, 删除回答 removes it from the preview and export (恢复 or 撤销 brings it back). 撤销 restores the prior run's draft/layout (up to 12 snapshots in memory).
5. Export 增强版. There is no raw/original export: the file contains only the current enhanced draft — no hidden original question, original/edited switch, raw-text duplicates, API key or revision prompts. Export stays disabled until at least one message is enhanced. A successfully reviewed question may be unchanged if no edit is necessary; protected-only messages are retained. Failed/unprocessed questions block final export. Failed/unprocessed answers require explicit confirmation before exporting as-is.

## Revision scope

- Text revisions edit safe text nodes; code, formulas, images, tables and links are protected. Numeric checks and length checks apply. They do not guarantee semantic equivalence; review the draft before publication.
- Layout revisions support image width (480/600/720/900 px), text size (15–20 px), content width (680/780/900/1020 px), display math scale (1.12/1.18/1.3/1.4), and code frame theme (light/dark). Model responses are validated against this whitelist; no arbitrary CSS/JS/HTML is executed. Layout changes are global. Unsupported requests require a different implementation.
- A new text instruction acts on the current draft; it is not an unrestricted document-writing agent and does not send the entire editing chat history as model context. No arbitrary structural rewrites, new figures, or cross-message reordering.
- Preview uses a sandboxed iframe and is static; the downloaded document supports search, role filtering, theme, image enlargement, copying and printing.

## Privacy and limitations

Raw capture is held internally for editing and undo; final HTML contains only the current version. The editor session and undo stack are not persistent; export before refreshing/closing. API requests send editable conversation text and revision instructions only after explicit authorization; layout requests send layout settings and instruction. Never include confidential material unless permitted. API usage may cost money. The renderer retains MathML, code frames with copy buttons, and SVG/canvas snapshots where readable. Conversation images are fetched as original bytes at the largest `srcset` resolution available and embedded at their natural size (small images are never upscaled, large ones are capped by the configured image width). Images behind login-only URLs, blocked by the image host, or delivered through WebGL canvases may still fall back to a link or placeholder. Self-contained same-origin iframe widgets are copied into the export as sandboxed, runnable iframes; widgets that depend on external CDN files may not work offline. Inline canvas/SVG diagrams driven by the ChatGPT page's own JavaScript have no portable code in the message DOM, so they are saved as static snapshots. Attachments, virtualized history and hidden branches may not be fully captured.

## Validation

Node syntax checks and Chromium/Playwright simulated API and extension-storage workflow passed: initial polish, current-draft targeted revision, undo, validated layout update, single-version HTML download without superseded question text, code frame, MathML, search and theme. Browser policy in the development environment blocks installing real extensions; no real ChatGPT account or real API gateway was tested. Demo and screenshot use synthetic sample content and mock API responses.

## License

MIT © 2026 Dongliang Nie. See [LICENSE](LICENSE).
