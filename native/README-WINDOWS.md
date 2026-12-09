# DinoScope Island untuk Windows

Widget Dynamic Island yang melayang di atas jendela lain, dengan jam mini, kontrol musik/lirik, tugas, jadwal mingguan, fokus, keuangan, tagihan, belanja, dan catatan.

## Versi 1.6 — pil kecil dan jam mini

Pil normal berukuran 248 × 40 dan jam mini 78 × 26 pada skala 100% serta DPI 96. Ukuran mengikuti DPI layar; pilihan 70%, 85%, 100%, dan 115% tersedia melalui ikon roda gigi atau menu tray **Pengaturan widget**. Setelah 12 detik tidak digunakan, widget menjadi jam mini yang tetap menampilkan `HH:mm`. Jeda dapat diatur 5–300 detik. Arahkan penunjuk atau gunakan Ctrl + Alt + Space untuk membukanya. Sematan panel dan suntingan/dialog aktif menahan penutupan otomatis.

Pil dan jam mini digambar secara native tanpa WebView2. Panel lengkap baru memuat WebView2 saat dibuka; kontrol panel dibuang saat diringkas. Ruang kerja penuh dimuat sesuai kebutuhan, ditangguhkan saat diminimalkan, dan dilepas saat ditutup. Pembacaan media memakai peristiwa Windows, bukan permintaan jaringan berulang. Jam native diperbarui pada pergantian menit, dan animasi berhenti sesudah perubahan ukuran.

Pemakaian RAM/CPU bergantung perangkat, sesi media, dan panel yang dibuka. Hasil sampel idle pada mesin CI tersedia sebagai `IDLE-PERFORMANCE.json` di artefak build; pengukuran itu tidak menjamin angka yang sama di perangkat lain atau saat dashboard aktif.

## Musik dan lirik

