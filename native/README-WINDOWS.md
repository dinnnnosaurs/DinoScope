# DinoScope Island untuk Windows

Widget Dynamic Island yang melayang di atas jendela lain, dengan tugas, jadwal mingguan, fokus, keuangan, tagihan, belanja, dan catatan.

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
- Tidak ada perintah shell, pembacaan layar, pemantauan papan klip, kamera, mikrofon, atau telemetri aplikasi.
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
