(() => {
    const normalize = (url) => url.origin + (url.pathname.replace(/\/+$/, '') || '/') + url.search;
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a[href]');
        if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (link.target && link.target !== '_self') return;     // открытие в новой вкладке
        if (link.hasAttribute('download')) return;
        const url = new URL(link.href, location.href);
        if (url.hash && url.hash !== '#') return;              // якорь внутри страницы — как обычно
        const here = new URL(location.href);
        if (normalize(url) !== normalize(here)) {
            const samePath = url.origin === here.origin && (url.pathname.replace(/\/+$/, '') || '/') === (here.pathname.replace(/\/+$/, '') || '/');
            if (!samePath || typeof window.siteSwap !== 'function') return;
            const target = normalize(url);
            const inPanel = [...document.querySelectorAll('[data-swap-panel] [data-swap-nav] a')]
                .some((a) => normalize(new URL(a.href, location.href)) === target);
            if (!inPanel) return;
            e.preventDefault();
            if (document.body.classList.contains('nav-open')) {
                document.body.classList.remove('nav-open');
                document.querySelector('.nav-toggle')?.setAttribute('aria-expanded', 'false');
            }
            window.siteSwap(url.href);
            return;
        }
        e.preventDefault();
        if (document.body.classList.contains('nav-open')) {
            document.body.classList.remove('nav-open');
            document.querySelector('.nav-toggle')?.setAttribute('aria-expanded', 'false');
        }
        if (link.classList.contains('brand')) {
            if (typeof window.siteScrollTo === 'function') window.siteScrollTo(0, true);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
        }
    });
})();

(() => {
    const panel = document.querySelector('[data-swap-panel]');
    if (!panel || !window.fetch || !window.DOMParser || !history.pushState) return;

    const FADE_OUT_MS = 120;
    let loading = null;

    const scrollToPanelTop = () => {
        const header = document.querySelector('.top .wrap, .admin-bar');
        const offset = (header ? header.offsetHeight : 0) + 16;
        const top = panel.getBoundingClientRect().top;
        if (top >= offset) return; // начало блока и так видно
        const y = Math.max(0, window.scrollY + top - offset);
        if (typeof window.siteScrollTo === 'function') window.siteScrollTo(y, true);
        else window.scrollTo({ top: y, behavior: 'smooth' });
    };

    const focusAgain = (key) => {
        if (!key) return;
        const el = key.href
            ? panel.querySelector('[data-swap-nav] a[href="' + key.href + '"]')
            : panel.querySelector('form[data-swap-form] [name="' + key.name + '"]');
        el?.focus({ preventScroll: true });
    };

    const swap = async (href, push, focusKey) => {
        loading?.abort();
        const ctrl = new AbortController();
        loading = ctrl;
        const startHeight = panel.offsetHeight;
        panel.classList.add('is-loading');
        try {
            const res = await fetch(href, { signal: ctrl.signal, headers: { Accept: 'text/html' }, credentials: 'same-origin' });
            if (!res.ok || res.redirected) throw new Error(String(res.status)); // например, сессия админки истекла
            const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
            const fresh = doc.querySelector('[data-swap-panel]');
            if (!fresh) throw new Error('no panel');
            await new Promise((r) => setTimeout(r, FADE_OUT_MS)); // старое содержимое успевает раствориться
            if (ctrl.signal.aborted) return;

            panel.style.height = startHeight + 'px'; // фиксируем высоту, чтобы страница не дёрнулась
            panel.innerHTML = fresh.innerHTML;
            document.title = doc.title;
            if (push) history.pushState({ swap: true }, '', href);
            document.dispatchEvent(new CustomEvent('swap:loaded', { detail: { panel } }));

            const endHeight = panel.scrollHeight;
            if (startHeight !== endHeight) {
                panel.classList.add('is-resizing');
                requestAnimationFrame(() => { panel.style.height = endHeight + 'px'; });
                setTimeout(() => { panel.classList.remove('is-resizing'); panel.style.height = ''; }, 300);
            } else {
                panel.style.height = '';
            }
            panel.classList.remove('is-loading');
            focusAgain(focusKey);
            if (panel.dataset.swapScroll === 'top') scrollToPanelTop();
        } catch (err) {
            if (err.name === 'AbortError') return;
            location.href = href; // нет связи, ошибка или нужен вход — обычный переход
        }
    };

    panel.addEventListener('click', (e) => {
        const link = e.target.closest('[data-swap-nav] a');
        if (!link || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (link.getAttribute('aria-current') === 'page') return;
        swap(link.href, true, { href: link.getAttribute('href') });
    });

    panel.addEventListener('submit', (e) => {
        const form = e.target.closest('form[data-swap-form]');
        if (!form || e.defaultPrevented || (form.method || 'get').toLowerCase() !== 'get') return;
        e.preventDefault();
        const url = new URL(form.getAttribute('action') || location.pathname, location.href);
        url.search = new URLSearchParams(new FormData(form)).toString();
        const changed = e.submitter?.name || document.activeElement?.name;
        swap(url.href, true, changed ? { name: changed } : null);
    });

    window.siteSwap = (href) => swap(href, true, null);   // для ссылок вне блока (меню, «крошки»)
    history.replaceState({ swap: true }, '');
    window.addEventListener('popstate', (e) => { if (e.state?.swap) swap(location.href, false, null); });
})();
