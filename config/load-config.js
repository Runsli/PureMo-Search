const CONFIG_BASE = 'config';

async function fetchJson(path) {
    const response = await fetch(`${CONFIG_BASE}/${path}`);
    if (!response.ok) {
        throw new Error(`Failed to load ${path}: ${response.status}`);
    }
    return response.json();
}

function normalizeLocaleCode(code, i18n) {
    if (!code || typeof code !== 'string') return null;

    const lower = code.trim().toLowerCase().replace('_', '-');
    if (i18n.locales[lower]) return lower;

    const primary = lower.split('-')[0];
    if (i18n.locales[primary]) return primary;

    return null;
}

function resolveLocaleCode(i18n, storageKeys) {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = normalizeLocaleCode(params.get('lang') || params.get('locale'), i18n);

    if (fromUrl) {
        localStorage.setItem(storageKeys.preferredLocale, fromUrl);
        return fromUrl;
    }

    const fromStorage = normalizeLocaleCode(localStorage.getItem(storageKeys.preferredLocale), i18n);
    if (fromStorage) return fromStorage;

    const fromBrowser = normalizeLocaleCode(navigator.language, i18n);
    if (fromBrowser) return fromBrowser;

    return i18n.defaultLocale;
}

async function loadLocaleBundle(localeCode, i18n) {
    const candidates = [localeCode, i18n.fallbackLocale, i18n.defaultLocale]
        .filter(Boolean)
        .filter((code, index, list) => list.indexOf(code) === index);

    for (const code of candidates) {
        try {
            const locale = await fetchJson(`locale/${code}.json`);
            return { locale, localeCode: code };
        } catch (error) {
            if (code === candidates[candidates.length - 1]) {
                throw error;
            }
        }
    }

    throw new Error('No locale bundle available');
}

function applySiteMeta(site, localeSite, localeCode) {
    document.documentElement.lang = localeSite?.lang || localeCode || 'en';
    document.title = localeSite?.title || 'PureMo Search';

    let descriptionMeta = document.querySelector('meta[name="description"]');
    if (!descriptionMeta) {
        descriptionMeta = document.createElement('meta');
        descriptionMeta.name = 'description';
        document.head.appendChild(descriptionMeta);
    }
    descriptionMeta.content = localeSite?.description || '';

    let themeColorMeta = document.querySelector('meta[name="theme-color"]');
    if (!themeColorMeta) {
        themeColorMeta = document.createElement('meta');
        themeColorMeta.name = 'theme-color';
        document.head.appendChild(themeColorMeta);
    }
    themeColorMeta.content = site.themeColor;

    let faviconLink = document.querySelector('link[rel="icon"]');
    if (!faviconLink) {
        faviconLink = document.createElement('link');
        faviconLink.rel = 'icon';
        faviconLink.type = 'image/svg+xml';
        document.head.appendChild(faviconLink);
    }
    faviconLink.href = site.favicon;
}

function escapeHtml(text) {
    return String(text)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function renderHelpHtml(help) {
    const commandRows = help.commands.map((command) => {
        const usage = command.usage
            ? `: <code>${escapeHtml(command.usage)}</code>`
            : '';
        return `<div class="notification-row"><code>${escapeHtml(command.name)}</code><span>${escapeHtml(command.description)}${usage}</span></div>`;
    }).join('');

    const noteRows = help.notes.map((note) => `<p>${escapeHtml(note)}</p>`).join('');

    return `<div><h3 class="notification-title">${escapeHtml(help.title)}</h3><div class="notification-list">${commandRows}</div><div class="notification-note">${noteRows}</div></div>`;
}

function createSetLocale(storageKeys) {
    return (nextLocale) => {
        if (!nextLocale) return;

        localStorage.setItem(storageKeys.preferredLocale, nextLocale);

        const url = new URL(window.location.href);
        url.searchParams.set('lang', nextLocale);
        window.location.href = url.toString();
    };
}

async function loadPureMoConfig() {
    const [app, engines] = await Promise.all([
        fetchJson('app.json'),
        fetchJson('engines.json')
    ]);

    const { site, i18n, storageKeys, settings } = app;
    const localeCode = resolveLocaleCode(i18n, storageKeys);
    const { locale, localeCode: resolvedLocaleCode } = await loadLocaleBundle(localeCode, i18n);

    applySiteMeta(site, locale.site, resolvedLocaleCode);

    const setLocale = createSetLocale(storageKeys);

    return {
        engines,
        shortcuts: locale.shortcuts,
        settings,
        locale,
        localeCode: resolvedLocaleCode,
        i18n,
        site,
        storageKeys,
        setLocale,
        renderHelpHtml: () => renderHelpHtml(locale.help)
    };
}

window.loadPureMoConfig = loadPureMoConfig;
