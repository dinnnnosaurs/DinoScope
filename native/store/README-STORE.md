# DinoScope untuk Microsoft Store

Dinosaurus Boleh Punah, Rencanamu Jangan.

Berkas MSIX yang dibuat dari sumber ini merupakan bahan pengajuan ke Partner Center. Sebelum Store menyetujui dan menandatangani paket, berkas tersebut **belum menjadi pemasang publik yang dipercaya Windows**. Paket bertanda `preflight` memakai identitas uji dan tidak boleh diajukan sebagai identitas penerbit.

Aplikasi menyediakan tugas, jadwal mingguan, kumpulan catatan dengan PDF/PPT/PPTX, keuangan, tagihan, belanja, timer yang dapat diatur, dan Dynamic Island yang melayang. Gunakan Ctrl + Alt + Space atau ikon tray. Aplikasi tidak berjalan otomatis saat Windows dinyalakan dan tidak meminta administrator. Paket memakai `runFullTrust` untuk menjalankan aplikasi WinForms pada izin pengguna biasa, bukan sebagai administrator.

Data disimpan secara lokal dalam profil WebView2. Profil versi Store dapat terpisah dari versi ZIP dan browser; pindahkan data melalui **Pengaturan & cadangan → Ekspor/Impor data** dengan format `.dinoscope`. Cadangkan data sebelum menghapus aplikasi Store; penghapusan dapat menghapus data milik paket. Batas berkas 100 MB dan total ruang kerja 1 GB mengikuti ruang yang tersedia.

Antarmuka disertakan di dalam paket dan dapat bekerja tanpa internet setelah dependensi tersedia. Aplikasi memerlukan Microsoft Edge WebView2 Runtime; Windows 11 menyertakannya, sementara perangkat lain perlu memastikannya tersedia. Pemeriksaan paket otomatis belum menggantikan pengujian pemasangan dan antarmuka versi Store pada Windows.

Sumber: https://github.com/dinnnnosaurs/DinoScope
Panduan pengajuan: https://github.com/dinnnnosaurs/DinoScope/blob/main/native/SIGNING.md
