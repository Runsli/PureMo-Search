# PureMo Search

[简体中文](README.zh-CN.md)

A lightweight, zero-build browser start page for fast search, quick site shortcuts, and custom search engines. PureMo Search is static HTML/CSS/JS — deploy anywhere, customize through JSON config files.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRunsli%2FPureMo-Search&project-name=puremo-search&repository-name=PureMo-Search)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/Runsli/PureMo-Search)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Runsli/PureMo-Search)

---

## Features

- **Multi-engine search** — Bing, Google, and Baidu out of the box; add your own engines via slash commands
- **Quick shortcuts** — Prefix queries with `gh`, `yt`, `bili`, `wiki`, and more to jump straight to the right site
- **URL mode** — Type a full URL and press Enter to open it directly
- **Custom engines** — Manage engines in the search box with `/add`, `/remove`, `/list`, `/reset`, and `/help`
- **i18n** — English and Chinese UI; language switcher, URL param, browser locale, and saved preference
- **Accessible & responsive** — Keyboard navigation, ARIA labels, mobile-friendly layout, light/dark via system theme
- **No build step** — Plain static files; works on GitHub Pages and any static host

---

## Quick Start

Configuration is loaded over HTTP — **do not open `index.html` directly via `file://`**. Use a local server:

```bash
git clone https://github.com/Runsli/PureMo-Search.git
cd PureMo-Search
python3 -m http.server 8080
```

Open [http://localhost:8080](http://localhost:8080).

Set PureMo Search as your browser home or new-tab page in your browser settings.

---

## Usage

### Search

| Input | Action |
|-------|--------|
| `react hooks` | Search with the current engine |
| `github.com` | Open URL directly |
| `gh react hooks` | Search GitHub |
| `bili tutorial` | Search Bilibili |
| `/help` | Show engine management help |

Press **Tab** after a shortcut prefix (e.g. `gh`) to insert a trailing space and continue typing keywords.

### Slash commands

| Command | Description |
|---------|-------------|
| `/add <name> <URL template> [domain]` | Add a custom engine (`{query}` required in URL) |
| `/remove <name>` | Remove a custom engine |
| `/list` | List all engines |
| `/reset` | Restore preset engines |
| `/help` | Show help |

Example:

```
/add GitHub https://github.com/search?q={query}
```

### Built-in shortcuts

| Prefix | Target |
|--------|--------|
| `gh` | GitHub |
| `yt` | YouTube |
| `bili` | Bilibili |
| `wiki` | Wikipedia (locale-specific wiki URL) |
| `z` | Zhihu |
| `db` | Douban |

Shortcuts are defined per locale in `config/locale/*.json`.

### Language

Priority: `?lang=` URL param → saved preference → browser language → default in `app.json`.

- Switch via **中文 / EN** buttons in the header
- Or use `?lang=en` / `?lang=zh` in the URL
- Programmatic: `setPureMoLocale('en')` in the browser console

---

## Project Structure

```
PureMo-Search/
├── index.html           # Page shell
├── script.js            # App logic
├── style.css            # Layout & components
├── favicon.svg
└── config/
    ├── app.json         # Site meta, i18n, storage keys, behavior settings
    ├── engines.json     # Preset search engines
    ├── load-config.js   # Config loader
    ├── theme.css        # CSS variables (light/dark)
    └── locale/
        ├── en.json      # English UI, shortcuts, help
        └── zh.json      # Chinese UI, shortcuts, help
```

---

## Configuration

### `config/app.json`

Global app settings:

| Key | Description |
|-----|-------------|
| `site.themeColor` | Browser theme color meta tag |
| `site.favicon` | Favicon path |
| `i18n.defaultLocale` | Default language (`zh` or `en`) |
| `i18n.locales` | Registered locales and switcher labels |
| `settings.defaultEngine` | Engine selected on first visit |
| `settings.openInNewTab` | Open results in a new tab |
| `settings.autofocusDesktopOnly` | Autofocus input only on desktop pointers |
| `settings.urlPattern` | Regex for URL detection |

### `config/engines.json`

Preset engines array. Each entry:

```json
{
  "name": "Bing",
  "url": "https://www.bing.com/search?q=",
  "domain": "bing.com",
  "abbr": "Bi"
}
```

### `config/locale/<lang>.json`

Per-locale bundle:

- **UI strings** — placeholders, buttons, notifications, aria labels
- **shortcuts** — prefix, display name, URL template, example query
- **help** — `/help` command content
- **site** — localized `<title>` and meta description

### Adding a language

1. Copy `config/locale/en.json` to `config/locale/ja.json` (for example)
2. Translate strings and adjust shortcuts if needed
3. Register in `config/app.json`:

```json
"i18n": {
  "locales": {
    "ja": { "label": "日本語", "nativeLabel": "JA" }
  }
}
```

---

## Deployment

### One-click deploy

Use the buttons at the top of this README, or:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRunsli%2FPureMo-Search&project-name=puremo-search&repository-name=PureMo-Search)
[![Deploy to Netlify](https://www.netlify.com/img/deploy/button.svg)](https://app.netlify.com/start/deploy?repository=https://github.com/Runsli/PureMo-Search)
[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/Runsli/PureMo-Search)

No build command is required. The repo includes `vercel.json` and `netlify.toml` so publish directory defaults to the project root.

| Platform | Build command | Output directory |
|----------|---------------|------------------|
| Vercel | *(empty)* | `.` |
| Netlify | *(empty)* | `.` |
| Cloudflare Pages | *(empty)* | `/` (root) |

### Other hosts

Any static host works:

- **GitHub Pages** — Push to `main`; enable Pages for the repo root
- **Local / NAS** — Serve the folder with nginx, Caddy, or `python3 -m http.server`

Ensure `config/*.json` is served with correct MIME types (default on most hosts).

---

## Keyboard & Accessibility

- `/` — Focus search input (when not already focused)
- **↑ / ↓** — Navigate engine menu when open
- **Enter** — Select engine or submit search
- **Escape** — Close menus and dialogs
- **Tab** — Complete a shortcut prefix with trailing space
- Respects `prefers-reduced-motion` and `prefers-color-scheme`

---

## Tech Stack

- Vanilla HTML, CSS, JavaScript — no frameworks, no bundler
- Config via `fetch()` + JSON
- State in `localStorage` / `sessionStorage` (engines, locale, hints)

---

## License

[MIT](LICENSE) © 2026 Runsli
