# DinoScope

Web publik: https://dinnnnosaurs.github.io/DinoScope/
Repositori sumber: https://github.com/dinnnnosaurs/DinoScope

Dashboard pribadi berbahasa Indonesia untuk mengelola tugas, jadwal, catatan, dan keuangan. Aplikasi statis tanpa dependensi atau layanan basis data eksternal.

## Dynamic Island di Windows

Versi Windows terpisah pada `native/` menyediakan widget yang benar-benar melayang di atas jendela lain, bentuk pil yang membuka saat disorot, ikon tray, pintasan Ctrl+Alt+Space, dan dashboard lengkap. Baca [panduan Windows](native/README-WINDOWS.md) untuk pemasangan, pemindahan data dari web, dan batas pemeriksaan keamanan. Sumber web serta widget menggunakan data dan logika tugas yang sama; profil Windows terpisah dari profil browser.

Pratinjau panel dapat dibuka pada `island.html`. Pratinjau web berada di dalam jendela browser; kemampuan melayang lintas aplikasi disediakan oleh versi Windows.

Versi 1.6 memakai pil native 248 × 40 dan jam mini 78 × 26 pada 100%, dengan penyusutan otomatis setelah tidak digunakan. Panel/ruang kerja lengkap baru memuat WebView2 saat dibuka. Tab Musik mengendalikan sesi media Windows yang mendukungnya dan menampilkan lirik sinkron LRCLIB atau LRC lokal. Lirik online awalnya mati; saat diaktifkan, hanya metadata lagu yang dikirim ke LRCLIB ketika panel musik terbuka. Ukuran, jeda jam mini, kontrol media, lirik, dan offset dapat diatur. Lihat panduan Windows untuk batas dukungan pemutar serta cara membaca laporan RAM/CPU idle CI.

## Pasang sebagai aplikasi desktop

Versi 1.1 dapat dipasang sebagai Progressive Web App (PWA) melalui Chrome atau Microsoft Edge pada komputer. Aplikasi mendapat ikon dan jendela sendiri; mesin browser tetap menjadi bagian dari aplikasinya. Tidak ada pemasang EXE atau kode native tambahan.

1. Buka https://dinnnnosaurs.github.io/DinoScope/ melalui HTTPS.
2. Tekan **Pasang aplikasi** pada Beranda atau bagian bawah navigasi.
3. Tunggu status **Siap dipakai tanpa internet**.
4. Tekan **Pasang sekarang**, lalu konfirmasikan pemasangan browser. Jika tombol belum tersedia, gunakan ikon pemasangan di bilah alamat browser.
5. Buka aplikasi melalui ikon atau menu Start. Simpan cadangan berkala dengan Ekspor data.

Pemasangan memakai data browser yang sama: tugas dan catatan yang sudah dibuat tidak dipindahkan ke server. Membuka dengan browser atau profil yang berbeda menggunakan tempat penyimpanan berbeda.

Seluruh aset yang dibutuhkan untuk menjalankan ketujuh alat disimpan oleh service worker. Setelah status offline siap, aplikasi dapat dibuka ulang tanpa koneksi. Saat pembaruan siap, pengguna diminta menyimpan suntingan sebelum memuat versi baru. Pembaruan tidak menghapus isi `localStorage`.

## Perlindungan yang diterapkan

- HTTPS untuk distribusi dari GitHub Pages; pemasangan tetap memakai lingkungan terbatas milik browser.
- Kebijakan konten membatasi skrip, pekerja latar, manifest, dan koneksi ke asal aplikasi sendiri; objek, formulir keluar, bingkai, dan penggantian URL dasar diblokir.
- Tanpa pustaka runtime pihak ketiga, analitik, izin administrator, akses shell, kamera, mikrofon, atau akses menyeluruh ke berkas komputer.
- Cache dibatasi ke daftar aset aplikasi; data pribadi dan halaman jadwal seminar tidak dimasukkan. Pembersihan cache hanya menyentuh cache milik DinoScope.
- Cadangan divalidasi sebelum diimpor dan teks pengguna ditampilkan sebagai teks, termasuk pada pratinjau catatan.

Pemeriksaan kode dan pengujian ini bukan sertifikasi antivirus atau jaminan mutlak bebas kerentanan. Keamanan juga bergantung pada browser, sistem operasi, serta pengamanan akun GitHub pemilik sumber. Tetap gunakan pembaruan resmi browser dan sistem operasi.

## Fitur

- **Tugas & proyek:** papan Kanban dengan geser kartu, daftar, kalender, pencarian, filter, prioritas, penanggung jawab, dan subtugas.
- **Jadwal mingguan:** jadwal mingguan, waktu, ruang, dosen, serta peringatan ketika jadwal beririsan.
- **Catatan:** penyunting teks dan pratinjau judul, daftar, ceklis, serta teks tebal.
- **Keuangan:** pemasukan dan pengeluaran, kategori, filter bulan, anggaran bulanan, serta arus kas bersih.
- **Tagihan:** tagihan berulang, penyesuaian akhir bulan, status lunas per periode, dan pencatatan pembayaran ke pengeluaran.
- **Daftar belanja:** jumlah, estimasi total, serta ceklis barang yang sudah dibeli.
- **Timer fokus:** fokus 25 menit, jeda 5/15 menit, lanjut setelah muat ulang, serta riwayat sesi.

