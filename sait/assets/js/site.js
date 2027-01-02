(() => {
    const root = document.documentElement;
    const $ = (s, el = document) => el.querySelector(s);
    const $$ = (s, el = document) => [...el.querySelectorAll(s)];
    const safe = (fn) => { try { fn(); } catch (e) { console.warn(e); } };   // украшение не должно ломать страницу
    const seen = 'IntersectionObserver' in window;

    /* ---------- Плавная прокрутка колесом (только компьютер с мышью) ---------- */
    let lenis = null;
    safe(() => {
        if (typeof window.Lenis !== 'function' || !matchMedia('(pointer: fine)').matches) return;
        lenis = new window.Lenis({ lerp: 0.12, smoothWheel: true });
        const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
        requestAnimationFrame(raf);
    });
    const scrollToY = (y, smooth) => {
        lenis?.resize();
        if (lenis) lenis.scrollTo(y, smooth ? { duration: 0.9 } : { immediate: true, force: true });
        else window.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'instant' });
    };
    window.siteScrollTo = scrollToY;

    /* ---------- Смена языка: та же страница, тот же фильтр, то же место ---------- */
    const KEY = 'zb-lang-scroll';
    const room = () => Math.max(1, root.scrollHeight - innerHeight);
    const bare = (p) => p.replace(/\/(ru|kz)(?=\/|$)/, '') || '/';
    $$('.lang a').forEach((a) => a.addEventListener('click', () => {
        a.pathname = location.pathname.replace(/\/(ru|kz)\//, a.hreflang === 'kk' ? '/kz/' : '/ru/');
        safe(() => sessionStorage.setItem(KEY, JSON.stringify({ path: bare(location.pathname), ratio: scrollY / room() })));
    }));
    safe(() => {
        const was = JSON.parse(sessionStorage.getItem(KEY) || 'null');
        sessionStorage.removeItem(KEY);
        if (!was || was.path !== bare(location.pathname) || !(was.ratio > 0)) return;
        const back = () => scrollToY(Math.round(was.ratio * room()), false);
        back();
        addEventListener('load', back, { once: true });   // шрифты и фото меняют высоту
    });

    /* ---------- Часы, солнце на линии дня, тень шапки, кнопка «Наверх» ---------- */
    const now = $('#now'), hh = $('#hh'), mm = $('#mm'), top = $('.top'), toTop = $('.to-top');
    const hours = $$('[data-h]'), line = $('.dayline'), sun = $('.dayline i'), hero = $('.hero');
    const mins = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
    const text = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(Math.round(m % 60)).padStart(2, '0');
    let shown = -1;
    const show = (m) => {
        m = Math.round(m / 5) * 5;
        if (m === shown) return;
        shown = m; now.textContent = text(m);
        hh.style.transform = `rotate(${m / 2}deg)`; mm.style.transform = `rotate(${m * 6}deg)`;
    };
    const dayNow = () => {
        const at = innerHeight * 0.45, tops = hours.map((s) => s.getBoundingClientRect().top);
        let i = 0;
        tops.forEach((t, k) => { if (t < at) i = k; });
        const a = mins(hours[i].dataset.h);
        if (i === hours.length - 1) return a;
        const part = Math.min(1, Math.max(0, (at - tops[i]) / (tops[i + 1] - tops[i])));
        return a + (mins(hours[i + 1].dataset.h) - a) * (i === 0 ? Math.min(1, scrollY / Math.max(1, tops[1] + scrollY - at)) : part);
    };
    const onScroll = () => {
        top.classList.toggle('is-scrolled', scrollY > 8);
        toTop.classList.toggle('is-visible', scrollY > 600);
        if (!hours.length) return;
        show(dayNow());
        const p = Math.min(1, scrollY / room());
        sun.style.left = p * 100 + '%';
        line.classList.toggle('is-night', p > 0.86);
        if (scrollY < innerHeight) hero.style.setProperty('--p', (scrollY / innerHeight).toFixed(3));
    };
    let wait = 0;
    const later = () => { wait ||= requestAnimationFrame(() => { wait = 0; onScroll(); reveal(); }); };
    show(mins(now.dataset.start));
    addEventListener('scroll', later, { passive: true });
    addEventListener('resize', later);
    toTop.addEventListener('click', () => { scrollToY(0, true); toTop.blur(); });

    /* ---------- Меню на телефоне ---------- */
    const burger = $('.nav-toggle'), body = document.body;
    const menu = (open) => { body.classList.toggle('nav-open', open); burger.setAttribute('aria-expanded', open); };
    burger.addEventListener('click', () => menu(!body.classList.contains('nav-open')));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains('nav-open')) { menu(false); burger.focus(); } });
    document.addEventListener('click', (e) => { if (body.classList.contains('nav-open') && !e.target.closest('.top')) menu(false); });

    /* ---------- Блоки появляются при прокрутке, соседи — лесенкой, рисунки «вырастают» ---------- */
    let hidden = [];
    const reveal = () => {
        if (!hidden.length) return;
        const edge = innerHeight * 0.93;
        const due = hidden.map((el) => [el, el.getBoundingClientRect()]).filter(([, r]) => r.top < edge)
            .sort((a, b) => (a[1].top - b[1].top) || (a[1].left - b[1].left)).map(([el]) => el);
        if (!due.length) return;
        hidden = hidden.filter((el) => !due.includes(el));
        due.forEach((el, i) => {
            const d = Math.min(i * 80, 480);
            el.style.setProperty('--d', d + 'ms');
            el.classList.add('in');
            setTimeout(() => { el.classList.remove('rv', 'in', 'grow'); el.style.removeProperty('--d'); }, d + 1150);
        });
    };
    safe(() => {
        const blocks = '.hour h2,.hour .hr,.sec h2,.gl article,.lst a,.meals li,.tiles a,.ribbon,.tags,.ncard,.steps li,.cont>div,.map,.vals>div,.staff article,.facts,.stats>div,'
            + '.more a,.sched li,.ticks li,.att li,.docs,.room .shot,.photos li,.path li,.portrait,.pic.wide,.prose>p,.prose>.btn,blockquote,.callout>*,.cta,.empty,.article';
        const all = $$(blocks).filter((el) => !el.parentElement.closest('.gl article,.lst a,.tiles a,.ncard,.steps li,.map,.vals>div,.staff article,.facts,.more a,.docs,.article,.callout>*,.ribbon'));
        hidden = all.filter((el) => el.getBoundingClientRect().top > innerHeight * 0.93);
        hidden.forEach((el) => { el.classList.add('rv'); if (el.matches('.meals li,.steps li,.shot')) el.classList.add('grow'); });
    });
    addEventListener('beforeprint', () => { hidden.forEach((el) => el.classList.remove('rv', 'grow')); hidden = []; });

    /* ---------- Разделы за пределами экрана — на паузе ---------- */
    safe(() => {
        if (!seen) return;
        const io = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-off', !e.isIntersecting)), { rootMargin: '120px 0px' });
        $$('main>section,.foot').forEach((el) => io.observe(el));
    });

    /* ---------- Числа отсчитываются; время раздела «проходит» от предыдущего часа ---------- */
    safe(() => {
        if (!seen) return;
        const run = (el, from, to, put, ms) => {
            const t0 = performance.now();
            const step = (t) => {
                const k = Math.min(1, Math.max(0, (t - t0) / ms));
                el.textContent = put(from + (to - from) * (1 - Math.pow(1 - k, 3)));
                if (k < 1) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        };
        const io = new IntersectionObserver((es) => es.forEach(({ isIntersecting, target: el }) => {
            if (!isIntersecting) return;
            io.unobserve(el);
            if (el.dataset.count) run(el, 0, +el.dataset.count, (v) => String(Math.round(v)), 1300);
            else { const to = el.textContent; run(el, mins(el.dataset.from), mins(to), (v) => (v >= mins(to) ? to : text(Math.floor(v))), 1000); }
        }), { threshold: 0.5 });
        $$('[data-count],.hr[data-from]').forEach((el) => io.observe(el));
    });

    /* ---------- Бегущая лента: повторяем, пока не заполнит экран, и удваиваем для бесшовного круга ---------- */
    safe(() => $$('.track').forEach((track) => {
        const items = [...track.children], add = () => items.forEach((n) => {
            const c = n.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; track.append(c);
        });
        const one = track.scrollWidth || 1, times = Math.max(1, Math.ceil(track.parentElement.clientWidth / one));
        for (let i = 1; i < times * 2; i++) add();
        track.style.animationDuration = Math.max(18, items.length * times * 5) + 's';
    }));

    /* ---------- Фото проявляются по мере загрузки ---------- */
    const fade = (scope) => safe(() => $$('.pic img,.photos img,.article img', scope).forEach((img) => {
        if (img.complete && img.naturalWidth) return;
        img.classList.add('img-fade');
        const done = () => img.classList.add('is-loaded');
        img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true });
    }));
    fade(document);
    document.addEventListener('swap:loaded', (e) => { hidden = hidden.filter((el) => el.isConnected); e.detail.panel.classList.add('swapped'); fade(e.detail.panel); lenis?.resize(); });

    /* ---------- Просмотр фото: появление, смена, закрытие, листание пальцем ---------- */
    const zoom = $('#zoom'), img = $('img', zoom);
    let list = [], at = 0, turn = 0;
    const put = (i, soft) => {
        at = (i + list.length) % list.length;
        const a = list[at];
        const apply = () => { img.src = a.href; img.alt = $('img', a)?.alt || ''; $('p', zoom).textContent = a.dataset.caption || ''; img.classList.remove('is-switching'); };
        clearTimeout(turn);
        if (!soft) return apply();
        img.classList.add('is-switching'); turn = setTimeout(apply, 140);
    };
    const close = () => {
        if (!zoom.open || zoom.classList.contains('is-closing')) return;
        zoom.classList.add('is-closing');
        setTimeout(() => { zoom.classList.remove('is-closing'); zoom.close(); lenis?.start(); list[at]?.focus({ preventScroll: true }); }, 180);
    };
    document.addEventListener('click', (e) => {
        const a = e.target.closest('[data-lightbox] a');
        if (a && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
            e.preventDefault(); list = $$('a', a.closest('[data-lightbox]')); zoom.classList.toggle('single', list.length < 2);
            put(list.indexOf(a)); lenis?.stop(); zoom.showModal();
        } else if (e.target === zoom || e.target.closest('[data-close]')) close();
        else if (e.target.closest('[data-step]')) put(at + Number(e.target.closest('[data-step]').dataset.step), true);
    });
    zoom.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    zoom.addEventListener('close', () => lenis?.start());
    zoom.addEventListener('keydown', (e) => { if (list.length > 1 && e.key === 'ArrowLeft') put(at - 1, true); if (list.length > 1 && e.key === 'ArrowRight') put(at + 1, true); });
    let x0 = null;
    img.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    img.addEventListener('touchend', (e) => {
        const dx = x0 === null ? 0 : e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 45 && list.length > 1) put(at + (dx < 0 ? 1 : -1), true);
    });

    onScroll(); reveal();
})();
