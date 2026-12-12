# 本地开发

ThoughtGraph 使用原生 HTML、CSS 和 JavaScript。加载仓库根目录即可作为未打包扩展运行，不需要安装依赖或构建。

## 文件入口

| 文件 | 用途 |
| :--- | :--- |
| `manifest.json` | 扩展配置与权限 |
| `popup.html` / `popup.js` | 捕获入口与设置入口 |
| `background.js` / `capture.js` | 后台调度与会话捕获 |
| `editor.html` / `editor.js` | 编辑工作台与操作流程 |
| `editor-core.js` | API 请求、文字保护与编辑结果校验 |
| `render.js` | 稿件预览与 HTML 导出 |
| `settings.html` / `settings.js` | API 配置 |
| `ui.css` | 扩展界面样式 |

## 本机 Windows 副本

以下配置仅适用于当前开发机，克隆仓库不会自动创建服务。

| 位置 | 路径 |
| :--- | :--- |
| 开发源目录 | `/home/niedongliang/workspace/thoughtgraph` |
| WSL 同步目标 | `/mnt/e/thoughtgraph` |
| Windows 扩展目录 | `E:\thoughtgraph` |

`thoughtgraph-sync.service` 在 WSL 用户会话启动时运行，每秒检查源目录变化，将新增、修改和删除同步到 E 盘。Git 历史与本机工具配置目录不参与同步；E 盘暂时不可用时会重试。

**在源目录编辑。** Windows 目录是镜像副本，直接编辑其中的文件可能被覆盖。文件同步完成后，仍需在浏览器扩展管理页点击「重新加载」；已打开的工作台请在导出稿件后重新打开。

```bash
# 查看服务状态
systemctl --user status thoughtgraph-sync.service

# 暂停同步
systemctl --user stop thoughtgraph-sync.service

# 恢复或重启同步
systemctl --user restart thoughtgraph-sync.service

# 在仓库根目录手动同步一次
python3 scripts/sync-to-windows.py
```

同步脚本：[sync-to-windows.py](../scripts/sync-to-windows.py)。服务定义：[thoughtgraph-sync.service](../scripts/thoughtgraph-sync.service)，其中源目录为本机绝对路径，迁移时需修改。

## 验证范围

基础语法检查：

```bash
node --check background.js
node --check capture.js
node --check editor-core.js
node --check editor.js
node --check render.js
node --check settings.js
node --check popup.js
```

当前开发会话已使用 Chromium / Playwright、模拟 API 响应和模拟扩展存储检查：

- 初次润色、快捷键继续修改、撤销与排版参数更新。
- HTML 下载与 API 配置保存。
- 工作台在 1440、1024、768、390px 宽度下无横向溢出，设置页与弹窗的窄屏布局正常。
- Windows 副本的文件新增、修改、删除同步，以及主要文件内容一致性。

此前版本还记录过代码块、MathML、搜索、主题切换与导出不含过时文本的模拟验证。它们不等同于本轮全部重新验证。

本轮浏览器验证脚本为临时脚本，未纳入仓库。真实扩展加载、真实 ChatGPT 账号捕获与真实 API 网关仍需手动验证。README 中的工作台截图使用模拟会话与模拟 API 响应。

[返回项目首页](../README.md)
