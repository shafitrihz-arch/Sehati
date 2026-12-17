/* =========================================================
   SEHATI | THEME + PROFIL (tema, foto, dan nama pengguna)
   Pasang di <head> SEMUA halaman, tanpa defer:
   <script src="js/theme.js"></script>
   Foto dan nama dikenali otomatis (atau lewat data-user-photo / data-user-name).
   ========================================================= */
(() => {
    'use strict';
    const KEY = 'sehati:profile:v1';
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

    // Avatar di tiap halaman (data-user-photo tetap didukung)
    const PHOTO = '[data-user-photo], .profile-avatar, .mh-header__foto, .create-avatar img, .progress-avatar, .progress-welcome > img';
    // Sapaan Homepage: "Hai, cantik!" -> "Hai, <nama>!"
    const GREETING = '.welcome-text h1';

    const applyTheme = () => {
        document.documentElement.dataset.theme = read().dark ? 'dark' : 'light';
    };

    const applyProfile = () => {
        const { name, photo } = read();

        document.querySelectorAll(PHOTO).forEach((img) => {
            if (!img.dataset.defaultSrc) img.dataset.defaultSrc = img.getAttribute('src') || '';
            const next = photo || img.dataset.defaultSrc;
            if (img.getAttribute('src') !== next) img.src = next;
        });

        document.querySelectorAll('[data-user-name]').forEach((el) => {
            if (!el.dataset.defaultText) el.dataset.defaultText = el.textContent;
            el.textContent = name || el.dataset.defaultText;
        });

        const h = document.querySelector(GREETING);
        if (h && !h.querySelector('[data-user-name]')) {
            if (!h.dataset.defaultText) h.dataset.defaultText = h.textContent;
            h.textContent = name ? `Hai, ${name}!` : h.dataset.defaultText;
        }
    };

    applyTheme();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyProfile);
    else applyProfile();

    // Halaman lain yang sedang terbuka ikut berubah saat data diubah di Profil
    addEventListener('storage', (e) => {
        if (e.key !== KEY) return;
        applyTheme();
        applyProfile();
    });
})();
