document.addEventListener('DOMContentLoaded', () => {
    if (typeof loadPureMoConfig !== 'function') {
        console.error('Failed to load config/load-config.js');
        return;
    }

    loadPureMoConfig()
        .then(initApp)
        .catch((error) => {
            console.error('Failed to load configuration:', error);
        });
});

function initApp(config) {
    const {
        engines: presetEnginesConfig,
        shortcuts: directShortcuts,
        settings,
        locale,
        localeCode,
        i18n,
        storageKeys: SK,
        setLocale,
        renderHelpHtml
    } = config;

    const t = (path, vars = {}) => {
        let value = path.split('.').reduce((obj, key) => obj?.[key], locale);
        if (typeof value !== 'string') return '';
        Object.entries(vars).forEach(([key, val]) => {
            value = value.replaceAll(`{${key}}`, String(val));
        });
        return value;
    };

    const clonePresetEngines = () => presetEnginesConfig.map((engine) => ({
        ...engine,
        preset: true
    }));

    const DEFAULT_PLACEHOLDER = locale.placeholder.default;
    const ROTATING_PLACEHOLDERS = locale.placeholder.rotating;


    const form = document.getElementById('search-form');
    const input = document.getElementById('search-input');
    const clearBtn = document.getElementById('clear-btn');
    
    const engineTrigger = document.getElementById('engine-trigger');
    const engineMenu = document.getElementById('engine-menu');
    const engineNameDisplay = document.getElementById('current-engine-name');
    const engineAbbrDisplay = document.getElementById('current-engine-abbr');
    const directBadge = document.getElementById('direct-badge');
    const searchButton = form.querySelector('.search-button');
    const searchButtonText = document.getElementById('search-button-text');
    const inputHint = document.getElementById('input-hint');
    const featureHints = document.getElementById('feature-hints');
    const dismissHintsBtn = document.getElementById('dismiss-hints');

    document.querySelector('.brand-title').textContent = locale.brand.title;
    document.querySelector('.brand-subtitle').textContent = locale.brand.subtitle;
    document.querySelector('.feature-hints-text').innerHTML = locale.featureHints;
    engineMenu.setAttribute('aria-label', locale.engine.menuLabel);
    clearBtn.setAttribute('aria-label', locale.aria.clearInput);
    dismissHintsBtn?.setAttribute('aria-label', locale.aria.dismissHints);
    input.placeholder = DEFAULT_PLACEHOLDER;
    engineTrigger.setAttribute('aria-label', t('engine.switchLabel', { name: engineNameDisplay.textContent }));
    searchButton.setAttribute('aria-label', t('button.searchLabel'));
    searchButtonText.textContent = t('button.search');

    const initLangSwitcher = () => {
        const switcher = document.getElementById('lang-switcher');
        if (!switcher || Object.keys(i18n.locales).length < 2) return;

        switcher.setAttribute('role', 'group');
        switcher.setAttribute('aria-label', locale.aria.langSwitcher);
        switcher.innerHTML = '';

        Object.entries(i18n.locales).forEach(([code, meta]) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'lang-switcher-btn';
            button.textContent = meta.nativeLabel || meta.label || code.toUpperCase();
            button.title = meta.label || code;
            button.setAttribute('lang', code);
            button.setAttribute('aria-current', code === localeCode ? 'true' : 'false');
            button.disabled = code === localeCode;

            button.addEventListener('click', () => {
                if (code !== localeCode) {
                    setLocale(code);
                }
            });

            switcher.appendChild(button);
        });
    };

    initLangSwitcher();
    window.setPureMoLocale = setLocale;


    let placeholderInterval = null;
    let placeholderIndex = 0;
    let placeholderFadeTimeout = null;
    let inputHintErrorTimeout = null;

    const URL_PATTERN = new RegExp(settings.urlPattern);

    const state = {
        currentSearchUrl: '',
        activeIndex: -1,
        searchEngines: clonePresetEngines(),
        customEngines: []
    };

    const getEngineAbbreviation = (name) => {
        const preset = presetEnginesConfig.find((engine) => engine.name === name);
        if (preset?.abbr) return preset.abbr;

        const trimmed = name.trim();
        if (!trimmed) return '?';

        if (/^[a-zA-Z]/.test(trimmed)) {
            const words = trimmed.split(/\s+/);
            if (words.length >= 2) {
                return (words[0][0] + words[1][0]).toUpperCase();
            }
            return trimmed.slice(0, 2).toUpperCase();
        }

        return trimmed.slice(0, 2);
    };

    // --- 优化3: 防抖函数 ---
    const debounce = (func, wait) => {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    };

    // 替换 script.js 中的 customEngineCommands 部分
    const customEngineCommands = {
        add: (params) => {
            if (params.length < 2) {
                showNotification(t('notification.addUsage'));
                return;
            }
            
            const name = params[0];
            const urlTemplate = params[1];
            const domain = params[2] || extractDomain(urlTemplate);
            
            // 验证URL格式 - 允许使用 {query} 或其他占位符
            if (!urlTemplate.includes('{query}')) {
                showNotification(t('notification.queryPlaceholderRequired'));
                return;
            }
            
            // 尝试创建一个临时URL来验证基本格式
            const testUrl = urlTemplate.replace(/{query}/g, 'test');
            try {
                new URL(testUrl);
            } catch (e) {
                showNotification(t('notification.invalidUrl'));
                return;
            }
            
            // 检查是否已存在（包括预设引擎）
            const allEngines = getAllEngines();
            const existingIndex = allEngines.findIndex(engine => engine.name === name);
            if (existingIndex !== -1) {
                showNotification(t('notification.engineExists', { name }));
                return;
            }
            
            state.customEngines.push({ name, url: urlTemplate, domain });
            showNotification(t('notification.engineAdded', { name }));
            
            saveEnginesToStorage();
            updateEngineMenu();
        },
        
        remove: (params) => {
            if (params.length === 0) {
                showNotification(t('notification.removeUsage'));
                return;
            }
            
            const name = params[0];
            
            // 检查所有引擎
            const allEngines = getAllEngines();
            if (allEngines.length <= 1) {
                showNotification(t('notification.keepOneEngine'));
                return;
            }
            
            // 检查自定义引擎是否存在
            const customEngineIndex = state.customEngines.findIndex(engine => engine.name === name);
            if (customEngineIndex !== -1) {
                // 删除自定义引擎
                state.customEngines.splice(customEngineIndex, 1);
                
                // 如果当前选中的是要删除的引擎，切换到第一个可用引擎
                if (engineNameDisplay.textContent === name) {
                    const firstAvailableEngine = getAllEngines()[0];
                    updateEngineState(firstAvailableEngine.name, firstAvailableEngine.url);
                }
                
                saveEnginesToStorage();
                updateEngineMenu();
                showNotification(t('notification.engineRemoved', { name }));
                return;
            }
            
            // 检查预设引擎是否存在
            const presetEngineIndex = state.searchEngines.findIndex(engine => engine.name === name);
            if (presetEngineIndex !== -1) {
                // 从预设引擎中移除
                state.searchEngines.splice(presetEngineIndex, 1);
                
                // 如果当前选中的是要删除的引擎，切换到第一个可用引擎
                if (engineNameDisplay.textContent === name) {
                    const firstAvailableEngine = getAllEngines()[0];
                    updateEngineState(firstAvailableEngine.name, firstAvailableEngine.url);
                }
                
                saveEnginesToStorage();
                updateEngineMenu();
                showNotification(t('notification.engineRemoved', { name }));
                return;
            }
            
            showNotification(t('notification.engineNotFound', { name }));
        },
        
        list: () => {
            const allEngines = getAllEngines();
            if (allEngines.length === 0) {
                showNotification(t('notification.noEngines'));
                return;
            }
            
            const engineList = allEngines.map(engine => 
                `${t('command.listItem', { name: engine.name, domain: engine.domain, type: engine.preset ? t('engine.preset') : t('engine.custom') })}`
            ).join('\n');
            
            showNotification(`${t('notification.engineListTitle')}\n\n${engineList}`);
        },
        
        reset: () => {
            showConfirm({
                title: t('confirm.resetTitle'),
                message: t('confirm.resetMessage'),
                confirmText: t('confirm.confirm'),
                cancelText: t('confirm.cancel'),
                onConfirm: performEngineReset
            });
        }
    };

    const performEngineReset = () => {
        state.searchEngines = clonePresetEngines();
        state.customEngines = [];

        const defaultEngine = state.searchEngines.find((engine) => engine.name === settings.defaultEngine)
            || state.searchEngines[0];
        updateEngineState(defaultEngine.name, defaultEngine.url);

        saveEnginesToStorage();
        updateEngineMenu();
        showNotification(t('notification.engineReset'));
    };

    // 获取所有引擎（预设 + 自定义）
    const getAllEngines = () => {
        return [...state.searchEngines, ...state.customEngines];
    };

    // --- 新增：从URL提取域名 ---
    const extractDomain = (url) => {
        try {
            return new URL(url).hostname.replace('www.', '');
        } catch (e) {
            return t('engine.customDomain');
        }
    };

    // --- 新增：保存引擎到本地存储 ---
    const saveEnginesToStorage = () => {
        // 只保存自定义引擎，预设引擎不需要保存
        localStorage.setItem(SK.customEngines, JSON.stringify(state.customEngines));
    };

    // --- 新增：从本地存储加载引擎 ---
    const loadEnginesFromStorage = () => {
        const stored = localStorage.getItem(SK.customEngines);
        if (stored) {
            try {
                state.customEngines = JSON.parse(stored);
            } catch (e) {
                console.error('加载自定义引擎失败:', e);
            }
        }
    };

    // --- 新增：更新引擎菜单 ---
    const updateEngineMenu = () => {
        // 清空现有菜单项
        engineMenu.innerHTML = '';
        
        // 获取所有引擎
        const allEngines = getAllEngines();
        
        // 添加所有引擎
        allEngines.forEach((engine, index) => {
            const li = document.createElement('li');
            li.setAttribute('role', 'option');
            li.setAttribute('data-name', engine.name);
            li.setAttribute('data-url', engine.url);
            li.id = `engine-option-${index}`;
            
            if (engineNameDisplay.textContent === engine.name) {
                li.classList.add('selected');
                li.setAttribute('aria-selected', 'true');
            }
            
            li.setAttribute('tabindex', '-1');
            
            li.innerHTML = `
                <div class="engine-info">
                    <span class="engine-main">${engine.name}</span>
                    <span class="engine-desc">${engine.domain} ${engine.preset ? t('engine.preset') : t('engine.custom')}</span>
                </div>
            `;
            
            li.addEventListener('click', (e) => {
                e.stopPropagation();
                updateEngineState(engine.name, engine.url);
                toggleMenu(false);
                input.focus();
            });

            li.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    li.click();
                }
            });
            
            li.addEventListener('mouseenter', () => {
                state.activeIndex = index;
                updateMenuHighlight(Array.from(engineMenu.querySelectorAll('li')));
            });
            
            engineMenu.appendChild(li);
        });
    };

    // --- 优化4: 初始化引擎状态 ---
    const initializeEngine = () => {
        loadEnginesFromStorage();
        updateEngineMenu();
        
        const savedEngineName = localStorage.getItem(SK.selectedEngineName);
        const savedEngineUrl = localStorage.getItem(SK.selectedEngineUrl);

        if (savedEngineName && savedEngineUrl) {
            // 验证保存的引擎是否存在
            const allEngines = getAllEngines();
            const foundEngine = allEngines.find(engine => 
                engine.name === savedEngineName && engine.url === savedEngineUrl);
            
            if (foundEngine) {
                updateEngineState(savedEngineName, savedEngineUrl);
            } else {
                // 如果保存的引擎不存在，使用第一个可用引擎
                const firstEngine = allEngines[0];
                if (firstEngine) {
                    updateEngineState(firstEngine.name, firstEngine.url);
                } else {
                    state.searchEngines = clonePresetEngines();
                    const fallback = state.searchEngines[0];
                    updateEngineState(fallback.name, fallback.url);
                }
            }
        } else {
            // 设置默认引擎
            const firstEngine = getAllEngines()[0];
            if (firstEngine) {
                updateEngineState(firstEngine.name, firstEngine.url);
            }
        }
    };

    // --- 优化5: 更新引擎状态 ---
    function updateEngineState(name, url) {
        engineNameDisplay.textContent = name;
        if (engineAbbrDisplay) {
            engineAbbrDisplay.textContent = getEngineAbbreviation(name);
        }
        engineTrigger.setAttribute('aria-label', t('engine.switchLabel', { name }));
        state.currentSearchUrl = url;

        // 更新菜单项选择状态
        const menuItems = engineMenu.querySelectorAll('li');
        menuItems.forEach(item => {
            const isSelected = item.getAttribute('data-name') === name;
            item.classList.toggle('selected', isSelected);
            item.setAttribute('aria-selected', isSelected.toString());
        });

        localStorage.setItem(SK.selectedEngineName, name);
        localStorage.setItem(SK.selectedEngineUrl, url);
        updateInputState(input.value);
    }

    let notificationTimeout = null;
    let confirmKeydownHandler = null;

    const getBackdropEl = () => {
        let backdrop = document.querySelector('.notification-backdrop');
        if (!backdrop) {
            backdrop = document.createElement('div');
            backdrop.className = 'notification-backdrop';
            document.body.appendChild(backdrop);
        }
        return backdrop;
    };

    const showBackdrop = () => {
        getBackdropEl().classList.add('is-visible');
    };

    const hideBackdrop = () => {
        const backdrop = document.querySelector('.notification-backdrop');
        if (backdrop) {
            backdrop.classList.remove('is-visible');
        }
    };

    const getNotificationEl = () => {
        let notification = document.getElementById('notification');
        if (!notification) {
            notification = document.createElement('div');
            notification.id = 'notification';
            notification.setAttribute('role', 'status');
            notification.setAttribute('aria-live', 'polite');
            document.body.appendChild(notification);
        }
        return notification;
    };

    const hideNotification = () => {
        const notification = document.getElementById('notification');
        if (!notification) return;

        notification.classList.remove('is-visible');
        hideBackdrop();

        if (notificationTimeout) {
            clearTimeout(notificationTimeout);
            notificationTimeout = null;
        }

        if (confirmKeydownHandler) {
            document.removeEventListener('keydown', confirmKeydownHandler);
            confirmKeydownHandler = null;
        }
    };

    const showNotification = (content, options = {}) => {
        const { duration = settings.notificationDuration } = options;
        const notification = getNotificationEl();
        const isHtml = typeof content === 'string' && content.includes('<');

        notification.innerHTML = `
            <div class="notification-inner">
                <button type="button" class="notification-close" aria-label="${locale.aria.closeNotification}">×</button>
                <div class="notification-body${isHtml ? '' : ' notification-body--plain'}"></div>
            </div>
        `;

        const body = notification.querySelector('.notification-body');
        if (isHtml) {
            body.innerHTML = content;
        } else {
            body.textContent = content;
        }

        notification.querySelector('.notification-close').addEventListener('click', hideNotification);
        notification.classList.add('is-visible');

        if (notificationTimeout) {
            clearTimeout(notificationTimeout);
        }

        if (duration > 0) {
            notificationTimeout = setTimeout(hideNotification, duration);
        }
    };

    const showConfirm = ({ title, message, confirmText = t('confirm.defaultConfirm'), cancelText = t('confirm.defaultCancel'), onConfirm }) => {
        hideNotification();
        showBackdrop();
        const notification = getNotificationEl();

        notification.innerHTML = `
            <div class="notification-inner notification-inner--confirm">
                <button type="button" class="notification-close" aria-label="${locale.aria.close}">×</button>
                <h3 class="notification-title">${title}</h3>
                <p class="notification-message">${message}</p>
                <div class="notification-actions">
                    <button type="button" class="notification-btn notification-btn--cancel">${cancelText}</button>
                    <button type="button" class="notification-btn notification-btn--confirm">${confirmText}</button>
                </div>
            </div>
        `;

        const cancel = () => {
            hideNotification();
            engineTrigger.focus();
        };

        const backdrop = getBackdropEl();
        const onBackdropClick = (e) => {
            if (e.target === backdrop) {
                cancel();
            }
        };
        backdrop.addEventListener('click', onBackdropClick, { once: true });

        notification.querySelector('.notification-close').addEventListener('click', cancel);
        notification.querySelector('.notification-btn--cancel').addEventListener('click', cancel);
        notification.querySelector('.notification-btn--confirm').addEventListener('click', () => {
            hideNotification();
            onConfirm?.();
            input.focus();
        });

        confirmKeydownHandler = (e) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                cancel();
            }
        };
        document.addEventListener('keydown', confirmKeydownHandler);

        notification.classList.add('is-visible');

        if (notificationTimeout) {
            clearTimeout(notificationTimeout);
            notificationTimeout = null;
        }

        notification.querySelector('.notification-btn--confirm').focus();
    };

    // --- 优化6: 菜单开关逻辑 ---
    function toggleMenu(show) {
        // 如果处于直达模式，点击左侧不触发菜单
        if (form.classList.contains('direct-mode') && show) return;

        if (show) {
            engineMenu.classList.add('active');
            if (sessionStorage.getItem(SK.engineMenuSeen)) {
                engineMenu.classList.add('no-enter-animation');
            } else {
                engineMenu.classList.remove('no-enter-animation');
                sessionStorage.setItem(SK.engineMenuSeen, '1');
            }
            engineTrigger.classList.add('is-open'); 
            engineTrigger.setAttribute('aria-expanded', 'true');

            const items = Array.from(engineMenu.querySelectorAll('li[data-name]'));
            const selectedIndex = items.findIndex(item => item.classList.contains('selected'));
            state.activeIndex = selectedIndex >= 0 ? selectedIndex : 0;
            updateMenuHighlight(items);
        } else {
            engineMenu.classList.remove('active');
            engineTrigger.classList.remove('is-open');
            engineTrigger.setAttribute('aria-expanded', 'false');

            const menuItems = engineMenu.querySelectorAll('li');
            menuItems.forEach(item => {
                item.classList.remove('key-active');
                item.setAttribute('tabindex', '-1');
            });

            if (document.activeElement && engineMenu.contains(document.activeElement)) {
                engineTrigger.focus();
            }
        }
    }

    engineTrigger.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleMenu(!engineMenu.classList.contains('active')); 
    });

    engineTrigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (form.classList.contains('direct-mode')) return;
            toggleMenu(!engineMenu.classList.contains('active'));
        } else if (e.key === 'ArrowDown' && !engineMenu.classList.contains('active')) {
            e.preventDefault();
            if (!form.classList.contains('direct-mode')) {
                toggleMenu(true);
            }
        }
    });

    // --- 优化7: 菜单项事件处理 ---
    // 菜单项事件处理已移到 updateEngineMenu 中

    // --- 优化8: 键盘导航 ---
    document.addEventListener('keydown', (e) => {
        // 字母快速选择
        if (engineMenu.classList.contains('active') && e.key.length === 1 && e.key.match(/[a-z]/i)) {
            const key = e.key.toLowerCase();
            const menuItems = engineMenu.querySelectorAll('li[data-name]');
            const matchingItem = Array.from(menuItems).find(item => 
                item.getAttribute('data-name').toLowerCase().startsWith(key)
            );
            if (matchingItem) {
                matchingItem.click();
                return;
            }
        }
        
        if (engineMenu.classList.contains('active')) {
            const items = Array.from(engineMenu.querySelectorAll('li[data-name]'));
            if (e.key === 'ArrowDown') {
                e.preventDefault(); 
                state.activeIndex = (state.activeIndex + 1) % items.length;
                updateMenuHighlight(items);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                state.activeIndex = (state.activeIndex - 1 + items.length) % items.length;
                updateMenuHighlight(items);
            } else if (e.key === 'Enter' && state.activeIndex > -1) {
                e.preventDefault();
                items[state.activeIndex].click();
            } else if (e.key === 'Escape') {
                toggleMenu(false);
                input.focus();
            }
        }
        
        if (e.key === '/' && document.activeElement !== input) {
            e.preventDefault();
            input.focus();
        }
        
        // 新增：处理自定义引擎命令
        if (e.key === 'Enter' && input.value.startsWith('/')) {
            handleCustomEngineCommand(input.value);
        }
    });

    // --- 新增：处理自定义引擎命令 ---
    // 替换 handleCustomEngineCommand 函数中的 help 部分
    const handleCustomEngineCommand = (command) => {
        const parts = command.trim().split(/\s+/);
        const cmd = parts[0].substring(1).toLowerCase(); // 去掉开头的 '/'
        const params = parts.slice(1);
        
        if (customEngineCommands[cmd]) {
            customEngineCommands[cmd](params);
            input.value = '';
            handleInputChange();
        } else if (cmd === 'help') {
            showNotification(renderHelpHtml(), { duration: settings.helpNotificationDuration });
        } else {
            showNotification(t('notification.unknownCommand', { cmd }));
        }
    };

    function updateMenuHighlight(items) {
        items.forEach((item, index) => {
            const isActive = index === state.activeIndex;
            item.classList.toggle('key-active', isActive);
            item.setAttribute('tabindex', isActive ? '0' : '-1');
        });

        if (state.activeIndex >= 0 && items[state.activeIndex]) {
            items[state.activeIndex].focus();
        }
    }

    // 点击菜单外部关闭菜单
    document.addEventListener('click', (e) => {
        if (!engineTrigger.contains(e.target)) {
            toggleMenu(false);
        }
    });

    // --- 优化9: 输入框处理 ---
    const debouncedUpdateClearBtn = debounce(() => {
        const hasValue = input.value.length > 0;
        clearBtn.classList.toggle('visible', hasValue);
        clearBtn.setAttribute('tabindex', hasValue ? '0' : '-1');
    }, settings.clearButtonDebounce);

    const handleInputChange = () => {
        if (inputHintErrorTimeout) {
            clearTimeout(inputHintErrorTimeout);
            inputHintErrorTimeout = null;
        }
        updateInputState(input.value);
        featureHints?.classList.toggle('is-hidden', input.value.length > 0);
        debouncedUpdateClearBtn();
    };

    const showInputHint = (message, { error = false, duration = 0 } = {}) => {
        inputHint.textContent = message;
        inputHint.classList.add('visible');
        inputHint.classList.toggle('is-error', error);

        if (inputHintErrorTimeout) {
            clearTimeout(inputHintErrorTimeout);
            inputHintErrorTimeout = null;
        }

        if (duration > 0) {
            inputHintErrorTimeout = setTimeout(() => {
                inputHintErrorTimeout = null;
                updateInputState(input.value);
            }, duration);
        }
    };

    const applyPlaceholder = (text, { animate = false } = {}) => {
        if (placeholderFadeTimeout) {
            clearTimeout(placeholderFadeTimeout);
            placeholderFadeTimeout = null;
            input.classList.remove('placeholder-fading');
        }

        if (!animate) {
            input.placeholder = text;
            return;
        }

        input.classList.add('placeholder-fading');
        placeholderFadeTimeout = setTimeout(() => {
            input.placeholder = text;
            input.classList.remove('placeholder-fading');
            placeholderFadeTimeout = null;
        }, settings.placeholderFadeMs);
    };

    const resolveInputMode = (val) => {
        const query = val.trim();
        if (!query) return { type: 'default' };
        if (query.startsWith('/')) return { type: 'command' };

        if (URL_PATTERN.test(query)) {
            return { type: 'url' };
        }

        const parts = query.split(/\s+/);
        const prefix = parts[0].toLowerCase();
        const shortcut = directShortcuts[prefix];

        if (shortcut && parts.length === 1) {
            return { type: 'pending', prefix, shortcut };
        }
        if (shortcut && parts.length > 1) {
            return { type: 'direct', prefix, shortcut };
        }

        return { type: 'default' };
    };

    const stopPlaceholderRotation = () => {
        if (placeholderInterval) {
            clearInterval(placeholderInterval);
            placeholderInterval = null;
        }
    };

    const startPlaceholderRotation = () => {
        if (placeholderInterval || !localStorage.getItem(SK.featureHintsDismissed)) return;
        if (input.value.trim() || document.activeElement === input) return;

        placeholderIndex = 0;
        applyPlaceholder(ROTATING_PLACEHOLDERS[placeholderIndex]);

        placeholderInterval = setInterval(() => {
            if (input.value.trim() || form.classList.contains('direct-mode') || form.classList.contains('direct-pending') || document.activeElement === input) {
                return;
            }
            placeholderIndex = (placeholderIndex + 1) % ROTATING_PLACEHOLDERS.length;
            applyPlaceholder(ROTATING_PLACEHOLDERS[placeholderIndex], { animate: true });
        }, settings.placeholderRotateInterval);
    };

    const updateInputState = (val) => {
        const mode = resolveInputMode(val);

        form.classList.remove('direct-mode', 'direct-pending');
        inputHint.textContent = '';
        inputHint.classList.remove('visible', 'is-error');

        let placeholder = DEFAULT_PLACEHOLDER;
        let buttonText = t('button.search');
        let buttonLabel = t('button.searchLabel');

        switch (mode.type) {
            case 'command':
                placeholder = t('placeholder.command');
                buttonText = t('button.execute');
                buttonLabel = t('button.executeLabel');
                break;
            case 'url':
                form.classList.add('direct-mode');
                directBadge.textContent = t('hint.goUrl');
                placeholder = t('placeholder.url');
                buttonText = t('button.go');
                buttonLabel = t('button.goLabel');
                break;
            case 'pending':
                form.classList.add('direct-pending');
                directBadge.textContent = mode.shortcut.name;
                placeholder = t('placeholder.searchIn', { name: mode.shortcut.name });
                buttonLabel = t('button.searchInLabel', { name: mode.shortcut.name });
                inputHint.textContent = t('hint.pending', { name: mode.shortcut.name });
                inputHint.classList.add('visible');
                toggleMenu(false);
                break;
            case 'direct':
                form.classList.add('direct-mode');
                directBadge.textContent = mode.shortcut.name;
                placeholder = t('placeholder.searchIn', { name: mode.shortcut.name });
                buttonText = t('button.go');
                buttonLabel = t('button.searchInLabel', { name: mode.shortcut.name });
                toggleMenu(false);
                break;
            default:
                break;
        }

        stopPlaceholderRotation();
        if (mode.type === 'default' && !val.trim()) {
            if (localStorage.getItem(SK.featureHintsDismissed) && document.activeElement !== input) {
                startPlaceholderRotation();
            } else {
                applyPlaceholder(DEFAULT_PLACEHOLDER);
            }
        } else {
            applyPlaceholder(placeholder);
        }

        searchButtonText.textContent = buttonText;
        searchButton.setAttribute('aria-label', buttonLabel);
    };

    const initializeFeatureHints = () => {
        if (localStorage.getItem(SK.featureHintsDismissed)) {
            featureHints.hidden = true;
            startPlaceholderRotation();
            return;
        }

        dismissHintsBtn?.addEventListener('click', () => {
            localStorage.setItem(SK.featureHintsDismissed, '1');
            featureHints.hidden = true;
            startPlaceholderRotation();
        });
    };

    const clearInput = () => {
        input.value = '';
        clearBtn.classList.remove('visible');
        clearBtn.setAttribute('tabindex', '-1');
        handleInputChange();
        input.focus();
    };

    input.addEventListener('input', handleInputChange);
    clearBtn.addEventListener('click', clearInput);
    clearBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            clearInput();
        }
    });

    const shortcutHint = document.querySelector('.shortcut-hint');
    shortcutHint.addEventListener('click', () => {
        input.focus();
    });

    input.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab' || e.shiftKey) return;

        const trimmed = input.value.trim();
        if (directShortcuts[trimmed.toLowerCase()]) {
            e.preventDefault();
            input.value = `${trimmed} `;
            handleInputChange();
            clearBtn.classList.add('visible');
            clearBtn.setAttribute('tabindex', '0');
            featureHints?.classList.add('is-hidden');
        }
    });

    input.addEventListener('focus', () => {
        stopPlaceholderRotation();
        updateInputState(input.value);
    });

    input.addEventListener('blur', () => {
        if (!input.value.trim()) {
            updateInputState('');
        }
    });
    
    const initAutofocus = () => {
        if (!settings.autofocusDesktopOnly) {
            input.focus({ preventScroll: true });
            return;
        }
        const prefersFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
        if (prefersFinePointer) {
            input.focus({ preventScroll: true });
        }
    };

    // 初始化
    initializeEngine();
    initializeFeatureHints();
    handleInputChange();
    initAutofocus();

    // ... 之前的代码保持不变 ...

    // --- 优化11: 提交搜索逻辑 ---
    // 替换 script.js 中的表单提交处理部分
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const query = input.value.trim();
        if (!query) return;

        // 如果是命令，处理命令而不是搜索
        if (query.startsWith('/')) {
            handleCustomEngineCommand(query);
            return;
        }

        const parts = query.split(/\s+/);
        const prefix = parts[0].toLowerCase();
        if (directShortcuts[prefix] && parts.length === 1) {
            const example = directShortcuts[prefix].example || t('hint.defaultKeyword');
            showInputHint(t('hint.missingKeyword', { prefix, example }), { error: true, duration: settings.inputHintErrorDuration });
            input.focus();
            return;
        }

        const searchBtn = form.querySelector('.search-button');

        let targetUrl = "";

        if (URL_PATTERN.test(query)) {
            targetUrl = query.startsWith('http') ? query : `https://${query}`;
        } 
        else {
            if (directShortcuts[prefix] && parts.length > 1) {
                const keyword = query.substring(parts[0].length).trim();
                targetUrl = directShortcuts[prefix].url + encodeURIComponent(keyword);
            } 
            else {
                // 检查当前是否为自定义引擎，并且URL包含{query}占位符
                const currentEngine = getAllEngines()
                    .find(engine => engine.name === engineNameDisplay.textContent);
                
                if (currentEngine && currentEngine.url.includes('{query}')) {
                    targetUrl = currentEngine.url.replace(/{query}/g, encodeURIComponent(query));
                } else {
                    // 使用当前保存的搜索URL（对于预设引擎）
                    targetUrl = state.currentSearchUrl + encodeURIComponent(query);
                }
            }
        }

        // Ensure the loading spinner is visible for at least MIN_SPINNER_MS
        // so the user perceives the action was registered.
        const MIN_SPINNER_MS = 350;
        const loadingStartTime = Date.now();
        searchBtn.classList.add('is-loading');

        const doNavigate = () => {
            const elapsed = Date.now() - loadingStartTime;
            const remaining = Math.max(0, MIN_SPINNER_MS - elapsed);

            const navigate = () => {
                try {
                    window.open(targetUrl, settings.openInNewTab ? '_blank' : '_self');
                } catch (error) {
                    console.error('无法打开搜索结果:', error);
                    showNotification(t('notification.openFailed'));
                } finally {
                    searchBtn.classList.remove('is-loading');
                }
            };

            if (remaining > 0) {
                setTimeout(navigate, remaining);
            } else {
                navigate();
            }
        };

        setTimeout(doNavigate, settings.searchLoadingDelay);
    });

    // ... 之后的代码保持不变 ...
    
    // --- 深色模式切换支持 ---
    const darkModeMediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    // 监听深色模式切换
    darkModeMediaQuery.addListener((e) => {
        // 可以在这里添加深色模式切换时的特殊处理
        console.log('深色模式状态已更改:', e.matches);
    });

}
