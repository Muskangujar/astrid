/* Shared UI utilities: theme toggle, mobile nav, reading progress, hub filters */
(function () {
    const root = document.documentElement;
    const THEME_KEY = 'millennium-theme';

    function currentTheme() {
        const saved = localStorage.getItem(THEME_KEY);
        if (saved === 'light' || saved === 'dark') return saved;
        return 'dark'; // Default to dark obsidian-ember theme for Meteor Grid
    }

    function updateThemeIcon(btn, theme) {
        if (!btn) return;
        const isDark = theme === 'dark';
        btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
        btn.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
        btn.innerHTML = isDark
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
    }

    function applyTheme(theme) {
        root.setAttribute('data-theme', theme);
        localStorage.setItem(THEME_KEY, theme);
        updateThemeIcon(document.getElementById('themeToggle'), theme);
        window.dispatchEvent(new CustomEvent('millennium:themechange', { detail: { theme } }));
    }

    // Apply saved theme immediately if set
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') {
        root.setAttribute('data-theme', saved);
    }

    document.addEventListener('DOMContentLoaded', () => {
        const themeBtn = document.getElementById('themeToggle');
        updateThemeIcon(themeBtn, currentTheme());
        if (themeBtn) {
            themeBtn.addEventListener('click', () => {
                applyTheme(currentTheme() === 'dark' ? 'light' : 'dark');
            });
        }

        // Listen for OS theme changes when user hasn't forced one
        if (window.matchMedia) {
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
                if (!localStorage.getItem(THEME_KEY)) {
                    updateThemeIcon(themeBtn, currentTheme());
                    window.dispatchEvent(new CustomEvent('millennium:themechange', { detail: { theme: currentTheme() } }));
                }
            });
        }

        // Mobile menu toggle
        const menuBtn = document.getElementById('menuToggle');
        const navLinks = document.getElementById('navLinks');
        if (menuBtn && navLinks) {
            menuBtn.addEventListener('click', () => {
                const open = navLinks.classList.toggle('open');
                menuBtn.setAttribute('aria-expanded', String(open));
            });
            document.addEventListener('click', (e) => {
                if (!menuBtn.contains(e.target) && !navLinks.contains(e.target)) {
                    navLinks.classList.remove('open');
                    menuBtn.setAttribute('aria-expanded', 'false');
                }
            });
        }

        // Reading progress bar
        const progress = document.getElementById('readProgress');
        if (progress) {
            const onScroll = () => {
                const doc = document.documentElement;
                const max = doc.scrollHeight - window.innerHeight;
                const pct = max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0;
                progress.style.width = pct.toFixed(1) + '%';
            };
            window.addEventListener('scroll', onScroll, { passive: true });
            onScroll();
        }

        // Hub page status filter (works with editorial ledger rows & any [data-status])
        const filterBtns = document.querySelectorAll('[data-filter]');
        if (filterBtns.length) {
            const items = document.querySelectorAll('[data-status]');
            const countEl = document.getElementById('filterCount');
            filterBtns.forEach(btn => {
                btn.addEventListener('click', () => {
                    const target = btn.dataset.filter;
                    filterBtns.forEach(b => b.classList.toggle('active', b === btn));
                    let visible = 0;
                    items.forEach(el => {
                        const match = target === 'all' || el.dataset.status === target;
                        el.hidden = !match;
                        if (match && el.classList.contains('ledger-row')) {
                            visible++;
                            el.classList.add('in');
                        }
                    });
                    if (countEl) {
                        countEl.textContent = target === 'all'
                            ? `· ${visible} essays`
                            : `· ${visible} of 7 essays`;
                    }
                });
            });
        }

        // Restrained entrance transitions (functional, zero distraction)
        const reveals = document.querySelectorAll('.reveal');
        if (reveals.length) {
            const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
            if (reduce || !('IntersectionObserver' in window)) {
                reveals.forEach(el => el.classList.add('in'));
            } else {
                const io = new IntersectionObserver((entries, obs) => {
                    entries.forEach(entry => {
                        if (entry.isIntersecting) {
                            entry.target.classList.add('in');
                            obs.unobserve(entry.target);
                        }
                    });
                }, { threshold: 0.08, rootMargin: '0px 0px -24px 0px' });
                reveals.forEach((el, idx) => {
                    if (el.classList.contains('ledger-row')) {
                        el.style.transitionDelay = Math.min(idx * 35, 210) + 'ms';
                    }
                    io.observe(el);
                });
            }
        }
    });
})();
