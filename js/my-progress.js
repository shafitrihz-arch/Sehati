/* =========================================================
   SEHATI | MY PROGRESS
   Header (notifikasi, pencarian, tanggal) ditangani global.js.
   Data disimpan di localStorage sampai terhubung ke backend.
   ========================================================= */
(() => {
    'use strict';

    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const KEY = 'sehati:my-progress:v1';

    /* ---------- Storage ---------- */
    const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* abaikan */ } };

    /* ---------- Tanggal ---------- */
    const pad = (n) => String(n).padStart(2, '0');
    const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const today = new Date();
    const todayIdx = (today.getDay() + 6) % 7; // Senin = 0
    const monday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - todayIdx);
    const weekKey = dateKey(monday);
    const todayKey = dateKey(today);

    /* ---------- State ---------- */
    const saved = load();
    const state = {
        done: saved.week === weekKey && Array.isArray(saved.done)
            ? saved.done
            : Array.from({ length: 7 }, (_, i) => (saved.week ? false : i <= todayIdx)),
        water: saved.waterDate === todayKey ? saved.water : (saved.waterDate ? 0 : 6),
        draft: saved.draft || '',
        notes: saved.notes || [],
        week: weekKey,
        waterDate: todayKey,
    };
    let selected = todayIdx;
    const habits = [
        { label: 'Minum Air', value: 75, color: '#c2398a' },
        { label: 'Olahraga', value: 70, color: '#a65282' },
        { label: 'Pola Tidur', value: 85, color: '#e3a1c4' },
        { label: 'Membaca', value: 60, color: '#f6d6e4' },
    ];

    /* ---------- Util ---------- */
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tween = (el, to, fmt = (v) => v) => {
        const from = parseFloat(el.dataset.v ?? to);
        el.dataset.v = to;
        if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
        const t0 = performance.now();
        const step = (t) => {
            const p = Math.min((t - t0) / 600, 1);
            el.textContent = fmt(Math.round(from + (to - from) * ease(p)));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    };

    const toastStack = Object.assign(document.createElement('div'), { className: 'mp-toast-stack' });
    toastStack.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastStack);
    const toast = (msg, icon = 'fa-circle-check') => {
        const el = document.createElement('div');
        el.className = 'mp-toast';
        el.innerHTML = `<i class="fa-solid ${icon}"></i><span></span>`;
        el.lastChild.textContent = msg;
        toastStack.appendChild(el);
        setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 300); }, 2400);
    };

    /* ---------- Offset sidebar (jika sidebar fixed) ---------- */
    const sidebar = $('.sidebar');
    const syncSidebar = () => {
        if (!sidebar) return;
        const fixed = ['fixed', 'absolute'].includes(getComputedStyle(sidebar).position);
        const r = sidebar.getBoundingClientRect();
        const vertical = r.height > r.width && r.width < innerWidth * 0.4;
        const root = document.documentElement.style;
        root.setProperty('--mp-sidebar-offset', fixed && vertical ? `${Math.round(r.right)}px` : '0px');
        root.setProperty('--mp-sidebar-bottom', fixed && !vertical ? `${Math.round(r.height)}px` : '0px');
    };
    syncSidebar();
    addEventListener('resize', syncSidebar);

    /* =====================================================
       KALENDER MINGGUAN + STREAK
    ===================================================== */
    const days = $$('#weeklyCalendar .calendar-day');
    const streakDays = $$('.streak-day');
    const streakTitle = $('#streakCount');
    const streakText = $('.streak-information p');

    const calcStreak = () => {
        let i = state.done[todayIdx] ? todayIdx : todayIdx - 1, n = 0;
        while (i >= 0 && state.done[i]) { n++; i--; }
        return n;
    };

    const renderStreak = () => {
        const n = calcStreak();
        streakDays.forEach((el, i) => el.classList.toggle('completed', !!state.done[i]));
        streakTitle.dataset.v = streakTitle.dataset.v ?? n;
        tween(streakTitle, n, (v) => `${v} Hari Streak`);
        streakText.innerHTML = n
            ? 'Keren! Kamu berhasil<br>menjaga konsistensi.'
            : 'Ayo mulai streak barumu<br>hari ini!';
    };

    const renderCalendar = () => {
        days.forEach((el, i) => {
            const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
            $('.calendar-date span', el).textContent = d.getDate();
            el.classList.toggle('active', i === selected);
            el.classList.toggle('is-done', !!state.done[i]);
            el.classList.toggle('is-future', i > todayIdx);
            el.setAttribute('aria-pressed', i === selected);
        });
    };

    const toggleDone = (i) => {
        if (i > todayIdx) return toast('Hari ini belum tiba, tunggu dulu ya!', 'fa-clock');
        state.done[i] = !state.done[i];
        save(); renderCalendar(); renderStreak();
        toast(state.done[i] ? 'Hari ditandai selesai. Mantap!' : 'Tanda selesai dibatalkan', state.done[i] ? 'fa-circle-check' : 'fa-rotate-left');
    };

    days.forEach((el, i) => {
        el.tabIndex = 0;
        el.setAttribute('role', 'button');
        el.title = 'Klik untuk memilih hari, klik centang untuk menandai selesai';
        el.addEventListener('click', (e) => {
            if (e.target.closest('i')) return toggleDone(i);
            selected = i; renderCalendar();
        });
        el.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { selected = i; renderCalendar(); }
            if (e.key === ' ') { e.preventDefault(); toggleDone(i); }
        });
    });

    /* =====================================================
       CATATAN MINGGUAN
    ===================================================== */
    const note = $('#weeklyNote');
    const saveBtn = $('#saveNoteButton');
    const fileInput = $('#noteAttachment');
    const cameraInput = $('#noteCamera');
    const chips = Object.assign(document.createElement('div'), { className: 'note-attachments' });
    $('.progress-note-actions').before(chips);
    let files = [];
    let draftTimer;

    const syncNote = () => { saveBtn.disabled = !note.value.trim() && !files.length; };
    const renderChips = () => {
        chips.innerHTML = '';
        files.forEach((f, i) => {
            const c = document.createElement('div');
            c.className = 'note-chip';
            c.innerHTML = `<i class="fa-solid ${f.type.startsWith('image/') ? 'fa-image' : 'fa-file'}"></i><span></span><button type="button" aria-label="Hapus lampiran"><i class="fa-solid fa-xmark"></i></button>`;
            $('span', c).textContent = f.name;
            $('button', c).onclick = () => { files.splice(i, 1); renderChips(); syncNote(); };
            chips.appendChild(c);
        });
    };
    const addFiles = (input) => {
        [...input.files].forEach((f) => {
            if (f.size > 5 * 1024 * 1024) return toast(`${f.name} lebih dari 5 MB`, 'fa-triangle-exclamation');
            if (files.length >= 5) return toast('Maksimal 5 lampiran', 'fa-triangle-exclamation');
            files.push(f);
        });
        input.value = '';
        renderChips(); syncNote();
    };

    note.value = state.draft;
    note.addEventListener('input', () => {
        syncNote();
        clearTimeout(draftTimer);
        draftTimer = setTimeout(() => { state.draft = note.value; save(); }, 400);
    });
    $('#attachNoteButton').addEventListener('click', () => fileInput.click());
    $('#cameraNoteButton').addEventListener('click', () => cameraInput.click());
    fileInput.addEventListener('change', () => addFiles(fileInput));
    cameraInput.addEventListener('change', () => addFiles(cameraInput));

    const submitNote = () => {
        const text = note.value.trim();
        if (!text && !files.length) {
            note.classList.remove('is-shake'); void note.offsetWidth; note.classList.add('is-shake');
            return note.focus();
        }
        state.notes.unshift({ id: Date.now(), text, files: files.map((f) => f.name), week: weekKey });
        state.notes = state.notes.slice(0, 50);
        state.draft = '';
        note.value = ''; files = [];
        renderChips(); syncNote(); save();
        const icon = $('i', saveBtn);
        icon.className = 'fa-solid fa-check';
        setTimeout(() => (icon.className = 'fa-solid fa-arrow-up'), 1200);
        toast('Catatan minggu ini tersimpan');
    };
    saveBtn.addEventListener('click', submitNote);
    note.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) submitNote(); });
    syncNote();

    /* =====================================================
       MOTIVASI
    ===================================================== */
    const messages = [
        ['Kamu Hebat!', 'Konsisten sedikit demi sedikit sudah membawa perubahan.'],
        ['Terus Maju!', 'Satu langkah kecil hari ini membuat besok lebih ringan.'],
        ['Bangga Padamu!', 'Setiap kebiasaan baik adalah hadiah untuk dirimu sendiri.'],
        ['Tetap Semangat!', 'Istirahat boleh, menyerah jangan. Kamu pasti bisa!'],
    ];
    const card = $('.progress-motivation-card');
    const motText = $('.motivation-text');
    let msgIdx = 0;
    const setMessage = (h, p) => {
        motText.classList.add('is-changing');
        setTimeout(() => {
            $('h2', motText).textContent = h;
            $('p', motText).textContent = p;
            motText.classList.remove('is-changing');
        }, reduceMotion ? 0 : 250);
    };
    const nextMessage = () => { msgIdx = (msgIdx + 1) % messages.length; setMessage(...messages[msgIdx]); };
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.addEventListener('click', nextMessage);
    card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextMessage(); } });
    let hover = false;
    card.addEventListener('mouseenter', () => (hover = true));
    card.addEventListener('mouseleave', () => (hover = false));
    setInterval(() => { if (!hover && !document.hidden) nextMessage(); }, 10000);

    /* =====================================================
       MINUM AIR
    ===================================================== */
    const GOAL = 8;
    const track = $('#waterProgressTrack');
    track.classList.add('is-segmented');
    const segments = Array.from({ length: GOAL }, (_, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'water-segment';
        b.setAttribute('aria-label', `Gelas ke-${i + 1}`);
        b.addEventListener('click', () => setWater(state.water === i + 1 ? i : i + 1));
        track.appendChild(b);
        return b;
    });

    const setWater = (n, silent) => {
        const prev = state.water;
        state.water = Math.max(0, Math.min(GOAL, n));
        const pct = Math.round((state.water / GOAL) * 100);
        segments.forEach((s, i) => s.classList.toggle('is-filled', i < state.water));
        $('#waterProgressText').textContent = `${state.water}/${GOAL} Gelas`;
        $('#waterProgressPercentage').textContent = state.water === GOAL ? 'Full' : `${pct}%`;
        track.setAttribute('aria-valuenow', state.water);
        habits[0].value = pct;
        $('.habit-mini-card span').textContent = `${pct}%`;
        renderDonut();
        if (silent) return;
        save();
        if (state.water === GOAL && prev < GOAL) {
            toast('Target minum air hari ini tercapai!', 'fa-droplet');
            setMessage('Hidrasi Penuh!', 'Tubuhmu berterima kasih atas 8 gelas hari ini.');
        }
    };

    /* =====================================================
       RINGKASAN + DONUT
    ===================================================== */
    const ring = Object.assign(document.createElement('div'), { className: 'donut-ring' });
    const donut = $('#averageDonut');
    const donutValue = $('#averageDonutValue');
    donut.prepend(ring);
    const legendBox = $('.average-legend');
    const legend = $$('.legend-item');
    const mini = $$('.habit-mini-card');
    let focus = null;

    const avg = () => Math.round(habits.reduce((s, h) => s + h.value, 0) / habits.length);

    function renderDonut() {
        const total = habits.reduce((s, h) => s + h.value, 0) || 1;
        let acc = 0;
        const stops = habits.map((h, i) => {
            const a = (h.value / total) * 360;
            const c = focus === null || focus === i ? h.color : `color-mix(in srgb, ${h.color} 30%, transparent)`;
            const s = `${c} ${acc}deg ${acc + a - 2}deg, transparent ${acc + a - 2}deg ${acc + a}deg`;
            acc += a;
            return s;
        });
        ring.style.background = `conic-gradient(${stops.join(',')})`;
        legend.forEach((el, i) => { $('strong', el).textContent = `${habits[i].value}%`; });
        tween(donutValue, focus === null ? avg() : habits[focus].value, (v) => `${v}%`);
    }

    const setFocus = (i) => {
        focus = i;
        legendBox.classList.toggle('has-focus', i !== null);
        legend.forEach((el, k) => el.classList.toggle('is-active', k === i));
        mini.forEach((el, k) => el.classList.toggle('is-selected', k === i));
        renderDonut();
    };
    legend.forEach((el, i) => {
        el.addEventListener('mouseenter', () => setFocus(i));
        el.addEventListener('mouseleave', () => setFocus(null));
    });
    mini.forEach((el, i) => {
        el.tabIndex = 0;
        el.addEventListener('click', () => setFocus(focus === i ? null : i));
        el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setFocus(focus === i ? null : i); } });
    });
    mini.forEach((el, i) => { if (i) habits[i].value = parseInt($('span', el).textContent, 10) || habits[i].value; });

    /* =====================================================
       TREN MINGGUAN (SVG)
    ===================================================== */
    const chart = $('#weeklyTrendChart');
    const trend = [50, 83, 43, 92, 27, 73, 93, 50];
    const W = 360, H = 150, L = 30, R = 10, T = 8, B = 22;
    const px = (i) => L + (i / 7) * (W - L - R);
    const py = (v) => T + (1 - v / 100) * (H - T - B);

    const drawTrend = () => {
        const pts = trend.map((v, i) => `${px(i)},${py(v)}`);
        const grid = [0, 25, 50, 75, 100].map((v) => `<line x1="${L}" x2="${W - R}" y1="${py(v)}" y2="${py(v)}" stroke="#e3cdd3" stroke-width=".6"/><text x="${L - 6}" y="${py(v) + 3}" text-anchor="end">${v}</text>`).join('');
        const xs = trend.map((_, i) => `<line x1="${px(i)}" x2="${px(i)}" y1="${T}" y2="${H - B}" stroke="#ecdadd" stroke-width=".5"/><text x="${px(i)}" y="${H - 8}" text-anchor="middle">${i}</text>`).join('');
        chart.innerHTML = `
            <svg viewBox="0 0 ${W} ${H}" role="presentation">
                <defs><linearGradient id="trendGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d03f99" stop-opacity=".25"/><stop offset="1" stop-color="#d03f99" stop-opacity="0"/></linearGradient></defs>
                ${grid}${xs}
                <polygon class="trend-area" points="${px(0)},${py(0)} ${pts.join(' ')} ${px(7)},${py(0)}"/>
                <polyline class="trend-line" pathLength="1" points="${pts.join(' ')}"/>
                <line class="trend-guide" y1="${T}" y2="${H - B}"/>
                <circle class="trend-dot" r="4"/>
                <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/>
            </svg>
            <div class="trend-tooltip"></div>`;
        const svg = $('svg', chart), dot = $('.trend-dot', chart), guide = $('.trend-guide', chart), tip = $('.trend-tooltip', chart);
        const hide = () => { dot.style.opacity = guide.style.opacity = tip.style.opacity = 0; };
        const move = (e) => {
            const r = svg.getBoundingClientRect();
            const x = ((e.clientX - r.left) / r.width) * W;
            const i = Math.max(0, Math.min(7, Math.round(((x - L) / (W - L - R)) * 7)));
            const cx = px(i), cy = py(trend[i]);
            dot.setAttribute('cx', cx); dot.setAttribute('cy', cy);
            guide.setAttribute('x1', cx); guide.setAttribute('x2', cx);
            tip.textContent = `Hari ${i}: ${trend[i]}%`;
            tip.style.left = `${(cx / W) * r.width}px`;
            tip.style.top = `${(cy / H) * r.height}px`;
            dot.style.opacity = guide.style.opacity = tip.style.opacity = 1;
        };
        svg.addEventListener('pointermove', move);
        svg.addEventListener('pointerdown', move);
        svg.addEventListener('pointerleave', hide);
    };

    /* ---------- Init ---------- */
    renderCalendar();
    renderStreak();
    setWater(state.water, true);
    drawTrend();
    requestAnimationFrame(() => setTimeout(() => ring.classList.add('is-drawn'), 350));
})();
