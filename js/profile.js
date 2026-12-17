
/* =========================================================
   SEHATI | PROFILE
   Terhubung dengan auth.js
========================================================= */

(() => {
    'use strict';

    const Auth = window.SehatiAuth;

    if (!Auth || !Auth.requireLogin()) return;

    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];

    const root = $('.profile-content');
    if (!root) return;

    const reduceMotion =
        matchMedia('(prefers-reduced-motion: reduce)').matches;

    const KEY = 'sehati:profile:v1';

    /* =====================================================
       TANGGAL
    ===================================================== */

    const HARI = [
        'Minggu', 'Senin', 'Selasa', 'Rabu',
        'Kamis', 'Jumat', 'Sabtu'
    ];

    const BULAN = [
        'Januari', 'Februari', 'Maret',
        'April', 'Mei', 'Juni', 'Juli',
        'Agustus', 'September', 'Oktober',
        'November', 'Desember'
    ];

    const now = new Date();

    const pad = n => String(n).padStart(2, '0');

    const todayKey =
        `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const longDate = k => {
        const [y, m, d] = k.split('-').map(Number);
        return `${d} ${BULAN[m - 1]} ${y}`;
    };

    $('#profileCurrentDate').textContent =
        `${HARI[now.getDay()]}, ${longDate(todayKey)}`;

    /* =====================================================
       DATA PROFIL
    ===================================================== */

    const read = () => {
        try {
            return JSON.parse(localStorage.getItem(KEY)) || {};
        } catch {
            return {};
        }
    };

    const saved = read();
    const session = Auth.getSession();

    const state = {
        name: session.name || saved.name || 'Pengguna',
        email: session.email || saved.email || '',
        photo: saved.photo || '',
        joined: saved.joined ||
            session.at
                ? new Date(session.at).toISOString().slice(0, 10)
                : todayKey,
        reminder: saved.reminder ?? true,
        dark: saved.dark ?? false
    };

    const persist = () => {
        try {
            localStorage.setItem(KEY, JSON.stringify(state));
            return true;
        } catch {
            return false;
        }
    };

    persist();

    /* =====================================================
       TOAST
    ===================================================== */

    const toastEl = Object.assign(
        document.createElement('div'),
        { className: 'profile-toast' }
    );

    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);

    let toastTimer;

    const toast = msg => {
        toastEl.textContent = msg;
        toastEl.classList.add('is-show');

        clearTimeout(toastTimer);

        toastTimer = setTimeout(
            () => toastEl.classList.remove('is-show'),
            2600
        );
    };

    /* =====================================================
       DIALOG HELPER
    ===================================================== */

    const openDialog = d => {
        d.classList.remove('is-closing');
        if (!d.open) d.showModal();
    };

    const closeDialog = d => {
        if (!d.open) return;

        d.classList.add('is-closing');

        setTimeout(() => {
            d.close();
            d.classList.remove('is-closing');
        }, reduceMotion ? 0 : 200);
    };

    const bounce = (el, cls = 'is-updated-text') => {
        el.classList.remove(cls);
        void el.offsetWidth;
        el.classList.add(cls);
    };

    const makeDialog = html => {
        const d = document.createElement('dialog');

        d.className = 'profile-dialog';
        d.innerHTML = html;

        d.addEventListener('click', e => {
            if (e.target === d) closeDialog(d);
        });

        document.body.appendChild(d);

        return d;
    };

    /* =====================================================
       SIDEBAR
    ===================================================== */

    const sidebar = $('.sidebar');

    const syncSidebar = () => {
        if (!sidebar) return;

        const fixed = ['fixed', 'absolute'].includes(
            getComputedStyle(sidebar).position
        );

        const r = sidebar.getBoundingClientRect();

        const vertical =
            r.height > r.width &&
            r.width < innerWidth * 0.4;

        const s = document.documentElement.style;

        s.setProperty(
            '--pf-sidebar-offset',
            fixed && vertical ? `${Math.round(r.right)}px` : '0px'
        );

        s.setProperty(
            '--pf-sidebar-bottom',
            fixed && !vertical ? `${Math.round(r.height)}px` : '0px'
        );
    };

    syncSidebar();
    addEventListener('resize', syncSidebar);

    /* =====================================================
       TAMPILKAN PROFIL
    ===================================================== */

    const photo = $('#profilePhoto');
    const defaultPhoto = photo.getAttribute('src');

    const emailText = () => state.email || 'Email kamu';

    const renderProfile = (animate = false) => {

        $('#profileDisplayName').textContent = state.name;
        $('#accountName').textContent = state.name;

        $('#profileDisplayEmail').textContent = emailText();
        $('#accountEmail').textContent = emailText();

        $('#accountJoinDate').textContent =
            longDate(state.joined);

        $$('[data-user-photo]').forEach(img => {
            img.src = state.photo || defaultPhoto;
        });

        photo.src = state.photo || defaultPhoto;

        if (animate) {
            [
                '#profileDisplayName',
                '#profileDisplayEmail',
                '#accountName',
                '#accountEmail'
            ].forEach(s => bounce($(s)));
        }
    };

    renderProfile();

    /* =====================================================
       GANTI FOTO PROFIL
    ===================================================== */

    const photoInput = $('#profilePhotoInput');

    $('#changePhotoButton').addEventListener('click', () => {
        photoInput.click();
    });

    photo.addEventListener('click', () => {
        photoInput.click();
    });

    photoInput.addEventListener('change', () => {

        const file = photoInput.files[0];
        photoInput.value = '';

        if (!file) return;

        if (!file.type.startsWith('image/')) {
            return toast('File harus berupa gambar');
        }

        if (file.size > 8 * 1024 * 1024) {
            return toast('Ukuran foto maksimal 8 MB');
        }

        const url = URL.createObjectURL(file);
        const img = new Image();

        photo.classList.add('is-loading');

        img.onload = () => {

            const size = 320;
            const side = Math.min(img.width, img.height);

            const c = Object.assign(
                document.createElement('canvas'),
                { width: size, height: size }
            );

            c.getContext('2d').drawImage(
                img,
                (img.width - side) / 2,
                (img.height - side) / 2,
                side,
                side,
                0,
                0,
                size,
                size
            );

            state.photo = c.toDataURL('image/jpeg', 0.85);

            URL.revokeObjectURL(url);

            const ok = persist();

            renderProfile();

            photo.classList.remove('is-loading');

            bounce(photo, 'is-updated');

            toast(
                ok
                    ? 'Foto profil diperbarui'
                    : 'Foto diperbarui, tetapi tidak dapat disimpan'
            );
        };

        img.onerror = () => {
            URL.revokeObjectURL(url);
            photo.classList.remove('is-loading');
            toast('Gambar tidak dapat dibaca');
        };

        img.src = url;
    });

    /* =====================================================
       EDIT PROFIL
    ===================================================== */

    const editDlg = makeDialog(`
        <form novalidate>
            <h3>Edit Profil</h3>

            <label class="pf-field">
                Nama
                <input
                    name="name"
                    maxlength="60"
                    autocomplete="name"
                    placeholder="Nama kamu"
                >
                <span class="pf-error" data-err="name"></span>
            </label>

            <label class="pf-field">
                Email
                <input
                    name="email"
                    type="email"
                    maxlength="80"
                    autocomplete="email"
                    placeholder="nama@email.com"
                >
                <span class="pf-error" data-err="email"></span>
            </label>

            <div class="pf-actions">
                <button type="button" class="pf-btn" data-close>
                    Batal
                </button>

                <button type="submit" class="pf-btn pf-btn--main">
                    Simpan
                </button>
            </div>
        </form>
    `);

    const editForm = $('form', editDlg);

    const setErr = (field, msg) => {
        const input = editForm.elements[field];
        const wrap = input.closest('.pf-field');

        $('[data-err]', wrap).textContent = msg;

        wrap.classList.remove('is-invalid');

        if (msg) {
            void wrap.offsetWidth;
            wrap.classList.add('is-invalid');
        }
    };

    $('#editProfileButton').addEventListener('click', () => {

        editForm.elements.name.value = state.name;
        editForm.elements.email.value = state.email;

        setErr('name', '');
        setErr('email', '');

        openDialog(editDlg);

        setTimeout(() => {
            editForm.elements.name.focus();
        }, 60);
    });

    $('[data-close]', editDlg).addEventListener('click', () => {
        closeDialog(editDlg);
    });

    editForm.addEventListener('input', e => {
        if (e.target.name) {
            setErr(e.target.name, '');
        }
    });

    editForm.addEventListener('submit', e => {

        e.preventDefault();

        const name = editForm.elements.name.value
            .trim()
            .replace(/\s+/g, ' ');

        const email = editForm.elements.email.value
            .trim();

        let bad = false;

        if (name.length < 2) {
            setErr('name', 'Nama minimal 2 karakter.');
            bad = true;
        }

        if (name.length > 60) {
            setErr('name', 'Nama maksimal 60 karakter.');
            bad = true;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
            setErr('email', 'Format email belum benar.');
            bad = true;
        }

        if (bad) {
            return editForm.querySelector(
                '.is-invalid input'
            )?.focus();
        }

        const changed =
            name !== state.name ||
            email !== state.email;

        if (!changed) {
            closeDialog(editDlg);
            return toast('Tidak ada perubahan');
        }

        /* UPDATE KE AKUN UTAMA */

        const result = Auth.updateProfile({
            name,
            email
        });

        if (!result.ok) {

            if (result.field) {
                setErr(result.field, result.error);
            } else {
                toast(result.error);
            }

            return;
        }

        /* UPDATE STATE PROFIL */

        state.name = result.user.name;
        state.email = result.user.email;

        persist();

        renderProfile(true);

        closeDialog(editDlg);

        toast('Profil berhasil diperbarui');
    });

    /* =====================================================
       PREFERENSI
    ===================================================== */

    const reminder = $('#reminderToggle');
    const dark = $('#darkModeToggle');

    const applyTheme = () => {
        document.documentElement.dataset.theme =
            state.dark ? 'dark' : 'light';
    };

    reminder.checked = state.reminder;
    dark.checked = state.dark;

    applyTheme();

    reminder.addEventListener('change', () => {

        state.reminder = reminder.checked;

        persist();

        toast(
            reminder.checked
                ? 'Notifikasi pengingat diaktifkan'
                : 'Notifikasi pengingat dimatikan'
        );
    });

    dark.addEventListener('change', () => {

        state.dark = dark.checked;

        persist();
        applyTheme();

        toast(
            dark.checked
                ? 'Mode gelap aktif'
                : 'Mode terang aktif'
        );
    });

    /* =====================================================
       NOTIFIKASI
    ===================================================== */

    const [bell, search] = $$('.profile-header-icon');

    bell.addEventListener('click', () => {
        toast(
            state.reminder
                ? 'Pengingat aktif. Tidak ada notifikasi baru.'
                : 'Notifikasi pengingat sedang dimatikan.'
        );
    });

    /* =====================================================
       PENCARIAN HALAMAN
    ===================================================== */

    const PAGES = [
        ['Home', 'homepage.html', 'fa-house'],
        ['My Habits', 'my-habits.html', 'fa-bars'],
        ['My Progress', 'my-progress.html', 'fa-chart-simple'],
        ['Create Habit', 'create-habit.html', 'fa-plus'],
        ['Profil', 'profile.html', 'fa-user'],
        ['Pengaturan', 'settings.html', 'fa-gear']
    ];

    const searchDlg = makeDialog(`
        <form novalidate onsubmit="return false">
            <h3>Cari Halaman</h3>

            <label class="pf-field">
                <input
                    type="search"
                    aria-label="Cari halaman"
                    placeholder="Ketik nama halaman..."
                    autocomplete="off"
                >
            </label>

            <ul class="pf-search-list" role="listbox"></ul>
        </form>
    `);

    const sInput = $('input', searchDlg);
    const sList = $('.pf-search-list', searchDlg);

    let active = 0;

    const renderSearch = () => {

        const q = sInput.value.trim().toLowerCase();

        const items = PAGES.filter(([n]) =>
            n.toLowerCase().includes(q)
        );

        active = Math.min(
            active,
            Math.max(items.length - 1, 0)
        );

        sList.innerHTML = items.length
            ? ''
            : '<li class="pf-search-empty">Halaman tidak ditemukan.</li>';

        items.forEach(([name, href, icon], i) => {

            const li = document.createElement('li');

            li.innerHTML = `
                <a role="option">
                    <i class="fa-solid ${icon}"></i>
                    <span></span>
                </a>
            `;

            const a = $('a', li);

            a.href = href;
            a.classList.toggle('is-active', i === active);

            $('span', a).textContent = name;

            sList.appendChild(li);
        });
    };

    search.addEventListener('click', () => {

        sInput.value = '';
        active = 0;

        renderSearch();

        openDialog(searchDlg);

        setTimeout(() => sInput.focus(), 60);
    });

    sInput.addEventListener('input', () => {
        active = 0;
        renderSearch();
    });

    sInput.addEventListener('keydown', e => {

        const links = $$('a', sList);

        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {

            e.preventDefault();

            if (!links.length) return;

            active = (
                active +
                (e.key === 'ArrowDown' ? 1 : -1) +
                links.length
            ) % links.length;

            links.forEach((l, i) => {
                l.classList.toggle('is-active', i === active);
            });

            links[active].scrollIntoView({
                block: 'nearest'
            });
        }

        if (e.key === 'Enter' && links[active]) {
            location.href = links[active].href;
        }
    });

    /* =====================================================
       SINKRONISASI ANTAR TAB
    ===================================================== */

    addEventListener('storage', e => {

        if (e.key === KEY) {

            const latest = read();

            state.photo = latest.photo || '';
            state.joined = latest.joined || state.joined;
            state.reminder = latest.reminder ?? state.reminder;
            state.dark = latest.dark ?? state.dark;
        }

        if (e.key === 'sehati-session') {

            const latestSession = Auth.getSession();

            if (latestSession) {
                state.name = latestSession.name || state.name;
                state.email = latestSession.email || state.email;
            } else {
                location.replace('login.html');
                return;
            }
        }

        renderProfile();
        applyTheme();

        reminder.checked = state.reminder;
        dark.checked = state.dark;
    });

    /* =====================================================
       LOGOUT
    ===================================================== */

    const logoutButton = $('#logoutButton');

    const logoutDlg = makeDialog(`
        <form novalidate>
            <h3 id="logoutTitle">Keluar dari SEHATI?</h3>

            <p class="pf-text">
                Kamu akan kembali ke halaman awal.
                Data kebiasaan dan profilmu tetap tersimpan
                di perangkat ini.
            </p>

            <div class="pf-actions">

                <button type="button"
                    class="pf-btn"
                    data-cancel>
                    Batal
                </button>

                <button type="submit"
                    class="pf-btn pf-btn--danger"
                    data-confirm>
                    Keluar
                </button>

            </div>
        </form>
    `);

    const cancelBtn = $('[data-cancel]', logoutDlg);
    const confirmBtn = $('[data-confirm]', logoutDlg);

    let leaving = false;

    logoutButton.addEventListener('click', () => {
        openDialog(logoutDlg);
        cancelBtn.focus();
    });

    cancelBtn.addEventListener('click', () => {
        closeDialog(logoutDlg);
    });

    logoutDlg.addEventListener('cancel', e => {
        if (leaving) e.preventDefault();
    });

    logoutDlg.querySelector('form').addEventListener('submit', e => {

        e.preventDefault();

        if (leaving) return;

        leaving = true;

        cancelBtn.disabled = true;
        confirmBtn.disabled = true;

        confirmBtn.textContent = 'Keluar...';

        document.body.classList.add('is-leaving');

        setTimeout(() => {
            Auth.logout('landing.html');
        }, reduceMotion ? 0 : 380);
    });

})();