## Data pribadi

Data disimpan di `localStorage` browser dengan nama `kampus-kos:workspace:v1`. GitHub hanya menyajikan kode aplikasi. Data yang dimasukkan tidak diunggah ke repositori. Tidak ada akun, sinkronisasi antarperangkat, kolaborasi langsung, atau pemberitahuan latar belakang.

Gunakan **Pengaturan & cadangan → Ekspor data** secara berkala. Impor mengganti seluruh ruang kerja setelah konfirmasi dan mengunduh salinan data saat ini. Cadangan divalidasi sebelum perubahan dilakukan. Hapus contoh akan mempertahankan data yang sudah dibuat atau diubah sendiri.

Arus kas menghitung pemasukan dikurangi pengeluaran pada bulan terpilih, tanpa membawa saldo bulan sebelumnya. Pembayaran tagihan dicatat pada tanggal pembayaran sebenarnya, dengan periode tagihan tersimpan terpisah. Menghapus transaksi pembayaran membuka kembali status tagihan. Ceklis belanja tidak otomatis membuat pengeluaran.

## Menjalankan

Pada Settings → Pages, pilih **Deploy from a branch**, cabang **main**, dan folder **/(root)**. Seluruh aset memakai alamat relatif dan ruang kerja disajikan pada akar situs DinoScope. `npm run export` juga dapat menghasilkan paket statis dalam `dist/`.

Untuk pengembangan lokal, sajikan direktori ini dengan server HTTP statis. Membuka langsung melalui `file://` tidak disarankan karena modul JavaScript dan kebijakan penyimpanan browser.

## Pemeriksaan

```sh
npm test
npm run check
npm run export
```

Tidak ada dependensi runtime atau tahap kompilasi. Setelah mengubah aset aplikasi, jalankan `npm run build:offline` untuk memperbarui sidik jari cache `sw.js`; `npm run check` menolak paket offline yang tidak cocok dengan sumbernya. Ikon dapat dibuat ulang menggunakan `python scripts/generate-icons.py` (memerlukan Pillow hanya pada lingkungan pengembangan).

Berkas runtime: `index.html`, `styles.css`, `app.js`, `desktop.js`, `model.js`, `sw.js`, `manifest.webmanifest`, `icon.svg`, dan direktori `icons/`.

## Pintasan

| Tombol | Fungsi |
| --- | --- |
| N | Buat tugas |
| / | Cari |
| Ctrl/⌘ K | Buka pencarian |
| Esc | Tutup dialog |

Antarmuka dapat digunakan melalui sentuhan atau papan ketik. Alternatif geser kartu tersedia pada pemilih status di detail tugas dan tampilan daftar. Tidak memakai gambar, fon, analitik, atau skrip dari layanan pihak ketiga.

## Progres bulanan dan warna pastel

Halaman tugas menampilkan persentase tugas selesai menurut bulan tenggat. Pilih bulan atau buka ringkasan 12 bulan; filter proyek juga berlaku pada ringkasan. Tugas tanpa tenggat tidak masuk persentase. Filter status, prioritas, dan pencarian hanya mengubah daftar tugas, sehingga pembagi persentase tetap konsisten. Jadwal mingguan memakai tujuh warna pastel berbeda untuk Senin sampai Minggu.

## DinoScope 1.4 — identitas, timer, dan catatan

Tagline resmi: **Dinosaurus Boleh Punah, Rencanamu Jangan**. Logo pengguna digunakan untuk navigasi, favicon, ikon pemasangan, dan paket Windows.

Timer menempatkan angka di tengah lingkaran. **Atur durasi** mengubah fokus, istirahat singkat, dan istirahat panjang masing-masing 1–180 menit; pilihan disimpan pada perangkat dan ikut cadangan. Mengubah durasi mode aktif mengulang sesi dalam keadaan jeda.

Pada **Catatan**, buat kumpulan dengan judul bebas, misalnya Catatan pribadi, Rencana proyek, atau nama mata kuliah. Setiap kumpulan dapat menampung hingga 200 catatan teks terpisah dan 100 berkas PDF/PPT/PPTX. Batas berkas 100 MB, dengan total 1 GB per ruang kerja, mengikuti kuota browser. Berkas disimpan dalam IndexedDB pada perangkat, tanpa diunggah ke GitHub, dan dapat diunduh untuk dibuka. Ini tidak menyediakan sinkronisasi antarperangkat atau pembaca PowerPoint di dalam web.

Pembaruan data versi 1 ke 2 otomatis mengubah isi catatan lama menjadi Catatan awal di bawah judul yang sama. Ekspor .dinoscope menyertakan seluruh berkas dan durasi timer dengan penyimpanan biner agar berkas besar tidak diubah ke base64. Berkas diproses satu per satu saat impor; cadangan JSON lama versi 1/2 tetap diterima hingga 150 MB. Arsip .dinoscope mendukung keseluruhan kapasitas ruang kerja 1 GB, ditambah metadata. Pemulihan memeriksa metadata, ukuran, format, dan seluruh isi berkas sebelum mengganti ruang kerja; salinan data saat ini diunduh terlebih dahulu. ID berkas baru dibuat saat pemulihan agar berkas lama tidak ditimpa sebelum penyimpanan berhasil.
