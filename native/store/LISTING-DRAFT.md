# Draf listing Microsoft Store — Bahasa Indonesia

Status: bahan pengajuan; belum diterbitkan di Microsoft Store. Ketersediaan nama dan identitas akhir mengikuti Partner Center.

**Nama:** DinoScope

**Deskripsi singkat:** Atur tugas, jadwal, catatan, dan keuangan dalam satu ruang kerja, dilengkapi timer dan Dynamic Island untuk desktop Windows.

**Deskripsi:**

Dinosaurus Boleh Punah, Rencanamu Jangan.

DinoScope membantu merapikan kegiatan sehari-hari dalam satu aplikasi berbahasa Indonesia. Kelola tugas melalui papan, daftar, dan kalender; pantau progres bulanan; susun jadwal mingguan berwarna pastel; dan kumpulkan catatan serta berkas dalam judul bebas, seperti Catatan pribadi, Rencana proyek, atau nama mata kuliah.

Catat pemasukan dan pengeluaran, pantau tagihan, serta susun daftar belanja. Saat perlu berkonsentrasi, gunakan timer fokus dan istirahat dengan durasi yang dapat diubah. Dynamic Island melayang di desktop agar ringkasan aktivitas mudah dijangkau melalui penunjuk, ikon tray, atau Ctrl + Alt + Space.

Pil ringkas berubah menjadi jam sangat kecil saat tidak digunakan. Atur ukuran, waktu tunggu, serta sematan dari Pengaturan widget. Pil dan jam digambar secara native; panel lengkap dimuat saat dibuka untuk mengurangi penggunaan sumber daya ketika idle.

Kontrol musik dari sesi media Windows yang mendukungnya: lagu sebelumnya, play/pause, dan berikutnya. Lirik bertanda waktu dari LRCLIB mengikuti posisi lagu, bila tersedia. Lirik online opsional dan awalnya dimatikan; saat diaktifkan, metadata lagu dikirim ke LRCLIB hanya ketika panel musik dibuka. Impor LRC lokal tersedia untuk lagu yang belum ditemukan. Tidak memerlukan kata sandi Spotify atau perekaman audio.

Data ruang kerja disimpan secara lokal. Ekspor cadangan .dinoscope untuk memindahkannya antarpenggunaan atau perangkat. Satu berkas dapat berukuran hingga 100 MB, dengan total ruang kerja 1 GB mengikuti ruang perangkat. DinoScope tidak menyediakan sinkronisasi awan atau kolaborasi langsung. PDF/PPT/PPTX dapat diimpor dan diunduh; pembuka dokumen terpisah diperlukan untuk membacanya.

Memerlukan Windows desktop x64 versi 10 build 19041 atau lebih baru dan Microsoft Edge WebView2 Runtime. Tidak meminta administrator dan tidak berjalan otomatis saat Windows dinyalakan. Antarmuka tersedia secara lokal setelah paket dan dependensi terpasang.

**Kategori yang diusulkan:** Productivity.

**Kebijakan privasi:** https://dinnnnosaurs.github.io/DinoScope/privacy.html

**Dukungan:** https://github.com/dinnnnosaurs/DinoScope/issues

**Catatan untuk pemeriksa:** Versi 1.6.1.0 memperbaiki deklarasi kemampuan sesuai laporan 10.6.3. `globalMediaControl` dideklarasikan sebagai kemampuan umum `uap7:Capability`, bukan kemampuan terbatas. `runFullTrust` adalah satu-satunya kemampuan terbatas (`rescap:Capability`) dan diperlukan untuk aplikasi WinForms desktop dengan jendela melayang, tray, dan pintasan global. `globalMediaControl` diperlukan untuk Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager: pengguna mengendalikan sesi pemutar yang sedang berjalan, termasuk play/pause dan pergantian lagu. Aplikasi berjalan pada izin pengguna biasa; tidak memasang layanan, driver, atau startup task, dan tidak merekam audio. Data ruang kerja tidak dikirim ke server penerbit. Lirik online awalnya mati; opt-in mengirim metadata lagu ke LRCLIB. Tidak ada akun/login di dalam aplikasi. WebView2 Runtime hanya dibutuhkan untuk membuka panel/ruang kerja lengkap; jam native tetap bekerja tanpanya.

**Masih perlu sebelum pengajuan:** identitas Partner Center, pengujian pemasangan pada Windows, hasil Windows App Certification Kit, tangkapan layar asli versi Windows, pengisian klasifikasi usia berdasarkan fitur, dan peninjauan deskripsi/kebijakan oleh pemilik. Jangan mengklaim sertifikat pribadi sudah diterbitkan atau paket telah lolos pemeriksaan Store.
