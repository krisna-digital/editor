# Repo Editor Undangan

Panel editor untuk repo undangan. Editor membaca `data.json` dari repo undangan, memungkinkan Anda mengubah teks, foto, dan lagu lewat form, lalu menyimpan semuanya sebagai **satu commit** lewat GitHub REST API (Git Data API: blobs, tree, commit, ref). `index.html` repo undangan tidak pernah disentuh.

## Deploy

1. Buat repo baru, misalnya `editor`, lalu unggah seluruh isi folder ini ke branch `main`.
2. **Settings > Pages**: Deploy from a branch, `main`, `/ (root)`.
3. Buka `https://USERNAME.github.io/editor/`.

## Token GitHub

Buat **fine-grained personal access token** di GitHub > Settings > Developer settings:

- Repository access: **Only select repositories** > repo undangan saja.
- Permissions: **Contents: Read and write**.

Pada kunjungan pertama, isi pengaturan (pemilik repo, nama repo undangan, branch, token), lalu **Simpan & muat**. Token hanya disimpan di `localStorage` browser Anda dan tidak pernah dikirim ke tempat lain selain `api.github.com`. Jangan memakai editor di komputer bersama.

## Cara pakai

- Pilih bagian di panel kiri; pratinjau di kanan ikut berubah saat Anda mengetik.
- Foto otomatis dikecilkan dan dikompres sebelum diunggah. Foto dan lagu masuk ke `assets/uploads/` di repo undangan.
- **Simpan ke GitHub** (atau Ctrl+S) membuat satu commit berisi `data.json` dan semua berkas baru. Tunggu sekitar 1 menit sampai GitHub Pages memperbarui halaman.
- Opsi pembersihan (Pengaturan) menghapus file di `assets/uploads/` yang sudah tidak dipakai agar repo tidak membengkak. File di folder lain tidak pernah dihapus.
- Tab **Link Tamu** membuat link `?untuk=Nama` dan tombol kirim WhatsApp untuk setiap tamu. Daftar tamu hanya tersimpan di browser Anda.

## Ucapan & RSVP

- **Mode WhatsApp**: ucapan dikirim ke nomor yang Anda isi, tanpa server.
- **Mode endpoint**: ucapan masuk ke Google Sheets lewat Google Apps Script. Kode siap pakai ada di tab *Ucapan & RSVP* (bagian Panduan). Salin URL Web App ke kolom endpoint dan daftar ucapan.

## Pratinjau

Pratinjau memuat halaman undangan yang sudah ter-deploy dengan `?preview=1`, lalu mengirim data yang sedang diedit lewat `postMessage`. Jadi repo undangan harus sudah aktif di GitHub Pages. Bila memakai domain sendiri, isi *URL halaman undangan* di Pengaturan.

## Font lokal untuk nama mempelai

Di tab **Umum & Tema** > "Huruf nama mempelai" tersedia juga font lokal dari folder `assets/font/<tema>/` editor (ditandai "(font lokal)"), misal *Ananda*, *Ananda Black*, *Australian Mirages*, *Australian Mirages Bold*, *Royal Wedding*, dan *Sephora & Hayden*. Pilihan disimpan ke `theme.scriptFont` di `data.json`, dan berkas font-nya otomatis diunggah ke `assets/font/<tema>/` di repo undangan saat **Simpan**, agar desain undangan dapat memuatnya lewat `@font-face` (pastikan CSS desain merujuk ke nama font dan path tersebut).

## Ornament hiasan (PNG/SVG)

Di tab **Umum & Tema** > "Ornament hiasan (PNG/SVG)" Anda bisa mengganti hiasan dekorasi desain dengan meng-upload berkas PNG atau SVG. Path disimpan ke `theme.ornament` di `data.json`.

## Acara tambahan di luar nikah (contoh: mepandes)

Di tab **Acara**, tambahkan acara baru (misal "Mepandes") lalu isi **Judul** dan **Nama (contoh: siapa yang mepandes)** saja. Biarkan Tanggal, Waktu, Nama tempat, dan Alamat kosong — alamat digabung dengan alamat acara nikah. Bila judul acara mengandung kata "pandes", kolom Tanggal/Waktu/Nama tempat/Alamat secara otomatis disembunyikan di form.
