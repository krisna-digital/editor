/* Skema form editor: setiap tab = bagian undangan.
 * path menunjuk ke kunci di data.json (notasi titik, indeks array didukung). */
window.ED = window.ED || {};

ED.FONTS_HEAD = ['Cinzel', 'Playfair Display', 'Cormorant Garamond'];
ED.FONTS_SCRIPT = ['Great Vibes', 'Allura', 'Parisienne'];
ED.FONTS_BODY = ['Cormorant Garamond', 'Playfair Display'];

/* Font lokal dari folder assets/font/<tema>/. Nilai = nama font (disimpan ke theme.scriptFont),
 * path = berkas font yang juga diunggah ke repo undangan saat simpan, agar desain dapat memakainya. */
ED.FONT_FILES = {
  'Ananda': 'assets/font/ananda_2/Ananda Personal Use.ttf',
  'Ananda Black': 'assets/font/ananda_2/Ananda Black Personal Use.ttf',
  'Australian Mirages': 'assets/font/australian_mirages/Australian Mirages.ttf',
  'Australian Mirages Bold': 'assets/font/australian_mirages/Australian Mirages Bold.ttf',
  'Royal Wedding': 'assets/font/royal_wedding/RoyalWedding-Regular.ttf',
  'Sephora & Hayden': 'assets/font/sephora_hayden/Sephora & Hayden.ttf',
};

function scriptFontOptions() {
  return ED.FONTS_SCRIPT.concat(Object.keys(ED.FONT_FILES).map((n) => [n, n + ' (font lokal)']));
}

const person = (key) => [
  { path: `${key}.photo`, viewPath: `${key}.photoView`, label: 'Foto', type: 'image', slug: key, maxSize: 1200, hint: 'Atur zoom dan posisi foto agar komposisi sesuai.' },
  { path: `${key}.name`, label: 'Nama lengkap', type: 'text' },
  { path: `${key}.childOf`, label: 'Keterangan anak ke-', type: 'text', hint: 'Contoh: Putra pertama dari pasangan' },
  { path: `${key}.father`, label: 'Nama ayah', type: 'text' },
  { path: `${key}.mother`, label: 'Nama ibu', type: 'text' },
  { path: `${key}.address`, label: 'Alamat', type: 'textarea', rows: 2 }
];

