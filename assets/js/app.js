/* Editor undangan: mengubah data.json di repo undangan lewat GitHub REST API. */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- util ---------- */
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    const late = {};
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'value' || k === 'checked') late[k] = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach((c) => { if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
    Object.assign(el, late);
    return el;
  };

  const getPath = (obj, path) => String(path).split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  const setPath = (obj, path, val) => {
    const keys = String(path).split('.');
    let o = obj;
    keys.slice(0, -1).forEach((k, i) => {
      if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {};
      o = o[k];
    });
    o[keys[keys.length - 1]] = val;
  };
  const ls = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* abaikan */ } };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ---------- state ---------- */
  const S = {
    cfg: JSON.parse(ls('ed.cfg', '{}')),
    data: null,
    dirty: false,
    tab: 'umum',
    pending: new Map(), // path -> Blob yang harus diunggah saat simpan
    blobs: new Map(),   // path -> Blob untuk pratinjau/thumbnail (selama sesi)
    urls: new Map(),    // path -> object URL
    sent: new Set(),    // path yang sudah dikirim ke iframe pratinjau
    previewReady: false
  };
  S.cfg.branch = S.cfg.branch || 'main';
  if (S.cfg.cleanup === undefined) S.cfg.cleanup = true;

  const gh = () => new ED.GitHub(S.cfg);
  const siteBase = () => {
    let u = (S.cfg.siteUrl || '').trim();
    if (!u && S.cfg.owner && S.cfg.repo) u = `https://${S.cfg.owner}.github.io/${S.cfg.repo}/`;
    u = u.split('?')[0].split('#')[0];
    return u && !u.endsWith('/') ? u + '/' : u;
  };
  const assetUrl = (path) => {
    if (!path) return '';
    if (S.blobs.has(path)) {
      if (!S.urls.has(path)) S.urls.set(path, URL.createObjectURL(S.blobs.get(path)));
      return S.urls.get(path);
    }
    if (/^(https?:|blob:|data:)/i.test(path)) return path;
    return siteBase() + path.split('/').map(encodeURIComponent).join('/');
  };
  const currentTab = () => ED.TABS.find((t) => t.id === S.tab) || ED.TABS[0];

  /* ---------- font lokal ---------- */
  // Berkas font lokal diambil dari repo editor ini (origin yang sama), lalu diunggah ke repo undangan.
  async function fontBlob(path) {
    const res = await fetch(new URL(path, window.location.href));
    if (!res.ok) throw new Error('Font tidak dapat dimuat (' + res.status + ').');
    return res.blob();
  }
  function fontFormat(path) {
    const ext = path.slice(path.lastIndexOf('.')).toLowerCase();
    return ext === '.otf' ? 'opentype' : 'truetype';
  }

  /* ---------- status & toast ---------- */
  function setStatus(text, cls = '') {
    const el = $('#status');
    el.textContent = text;
    el.className = 'status-text ' + cls;
  }
  function refreshStatus() {
    if (!S.data) return;
    if (S.dirty) setStatus('Ada perubahan yang belum disimpan', 'dirty');
  }
  let toastTimer;
  function toast(msg, err = false) {
    const t = $('#toast');
    t.textContent = msg;
    t.className = 'toast' + (err ? ' err' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (t.hidden = true), err ? 6000 : 2800);
  }

  /* ---------- perubahan & pratinjau ---------- */
  let pvTimer;
  function changed() {
    S.dirty = true;
    $('#btnSave').disabled = false;
    refreshStatus();
    clearTimeout(pvTimer);
    pvTimer = setTimeout(pushPreview, 250);
  }

  const iframe = $('#preview');
  function loadPreview() {
    S.previewReady = false;
    S.sent.clear();
    const base = siteBase();
    if (!base) { $('#previewNote').textContent = 'Isi pengaturan GitHub untuk menampilkan pratinjau.'; return; }
    $('#previewNote').textContent = 'Memuat pratinjau...';
    iframe.src = base + '?preview=1&untuk=Nama+Tamu';
    setTimeout(() => {
      if (!S.previewReady) $('#previewNote').textContent = 'Pratinjau belum muncul? Pastikan URL halaman undangan di Pengaturan benar dan GitHub Pages repo undangan sudah aktif.';
    }, 7000);
  }
  function pushPreview() {
    if (!S.previewReady || !S.data || !iframe.contentWindow) return;
    const files = {};
    S.blobs.forEach((b, p) => { if (!S.sent.has(p)) { files[p] = b; S.sent.add(p); } });
    iframe.contentWindow.postMessage({ type: 'preview', data: S.data, files, showCover: !!currentTab().showCover }, '*');
    injectPreviewFont();
  }

  function injectPreviewFont() {
    const font = getPath(S.data, 'theme.scriptFont');
    const fpath = font && ED.FONT_FILES[font];
    if (!fpath) return;
    try {
      const doc = iframe.contentDocument || iframe.contentWindow.document;
      let style = doc.getElementById('ed-font-face');
      if (!style) {
        style = doc.createElement('style');
        style.id = 'ed-font-face';
        doc.head.appendChild(style);
      }
      const url = new URL(fpath, window.location.href).href;
      style.textContent = `@font-face { font-family: '${font}'; src: url('${url}') format('${fontFormat(fpath)}'); }`;
    } catch (e) { /* lint lain-domain, abaikan */ }
  }
  function scrollPreview() {
    if (S.previewReady && iframe.contentWindow) iframe.contentWindow.postMessage({ type: 'scroll', id: currentTab().target }, '*');
  }
  window.addEventListener('message', (e) => {
    if (e.source !== iframe.contentWindow || !e.data || e.data.type !== 'ready') return;
    S.previewReady = true;
    S.sent.clear();
    $('#previewNote').textContent = '';
    pushPreview();
    setTimeout(scrollPreview, 300);
  });

  /* ---------- gambar & berkas ---------- */
  function loadImg(file) {
    return new Promise((res, rej) => {
      const u = URL.createObjectURL(file);
      const i = new Image();
      i.onload = () => { URL.revokeObjectURL(u); res(i); };
      i.onerror = () => { URL.revokeObjectURL(u); rej(new Error('Gambar tidak dapat dibaca (gunakan JPG/PNG/WebP).')); };
      i.src = u;
    });
  }
  async function prepareImage(file, max = 1600, keepAlpha = false) {
    if (file.type === 'image/svg+xml') return { blob: file, ext: '.svg' };
    if (file.type === 'image/gif') return { blob: file, ext: '.gif' };
    const img = await loadImg(file);
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const hh = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = hh;
    const x = c.getContext('2d');
    if (!keepAlpha) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, hh); }
    x.drawImage(img, 0, 0, w, hh);
    const blob = await new Promise((r) => (keepAlpha ? c.toBlob(r, 'image/png') : c.toBlob(r, 'image/jpeg', 0.85)));
    if (!blob) throw new Error('Gagal memproses gambar.');
    return { blob, ext: keepAlpha ? '.png' : '.jpg' };
  }
  function stage(path, blob) { S.pending.set(path, blob); S.blobs.set(path, blob); }
  function unstage(path) { S.pending.delete(path); }

  async function pickImage(file, f) {
    const { blob, ext } = await prepareImage(file, f.maxSize || 1600, !!f.keepAlpha);
    const path = `assets/uploads/${f.slug || 'foto'}-${uid()}${ext}`;
    stage(path, blob);
    return path;
  }
  function pickAudio(file) {
    if (file.size > 25 * 1024 * 1024) throw new Error('File lagu terlalu besar (maks 25 MB).');
    if (file.size > 8 * 1024 * 1024) toast('Lagu cukup besar; pemuatan undangan bisa lebih lambat.');
    const m = file.name.toLowerCase().match(/\.(mp3|m4a|ogg|wav|aac)$/);
    if (!m) throw new Error('Format lagu harus MP3, M4A, OGG, WAV, atau AAC.');
    const path = `assets/uploads/lagu-${uid()}.${m[1]}`;
    stage(path, file);
    return path;
  }
  function pickVideo(file) {
    if (file.size > 90 * 1024 * 1024) throw new Error('File video terlalu besar (maks 90 MB).');
    if (file.size > 30 * 1024 * 1024) toast('Video cukup besar; proses unggah dan pemuatan undangan bisa lebih lambat.');
    const m = file.name.toLowerCase().match(/\.(mp4|mov)$/);
    if (!m) throw new Error('Format video harus MP4 atau MOV.');
    const path = `assets/uploads/video-${uid()}.${m[1]}`;
    stage(path, file);
    return path;
  }
  const youtubeId = (u) => {
    const m = String(u || '').trim().match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
    return m ? m[1] : '';
  };

  /* ---------- pembangun field ---------- */
  function renderField(f, base) {
    if (f.type === 'heading') return h('div', { class: 'heading' }, f.label);
    const path = f.path || `${base}.${f.key}`;
    switch (f.type) {
      case 'list': return listField(f, path);
      case 'names': return namesField(f, path);
      case 'image': return mediaField(f, path, 'image');
      case 'audio': return mediaField(f, path, 'audio');
      case 'video': return videoField(f, path);
      case 'imagelist': return photosField(f, path);
      case 'checkbox': return checkField(f, path);
      case 'color': return colorField(f, path);
      case 'select': return selectField(f, path);
      case 'textarea': return inputField(f, path, h('textarea', { rows: f.rows || 3 }));
      case 'datetime': return inputField(f, path, h('input', { type: 'datetime-local' }));
      default: return inputField(f, path, h('input', { type: f.type === 'url' ? 'url' : 'text' }));
    }
  }
  const hint = (f) => (f.hint ? h('span', { class: 'hint' }, f.hint) : null);

  function inputField(f, path, input) {
    let v = getPath(S.data, path);
    v = v == null ? '' : String(v);
    if (f.type === 'datetime') v = v.slice(0, 16);
    input.value = v;
    input.addEventListener('input', () => { setPath(S.data, path, input.value); changed(); });
    return h('div', { class: 'field' }, h('label', {}, f.label), input, hint(f));
  }

  function selectField(f, path) {
    const cur = getPath(S.data, path);
    const opts = (f.options || []).map((o) => (Array.isArray(o) ? o : [o, o]));
    if (cur && !opts.some((o) => o[0] === cur)) opts.push([cur, cur]);
    const sel = h('select', {}, opts.map(([val, label]) => h('option', { value: val }, label)));
    sel.value = cur == null ? opts[0][0] : cur;
    sel.addEventListener('change', () => { setPath(S.data, path, sel.value); changed(); });
    return h('div', { class: 'field' }, h('label', {}, f.label), sel, hint(f));
  }

  function checkField(f, path) {
    const cb = h('input', { type: 'checkbox', checked: getPath(S.data, path) !== false });
    cb.addEventListener('change', () => { setPath(S.data, path, cb.checked); changed(); });
    return h('div', { class: 'field' }, h('label', { class: 'check-row' }, cb, f.label), hint(f));
  }

  function colorField(f, path) {
    const cur = String(getPath(S.data, path) || '');
    const ok = (s) => /^#[0-9a-f]{6}$/i.test(s);
    const pick = h('input', { type: 'color', value: ok(cur) ? cur : '#000000' });
    const txt = h('input', { type: 'text', value: cur, maxlength: 9 });
    pick.addEventListener('input', () => { txt.value = pick.value; setPath(S.data, path, pick.value); changed(); });
    txt.addEventListener('input', () => {
      setPath(S.data, path, txt.value.trim());
      if (ok(txt.value.trim())) pick.value = txt.value.trim();
      changed();
    });
    return h('div', { class: 'field' }, h('label', {}, f.label), h('div', { class: 'color-row' }, pick, txt), hint(f));
  }

  function photoPositionField(viewPath) {
    if (!viewPath) return null;
    let v = getPath(S.data, viewPath);
    if (!v || typeof v !== 'object') v = { zoom: 1, x: 0, y: 0 };
    const clamp = (n, min, max) => Math.min(max, Math.max(min, Number(n) || 0));
    const box = h('div', { class: 'photo-adjust' });
    const update = (key, value, output) => {
      v = { zoom: 1, x: 0, y: 0, ...(getPath(S.data, viewPath) || {}) };
      v[key] = clamp(value, key === 'zoom' ? 1 : -50, key === 'zoom' ? 3 : 50);
      setPath(S.data, viewPath, v);
      if (output) output.textContent = key === 'zoom' ? `${v.zoom.toFixed(1)}×` : `${v[key]}%`;
      changed();
    };
    const makeRange = (label, key, min, max, step, suffix) => {
      const value = Number(v[key] == null ? (key === 'zoom' ? 1 : 0) : v[key]);
      const range = h('input', { type: 'range', min, max, step, value });
      const out = h('output', {}, key === 'zoom' ? `${value.toFixed(1)}×` : `${value}%`);
      range.addEventListener('input', () => update(key, range.value, out));
      return h('label', { class: 'adjust-control' }, h('span', {}, label), range, out);
    };
    box.append(
      h('strong', {}, 'Atur posisi foto'),
      makeRange('Zoom', 'zoom', 1, 3, 0.05),
      makeRange('Geser kiri / kanan', 'x', -50, 50, 1),
      makeRange('Geser atas / bawah', 'y', -50, 50, 1),
      h('button', { type: 'button', class: 'btn small', onclick: () => { setPath(S.data, viewPath, { zoom: 1, x: 0, y: 0 }); changed(); renderPanel(); } }, 'Reset posisi foto')
    );
    return box;
  }

  function mediaField(f, path, kind) {
    const isAudio = kind === 'audio';
    const file = h('input', { type: 'file', accept: isAudio ? '.mp3,.m4a,.ogg,.wav,.aac,audio/mpeg,audio/mp4,audio/ogg,audio/wav,audio/aac' : 'image/*', hidden: true });
    const thumb = h('div', { class: 'thumb' });
    const player = isAudio ? h('audio', { controls: true, preload: 'none' }) : null;
    const pathEl = h('div', { class: 'path' });
    const tag = h('span', { class: 'tag', hidden: true }, 'belum disimpan');

    const refresh = () => {
      const p = getPath(S.data, path) || '';
      pathEl.textContent = p || (isAudio ? 'Belum ada lagu' : 'Belum ada foto');
      tag.hidden = !S.pending.has(p);
      if (isAudio) { if (p) player.src = assetUrl(p); else player.removeAttribute('src'); player.hidden = !p; }
      else { thumb.style.backgroundImage = p ? `url("${assetUrl(p)}")` : ''; thumb.textContent = p ? '' : 'kosong'; }
    };
    const choose = h('button', { type: 'button', class: 'btn small', onclick: () => file.click() }, isAudio ? 'Pilih lagu' : 'Pilih foto');
    const remove = h('button', {
      type: 'button', class: 'btn small danger',
      onclick: () => { unstage(getPath(S.data, path)); setPath(S.data, path, ''); changed(); refresh(); }
    }, 'Hapus');

    file.addEventListener('change', async () => {
      const fl = file.files[0];
      file.value = '';
      if (!fl) return;
      try {
        const old = getPath(S.data, path);
        const np = isAudio ? pickAudio(fl) : await pickImage(fl, f);
        unstage(old);
        setPath(S.data, path, np);
        changed();
        refresh();
      } catch (err) { toast(err.message, true); }
    });

    refresh();
    return h('div', { class: 'field' },
      h('span', { class: 'lbl' }, f.label, tag),
      h('div', { class: 'media' }, isAudio ? null : thumb,
        h('div', { class: 'info' }, player, pathEl, h('div', { class: 'row' }, choose, remove))),
      file, isAudio ? h('span', { class: 'hint' }, 'Pilih lagu baru untuk menggantikan lagu saat ini. Format MP3, M4A, OGG, WAV, AAC; maksimal 25 MB.') : photoPositionField(f.viewPath), hint(f));
  }

  function videoField(f, path) {
    const file = h('input', { type: 'file', accept: '.mp4,.mov,video/mp4,video/quicktime', hidden: true });
    const player = h('video', { controls: true, playsinline: true, preload: 'metadata' });
    const frame = h('iframe', { title: 'Pratinjau YouTube', allow: 'accelerometer; encrypted-media; picture-in-picture', allowfullscreen: true, loading: 'lazy' });
    const pathEl = h('div', { class: 'path' });
    const tag = h('span', { class: 'tag', hidden: true }, 'belum disimpan');
    const url = h('input', { type: 'text', placeholder: 'https://www.youtube.com/watch?v=...' });
    const note = h('span', { class: 'hint' });

    const refresh = () => {
      const p = String(getPath(S.data, path) || '');
      pathEl.textContent = p || 'Belum ada video';
      tag.hidden = !S.pending.has(p);
      const yt = youtubeId(p);
      if (yt) {
        player.hidden = true; player.removeAttribute('src');
        frame.hidden = false; frame.src = `https://www.youtube-nocookie.com/embed/${yt}`;
      } else {
        frame.hidden = true; frame.removeAttribute('src');
        player.hidden = !p;
        if (p) player.src = assetUrl(p); else player.removeAttribute('src');
      }
      note.textContent = /\.mov$/i.test(p) ? 'Format MOV tersimpan. Sebagian browser mungkin tidak dapat memutarnya; gunakan MP4 bila video tidak tampil.' : '';
      if (document.activeElement !== url) url.value = p;
    };

    url.addEventListener('input', () => {
      const v = url.value.trim();
      setPath(S.data, path, v);
      pathEl.textContent = v || 'Belum ada video';
      tag.hidden = !S.pending.has(v);
      changed();
    });
    url.addEventListener('change', refresh);

    const choose = h('button', { type: 'button', class: 'btn small', onclick: () => file.click() }, 'Pilih video');
    const remove = h('button', {
      type: 'button', class: 'btn small danger',
      onclick: () => { unstage(getPath(S.data, path)); setPath(S.data, path, ''); url.value = ''; changed(); refresh(); }
    }, 'Hapus');

    file.addEventListener('change', async () => {
      const fl = file.files[0];
      file.value = '';
      if (!fl) return;
      try {
        const old = getPath(S.data, path);
        const np = pickVideo(fl);
        unstage(old);
        setPath(S.data, path, np);
        url.value = np;
        changed();
        refresh();
      } catch (err) { toast(err.message, true); }
    });

    refresh();
    return h('div', { class: 'field' },
      h('span', { class: 'lbl' }, f.label, tag),
      h('div', { class: 'media' },
        h('div', { class: 'info' },
          h('div', { class: 'video-preview' }, player, frame),
          pathEl,
          h('div', { class: 'row' }, choose, remove),
          h('label', { class: 'video-url' }, 'Atau tempel link YouTube / URL video'),
          url,
          note)),
      file,
      h('span', { class: 'hint' }, 'Berkas MP4 atau MOV (maks 90 MB) diunggah ke assets/uploads/ saat Simpan.'),
      hint(f));
  }

  function photosField(f, path) {
    const grid = h('div', { class: 'photos' });
    const file = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
    const list = () => {
      let a = getPath(S.data, path);
      if (!Array.isArray(a)) { a = []; setPath(S.data, path, a); }
      a.forEach((p, i) => { if (typeof p === 'string') a[i] = { src: p, caption: '' }; });
      return a;
    };
    const draw = () => {
      const a = list();
      grid.replaceChildren(...a.map((p, i) => h('div', { class: 'photo' },
        h('div', { class: 'img', style: `background-image:url("${assetUrl(p.src)}")` }),
        h('div', { class: 'bar' },
          h('button', { type: 'button', title: 'Geser ke kiri', onclick: () => move(i, -1) }, '←'),
          h('button', { type: 'button', title: 'Hapus', onclick: () => del(i) }, '✕'),
          h('button', { type: 'button', title: 'Geser ke kanan', onclick: () => move(i, 1) }, '→')),
        photoPositionField(`${path}.${i}.view`))));
      if (!a.length) grid.append(h('p', { class: 'note' }, 'Belum ada foto.'));
    };
    const move = (i, d) => {
      const a = list(), j = i + d;
      if (j < 0 || j >= a.length) return;
      [a[i], a[j]] = [a[j], a[i]];
      changed(); draw();
    };
    const del = (i) => { const a = list(); unstage(a[i].src); a.splice(i, 1); changed(); draw(); };
    file.addEventListener('change', async () => {
      const files = Array.from(file.files);
      file.value = '';
      let n = 0;
      for (const fl of files) {
        try {
          toast(`Memproses foto ${++n}/${files.length}...`);
          list().push({ src: await pickImage(fl, f), caption: '' });
          changed(); draw();
        } catch (err) { toast(`${fl.name}: ${err.message}`, true); }
      }
    });
    draw();
    return h('div', { class: 'field' }, h('span', { class: 'lbl' }, f.label), grid,
      h('button', { type: 'button', class: 'btn small', onclick: () => file.click() }, '+ Tambah foto'), file,
      h('span', { class: 'hint' }, 'Foto otomatis dikecilkan agar ringan. Urutan di sini = urutan di undangan.'));
  }

  function namesField(f, path) {
    const max = f.max || 10;
    let arr = getPath(S.data, path);
    if (!Array.isArray(arr)) {
      // Data lama: satu nama di kolom "nama".
      const parent = path.slice(0, path.lastIndexOf('.'));
      const old = getPath(S.data, parent + '.nama');
      arr = old ? [String(old)] : [];
      setPath(S.data, path, arr);
    }
    const box = h('div', { class: 'field' }, h('span', { class: 'lbl' }, f.label));
    const rows = h('div');
    const draw = () => {
      rows.replaceChildren(...arr.map((n, i) => {
        const inp = h('input', { type: 'text', placeholder: `Nama ${i + 1}` });
        inp.value = n || '';
        inp.addEventListener('input', () => { arr[i] = inp.value; changed(); });
        return h('div', { class: 'row', style: 'display:flex;gap:6px;margin-bottom:6px' }, inp,
          h('button', { type: 'button', class: 'btn small danger', title: 'Hapus nama', onclick: () => { arr.splice(i, 1); changed(); draw(); } }, '✕'));
      }));
      add.hidden = arr.length >= max;
      if (!arr.length) rows.append(h('p', { class: 'note' }, 'Belum ada nama (boleh dikosongkan).'));
    };
    const add = h('button', { type: 'button', class: 'btn small', onclick: () => { if (arr.length < max) { arr.push(''); changed(); draw(); } } }, '+ Tambah nama');
    box.append(rows, add, h('span', { class: 'hint' }, `Maksimal ${max} nama.`));
    draw();
    return box;
  }

  function listField(f, path) {
    const box = h('div', { class: 'field' }, h('span', { class: 'lbl' }, f.label));
    let arr = getPath(S.data, path);
    if (!Array.isArray(arr)) { arr = []; setPath(S.data, path, arr); }
    const rerender = () => { const y = $('#panel').scrollTop; renderPanel(); $('#panel').scrollTop = y; };
    arr.forEach((_, i) => {
      const item = arr[i];
      // Acara 1 = pernikahan (lengkap). Acara 2 dst.: hanya judul + nama (tanpa tanggal, jam, alamat).
      const itemFields = f.fields.filter((sf) => !sf.only || sf.only === (i === 0 ? 'main' : 'extra'));
      box.append(h('div', { class: 'item' },
        h('div', { class: 'item-head' }, h('span', {}, `${f.itemLabel || 'Item'} ${i + 1}${path === 'events' && i === 0 ? ' (Pernikahan)' : ''}`),
          h('button', { type: 'button', class: 'btn small', title: 'Naik', onclick: () => { if (i > 0) { [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]]; changed(); rerender(); } } }, '↑'),
          h('button', { type: 'button', class: 'btn small', title: 'Turun', onclick: () => { if (i < arr.length - 1) { [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]]; changed(); rerender(); } } }, '↓'),
          h('button', { type: 'button', class: 'btn small danger', title: 'Hapus', onclick: () => { arr.splice(i, 1); changed(); rerender(); } }, '✕')),
        h('div', { class: 'item-body' }, itemFields.map((sf) => renderField(sf, `${path}.${i}`)))));
    });
    box.append(h('button', { type: 'button', class: 'btn small', onclick: () => { arr.push(JSON.parse(JSON.stringify(f.newItem || {}))); changed(); rerender(); } }, f.addLabel || '+ Tambah'));
    return box;
  }

  /* ---------- tab link tamu ---------- */
  function guestsView(inner) {
    const base = siteBase();
    const guestLink = (n) => `${base}?untuk=${encodeURIComponent(n).replace(/%20/g, '+')}`;
    const DEFAULT_TPL = 'Om Swastyastu,\n\nKepada Yth. {nama}\n\nDengan penuh hormat kami mengundang Bapak/Ibu/Saudara/i untuk hadir pada acara pawiwahan kami. Detail undangan dapat dilihat melalui tautan berikut:\n{link}\n\nMerupakan kebahagiaan bagi kami apabila berkenan hadir. Matur suksma.';
    const names = h('textarea', { rows: 7, placeholder: 'Satu nama tamu per baris' });
    names.value = ls('ed.guests', '');
    const tpl = h('textarea', { rows: 8 });
    tpl.value = ls('ed.tpl', DEFAULT_TPL);
    const out = h('div');

    const parse = () => names.value.split('\n').map((s) => s.trim()).filter(Boolean);
    const copy = async (t) => { try { await navigator.clipboard.writeText(t); toast('Tersalin'); } catch (e) { toast('Gagal menyalin', true); } };
    const draw = () => {
      lsSet('ed.guests', names.value); lsSet('ed.tpl', tpl.value);
      const list = parse();
      out.replaceChildren(
        list.length ? h('button', { type: 'button', class: 'btn small', style: 'margin-bottom:8px', onclick: () => copy(list.map((n) => `${n}\t${guestLink(n)}`).join('\n')) }, 'Salin semua (nama + link)') : h('p', { class: 'note' }, 'Masukkan nama tamu di atas.'),
        ...list.map((n) => {
          const link = guestLink(n);
          const msg = tpl.value.replace(/\{nama\}/g, n).replace(/\{link\}/g, link);
          return h('div', { class: 'guest-row' },
            h('span', { class: 'nm' }, n), h('span', { class: 'lk' }, link),
            h('button', { type: 'button', class: 'btn small', onclick: () => copy(link) }, 'Salin'),
            h('a', { class: 'btn small', href: `https://wa.me/?text=${encodeURIComponent(msg)}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'),
            h('a', { class: 'btn small', href: link, target: '_blank', rel: 'noopener' }, 'Buka'));
        }));
    };
    names.addEventListener('input', draw);
    tpl.addEventListener('input', draw);
    inner.append(
      !base ? h('p', { class: 'note err' }, 'Isi pengaturan GitHub dulu agar link tamu terbentuk.') : null,
      h('div', { class: 'field' }, h('label', {}, 'Daftar nama tamu'), names, h('span', { class: 'hint' }, 'Daftar ini hanya disimpan di browser ini, tidak masuk ke repo.')),
      h('div', { class: 'field' }, h('label', {}, 'Pesan WhatsApp'), tpl, h('span', { class: 'hint' }, 'Gunakan {nama} dan {link}.')),
      out);
    draw();
  }

  /* ---------- panel & tab ---------- */
  function renderTabs() {
    $('#tabs').replaceChildren(...ED.TABS.map((t) => h('button', {
      type: 'button', class: 'tab' + (t.id === S.tab ? ' active' : ''),
      onclick: () => { S.tab = t.id; renderTabs(); renderPanel(); pushPreview(); setTimeout(scrollPreview, 80); $('#panel').scrollTop = 0; }
    }, t.label)));
  }

  function renderPanel() {
    const tab = currentTab();
    const inner = h('div', { class: 'inner' }, h('h2', {}, tab.label));
    if (!S.data) {
      inner.append(h('p', { class: 'note' }, 'Data belum dimuat. Buka Pengaturan, isi repo undangan, lalu muat.'));
    } else if (tab.special === 'guests') {
      guestsView(inner);
    } else {
      tab.fields.forEach((f) => inner.append(renderField(f, '')));
      if (tab.id === 'acara') {
        inner.append(h('p', { class: 'note' }, 'Catatan: Acara 1 adalah pernikahan (lengkap dengan tanggal, waktu, dan alamat). Acara 2 dan seterusnya hanya menampilkan judul acara dan nama (1-10 nama, opsional).'));
      }
      if (tab.id === 'ucapan') {
        inner.append(h('details', {}, h('summary', {}, 'Panduan: simpan ucapan ke Google Sheets'),
          h('ol', {},
            h('li', {}, 'Buat Google Sheet baru, buka Extensions > Apps Script.'),
            h('li', {}, 'Tempel kode di bawah, lalu Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).'),
            h('li', {}, 'Salin URL Web App ke kolom endpoint dan URL daftar ucapan di atas, pilih mode endpoint.')),
          h('pre', {}, ED.APPS_SCRIPT)));
      }
    }
    $('#panel').replaceChildren(inner);
  }

  /* ---------- muat & simpan ---------- */
  async function loadData() {
    if (!S.cfg.owner || !S.cfg.repo) { openSettings('Isi repo undangan terlebih dahulu.'); return; }
    setStatus('Memuat data.json dari GitHub...');
    try {
      const text = await gh().readDataJson();
      S.data = JSON.parse(text);
      S.dirty = false;
      S.pending.clear();
      $('#btnSave').disabled = true;
      renderTabs(); renderPanel();
      loadPreview();
      setStatus(`Terhubung: ${S.cfg.owner}/${S.cfg.repo} (${S.cfg.branch})`, 'ok');
    } catch (e) {
      setStatus(e.message, 'err');
      toast(e.status === 404 ? 'data.json atau repo tidak ditemukan. Periksa pengaturan.' : e.message, true);
    }
  }

  function collectPaths(v, set = new Set()) {
    if (typeof v === 'string') set.add(v);
    else if (Array.isArray(v)) v.forEach((x) => collectPaths(x, set));
    else if (v && typeof v === 'object') Object.values(v).forEach((x) => collectPaths(x, set));
    return set;
  }

  async function save() {
    if (!S.data || !S.dirty) return;
    if (!S.cfg.token) { openSettings('Isi token GitHub untuk menyimpan.'); return; }
    const btn = $('#btnSave');
    btn.disabled = true;
    try {
      const used = collectPaths(S.data);
      const files = [{ path: 'data.json', text: JSON.stringify(S.data, null, 2) + '\n' }];
      S.pending.forEach((blob, path) => { if (used.has(path)) files.push({ path, blob }); });
      const scriptFont = getPath(S.data, 'theme.scriptFont');
      if (scriptFont && ED.FONT_FILES[scriptFont] && !used.has(ED.FONT_FILES[scriptFont])) {
        try {
          files.push({ path: ED.FONT_FILES[scriptFont], blob: await fontBlob(ED.FONT_FILES[scriptFont]) });
        } catch (e) { toast('Gagal memuat font lokal: ' + e.message, true); }
      }
      const api = gh();
      let deletes = [];
      if (S.cfg.cleanup) {
        setStatus('Memeriksa file lama...');
        const keep = new Set(files.map((f) => f.path));
        deletes = (await api.listFiles()).filter((p) => p.startsWith('assets/uploads/') && !p.endsWith('.gitkeep') && !used.has(p) && !keep.has(p));
      }
      await api.commit({
        message: 'Perbarui undangan lewat editor',
        files, deletes,
        onProgress: (m) => setStatus(m)
      });
      S.pending.clear();
      S.dirty = false;
      setStatus('Tersimpan. GitHub Pages butuh sekitar 1 menit untuk memperbarui halaman.', 'ok');
      toast('Tersimpan ke GitHub');
      renderPanel();
    } catch (e) {
      btn.disabled = false;
      setStatus(e.message, 'err');
      toast(e.status === 401 || e.status === 403 || e.status === 404 ? `${e.message}. Periksa token & izin Contents: Read and write.` : e.message, true);
    }
  }

  /* ---------- pengaturan ---------- */
  const dlg = $('#dlgSettings');
  const form = $('#formSettings');
  function openSettings(msg = '') {
    ['owner', 'repo', 'branch', 'siteUrl', 'token'].forEach((k) => { form.elements[k].value = S.cfg[k] || (k === 'branch' ? 'main' : ''); });
    form.elements.cleanup.checked = !!S.cfg.cleanup;
    const m = $('#settingsMsg');
    m.textContent = msg; m.className = 'note';
    if (!dlg.open) dlg.showModal();
  }
  const readForm = () => ({
    owner: form.elements.owner.value.trim(),
    repo: form.elements.repo.value.trim(),
    branch: form.elements.branch.value.trim() || 'main',
    siteUrl: form.elements.siteUrl.value.trim(),
    token: form.elements.token.value.trim(),
    cleanup: form.elements.cleanup.checked
  });

  $('#btnTest').addEventListener('click', async () => {
    const c = readForm(), m = $('#settingsMsg');
    m.className = 'note'; m.textContent = 'Menguji...';
    try {
      const r = await new ED.GitHub(c).checkAccess();
      const ok = r.canPush;
      m.className = 'note ' + (ok ? 'ok' : 'err');
      m.textContent = ok ? `Berhasil: ${r.fullName} dapat ditulis.` : `Repo ${r.fullName} terbaca, tetapi token tidak punya izin tulis (butuh Contents: Read and write).`;
    } catch (e) { m.className = 'note err'; m.textContent = e.message; }
  });
  $('#btnCancelSettings').addEventListener('click', () => dlg.close());
  form.addEventListener('submit', () => {
    S.cfg = readForm();
    lsSet('ed.cfg', JSON.stringify(S.cfg));
    loadData();
  });

  $('#btnSettings').addEventListener('click', () => openSettings());
  $('#btnSave').addEventListener('click', save);
  $('#btnReload').addEventListener('click', () => {
    if (S.dirty && !confirm('Perubahan yang belum disimpan akan hilang. Lanjutkan?')) return;
    loadData();
  });
  $('#btnPreview').addEventListener('click', () => { $('#previewPane').classList.add('open'); pushPreview(); setTimeout(scrollPreview, 80); });
  $('#btnClosePreview').addEventListener('click', () => $('#previewPane').classList.remove('open'));
  window.addEventListener('beforeunload', (e) => { if (S.dirty) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); } });

  /* ---------- mulai ---------- */
  renderTabs();
  renderPanel();
  if (S.cfg.owner && S.cfg.repo) loadData();
  else openSettings('Selamat datang. Isi repo undangan Anda untuk mulai.');
})();
