/* =========================================================
   SEHATI | CREATE HABIT
   Header (notifikasi, pencarian, tanggal) ditangani global.js.
   Data disimpan di localStorage sampai terhubung ke backend.
   ========================================================= */
(() => {
    'use strict';

    const $ = (s, c = document) => c.querySelector(s);
    const $$ = (s, c = document) => [...c.querySelectorAll(s)];
    const root = $('[data-create-page]');
    if (!root) return;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const KEY = 'sehati:create-habit:v1';
    const form = $('[data-create-form]');
    form.noValidate = true;
    const E = form.elements; // akses field lewat nama
    const LIMIT = 5;

    /* ---------- Data referensi ---------- */
    const CATS = [
        { id: 'fisik', label: 'Kesehatan Fisik', icon: 'fa-droplet' },
        { id: 'mental', label: 'Kesehatan Mental', icon: 'fa-spa' },
        { id: 'selfcare', label: 'Self-care', icon: 'fa-heart' },
        { id: 'produktif', label: 'Produktivitas', icon: 'fa-book-open' },
        { id: 'lainnya', label: 'Lainnya', icon: 'fa-star' },
    ];
    const TYPES = {
        frequency: { def: 1, units: [['kali', 'Kali / Hari']] },
        volume: { def: 8, units: [['gelas', 'Gelas'], ['liter', 'Liter'], ['ml', 'ml']] },
        duration: { def: 30, units: [['menit', 'Menit'], ['jam', 'Jam']] },
        steps: { def: 6000, units: [['langkah', 'Langkah']] },
        distance: { def: 5, units: [['km', 'Km'], ['meter', 'Meter']] },
    };
    const DAYS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
    const ICON_RULES = [[/air|minum/i, 'fa-droplet'], [/tidur/i, 'fa-bed'], [/baca|buku/i, 'fa-book-open'], [/olahraga|lari|senam|sepeda|jalan|gym/i, 'fa-dumbbell'], [/makan|sarapan|buah|sayur/i, 'fa-apple-whole'], [/vitamin|obat/i, 'fa-pills'], [/meditasi|syukur|jurnal/i, 'fa-spa']];
    const iconFor = (name, cat) => (ICON_RULES.find(([r]) => r.test(name)) || [])[1] || (CATS.find((c) => c.id === cat) || CATS[4]).icon;
    const kindOf = (name) => (/tidur/i.test(name) ? 'sleep' : /makan|sarapan|buah|protein|karbo|lemak/i.test(name) ? 'meal' : '');

    /* ---------- Tanggal ---------- */
    const pad = (n) => String(n).padStart(2, '0');
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
    const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

    /* ---------- State & storage ---------- */
    const mk = (name, category, icon, targetType, amount, unit, time, desc) => ({
        id: `h${Math.random().toString(36).slice(2, 9)}`, name, category, icon, targetType, amount, unit, frequency: 'daily',
        days: [], interval: 2, reminder: true, time, desc, created: todayKey,
    });
    const seed = () => [
        mk('Minum Air Putih', 'fisik', 'fa-droplet', 'volume', 8, 'gelas', '07:00', '8 gelas per hari'),
        mk('Olahraga', 'fisik', 'fa-dumbbell', 'duration', 30, 'menit', '16:30', 'minimal 30 menit'),
        mk('Pola Tidur', 'fisik', 'fa-bed', 'duration', 8, 'jam', '21:30', 'Tidur 7-8 jam'),
        mk('Membaca', 'produktif', 'fa-book-open', 'duration', 10, 'menit', '19:00', 'Minimal 10 menit'),
        mk('Self-Care', 'selfcare', 'fa-face-smile', 'frequency', 1, 'kali', '20:00', 'Merawat diri dan menjaga kesehatan mental'),
    ];
    let storageOk = true;
    const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v : null; } catch { return null; } };
    let habits = read() || seed();
    const persist = () => {
        try { localStorage.setItem(KEY, JSON.stringify(habits)); } catch { storageOk = false; showStorageMsg(); }
    };
    function showStorageMsg() {
        const m = $('[data-storage-message]');
        if (!m || storageOk) return;
        m.textContent = 'Penyimpanan browser tidak tersedia, jadi kebiasaan tidak akan tersimpan setelah halaman ditutup.';
        m.hidden = false;
    }
    try { localStorage.setItem(`${KEY}:t`, '1'); localStorage.removeItem(`${KEY}:t`); } catch { storageOk = false; }
    showStorageMsg();

    let editingId = null, expanded = false, query = '';

    /* ---------- Util UI ---------- */
    const toastEl = Object.assign(document.createElement('div'), { className: 'create-toast' });
    toastEl.setAttribute('role', 'status');
    document.body.appendChild(toastEl);
    let toastTimer;
    const toast = (msg, action) => {
        toastEl.innerHTML = '<span></span>';
        toastEl.firstChild.textContent = msg;
        if (action) {
            const b = document.createElement('button');
            b.type = 'button'; b.textContent = action.label;
            b.onclick = () => { action.run(); toastEl.classList.remove('is-show'); };
            toastEl.appendChild(b);
        }
        toastEl.classList.add('is-show');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toastEl.classList.remove('is-show'), action ? 5000 : 2400);
    };
    const feedback = $('[data-create-feedback]');
    const say = (msg, error = false) => { feedback.textContent = msg; feedback.classList.toggle('is-error', error); };

    const sidebar = $('.sidebar');
    const syncSidebar = () => {
        if (!sidebar) return;
        const fixed = ['fixed', 'absolute'].includes(getComputedStyle(sidebar).position);
        const r = sidebar.getBoundingClientRect();
        const vertical = r.height > r.width && r.width < innerWidth * 0.4;
        const s = document.documentElement.style;
        s.setProperty('--cr-sidebar-offset', fixed && vertical ? `${Math.round(r.right)}px` : '0px');
        s.setProperty('--cr-sidebar-bottom', fixed && !vertical ? `${Math.round(r.height)}px` : '0px');
    };
    syncSidebar();
    addEventListener('resize', syncSidebar);

    /* =====================================================
       FORM: bangun elemen dinamis
    ===================================================== */
    const ICONS = { pen: 'fa-pen', target: 'fa-bullseye', calendar: 'fa-calendar', bell: 'fa-bell' };
    $$('[data-create-icon]').forEach((s) => (s.innerHTML = `<i class="fa-solid ${ICONS[s.dataset.createIcon] || 'fa-circle'}"></i>`));

    $('[data-create-categories]').innerHTML = CATS.map((c) => `
        <label class="create-category"><input type="radio" name="category" value="${c.id}">
        <span class="create-category-box"><i class="fa-solid ${c.icon}"></i><span>${c.label}</span></span></label>`).join('');
    $('[data-create-days]').innerHTML = DAYS.map((d, i) => `<label class="create-day"><input type="checkbox" name="days" value="${i}"><span>${d}</span></label>`).join('');

    const typeSel = E.targetType, unitSel = E.unit, amountIn = E.amount;
    const fillUnits = (type, selected) => {
        unitSel.innerHTML = '';
        if (!TYPES[type]) {
            unitSel.appendChild(new Option('Satuan', '', true, true)).disabled = true;
            unitSel.disabled = true;
            return;
        }
        TYPES[type].units.forEach(([v, l]) => unitSel.appendChild(new Option(l, v)));
        unitSel.disabled = false;
        unitSel.value = selected || TYPES[type].units[0][0];
    };
    fillUnits('');

    const syncFrequency = () => {
        const fq = E.frequency.value;
        $('[data-create-days]').hidden = fq !== 'weekdays';
        $('[data-create-interval]').hidden = fq !== 'interval';
        E.interval.disabled = fq !== 'interval';
    };
    const syncReminder = () => { E.time.disabled = !E.reminder.checked; };

    /* ---------- Baca form ---------- */
    const readForm = () => ({
        name: E.name.value.trim(),
        category: E.category.value,
        targetType: typeSel.value,
        amount: parseFloat(amountIn.value),
        unit: unitSel.value,
        frequency: E.frequency.value,
        days: $$('input[name="days"]:checked', form).map((i) => +i.value),
        interval: parseInt(E.interval.value, 10),
        reminder: E.reminder.checked,
        time: E.time.value,
    });

    const unitLabel = (h) => (h.unit === 'kali' ? 'kali' : h.unit);
    const describe = (h) => {
        if (h.desc) return h.desc;
        const base = `${h.amount.toLocaleString('id-ID')} ${unitLabel(h)}`;
        if (h.frequency === 'weekdays') return `${base} · ${h.days.map((i) => DAYS[i]).join(', ')}`;
        if (h.frequency === 'interval') return `${base} · tiap ${h.interval} hari`;
        return `${base} per hari`;
    };

    /* =====================================================
       PRATINJAU
    ===================================================== */
    const pv = {
        row: $('.create-preview-row'), icon: $('[data-preview-icon]'), name: $('[data-preview-name]'), desc: $('[data-preview-description]'),
        check: $('[data-preview-check]'), times: $('[data-preview-times]'), note: $('[data-preview-note]'), hint: $('[data-preview-hint]'),
        out: $('[data-preview-duration]'), special: $('[data-special-target]'),
    };
    let lastIcon = '';
    const renderPreview = () => {
        const d = readForm();
        const kind = kindOf(d.name);
        const icon = iconFor(d.name, d.category);
        pv.name.textContent = d.name || 'Minum Vitamin';
        pv.desc.textContent = !d.name && !TYPES[d.targetType] ? '1 kali per hari'
            : describe({ ...d, amount: Number.isFinite(d.amount) ? d.amount : 1, unit: d.unit || 'kali' });
        if (icon !== lastIcon) {
            lastIcon = icon;
            pv.icon.innerHTML = `<i class="fa-solid ${icon}"></i>`;
            pv.icon.classList.remove('is-swap'); void pv.icon.offsetWidth; pv.icon.classList.add('is-swap');
        }
        pv.times.hidden = kind !== 'sleep';
        pv.note.hidden = kind !== 'meal';
        pv.special.hidden = !kind;
        pv.special.textContent = kind === 'sleep' ? 'Durasi tidur dihitung dari jam tidur dan jam bangun pada pratinjau.'
            : kind === 'meal' ? 'Kebiasaan makan dicatat sebagai status selesai, dengan catatan opsional.' : '';
        renderDuration();
        pv.row.classList.toggle('is-done', pv.check.checked);
        pv.hint.textContent = pv.check.checked ? 'Keren! Begini tampilannya saat kebiasaan selesai.' : 'Coba centang untuk melihat tampilan saat selesai.';
    };
    const renderDuration = () => {
        const [a, b] = [$('[data-bedtime]'), $('[data-waketime]')];
        if (!a.value || !b.value) { pv.out.textContent = ''; return; }
        const [h1, m1] = a.value.split(':').map(Number), [h2, m2] = b.value.split(':').map(Number);
        const diff = (((h2 * 60 + m2) - (h1 * 60 + m1)) % 1440 + 1440) % 1440;
        pv.out.textContent = `Durasi tidur: ${Math.floor(diff / 60)} jam ${diff % 60} menit`;
    };
    pv.check.addEventListener('change', renderPreview);
    $('[data-bedtime]').addEventListener('input', renderDuration);
    $('[data-waketime]').addEventListener('input', renderDuration);

    /* ---------- Event form ---------- */
    typeSel.addEventListener('change', () => {
        fillUnits(typeSel.value);
        if (TYPES[typeSel.value]) amountIn.value = TYPES[typeSel.value].def;
        renderPreview();
    });
    form.addEventListener('input', (e) => {
        const f = e.target.closest('.create-field');
        if (f) f.classList.remove('is-invalid');
        if (e.target === E.frequency || e.target.name === 'frequency') syncFrequency();
        if (e.target === E.reminder) syncReminder();
        say('');
        $('[type="submit"]', form).classList.toggle('is-incomplete', !!problems(readForm()).length);
        renderPreview();
    });
    form.addEventListener('change', (e) => { if (e.target.name === 'frequency') syncFrequency(); renderPreview(); });

    /* ---------- Validasi ---------- */
    function problems(d) {
        const p = [];
        if (!d.name) p.push(['Nama kebiasaan', E.name.closest('.create-field')]);
        if (!d.category) p.push(['kategori', $('[data-create-categories]').closest('.create-field')]);
        if (!TYPES[d.targetType]) p.push(['jenis target', typeSel.closest('.create-field')]);
        else if (!(d.amount > 0)) p.push(['jumlah target', amountIn.closest('.create-field')]);
        if (d.frequency === 'weekdays' && !d.days.length) p.push(['minimal satu hari', $('[data-create-days]').closest('.create-field')]);
        if (d.frequency === 'interval' && !(d.interval >= 2)) p.push(['interval minimal 2 hari', E.interval.closest('.create-field')]);
        if (d.reminder && !d.time) p.push(['jam pengingat', E.time.closest('.create-field')]);
        return p;
    }

    /* ---------- Simpan / batal ---------- */
    const titleEl = $('#create-form-title');
    const card = $('.create-form-card');
    const exitEdit = () => {
        editingId = null;
        card.classList.remove('is-editing');
        titleEl.textContent = 'Tambah Kebiasaan Baru';
        renderList();
    };
    const resetForm = () => {
        form.reset();
        fillUnits('');
        $$('.create-field.is-invalid', form).forEach((f) => f.classList.remove('is-invalid'));
        syncFrequency(); syncReminder();
        $('[type="submit"]', form).classList.add('is-incomplete');
        renderPreview();
    };

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const d = readForm();
        const p = problems(d);
        if (p.length) {
            $$('.create-field.is-invalid', form).forEach((f) => f.classList.remove('is-invalid'));
            p.forEach(([, el]) => { void el.offsetWidth; el.classList.add('is-invalid'); });
            say(`Lengkapi dulu: ${p.map(([m]) => m).join(', ')}.`, true);
            const first = p[0][1].querySelector('input:not([type="hidden"]), select');
            if (first) first.focus({ preventScroll: false });
            return;
        }
        if (habits.some((h) => h.id !== editingId && h.name.toLowerCase() === d.name.toLowerCase())) {
            say('Kebiasaan dengan nama itu sudah ada.', true);
            return E.name.focus();
        }
        const data = { ...d, icon: iconFor(d.name, d.category), interval: d.interval || 2, desc: undefined };
        let newId = null;
        if (editingId) {
            habits = habits.map((h) => (h.id === editingId ? { ...h, ...data } : h));
            toast('Perubahan tersimpan');
        } else {
            newId = `h${Date.now().toString(36)}`;
            habits.push({ id: newId, ...data, created: todayKey });
            if (habits.length > LIMIT) expanded = true;
            toast(`${d.name} ditambahkan`);
        }
        persist();
        resetForm();
        say('');
        exitEdit();
        renderList(newId);
    });

    $('[data-create-cancel]').addEventListener('click', () => {
        const wasEditing = !!editingId;
        resetForm(); say('');
        if (wasEditing) { exitEdit(); toast('Perubahan dibatalkan'); }
    });

    /* =====================================================
       DAFTAR KEBIASAAN MILIKMU
    ===================================================== */
    const listEl = $('[data-create-items]');
    const moreBtn = $('[data-create-items-more]');
    const searchIn = $('[data-create-search]');
    const rows = new Map();

    const makeRow = (h) => {
        const li = document.createElement('li');
        li.className = 'create-item';
        li.dataset.id = h.id;
        li.innerHTML = `<span class="create-item-icon" aria-hidden="true"><i class="fa-solid"></i></span>
            <div class="create-item-text"><strong></strong><p></p></div>
            <div class="create-item-actions">
                <button type="button" data-act="edit" title="Ubah"><i class="fa-solid fa-pen"></i></button>
                <button type="button" data-act="delete" title="Hapus"><i class="fa-regular fa-trash-can"></i></button>
            </div>`;
        listEl.appendChild(li);
        rows.set(h.id, li);
        return li;
    };

    function renderList(highlightId) {
        const ids = new Set(habits.map((h) => h.id));
        rows.forEach((li, id) => { if (!ids.has(id)) { li.remove(); rows.delete(id); } });
        $('[data-create-count]').textContent = `${habits.length} Kebiasaan`;
        $('.create-search-label').hidden = habits.length <= LIMIT;

        const q = query.trim().toLowerCase();
        const matched = habits.filter((h) => !q || h.name.toLowerCase().includes(q));
        const shown = new Set((q || expanded ? matched : matched.slice(0, LIMIT)).map((h) => h.id));

        habits.forEach((h) => {
            const li = rows.get(h.id) || makeRow(h);
            listEl.appendChild(li); // menjaga urutan sesuai data
            $('i', $('.create-item-icon', li)).className = `fa-solid ${h.icon}`;
            $('strong', li).textContent = h.name;
            $('p', li).textContent = describe(h);
            $$('button', li).forEach((b) => b.setAttribute('aria-label', `${b.dataset.act === 'edit' ? 'Ubah' : 'Hapus'} ${h.name}`));
            li.hidden = !shown.has(h.id);
            li.classList.toggle('is-editing', h.id === editingId);
            if (h.id === highlightId) { li.classList.add('is-new'); setTimeout(() => li.classList.remove('is-new'), 1600); li.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' }); }
        });

        let empty = $('.create-items-empty', listEl.parentElement);
        if (!matched.length) {
            if (!empty) { empty = document.createElement('p'); empty.className = 'create-items-empty'; listEl.after(empty); }
            empty.textContent = habits.length ? 'Tidak ada kebiasaan yang cocok dengan pencarian.' : 'Belum ada kebiasaan. Tambahkan yang pertama di formulir.';
        } else if (empty) empty.remove();

        moreBtn.hidden = !!q || matched.length <= LIMIT;
        moreBtn.textContent = expanded ? 'Lihat lebih sedikit' : `Lihat semua (${habits.length})`;
        moreBtn.setAttribute('aria-expanded', expanded);
    }

    moreBtn.addEventListener('click', () => { expanded = !expanded; renderList(); });
    searchIn.addEventListener('input', () => { query = searchIn.value; renderList(); });

    listEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-act]');
        if (!btn) return;
        const li = btn.closest('.create-item');
        const h = habits.find((x) => x.id === li.dataset.id);
        if (!h) return;
        if (btn.dataset.act === 'edit') return startEdit(h);

        // Hapus dengan opsi urungkan
        const index = habits.indexOf(h);
        li.classList.add('is-leaving');
        setTimeout(() => {
            habits = habits.filter((x) => x.id !== h.id);
            if (editingId === h.id) { resetForm(); exitEdit(); }
            persist(); renderList();
            toast(`${h.name} dihapus`, { label: 'Urungkan', run: () => { habits.splice(index, 0, h); persist(); renderList(h.id); } });
        }, reduceMotion ? 0 : 300);
    });

    function startEdit(h) {
        editingId = h.id;
        E.name.value = h.name;
        const radio = $(`input[name="category"][value="${h.category}"]`, form);
        if (radio) radio.checked = true;
        typeSel.value = h.targetType;
        fillUnits(h.targetType, h.unit);
        amountIn.value = h.amount;
        $(`input[name="frequency"][value="${h.frequency}"]`, form).checked = true;
        $$('input[name="days"]', form).forEach((i) => (i.checked = h.days.includes(+i.value)));
        E.interval.value = h.interval || 2;
        E.reminder.checked = h.reminder;
        E.time.value = h.time || '07:00';
        syncFrequency(); syncReminder();
        $$('.create-field.is-invalid', form).forEach((f) => f.classList.remove('is-invalid'));
        $('[type="submit"]', form).classList.remove('is-incomplete');
        titleEl.textContent = 'Ubah Kebiasaan';
        card.classList.add('is-editing');
        say('');
        renderPreview();
        renderList();
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        setTimeout(() => E.name.focus({ preventScroll: true }), reduceMotion ? 0 : 350);
    }

    /* =====================================================
       DIALOG PENGINGAT HARI INI (dibuka dari tombol lonceng)
    ===================================================== */
    const dialog = $('[data-reminder-dialog]');
    const dueToday = (h) => {
        if (!h.reminder) return false;
        if (h.frequency === 'weekdays') return h.days.includes((now.getDay() + 6) % 7);
        if (h.frequency === 'interval') {
            const [y, m, d] = h.created.split('-').map(Number);
            const diff = Math.round((midnight(now) - new Date(y, m - 1, d)) / 864e5);
            return diff >= 0 && diff % h.interval === 0;
        }
        return true;
    };
    const openReminders = () => {
        const ul = $('[data-create-reminders]');
        const items = habits.filter(dueToday).sort((a, b) => a.time.localeCompare(b.time));
        ul.innerHTML = '';
        if (!items.length) ul.innerHTML = '<li>Tidak ada pengingat untuk hari ini.</li>';
        items.forEach((h, i) => {
            const li = document.createElement('li');
            li.style.animationDelay = `${i * 50}ms`;
            li.innerHTML = '<time></time><span></span>';
            $('time', li).textContent = h.time.replace(':', '.');
            $('span', li).textContent = h.name;
            ul.appendChild(li);
        });
        dialog.classList.remove('is-closing');
        if (!dialog.open) dialog.showModal();
    };
    const closeDialog = () => {
        if (!dialog.open) return;
        dialog.classList.add('is-closing');
        setTimeout(() => { dialog.close(); dialog.classList.remove('is-closing'); }, reduceMotion ? 0 : 200);
    };
    $('#notificationButton')?.addEventListener('click', openReminders);
    $('form', dialog).addEventListener('submit', (e) => { e.preventDefault(); closeDialog(); });
    dialog.addEventListener('click', (e) => {
        const r = dialog.getBoundingClientRect();
        if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog();
    });

    /* ---------- Init ---------- */
    syncFrequency();
    syncReminder();
    $('[type="submit"]', form).classList.add('is-incomplete');
    renderPreview();
    renderList();
})();