ED.TABS = [
  {
    id: 'umum', label: 'Umum & Tema', target: 'sec-cover', fields: [
      { type: 'heading', label: 'Informasi halaman' },
      { path: 'meta.title', label: 'Judul halaman', type: 'text' },
      { path: 'meta.description', label: 'Deskripsi singkat', type: 'textarea', rows: 3 },
      { type: 'heading', label: 'Lagu latar' },
      { path: 'music.src', label: 'File lagu (mp3/m4a/ogg)', type: 'audio', hint: 'Disarankan di bawah 8 MB agar cepat dibuka.' },
      { path: 'music.title', label: 'Judul lagu (opsional, hanya catatan)', type: 'text' },
      { type: 'heading', label: 'Warna & huruf' },
      { path: 'theme.primary', label: 'Warna utama (bagian gelap)', type: 'color' },
      { path: 'theme.accent', label: 'Warna aksen (emas)', type: 'color' },
      { path: 'theme.bg', label: 'Warna latar', type: 'color' },
      { path: 'theme.text', label: 'Warna teks', type: 'color' },
      { path: 'theme.headingFont', label: 'Huruf judul', type: 'select', options: ED.FONTS_HEAD },
      { path: 'theme.scriptFont', label: 'Huruf nama mempelai', type: 'select', options: scriptFontOptions() },
      { path: 'theme.bodyFont', label: 'Huruf isi', type: 'select', options: ED.FONTS_BODY },
      { path: 'theme.ornament', viewPath: 'theme.ornamentView', label: 'Ornament hiasan (PNG/SVG)', type: 'image', slug: 'ornament', maxSize: 1600, hint: 'Ganti hiasan dekorasi desain undangan. Format PNG atau SVG.' }
    ]
  },
  {
    id: 'sampul', label: 'Sampul', target: 'sec-cover', showCover: true, fields: [
      { path: 'cover.image', viewPath: 'cover.imageView', label: 'Foto latar sampul', type: 'image', slug: 'cover', maxSize: 1600, hint: 'Disarankan foto potret (vertikal). Atur zoom dan posisi foto di bawah.' },
      { path: 'cover.eyebrow', label: 'Teks atas', type: 'text' },
      { path: 'cover.title', label: 'Nama mempelai (judul)', type: 'text' },
      { path: 'cover.dateText', label: 'Tanggal (teks)', type: 'text' },
      { path: 'cover.guestLabel', label: 'Teks sebelum nama tamu', type: 'text' },
      { path: 'cover.defaultGuest', label: 'Nama tamu bila link tanpa ?untuk=', type: 'text' },
      { path: 'cover.buttonText', label: 'Teks tombol', type: 'text' }
    ]
  },
  {
    id: 'pembukaan', label: 'Pembukaan', target: 'sec-opening', fields: [
      { path: 'opening.greeting', label: 'Salam pembuka', type: 'text' },
      { path: 'opening.text', label: 'Kata pembuka', type: 'textarea', rows: 6 }
    ]
  },
  {
    id: 'mempelai', label: 'Mempelai', target: 'sec-couple', fields: [
      { type: 'heading', label: 'Mempelai pria' }, ...person('groom'),
      { type: 'heading', label: 'Mempelai wanita' }, ...person('bride')
    ]
  },
  {
    id: 'ayat', label: 'Ayat / Doa', target: 'sec-verse', fields: [
      { path: 'verse.text', label: 'Ayat atau doa', type: 'textarea', rows: 8, hint: 'Kosongkan untuk menyembunyikan bagian ini.' }
    ]
  },
  {
    id: 'acara', label: 'Acara', target: 'sec-events', fields: [
      {
        path: 'events', type: 'list', label: 'Daftar acara', itemLabel: 'Acara', addLabel: '+ Tambah acara',
        newItem: { title: '', day: '', dateText: '', timeText: '', place: '', address: '', mapUrl: '', nama: '' },
        fields: [
          { key: 'title', label: 'Judul acara', type: 'text' },
          { key: 'nama', label: 'Nama (contoh: siapa yang mepandes)', type: 'text', hint: 'Diisi untuk acara tambahan di luar nikah, misal nama yang mepandes.' },
          { key: 'day', label: 'Hari', type: 'text' },
          { key: 'dateText', label: 'Tanggal (teks)', type: 'text', hint: 'Kosongkan bila acara ini digabung dengan jadwal nikah.' },
          { key: 'timeText', label: 'Waktu', type: 'text', hint: 'Kosongkan bila acara ini digabung dengan jadwal nikah.' },
          { key: 'place', label: 'Nama tempat', type: 'text' },
          { key: 'address', label: 'Alamat', type: 'textarea', rows: 2, hint: 'Kosongkan bila sama dengan alamat acara nikah.' },
          { key: 'mapUrl', label: 'Link Google Maps', type: 'url' }
        ]
      },
      { type: 'heading', label: 'Penutup acara' },
      { path: 'closing.text', label: 'Kalimat penutup', type: 'textarea', rows: 3 },
      { path: 'closing.thanks', label: 'Ucapan terima kasih', type: 'textarea', rows: 2 },
      { path: 'closing.salam', label: 'Salam penutup', type: 'text' },
      { path: 'closing.familyIntro', label: 'Teks sebelum nama keluarga', type: 'text' },
      { path: 'closing.familyNames', label: 'Nama keluarga (satu baris per teks)', type: 'textarea', rows: 3 }
    ]
  },
  {
    id: 'countdown', label: 'Hitung Mundur', target: 'sec-countdown', fields: [
      { path: 'countdown.title', label: 'Judul', type: 'text' },
      { path: 'countdown.datetime', label: 'Tanggal & jam acara', type: 'datetime' },
      { path: 'countdown.tz', label: 'Zona waktu', type: 'select', options: [['+08:00', 'WITA (+08:00)'], ['+07:00', 'WIB (+07:00)'], ['+09:00', 'WIT (+09:00)']] }
    ]
  },
  {
    id: 'galeri', label: 'Galeri', target: 'sec-gallery', fields: [
      { path: 'gallery.title', label: 'Judul galeri', type: 'text' },
      { path: 'gallery.photos', label: 'Foto galeri', type: 'imagelist', slug: 'galeri', maxSize: 1600 }
    ]
  },
  {
    id: 'cerita', label: 'Cerita', target: 'sec-story', fields: [
      { path: 'story.title', label: 'Judul', type: 'text' },
      { path: 'story.videoUrl', label: 'Link video (YouTube atau .mp4)', type: 'url', hint: 'Kosongkan bila tidak ada video.' },
      { path: 'story.intro', label: 'Pengantar (opsional)', type: 'textarea', rows: 3 },
      {
        path: 'story.items', type: 'list', label: 'Linimasa cerita', itemLabel: 'Kisah', addLabel: '+ Tambah kisah',
        newItem: { date: '', title: '', text: '' },
        fields: [
          { key: 'date', label: 'Waktu', type: 'text' },
          { key: 'title', label: 'Judul', type: 'text' },
          { key: 'text', label: 'Cerita', type: 'textarea', rows: 3 }
        ]
      }
    ]
  },
  {
    id: 'ucapan', label: 'Ucapan & RSVP', target: 'sec-rsvp', fields: [
      { path: 'rsvp.enabled', label: 'Tampilkan formulir ucapan', type: 'checkbox' },
      { path: 'rsvp.title', label: 'Judul', type: 'text' },
      { path: 'rsvp.mode', label: 'Kirim ucapan lewat', type: 'select', options: [['whatsapp', 'WhatsApp (tanpa server)'], ['endpoint', 'Google Sheets / endpoint sendiri']] },
      { path: 'rsvp.whatsapp', label: 'Nomor WhatsApp penerima', type: 'text', hint: 'Contoh: 081234567890 (dipakai bila mode WhatsApp).' },
      { path: 'rsvp.endpoint', label: 'URL endpoint (POST)', type: 'url', hint: 'URL Web App Google Apps Script. Lihat panduan di README editor.' },
      { path: 'rsvp.listUrl', label: 'URL daftar ucapan (GET, opsional)', type: 'url', hint: 'Biasanya URL Web App yang sama.' }
    ]
  },
  {
    id: 'hadiah', label: 'Hadiah', target: 'sec-gift', fields: [
      { path: 'gift.enabled', label: 'Tampilkan bagian hadiah', type: 'checkbox' },
      { path: 'gift.title', label: 'Judul', type: 'text' },
      { path: 'gift.text', label: 'Pengantar', type: 'textarea', rows: 3 },
      {
        path: 'gift.accounts', type: 'list', label: 'Rekening', itemLabel: 'Rekening', addLabel: '+ Tambah rekening',
        newItem: { bank: '', number: '', name: '' },
        fields: [
          { key: 'bank', label: 'Bank / dompet digital', type: 'text' },
          { key: 'number', label: 'Nomor rekening', type: 'text' },
          { key: 'name', label: 'Atas nama', type: 'text' }
        ]
      }
    ]
  },
  {
    id: 'penutup', label: 'Penutup', target: 'sec-footer', fields: [
      { path: 'footer.title', label: 'Judul', type: 'text' },
      { path: 'footer.text', label: 'Kalimat penutup', type: 'textarea', rows: 3 },
      {
        path: 'footer.socials', type: 'list', label: 'Tautan sosial', itemLabel: 'Tautan', addLabel: '+ Tambah tautan',
        newItem: { label: '', url: '' },
        fields: [
          { key: 'label', label: 'Nama (Instagram, WhatsApp, ...)', type: 'text' },
          { key: 'url', label: 'URL', type: 'url' }
        ]
      },
      { path: 'footer.credit', label: 'Kredit kecil (opsional)', type: 'text' }
    ]
  },
  {
    id: 'warna-section', label: 'Warna Section', target: 'sec-opening', fields: [
      { type: 'heading', label: 'Warna latar setiap bagian undangan' },
      { path: 'sectionColors.sec-cover', label: 'Sampul', type: 'color' },
      { path: 'sectionColors.sec-opening', label: 'Pembukaan', type: 'color' },
      { path: 'sectionColors.sec-couple', label: 'Mempelai', type: 'color' },
      { path: 'sectionColors.sec-verse', label: 'Ayat / Doa', type: 'color' },
      { path: 'sectionColors.sec-events', label: 'Acara', type: 'color' },
      { path: 'sectionColors.sec-countdown', label: 'Hitung Mundur', type: 'color' },
      { path: 'sectionColors.sec-gallery', label: 'Galeri', type: 'color' },
      { path: 'sectionColors.sec-story', label: 'Cerita', type: 'color' },
      { path: 'sectionColors.sec-rsvp', label: 'Ucapan & RSVP', type: 'color' },
      { path: 'sectionColors.sec-gift', label: 'Hadiah', type: 'color' },
      { path: 'sectionColors.sec-footer', label: 'Penutup', type: 'color' },
      { type: 'heading', label: 'Catatan' },
      { type: 'heading', label: 'Warna kosong = gunakan warna bawaan tema.' }
    ]
  },
  { id: 'tamu', label: 'Link Tamu', special: 'guests', target: 'sec-cover', showCover: true }
];

ED.APPS_SCRIPT = `// Google Apps Script - tempel di script yang terhubung ke Google Sheets Anda.
// Deploy > New deployment > Web app > Execute as: Me, Who has access: Anyone.
const SHEET = 'Ucapan';

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET) || ss.insertSheet(SHEET);
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  sheet_().appendRow([new Date(), d.name, d.attendance, d.message]);
  return ContentService.createTextOutput('ok');
}

function doGet() {
  const rows = sheet_().getDataRange().getValues().slice(-50).reverse()
    .map(r => ({ date: r[0], name: r[1], attendance: r[2], message: r[3] }));
  return ContentService.createTextOutput(JSON.stringify(rows))
    .setMimeType(ContentService.MimeType.JSON);
}`;