1. Putar musik di Spotify, browser, atau pemutar lain yang menerbitkan sesi **System Media Transport Controls** Windows.
2. Buka tab **Musik**. Gunakan pemutar otomatis atau pilih sesi yang tersedia, lalu kontrol sebelumnya, play/pause, dan berikutnya. Kontrol yang tidak disediakan pemutar akan dinonaktifkan. Integrasi ini berlaku pada komputer Windows yang menjalankan pemutar, bukan perangkat Spotify Connect jarak jauh.
3. Pilih **Aktifkan lirik online** untuk memakai LRCLIB. Secara awal fitur ini mati; metadata judul/artis/album/durasi dikirim hanya ketika panel musik dibuka. Tidak memerlukan kata sandi Spotify, token akun, atau perekaman audio. Lihat [kebijakan privasi](https://dinnnnosaurs.github.io/DinoScope/privacy.html).
4. Bila lirik bertanda waktu tersedia, baris aktif mengikuti posisi, jeda, dan perpindahan posisi lagu. Lirik tanpa waktu ditampilkan sebagai teks biasa. Ketersediaan dan kecocokan versi lagu bergantung LRCLIB; tidak semua lagu menyediakan lirik sinkron.
5. Gunakan **Impor LRC** untuk berkas `.lrc` milikmu. Mendukung beberapa waktu per baris, pecahan detik, dan tag offset. Impor berlaku untuk lagu saat ini; cache sementara hingga aplikasi ditutup. Tombol −0,5/+0,5 detik menggeser tampilan, dengan batas 30 detik ke kedua arah.

Data media dan lirik tidak dipolling melalui Spotify Web API. Aplikasi web biasa menyediakan pratinjau; browser tidak dapat mengendalikan sesi musik aplikasi Windows lain melalui fitur ini. Pengaturan widget disimpan pada `%LOCALAPPDATA%\DinoScope\island-settings.json`, terpisah dari data catatan.

## Membuka

1. Ekstrak **seluruh** isi ZIP ke folder pilihanmu.
2. Buka `DinoScopeIsland.exe` di dalam folder hasil ekstraksi. Pertahankan folder `assets` di samping EXE.
3. Arahkan penunjuk ke pil di bagian atas layar untuk membuka panel, atau klik namanya.
4. Gunakan **Ctrl + Alt + Space** untuk membuka/meringkas panel. Jika pintasan sedang dipakai aplikasi lain, gunakan ikon tray atau penunjuk.
5. Ikon semat mempertahankan panel terbuka. Ikon geser memindahkan widget. Ikon ruang kerja membuka dashboard lengkap.
6. Klik kanan ikon DinoScope di tray Windows untuk menampilkan widget, mengatur selalu di atas, mengembalikan posisi, atau keluar.

Aplikasi berjalan sebagai pengguna biasa dan tidak menambahkan proses mulai otomatis saat masuk Windows. Aplikasi membutuhkan Microsoft Edge WebView2 Runtime. Jika runtime belum tersedia, aplikasi menawarkan tautan ke halaman resmi Microsoft; tidak mengunduh atau memasangnya otomatis.

## Data

Data aplikasi Windows tersimpan dalam profil lokal `%LOCALAPPDATA%\DinoScope\WebViewProfile`. Widget dan dashboard Windows berbagi data yang sama. Profil Windows ini terpisah dari browser biasa. Untuk membawa data dari web, ekspor cadangan `.dinoscope` dari web lalu impor melalui **Pengaturan & cadangan** pada dashboard Windows. Cadangan JSON lama tetap dapat diimpor.

Semua berkas antarmuka disertakan dalam `assets`; aplikasi dapat digunakan tanpa internet. Pembaruan aplikasi Windows dilakukan dengan mengganti paket aplikasi dari rilis resmi DinoScope, tanpa menghapus profil data. Ekspor cadangan secara berkala.

## Pemeriksaan paket

`SHA256SUMS.txt` memuat sidik jari SHA-256 berkas dalam paket. `BUILD.txt` mencatat commit sumber. Nilai SHA-256 untuk ZIP tersedia pada berkas `.sha256` di rilis yang sama. Nilai ini membantu memeriksa integritas unduhan, bukan sertifikasi antivirus.

Paket ini belum memiliki tanda tangan digital penerbit. Windows mungkin menampilkan peringatan aplikasi yang belum dikenal. Jangan menonaktifkan perlindungan Windows. Tidak ada klaim jaminan 100% bebas virus atau kerentanan; sumber terbuka dan hasil build tersedia untuk diperiksa.

Jalur gratis melalui paket MSIX di Microsoft Store dijelaskan dalam [panduan penerbit](https://github.com/dinnnnosaurs/DinoScope/blob/main/native/SIGNING.md). Jalur itu masih memerlukan verifikasi akun penerbit dan pemeriksaan Store. Penyiapan MSIX tidak mengubah status tanda tangan paket ZIP ini.

## Perlindungan aplikasi

- Kode antarmuka dimuat dari berkas lokal melalui asal tetap `https://dinoscope.example`; permintaan sumber eksternal dan navigasi keluar ditolak.
- Pesan web ke Windows hanya mengizinkan perubahan ukuran panel, geser, sembunyikan, tampilkan, dan pembukaan bagian dashboard yang dikenali.
- Tidak ada perintah shell dari halaman, pembacaan layar, pemantauan papan klip, kamera, mikrofon, atau telemetri aplikasi. Akses media Windows menggunakan perintah yang dibatasi, dan pencarian lirik eksternal harus diaktifkan pengguna.
- Ekspor data menggunakan dialog simpan yang dipilih pengguna.
- Komponen WebView2 berasal dari paket Microsoft dengan versi tetap; paket .NET dibangun dengan audit kerentanan yang menggagalkan build jika advisori dependensi ditemukan.

## Membangun dari sumber

Gunakan .NET SDK 10 dan Node.js 22 atau versi yang kompatibel, lalu jalankan dari akar repositori:

```text
npm test
npm run check
npm run export
dotnet publish native/DinoScopeIsland.csproj -c Release -r win-x64 --self-contained true -o artifacts/DinoScope-Windows
```

Salin isi `dist` ke `artifacts/DinoScope-Windows/assets`. Alur kerja Windows melakukan langkah ini, menguji kebijakan pesan/navigasi, serta membuat ZIP dan hash secara otomatis.

## Kumpulan catatan dan timer

DinoScope memakai tagline **Dinosaurus Boleh Punah, Rencanamu Jangan** dan logo dinosaurus. Pada Catatan, satu judul bebas menampung beberapa catatan teks serta PDF/PPT/PPTX. Contoh judul: Catatan pribadi, Rencana proyek, atau nama mata kuliah. Berkas tersimpan lokal dalam profil aplikasi dan ikut Ekspor data. Tombol Unduh membuka dialog simpan; buka hasilnya melalui pembaca PDF atau PowerPoint. Ukuran setiap berkas maksimal 100 MB dan total ruang kerja 1 GB, mengikuti ruang tersedia pada perangkat. Ekspor data memakai format .dinoscope; cadangan JSON lama tetap dapat diimpor. Atur durasi timer pada dashboard atau Dynamic Island untuk memilih 1–180 menit per mode.
