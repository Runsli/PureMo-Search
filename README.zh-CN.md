# PureMo Search

[English](README.md)

轻量、零构建的浏览器搜索起始页，支持快速搜索、站点快捷直达与自定义搜索引擎。PureMo Search 采用纯 HTML/CSS/JS，可部署到任意静态托管，通过 JSON 配置文件即可定制。

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRunsli%2FPureMo-Search&project-name=puremo-search&repository-name=PureMo-Search)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/Runsli/PureMo-Search)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Runsli/PureMo-Search)

---

## 功能亮点

- **多引擎搜索** — 内置 Bing、Google、百度，可通过斜杠命令添加自定义引擎
- **快捷直达** — 使用 `gh`、`yt`、`bili`、`wiki` 等前缀，直达对应站点搜索
- **网址模式** — 输入完整网址后回车直接打开
- **自定义引擎** — 在搜索框用 `/add`、`/remove`、`/list`、`/reset`、`/help` 管理引擎
- **国际化** — 中英文界面；支持语言切换按钮、URL 参数、浏览器语言与本地偏好
- **无障碍与响应式** — 键盘导航、ARIA 标签、移动端适配、跟随系统明暗主题
- **零构建** — 纯静态文件，可部署到 GitHub Pages 等任意静态托管

---

## 快速开始

配置通过 HTTP 加载，**请勿用 `file://` 直接打开 `index.html`**，需启动本地服务器：

```bash
git clone https://github.com/Runsli/PureMo-Search.git
cd PureMo-Search
python3 -m http.server 8080
```

浏览器访问 [http://localhost:8080](http://localhost:8080)。

可在浏览器设置中将 PureMo Search 设为主页或新标签页。

---

## 使用说明

### 搜索

| 输入 | 行为 |
|------|------|
| `react hooks` | 使用当前引擎搜索 |
| `github.com` | 直接打开网址 |
| `gh react hooks` | 在 GitHub 搜索 |
| `bili 教程` | 在 Bilibili 搜索 |
| `/help` | 查看引擎管理帮助 |

输入快捷前缀（如 `gh`）后按 **Tab**，可自动补全空格并继续输入关键词。

### 斜杠命令

| 命令 | 说明 |
|------|------|
| `/add <名称> <URL模板> [域名]` | 添加自定义引擎（URL 中须含 `{query}`） |
| `/remove <名称>` | 删除自定义引擎 |
| `/list` | 列出所有引擎 |
| `/reset` | 恢复预设引擎 |
| `/help` | 显示帮助 |

示例：

```
/add GitHub https://github.com/search?q={query}
```

### 内置快捷方式

| 前缀 | 目标 |
|------|------|
| `gh` | GitHub |
| `yt` | YouTube |
| `bili` | Bilibili |
| `wiki` | 维基百科（各语言 locale 使用对应 wiki 域名） |
| `z` | 知乎 |
| `db` | 豆瓣 |

快捷方式定义在 `config/locale/*.json` 中，可按语言分别配置。

### 语言切换

优先级：`?lang=` URL 参数 → 本地保存的偏好 → 浏览器语言 → `app.json` 中的默认语言。

- 点击页头 **中文 / EN** 按钮切换
- 或使用 URL 参数 `?lang=zh` / `?lang=en`
- 控制台调用：`setPureMoLocale('en')`

---

## 项目结构

```
PureMo-Search/
├── index.html           # 页面骨架
├── script.js            # 应用逻辑
├── style.css            # 布局与组件样式
├── favicon.svg
└── config/
    ├── app.json         # 站点元信息、i18n、存储键、行为参数
    ├── engines.json     # 预设搜索引擎
    ├── load-config.js   # 配置加载器
    ├── theme.css        # CSS 变量（明暗主题）
    └── locale/
        ├── en.json      # 英文 UI、快捷方式、帮助
        └── zh.json      # 中文 UI、快捷方式、帮助
```

---

## 配置说明

### `config/app.json`

全局应用配置：

| 键 | 说明 |
|----|------|
| `site.themeColor` | 浏览器主题色 meta 标签 |
| `site.favicon` | favicon 路径 |
| `i18n.defaultLocale` | 默认语言（`zh` 或 `en`） |
| `i18n.locales` | 已注册语言及切换按钮文案 |
| `settings.defaultEngine` | 首次访问默认引擎 |
| `settings.openInNewTab` | 在新标签页打开搜索结果 |
| `settings.autofocusDesktopOnly` | 仅在桌面端自动聚焦输入框 |
| `settings.urlPattern` | 网址识别正则 |

### `config/engines.json`

预设搜索引擎列表，每项格式：

```json
{
  "name": "Bing",
  "url": "https://www.bing.com/search?q=",
  "domain": "bing.com",
  "abbr": "Bi"
}
```

### `config/locale/<语言>.json`

各语言完整配置包：

- **UI 文案** — 占位符、按钮、通知、无障碍标签
- **shortcuts** — 前缀、显示名、URL 模板、示例关键词
- **help** — `/help` 命令内容
- **site** — 本地化的 `<title>` 与 meta description

### 新增语言

1. 复制 `config/locale/en.json` 为 `config/locale/ja.json`（以日语为例）
2. 翻译文案，按需调整 shortcuts
3. 在 `config/app.json` 中注册：

```json
"i18n": {
  "locales": {
    "ja": { "label": "日本語", "nativeLabel": "JA" }
  }
}
```

---

## 部署

### 一键部署

使用文档顶部的按钮，或点击下方：

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRunsli%2FPureMo-Search&project-name=puremo-search&repository-name=PureMo-Search)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/Runsli/PureMo-Search)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Runsli/PureMo-Search)

无需构建命令。仓库已包含 `vercel.json` 与 `netlify.toml`，发布目录默认为项目根目录。

| 平台 | 构建命令 | 输出目录 |
|------|----------|----------|
| Vercel | *(留空)* | `.` |
| Netlify | *(留空)* | `.` |
| Cloudflare Pages | *(留空)* | `/`（根目录） |

### 其他托管方式

- **GitHub Pages** — 推送到 `main` 分支，在仓库设置中启用 Pages（根目录）
- **本地 / NAS** — 用 nginx、Caddy 或 `python3 -m http.server` 提供静态服务

确保 `config/*.json` 以正确的 MIME 类型提供（多数托管平台默认即可）。

---

## 键盘与无障碍

- `/` — 聚焦搜索框（当前未聚焦时）
- **↑ / ↓** — 在引擎菜单中导航
- **Enter** — 选择引擎或提交搜索
- **Escape** — 关闭菜单与对话框
- **Tab** — 补全快捷前缀并添加尾随空格
- 适配 `prefers-reduced-motion` 与 `prefers-color-scheme`

---

## 技术栈

- 原生 HTML、CSS、JavaScript — 无框架、无打包工具
- 通过 `fetch()` 加载 JSON 配置
- 状态保存在 `localStorage` / `sessionStorage`（引擎、语言、提示等）

---

## 许可证

[MIT](LICENSE) © 2026 Runsli
