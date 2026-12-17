/* =========================================================
   SEHATI | HOMEPAGE
   Header (notifikasi, pencarian, tanggal) ditangani global.js.
   Data disimpan di localStorage sampai terhubung ke backend.
   ========================================================= */
(() => {
    'use strict';

    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const KEY = 'sehati:homepage:v1';
    const pad = (n) => String(n).padStart(2, '0');
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const fmtID = (n) => n.toLocaleString('id-ID');

    /* ---------- Storage ---------- */
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
    const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* abaikan */ } };

    /* ---------- Elemen ---------- */
    const checkItems = $$('.checklist-item');
    const goalItems = $$('.goal-item');
    const waterGoal = { max: 2000, step: 250, el: goalItems[0] };
    const stepGoal = { max: 6000, el: goalItems[1] };
    const CHECK_WATER = 0, CHECK_RUN = 2;

    // Kondisi awal dibaca dari HTML, lalu ditimpa data tersimpan (khusus hari ini)
    const saved = load();
    const fresh = saved.date === todayKey;
    const state = {
        date: todayKey,
        checks: fresh ? saved.checks : checkItems.map((el) => !!$('.fa-circle-check', el)),
        water: fresh ? saved.water : 1500,
        steps: fresh ? saved.steps : 4280,
        extra: saved.extra || [],
    };

    /* ---------- Util ---------- */
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tween = (el, to, fmt = (v) => v, dur = 700) => {
        const from = parseFloat(el.dataset.v ?? 0);
        el.dataset.v = to;
        if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
        const t0 = performance.now();
        const step = (t) => {
            const p = Math.min((t - t0) / dur, 1);
            el.textContent = fmt(Math.round(from + (to - from) * ease(p)));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    };

    const stack = Object.assign(document.createElement('div'), { className: 'hp-toast-stack' });
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
    const toast = (msg, icon = 'fa-circle-check') => {
        const el = document.createElement('div');
        el.className = 'hp-toast';
        el.innerHTML = `<i class="fa-solid ${icon}"></i><span></span>`;
        el.lastChild.textContent = msg;
        stack.appendChild(el);
        setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 300); }, 2400);
    };

    /* ---------- Offset sidebar (jika fixed) ---------- */
    const sidebar = $('.sidebar');
    const syncSidebar = () => {
        if (!sidebar) return;
        const fixed = ['fixed', 'absolute'].includes(getComputedStyle(sidebar).position);
        const r = sidebar.getBoundingClientRect();
        const vertical = r.height > r.width && r.width < innerWidth * 0.4;
        const root = document.documentElement.style;
        root.setProperty('--hp-sidebar-offset', fixed && vertical ? `${Math.round(r.right)}px` : '0px');
        root.setProperty('--hp-sidebar-bottom', fixed && !vertical ? `${Math.round(r.height)}px` : '0px');
    };
    syncSidebar();
    addEventListener('resize', syncSidebar);

    /* =====================================================
       TARGET HARIAN
    ===================================================== */
    const setFill = (goal, value) => {
        $('.goal-progress-fill', goal.el).style.width = `${Math.min(100, (value / goal.max) * 100)}%`;
    };

    const renderGoals = () => {
        const liters = (state.water / 1000).toLocaleString('id-ID', { maximumFractionDigits: 2 });
        $('.goal-detail p span', waterGoal.el).textContent = `${liters}L / 2L`;
        $('.goal-detail p span', stepGoal.el).textContent = `${fmtID(state.steps)} / ${fmtID(stepGoal.max)} langkah`;
        setFill(waterGoal, state.water);
        setFill(stepGoal, state.steps);
    };

    // Ikon air dapat diklik untuk menambah 250 ml
    const waterIcon = $('.goal-icon', waterGoal.el);
    waterIcon.setAttribute('role', 'button');
    waterIcon.tabIndex = 0;
    waterIcon.title = 'Tambah 250 ml';
    const addWater = () => {
        if (state.water >= waterGoal.max) return toast('Target minum air hari ini sudah tercapai!', 'fa-glass-water');
        state.water = Math.min(waterGoal.max, state.water + waterGoal.step);
        state.checks[CHECK_WATER] = state.water >= waterGoal.max;
        if (state.checks[CHECK_WATER]) toast('Target minum air tercapai!', 'fa-glass-water');
        renderAll();
    };
    waterIcon.addEventListener('click', addWater);
    waterIcon.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); addWater(); } });

    /* =====================================================
       CHECKLIST + RINGKASAN
    ===================================================== */
    const ring = $('.progress-ring');
    const ringText = $('span', ring);
    const summaryTitle = $('.summary-info h2');

    const renderChecklist = (animateIdx = -1) => {
        checkItems.forEach((el, i) => {
            const icon = $('i', el);
            const done = !!state.checks[i];
            icon.className = `${done ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}${i === animateIdx ? ' is-pop' : ''}`;
            el.classList.toggle('is-done', done);
            el.setAttribute('aria-checked', done);
        });
    };

    const renderSummary = () => {
        const total = checkItems.length;
        const done = state.checks.filter(Boolean).length;
        const pct = Math.round((done / total) * 100);
        ring.style.setProperty('--hp-p', `${(pct / 100) * 360}deg`);
        tween(ringText, pct, (v) => `${v}%`);
        summaryTitle.textContent = `${done} dari ${total}`;
    };

    checkItems.forEach((el, i) => {
        el.tabIndex = 0;
        el.setAttribute('role', 'checkbox');
        const toggle = () => {
            state.checks[i] = !state.checks[i];
            // Sinkron dengan target harian
            if (i === CHECK_WATER) state.water = state.checks[i] ? waterGoal.max : Math.min(state.water, waterGoal.max - waterGoal.step);
            if (i === CHECK_RUN) state.steps = state.checks[i] ? stepGoal.max : Math.min(state.steps, 4280);
            renderAll(i);
            if (state.checks.every(Boolean)) toast('Semua kebiasaan hari ini selesai. Luar biasa!', 'fa-trophy');
        };
        el.addEventListener('click', toggle);
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    });

    /* =====================================================
       STREAK (dibaca dari halaman My Progress bila ada)
    ===================================================== */
    const renderStreak = () => {
        const title = $('.streak-info h2');
        let n = 4;
        try {
            const p = JSON.parse(localStorage.getItem('sehati:my-progress:v1'));
            if (p && Array.isArray(p.done)) {
                const idx = (now.getDay() + 6) % 7;
                let i = p.done[idx] ? idx : idx - 1;
                n = 0;
                while (i >= 0 && p.done[i]) { n++; i--; }
            }
        } catch { /* pakai nilai bawaan */ }
        tween(title, n, (v) => `${v} Hari Streak`);
    };

    /* =====================================================
       JADWAL TARGET HARIAN
    ===================================================== */
    const list = $('.schedule-list');
    const heading = $('.schedule-heading');
    const plus = $('.schedule-heading > i');
    const base = $$('.schedule-item', list).map((el) => ({
        time: $('.schedule-time', el).textContent.trim(),
        label: $('span:last-child', el).textContent.trim(),
    }));
    const toMin = (t) => { const [h, m] = t.replace(':', '.').split('.').map(Number); return h * 60 + (m || 0); };

    const renderSchedule = () => {
        const items = [...base.map((b) => ({ ...b })), ...state.extra.map((e, i) => ({ ...e, extraIdx: i }))]
            .sort((a, b) => toMin(a.time) - toMin(b.time));
        const cur = new Date().getHours() * 60 + new Date().getMinutes();
        const nextIdx = items.findIndex((it) => toMin(it.time) >= cur);
        list.innerHTML = '';
        items.forEach((it, i) => {
            const row = document.createElement('div');
            const status = nextIdx === -1 || i < nextIdx ? 'is-past' : i === nextIdx ? 'is-next' : 'is-upcoming';
            row.className = `schedule-item ${status}`;
            row.style.animationDelay = `${i * 40}ms`;
            row.innerHTML = '<span class="schedule-dot"></span><span class="schedule-time"></span><span></span>';
            $('.schedule-time', row).textContent = it.time;
            row.children[2].textContent = it.label;
            if (it.extraIdx !== undefined) {
                const rm = document.createElement('button');
                rm.type = 'button';
                rm.className = 'schedule-remove';
                rm.title = 'Hapus jadwal';
                rm.setAttribute('aria-label', `Hapus ${it.label}`);
                rm.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                rm.onclick = () => { state.extra.splice(it.extraIdx, 1); persist(); renderSchedule(); toast('Jadwal dihapus', 'fa-trash'); };
                row.appendChild(rm);
            }
            list.appendChild(row);
        });
    };

    const form = document.createElement('form');
    form.className = 'schedule-form';
    form.innerHTML = '<input type="time" required aria-label="Waktu"><input type="text" placeholder="Nama kegiatan" maxlength="30" required aria-label="Kegiatan"><button type="submit">Tambah</button>';
    list.before(form);
    plus.setAttribute('role', 'button');
    plus.tabIndex = 0;
    plus.title = 'Tambah jadwal';
    const toggleForm = () => {
        const open = form.classList.toggle('is-open');
        heading.classList.toggle('is-open', open);
        if (open) $('input[type="time"]', form).focus();
    };
    plus.addEventListener('click', toggleForm);
    plus.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleForm(); } });
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const [time, label] = $$('input', form);
        state.extra.push({ time: time.value.replace(':', '.'), label: label.value.trim() });
        form.reset(); persist(); renderSchedule();
        toast('Jadwal baru ditambahkan', 'fa-calendar-plus');
    });
    setInterval(renderSchedule, 60000);

    /* =====================================================
       CAROUSEL AKTIVITAS (drag, wheel, keyboard)
    ===================================================== */
    const track = $('.activities-list');
    let down = false, startX = 0, startLeft = 0, moved = 0;
    track.tabIndex = 0;
    track.setAttribute('aria-label', 'Aktivitas pilihan, geser untuk melihat lainnya');

    track.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') return; // sentuh memakai scroll native
        down = true; moved = 0; startX = e.clientX; startLeft = track.scrollLeft;
    });
    addEventListener('pointermove', (e) => {
        if (!down) return;
        moved = e.clientX - startX;
        if (Math.abs(moved) > 4) track.classList.add('is-dragging');
        track.scrollLeft = startLeft - moved;
    });
    addEventListener('pointerup', () => {
        if (!down) return;
        down = false;
        setTimeout(() => track.classList.remove('is-dragging'), 0);
    });
    track.addEventListener('wheel', (e) => {
        if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
        const max = track.scrollWidth - track.clientWidth;
        if ((e.deltaY < 0 && track.scrollLeft <= 0) || (e.deltaY > 0 && track.scrollLeft >= max - 1)) return;
        e.preventDefault();
        track.scrollBy({ left: e.deltaY, behavior: reduceMotion ? 'auto' : 'smooth' });
    }, { passive: false });
    track.addEventListener('keydown', (e) => {
        const w = $('.activity-item', track).offsetWidth + 14;
        if (e.key === 'ArrowRight') track.scrollBy({ left: w, behavior: 'smooth' });
        if (e.key === 'ArrowLeft') track.scrollBy({ left: -w, behavior: 'smooth' });
    });
    $$('.activity-item img', track).forEach((img) => (img.draggable = false));

    /* ---------- Render semua ---------- */
    function renderAll(animateIdx = -1) {
        renderChecklist(animateIdx);
        renderSummary();
        renderGoals();
        persist();
    }

    // Isi progress mulai dari 0 supaya animasi tumbuh terlihat
    $$('.goal-progress-fill').forEach((f) => (f.style.width = '0%'));
    renderChecklist();
    renderStreak();
    renderSchedule();
    requestAnimationFrame(() => setTimeout(() => renderAll(), 250));
})();

