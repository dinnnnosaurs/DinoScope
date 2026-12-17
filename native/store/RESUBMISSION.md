# DinoScope 1.6.1.0 — pengajuan ulang Microsoft Store

Perbaikan untuk laporan kebijakan **10.6.3 Capabilities**: `globalMediaControl` sekarang memakai namespace kemampuan umum `http://schemas.microsoft.com/appx/manifest/uap/windows10/7` melalui `<uap7:Capability Name="globalMediaControl" />`. Deklarasi `rescap` untuk kemampuan tersebut telah dihapus. `runFullTrust` tetap dideklarasikan dengan `rescap` karena aplikasi WinForms berjalan sebagai aplikasi desktop pada izin pengguna biasa.

## Berkas yang diunggah

1. Ekstrak arsip pengajuan. Unggah **DinoScope-1.6.1.0-x64-submission-unsigned.msix** pada **Packages** di pengajuan DinoScope yang diperbaiki.
2. Ganti/hapus paket 1.6.0.0 yang ditolak dari pengajuan tersebut. Pastikan daftar paket baru menunjukkan versi **1.6.1.0** dan identitas **dinnnosaurs.DinoScope**.
3. Jika formulir masih menyimpan permintaan kemampuan terbatas `globalMediaControl` dari pengajuan lama, hapus permintaan tersebut. Pertahankan penjelasan `runFullTrust` sebagai aplikasi WinForms dengan widget desktop dan tray.
4. Masukkan catatan di bawah pada **Notes for certification**, simpan, lalu kirim ulang untuk pemeriksaan Microsoft.

Arsip ZIP, berkas SHA-256, `SUBMISSION.json`, dan panduan ini tidak perlu diunggah ke bagian Packages. `unsigned` berarti paket ini adalah bahan pengajuan; Microsoft menandatangani versi Store setelah lolos sertifikasi. Keberhasilan build tidak berarti Microsoft sudah menyetujui pengajuan.

## Notes for certification

Version 1.6.1.0 addresses the certification report for policy 10.6.3. We removed the restricted-capability declaration for globalMediaControl and now declare it as the general-use capability <uap7:Capability Name="globalMediaControl" />, using xmlns:uap7="http://schemas.microsoft.com/appx/manifest/uap/windows10/7". The only remaining restricted capability is runFullTrust, required by our WinForms desktop application for its floating widget, notification-area icon, and global keyboard shortcut. The app runs with normal user privileges and does not install services, drivers, or startup tasks. Windows media controls remain available through Windows.Media.Control; the app does not record audio. Online lyrics are off by default and optional. No account is required to test the app. Ctrl+Alt+Space or the tray icon opens the widget/workspace. The full interface requires Microsoft Edge WebView2 Runtime.

## Verifikasi paket

`SUBMISSION.json` mencatat versi, identitas, commit sumber, namespace kemampuan dari manifest di dalam MSIX, dan SHA-256 paket. Proses build memeriksa identitas serta hash payload, memvalidasi MSIX dengan MakeAppx, dan menolak `globalMediaControl` jika masih berada pada namespace `rescap`.

Rujukan Microsoft: https://learn.microsoft.com/en-us/uwp/schemas/appxpackage/uapmanifestschema/element-uap7-capability
