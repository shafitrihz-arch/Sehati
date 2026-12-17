/* =========================================================
   SEHATI | MY HABITS
   Header (notifikasi, pencarian, tanggal) ditangani global.js.
   Data disimpan di localStorage sampai terhubung ke backend.
   ========================================================= */
(() => {
    'use strict';

    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const KEY = 'sehati:my-habits:v1';

    /* ---------- Tanggal ---------- */
    const pad = (n) => String(n).padStart(2, '0');
    const dk = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const now = new Date();
    const todayKey = dk(now);
    const todayIdx = (now.getDay() + 6) % 7;
    const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
    const longDate = (k) => { const d = fromKey(k); return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`; };

    /* ---------- Katalog aktivitas [nama, cara mencatat, satuan, target, keterangan, ikon] ---------- */
    const CATALOG = [
        ['Kesehatan', [
            ['Minum Air Putih', 'Jumlah air (L)', 'Gelas', 8, '8 gelas per hari', 'fa-droplet'],
            ['Sarapan', 'Status sarapan', '', 1, 'Setiap pagi', 'fa-bread-slice'],
            ['Makan Buah', 'Status makan buah', '', 1, 'Satu porsi per hari', 'fa-apple-whole'],
            ['Makan Sumber Lemak', 'Status makan', '', 1, 'Secukupnya', 'fa-cheese'],
            ['Makan Sumber Protein', 'Status makan - catatan opsional', '', 1, 'Satu porsi', 'fa-egg'],
            ['Makan Sumber Karbohidrat', 'Status makan - catatan opsional', '', 1, 'Satu porsi', 'fa-bowl-rice'],
        ]],
        ['Olahraga', [
            ['Jalan Santai', 'Langkah dan Durasi (menit)', 'Menit', 30, 'Minimal 30 menit', 'fa-person-walking'],
            ['Lari Ringan', 'Langkah dan Durasi (menit)', 'Menit', 30, 'Minimal 30 menit', 'fa-person-running'],
            ['Bersepeda', 'Jarak (km) dan durasi (menit)', 'Km', 5, 'Minimal 5 km', 'fa-bicycle'],
            ['Senam', 'Durasi (menit)', 'Menit', 20, 'Minimal 20 menit', 'fa-child-reaching'],
            ['Latihan Kekuatan', 'Durasi (menit)', 'Menit', 20, 'Minimal 20 menit', 'fa-dumbbell'],
        ]],
        ['Tidur', [
            ['Jeda Layar sebelum tidur', 'Durasi jeda layar (menit)', 'Menit', 30, 'Minimal 30 menit', 'fa-mobile-screen'],
            ['Tidur sesuai jadwal', 'Kesesuaian jam tidur', '', 1, 'Tepat waktu', 'fa-clock'],
            ['Rapikan Kamar Sebelum Tidur', 'Status merapikan kamar', '', 1, 'Sebelum tidur', 'fa-bed'],
            ['Catat Durasi Tidur', 'Jam tidur dan jam bangun', 'Jam', 7, 'Tidur 7 - 8 jam', 'fa-moon'],
        ]],
        ['Lainnya', [
            ['Membaca', 'Durasi membaca (menit)', 'Menit', 10, 'Minimal 10 menit', 'fa-book-open'],
            ['Istirahat Sejenak', 'Durasi istirahat (menit)', 'Menit', 5, 'Minimal 5 menit', 'fa-mug-hot'],
            ['Isi Jurnal Harian', 'Status isi jurnal', '', 1, 'Setiap malam', 'fa-pen'],
            ['Luangkan Waktu untuk Hobi', 'Status melakukan hobi', '', 1, 'Sesuai minat', 'fa-palette'],
        ]],
    ];
    const ACT = CATALOG.flatMap(([cat, items]) => items.map(([name, how, unit, target, sub, icon]) => ({ cat, name, how, unit, target, sub, icon })));
    const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const toHabit = (a, since) => ({ id: slug(a.name), name: a.name, cat: a.cat, unit: a.unit, target: a.target, sub: a.sub, icon: a.icon, since });

    /* ---------- State ---------- */
    const seed = () => {
        const names = ['Minum Air Putih', 'Lari Ringan', 'Catat Durasi Tidur', 'Membaca', 'Sarapan'];
        const habits = names.map((n) => toHabit(ACT.find((a) => a.name === n), '2000-01-01'));
        const logs = { [todayKey]: { 'minum-air-putih': 5, 'lari-ringan': 15, 'catat-durasi-tidur': 7, 'membaca': 0, 'sarapan': 1 } };
        for (let i = 1; i <= 6; i++) {
            const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const full = i <= 4;
            logs[dk(d)] = Object.fromEntries(habits.map((h, k) => [h.id, full || k < 3 ? h.target : 0]));
        }
        return { habits, logs };
    };
    const load = () => { try { const s = JSON.parse(localStorage.getItem(KEY)); return s && s.habits ? s : null; } catch { return null; } };
    let state = load() || seed();
    const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* abaikan */ } };

    let period = 'hari', query = '', category = 'Semua';
    let calY = now.getFullYear(), calM = now.getMonth(), selected = todayKey;

    /* ---------- Hitungan ---------- */
    const val = (date, id) => state.logs[date]?.[id] || 0;
    const dayStats = (date) => {
        const list = state.habits.filter((h) => h.since <= date);
        return { total: list.length, done: list.filter((h) => val(date, h.id) >= h.target).length, list };
    };
    const isFull = (date) => { const s = dayStats(date); return s.total > 0 && s.done === s.total; };
    const streak = () => {
        const d = new Date(now);
        if (!isFull(todayKey)) d.setDate(d.getDate() - 1);
        let n = 0;
        while (n < 3650 && isFull(dk(d))) { n++; d.setDate(d.getDate() - 1); }
        return n;
    };
    const periodDates = (p) => {
        if (p === 'hari') return [todayKey];
        const out = [];
        const start = p === 'minggu' ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - todayIdx) : new Date(now.getFullYear(), now.getMonth(), 1);
        for (const d = new Date(start); dk(d) <= todayKey; d.setDate(d.getDate() + 1)) out.push(dk(d));
        return out;
    };
    const habitStat = (h) => {
        const dates = periodDates(period).filter((d) => h.since <= d);
        const use = dates.length ? dates : [todayKey];
        const sum = use.reduce((s, d) => s + val(d, h.id), 0);
        const goal = h.target * use.length;
        const r = (n) => Math.round(n * 10) / 10;
        return { sum: r(sum), goal, pct: Math.min(1, sum / goal), done: sum >= goal, days: use.length };
    };

    /* ---------- Util UI ---------- */
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tween = (el, to, fmt = (v) => v) => {
        const from = parseFloat(el.dataset.v ?? to);
        el.dataset.v = to;
        if (reduceMotion || from === to) { el.textContent = fmt(to); return; }
        const t0 = performance.now();
        const step = (t) => {
            const p = Math.min((t - t0) / 700, 1);
            el.textContent = fmt(Math.round(from + (to - from) * ease(p)));
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    };
    const toastEl = $('#mh-toast');
    let toastTimer;
    const toast = (msg) => {
        toastEl.textContent = msg;
        toastEl.classList.add('is-show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), 2400);
    };
    const openDialog = (d) => { d.classList.remove('is-closing'); if (!d.open) d.showModal(); };
    const closeDialog = (d) => {
        if (!d.open) return;
        d.classList.add('is-closing');
        setTimeout(() => { d.close(); d.classList.remove('is-closing'); }, reduceMotion ? 0 : 200);
    };

    /* ---------- Offset sidebar (jika fixed) ---------- */
    const sidebar = $('.sidebar');
    const syncSidebar = () => {
        if (!sidebar) return;
        const fixed = ['fixed', 'absolute'].includes(getComputedStyle(sidebar).position);
        const r = sidebar.getBoundingClientRect();
        const vertical = r.height > r.width && r.width < innerWidth * 0.4;
        const root = document.documentElement.style;
        root.setProperty('--mh-sidebar-offset', fixed && vertical ? `${Math.round(r.right)}px` : '0px');
        root.setProperty('--mh-sidebar-bottom', fixed && !vertical ? `${Math.round(r.height)}px` : '0px');
    };
    syncSidebar();
    addEventListener('resize', syncSidebar);

    /* =====================================================
       DAFTAR KEBIASAAN (update di tempat agar transisi mulus)
    ===================================================== */
    const listEl = $('#mh-daftar');
    const emptyEl = $('#mh-kosong');
    const rows = new Map();
    const PERIOD_TEXT = { hari: 'Hari Ini', minggu: 'Minggu Ini', bulan: 'Bulan Ini' };

    const makeRow = (h) => {
        const li = document.createElement('li');
        li.className = 'mh-item';
        li.dataset.id = h.id;
        li.innerHTML = `<span class="mh-item__ikon"><i class="fa-solid ${h.icon}"></i></span>
            <div class="mh-item__info"><strong></strong><small></small></div>
            <div class="mh-item__prog"><span class="mh-item__nilai"></span><div class="mh-bar"><span></span></div></div>
            <button type="button" class="mh-cek" aria-label="Tandai selesai"><i class="fa-solid fa-check"></i></button>
            <button type="button" class="mh-item__hapus" aria-label="Hapus kebiasaan"><i class="fa-solid fa-xmark"></i></button>`;
        $('strong', li).textContent = h.name;
        $('small', li).textContent = h.sub;
        listEl.appendChild(li);
        rows.set(h.id, li);
        return li;
    };

    const renderList = () => {
        const ids = new Set(state.habits.map((h) => h.id));
        rows.forEach((li, id) => { if (!ids.has(id)) { li.remove(); rows.delete(id); } });
        let visible = 0;
        state.habits.forEach((h) => {
            const li = rows.get(h.id) || makeRow(h);
            const s = habitStat(h);
            const show = (category === 'Semua' || h.cat === category) && h.name.toLowerCase().includes(query);
            li.hidden = !show;
            if (show) visible++;
            li.classList.toggle('is-done', s.done);
            const unit = h.unit;
            li.querySelector('.mh-item__nilai').textContent = period === 'hari' && !unit
                ? (s.done ? 'Selesai' : 'Belum')
                : `${s.sum}/${s.goal} ${period === 'hari' ? unit : unit || 'Hari'}`;
            $('.mh-cek', li).setAttribute('aria-pressed', s.done);
            const bar = $('.mh-bar span', li);
            requestAnimationFrame(() => (bar.style.width = `${Math.round(s.pct * 100)}%`));
        });
        emptyEl.hidden = visible > 0;
    };

    /* =====================================================
       RINGKASAN, KUTIPAN, STREAK
    ===================================================== */
    const quote = { title: $('#mh-kutipan-judul'), text: $('#mh-kutipan-isi'), box: $('.mh-kutipan__teks') };
    let lastQuote = '';
    const renderQuote = () => {
        let t, p;
        const left = state.habits.map((h) => ({ h, s: habitStat(h) })).filter((x) => !x.s.done).sort((a, b) => b.s.pct - a.s.pct);
        if (period !== 'hari') { t = 'Terus Konsisten!'; p = 'Setiap hari yang kamu catat membawamu lebih dekat ke tujuan.'; }
        else if (!state.habits.length) { t = 'Mulai Yuk!'; p = 'Tambahkan kebiasaan pertamamu hari ini.'; }
        else if (!left.length) { t = 'Luar Biasa!'; p = 'Semua kebiasaan hari ini selesai. Kamu hebat!'; }
        else {
            const { h, s } = left[0];
            const rest = Math.round((h.target - s.sum) * 10) / 10;
            if (h.id === 'minum-air-putih') { t = 'Tetap Terhidrasi!'; p = `${rest} gelas lagi, tubuhmu pasti berterima kasih.`; }
            else { t = 'Hampir Sampai!'; p = h.unit ? `Tinggal ${rest} ${h.unit.toLowerCase()} lagi untuk ${h.name}.` : `Jangan lupa ${h.name} hari ini ya.`; }
        }
        if (t + p === lastQuote) return;
        lastQuote = t + p;
        quote.box.classList.add('is-changing');
        setTimeout(() => { quote.title.textContent = t; quote.text.textContent = p; quote.box.classList.remove('is-changing'); }, reduceMotion ? 0 : 250);
    };

    const renderSummary = () => {
        const stats = state.habits.map(habitStat);
        const done = stats.filter((s) => s.done).length;
        const pct = state.habits.length ? Math.round((done / state.habits.length) * 100) : 0;
        $('#mh-cincin').style.setProperty('--mh-persen', pct);
        $('#mh-cincin').setAttribute('aria-label', `Progres ${pct} persen`);
        tween($('#mh-cincin-angka'), pct, (v) => `${v}%`);
        $('#mh-progres-hitung').textContent = `${done} / ${state.habits.length} Habit`;
        $('#mh-progres-judul').textContent = `Progres ${PERIOD_TEXT[period]}`;
        $('.mh-daftar .mh-kartu__judul').textContent = `Daftar Kebiasaan ${PERIOD_TEXT[period]}`;
        tween($('#mh-streak-angka'), streak());
    };

    /* =====================================================
       KALENDER
    ===================================================== */
    const grid = $('#mh-kalender');
    const detail = $('#mh-kal-detail');

    const renderDetail = () => {
        const s = dayStats(selected);
        const future = selected > todayKey;
        detail.style.animation = 'none'; void detail.offsetWidth; detail.style.animation = '';
        if (future || !s.total) {
            detail.innerHTML = `<strong></strong>${future ? 'Belum ada catatan untuk tanggal ini.' : 'Belum ada kebiasaan pada tanggal ini.'}`;
            $('strong', detail).textContent = longDate(selected);
            return;
        }
        detail.innerHTML = '<strong></strong><span></span><ul></ul>';
        $('strong', detail).textContent = longDate(selected);
        $('span', detail).textContent = `${s.done} dari ${s.total} kebiasaan selesai`;
        s.list.forEach((h) => {
            const ok = val(selected, h.id) >= h.target;
            const li = document.createElement('li');
            li.innerHTML = `<i class="fa-${ok ? 'solid fa-circle-check' : 'regular fa-circle'}"></i><span></span>`;
            li.lastChild.textContent = h.name;
            $('ul', detail).appendChild(li);
        });
    };

    const renderCalendar = (animate = false) => {
        grid.classList.toggle('is-animate', animate);
        $('#mh-bulan-teks').textContent = `${BULAN[calM]} ${calY}`;
        const lead = (new Date(calY, calM, 1).getDay() + 6) % 7;
        const total = new Date(calY, calM + 1, 0).getDate();
        let html = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((d) => `<span class="mh-kal-head">${d}</span>`).join('') + '<span></span>'.repeat(lead);
        for (let d = 1; d <= total; d++) {
            const key = `${calY}-${pad(calM + 1)}-${pad(d)}`;
            const s = dayStats(key);
            const cls = [
                key === todayKey ? 'is-today' : s.total && s.done === s.total ? 'is-full' : s.done > 0 ? 'is-partial' : '',
                key === selected ? 'is-selected' : '', key > todayKey ? 'is-future' : '',
            ].join(' ');
            html += `<button type="button" class="mh-kal-hari ${cls}" data-date="${key}" style="--d:${d}" aria-label="${d} ${BULAN[calM]}">${d}</button>`;
        }
        grid.innerHTML = html;
        renderDetail();
    };

    const shiftMonth = (n) => {
        grid.classList.add('is-changing');
        setTimeout(() => {
            const d = new Date(calY, calM + n, 1);
            calY = d.getFullYear(); calM = d.getMonth();
            renderCalendar(true);
            grid.classList.remove('is-changing');
        }, reduceMotion ? 0 : 200);
    };
    $('#mh-bulan-sebelum').addEventListener('click', () => shiftMonth(-1));
    $('#mh-bulan-sesudah').addEventListener('click', () => shiftMonth(1));
    grid.addEventListener('click', (e) => {
        const b = e.target.closest('.mh-kal-hari');
        if (!b) return;
        selected = b.dataset.date;
        $$('.mh-kal-hari', grid).forEach((x) => x.classList.toggle('is-selected', x === b));
        renderDetail();
    });

    /* =====================================================
       KATALOG
    ===================================================== */
    const katEl = $('#mh-katalog');
    $('#mh-katalog-jumlah').textContent = `${ACT.length} pilihan kebiasaan`;
    const renderCatalog = () => {
        const added = new Set(state.habits.map((h) => h.id));
        katEl.innerHTML = CATALOG.map(([cat, items], i) => `
            <section class="mh-kat${firstRender ? ' is-animate' : ''}" style="animation-delay:${i * 80}ms">
                <h3>${cat}</h3>
                <div class="mh-kat__isi">
                    <div class="mh-kat__baris is-head"><span>Aktivitas</span><span>Cara mencatat</span><span></span></div>
                    ${items.map(([name, how]) => `
                        <button type="button" class="mh-kat__baris${added.has(slug(name)) ? ' is-added' : ''}" data-nama="${name}" ${added.has(slug(name)) ? 'aria-disabled="true"' : ''}>
                            <span></span><span></span><i class="fa-solid ${added.has(slug(name)) ? 'fa-check' : 'fa-plus'}"></i>
                        </button>`).join('')}
                </div>
            </section>`).join('');
        // Teks diisi lewat textContent agar aman dari karakter khusus
        $$('.mh-kat__baris[data-nama]', katEl).forEach((b) => {
            const a = ACT.find((x) => x.name === b.dataset.nama);
            b.children[0].textContent = a.name;
            b.children[1].textContent = a.how;
        });
    };
    katEl.addEventListener('click', (e) => {
        const b = e.target.closest('.mh-kat__baris[data-nama]');
        if (!b) return;
        if (b.classList.contains('is-added')) return toast('Kebiasaan ini sudah ada di daftarmu');
        openAdd(b.dataset.nama);
    });

    /* =====================================================
       DIALOG: CATAT
    ===================================================== */
    const dCatat = $('#mh-dialog-catat');
    const fCatat = $('#mh-form-catat');
    const iCatat = $('#mh-catat-nilai');
    let catatId = null;

    const setValue = (id, v) => {
        (state.logs[todayKey] ||= {})[id] = Math.max(0, v);
        persist(); renderAll();
    };

    const openRecord = (h) => {
        catatId = h.id;
        $('#mh-catat-judul').textContent = `Catat ${h.name}`;
        $('#mh-catat-ket').textContent = `Target: ${h.target} ${h.unit} per hari`;
        $('#mh-catat-label').textContent = `Jumlah (${h.unit})`;
        iCatat.value = val(todayKey, h.id) || '';
        openDialog(dCatat);
        setTimeout(() => iCatat.focus(), 60);
    };
    fCatat.addEventListener('submit', (e) => {
        e.preventDefault();
        const h = state.habits.find((x) => x.id === catatId);
        const v = parseFloat(iCatat.value);
        if (!h || Number.isNaN(v)) return;
        const wasDone = val(todayKey, h.id) >= h.target;
        setValue(h.id, v);
        closeDialog(dCatat);
        toast(!wasDone && v >= h.target ? `${h.name} selesai. Mantap!` : 'Catatan tersimpan');
    });

    listEl.addEventListener('click', (e) => {
        const li = e.target.closest('.mh-item');
        if (!li) return;
        const h = state.habits.find((x) => x.id === li.dataset.id);
        if (!h) return;
        if (e.target.closest('.mh-item__hapus')) {
            if (!confirm(`Hapus "${h.name}" dari daftar kebiasaan?`)) return;
            li.classList.add('is-leaving');
            setTimeout(() => { state.habits = state.habits.filter((x) => x.id !== h.id); persist(); renderAll(); toast('Kebiasaan dihapus'); }, reduceMotion ? 0 : 300);
            return;
        }
        if (period !== 'hari') return toast('Pencatatan dilakukan pada tab Hari Ini');
        const done = val(todayKey, h.id) >= h.target;
        if (e.target.closest('.mh-cek') || !h.unit) {
            setValue(h.id, done ? 0 : h.target);
            toast(done ? 'Tanda selesai dibatalkan' : `${h.name} selesai. Mantap!`);
        } else openRecord(h);
    });

    /* =====================================================
       DIALOG: TAMBAH
    ===================================================== */
    const dAdd = $('#mh-dialog-tambah');
    const fAdd = $('#mh-form-tambah');
    const selAdd = $('#mh-tambah-pilih');
    const inAdd = $('#mh-tambah-target');
    const lblAdd = $('#mh-tambah-label');

    const syncAdd = () => {
        const a = ACT.find((x) => x.name === selAdd.value);
        if (!a) return;
        lblAdd.parentElement.hidden = !a.unit;
        lblAdd.textContent = `Target harian (${a.unit})`;
        inAdd.value = a.target;
    };
    function openAdd(pre) {
        const added = new Set(state.habits.map((h) => h.id));
        selAdd.innerHTML = '';
        CATALOG.forEach(([cat, items]) => {
            const g = document.createElement('optgroup');
            g.label = cat;
            items.forEach(([name]) => {
                const o = new Option(added.has(slug(name)) ? `${name} (sudah ditambahkan)` : name, name);
                o.disabled = added.has(slug(name));
                g.appendChild(o);
            });
            selAdd.appendChild(g);
        });
        const free = ACT.find((a) => !added.has(slug(a.name)));
        if (!free) return toast('Semua aktivitas sudah ada di daftarmu');
        selAdd.value = pre && !added.has(slug(pre)) ? pre : free.name;
        syncAdd();
        openDialog(dAdd);
    }
    selAdd.addEventListener('change', syncAdd);
    $$('[data-mh-buka="tambah"]').forEach((b) => b.addEventListener('click', () => openAdd()));
    fAdd.addEventListener('submit', (e) => {
        e.preventDefault();
        const a = ACT.find((x) => x.name === selAdd.value);
        const t = parseFloat(inAdd.value);
        if (!a || !(t > 0)) return;
        const h = toHabit(a, todayKey);
        h.target = a.unit ? t : 1;
        if (a.unit && t !== a.target) h.sub = `Target ${t} ${a.unit.toLowerCase()}`;
        state.habits.push(h);
        persist(); renderAll(); closeDialog(dAdd);
        toast(`${a.name} ditambahkan`);
    });

    // Tutup dialog: tombol Batal & klik area gelap
    $$('.mh-dialog').forEach((d) => {
        d.addEventListener('click', (e) => { if (e.target === d) closeDialog(d); });
        $$('[data-mh-tutup]', d).forEach((b) => b.addEventListener('click', () => closeDialog(d)));
    });

    /* =====================================================
       TAB, PENCARIAN, FILTER, RESET
    ===================================================== */
    $$('.mh-tab__btn').forEach((btn) => btn.addEventListener('click', () => {
        period = btn.dataset.periode;
        $$('.mh-tab__btn').forEach((b) => { const on = b === btn; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', on); });
        renderAll();
    }));
    $('#mh-cari').addEventListener('input', (e) => { query = e.target.value.trim().toLowerCase(); renderList(); });
    $('#mh-filter').addEventListener('click', (e) => {
        const chip = e.target.closest('.mh-chip');
        if (!chip) return;
        category = chip.dataset.kat;
        $$('.mh-chip').forEach((c) => c.classList.toggle('is-active', c === chip));
        renderList();
    });
    $('#mh-reset').addEventListener('click', () => {
        if (!confirm('Atur ulang semua data kebiasaan ke kondisi awal?')) return;
        state = seed(); selected = todayKey; persist(); renderAll(); toast('Data diatur ulang');
    });

    /* ---------- Render semua ---------- */
    function renderAll() {
        renderList();
        renderSummary();
        renderQuote();
        renderCalendar(firstRender);
        renderCatalog();
        firstRender = false;
    }
    let firstRender = true;
    renderAll();
})();