/* =========================================================
   KATALOG AKTIVITAS (POPUP) - tempel di akhir homepage.js
   ========================================================= */
(() => {
    'use strict';

    const trigger = document.querySelector('.activities-header a');
    if (!trigger) return;

    const catalog = [
        ['Kesehatan', [
            ['Minum Air Putih', 'Jumlah air (L)'],
            ['Sarapan', 'Status sarapan'],
            ['Makan Buah', 'Status makan buah'],
            ['Makan Sumber Lemak', 'Status makan'],
            ['Makan Sumber Protein', 'Status makan - catatan opsional'],
            ['Makan Sumber Karbohidrat', 'Status makan - catatan opsional'],
        ]],
        ['Olahraga', [
            ['Jalan Santai', 'Langkah dan Durasi (menit)'],
            ['Lari Ringan', 'Langkah dan Durasi (menit)'],
            ['Bersepeda', 'Jarak (km) dan durasi (menit)'],
            ['Senam', 'Durasi (menit)'],
            ['Latihan Kekuatan', 'Durasi (menit)'],
        ]],
        ['Tidur', [
            ['Jeda Layar sebelum tidur', 'Durasi jeda layar (menit)'],
            ['Tidur sesuai jadwal', 'Kesesuaian jam tidur'],
            ['Rapikan Kamar Sebelum Tidur', 'Status merapikan kamar'],
            ['Catat Durasi Tidur', 'Jam tidur dan jam bangun'],
        ]],
        ['Lainnya', [
            ['Membaca', 'Durasi membaca (menit)'],
            ['Istirahat Sejenak', 'Durasi istirahat (menit)'],
            ['Isi Jurnal Harian', 'Status isi jurnal'],
            ['Luangkan Waktu untuk Hobi', 'Status melakukan hobi'],
        ]],
    ];
    const total = catalog.reduce((sum, [, items]) => sum + items.length, 0);

    /* ---------- Bangun popup ---------- */
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const overlay = document.createElement('div');
    overlay.className = 'catalog-overlay';
    overlay.innerHTML = `
        <div class="catalog-modal" role="dialog" aria-modal="true" aria-labelledby="catalogTitle" tabindex="-1">
            <button type="button" class="catalog-close" aria-label="Tutup katalog"><i class="fa-solid fa-xmark"></i></button>
            <header class="catalog-header">
                <i class="fa-solid fa-table-cells-large"></i>
                <h2 id="catalogTitle">Katalog Aktivitas</h2>
                <span class="catalog-count">${total} pilihan kebiasaan</span>
            </header>
            <div class="catalog-grid">
                ${catalog.map(([title, items], i) => `
                    <section class="catalog-section" style="--i:${i}">
                        <h3>${esc(title)}</h3>
                        <div class="catalog-table">
                            <div class="catalog-row is-head"><span>Aktivitas</span><span>Cara mencatat</span></div>
                            ${items.map(([a, c]) => `<div class="catalog-row"><span>${esc(a)}</span><span>${esc(c)}</span></div>`).join('')}
                        </div>
                    </section>`).join('')}
            </div>
        </div>`;
    document.body.appendChild(overlay);

    const modal = overlay.querySelector('.catalog-modal');
    let lastFocus = null;

    /* ---------- Buka / tutup ---------- */
    const open = () => {
        lastFocus = document.activeElement;
        document.body.style.overflow = 'hidden';
        overlay.classList.add('is-open');
        modal.focus({ preventScroll: true });
    };
    const close = () => {
        overlay.classList.remove('is-open');
        document.body.style.overflow = '';
        if (lastFocus) lastFocus.focus({ preventScroll: true });
    };

    trigger.addEventListener('click', (e) => { e.preventDefault(); open(); });
    overlay.querySelector('.catalog-close').addEventListener('click', close);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });

    document.addEventListener('keydown', (e) => {
        if (!overlay.classList.contains('is-open')) return;
        if (e.key === 'Escape') return close();
        if (e.key !== 'Tab') return;
        // Fokus tetap berada di dalam popup
        const f = [...modal.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')];
        if (!f.length) { e.preventDefault(); return modal.focus(); }
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === modal)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
})();
