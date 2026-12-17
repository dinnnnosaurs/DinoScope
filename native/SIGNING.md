# DinoScope — jalur gratis melalui Microsoft Store

**Status: identitas paket dari Partner Center sudah dikonfigurasi; paket MSIX disiapkan untuk pengajuan.** Pemeriksaan Store dan tanda tangan resmi belum selesai. Rilis ZIP GitHub tetap belum bertanda tangan. Tidak ada sertifikat pribadi yang diterbitkan oleh proses build ini.

## Pendaftaran penerbit

1. Mulai dari https://storedeveloper.microsoft.com/ dan pilih **Get started for free → Individual**. Jalur pendaftaran baru menyediakan akun individu tanpa biaya pendaftaran.
2. Masuk dengan akun Microsoft pribadi. Pemilik menyelesaikan pemeriksaan identitas dan persetujuan akun langsung di Microsoft. Dokumen identitas, swafoto, OTP, dan kredensial tidak perlu dibagikan ke repositori atau chat.
3. Buat aplikasi dan reservasi nama **DinoScope** jika tersedia. Jika nama tidak tersedia, tentukan nama tampilan yang tersedia sebelum pengemasan final.
4. Dari **Product identity**, salin nilai publik **Package/Identity/Name**, **Package/Identity/Publisher**, dan **Package/Properties/PublisherDisplayName**. Gunakan nilai persis dari Partner Center, termasuk Publisher yang biasanya berupa `CN=...`; jangan menebaknya dari nama pribadi.

Rujukan: [pendaftaran individu gratis](https://learn.microsoft.com/en-us/windows/apps/publish/whats-new-individual-developer), [identitas dan kesiapan paket](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).

## Paket yang disiapkan

`native/store/AppxManifest.xml` mendeklarasikan aplikasi WinForms desktop x64. `runFullTrust` memakai `rescap:Capability` untuk widget/tray desktop pada izin pengguna biasa. `globalMediaControl` adalah kemampuan umum memakai `uap7:Capability` untuk membaca serta mengontrol sesi pemutaran Windows; jangan mengajukannya sebagai kemampuan terbatas. Tidak ada permintaan izin administrator, kamera, mikrofon, atau mulai otomatis. EXE dan seluruh aset antarmuka dimasukkan ke MSIX. Jelaskan `runFullTrust` pada bagian kemampuan terbatas dan fungsi media pada catatan pemeriksa.

Versi 1.6.1.0 memperbaiki penolakan kebijakan 10.6.3 dengan memindahkan `globalMediaControl` dari namespace `rescap` ke `uap7`. Namespace `rescap` tetap dipakai hanya untuk `runFullTrust`. [Panduan pengajuan ulang](store/RESUBMISSION.md) menyertakan catatan yang dapat disalin ke Partner Center. Rujukan: [deklarasi uap7:Capability](https://learn.microsoft.com/en-us/uwp/schemas/appxpackage/uapmanifestschema/element-uap7-capability).

`scripts/Build-StorePackage.ps1` memakai MakeAppx dari Windows SDK dengan validasi tetap aktif. Skrip membuat ikon Store dari logo DinoScope, memeriksa ulang identitas, namespace kemampuan pada manifest sumber dan MSIX yang selesai, serta hash payload penting. Hasilnya MSIX, SHA-256, `SUBMISSION.json`, dan petunjuk pengajuan ulang. Pengujian regresi menolak deklarasi `rescap:Capability` untuk `globalMediaControl`. Skrip tidak membuat sertifikat uji, tidak mengimpor kunci privat, dan tidak mengunggah paket ke Store.

### Pemeriksaan awal tanpa identitas penerbit

Sebelum identitas penerbit dikonfigurasi, GitHub Actions memakai identitas CI dan menghasilkan artefak **DinoScope-Store-preflight**. Mode ini hanya membuktikan proses pengemasan berjalan; bukan penerbit terverifikasi atau aplikasi yang sudah lolos sertifikasi. Setelah `native/store/identity.json` tersedia, build otomatis menggunakan identitas tersebut untuk menghasilkan bahan pengajuan.

Untuk menjalankan di Windows setelah build dan ekspor antarmuka:

```powershell
.\scripts\Build-StorePackage.ps1 -Preflight
```

### Paket final untuk pengajuan

Tiga nilai publik dari Partner Center disimpan dalam [`store/identity.json`](store/identity.json), sesuai yang diberikan pemilik. Nama penerbit tampilan mengikuti `PublisherDisplayName` dari Partner Center; Publisher tidak ditebak dari nama legal. Berkas ini tidak mengandung kunci privat, kata sandi, atau token akses.

Build pada cabang main secara otomatis menghasilkan artefak **DinoScope-Store-submission**. Untuk membuat ulang, buka Actions → **Build DinoScope Windows Island → Run workflow** dan biarkan ketiga kolom identitas kosong agar memakai konfigurasi repositori. Jika perlu mengganti identitas untuk build tertentu, isi ketiga kolom `store_identity_name`, `store_publisher`, dan `store_publisher_display_name` sekaligus. Build menolak isian yang hanya sebagian.

Atau jalankan dari akar repositori di Windows:

```powershell
$parameters = @{
    IdentityName = 'dinnnosaurs.DinoScope'
    Publisher = 'CN=4E97D4DE-210D-4CBE-8AF7-D18572496701'
    PublisherDisplayName = 'dinnnosaurs'
    Version = '1.6.1.0'
}
.\scripts\Build-StorePackage.ps1 @parameters
```

Gunakan direktori keluaran baru untuk setiap build. Empat bagian versi diperlukan; bagian terakhir `0`, dan versi harus dinaikkan untuk pembaruan. Nama tampilan manifest harus sesuai nama yang direservasi. Paket final tidak dapat diselesaikan hanya dengan nama legal penerbit: ketiga nilai identitas Partner Center diperlukan.

Unduh artefak **DinoScope-Store-submission**, ekstrak ZIP artefak, lalu gunakan berkas `DinoScope-1.6.1.0-x64-submission-unsigned.msix` pada bagian **Packages** di pengajuan Partner Center. ZIP artefak bukan berkas yang diunggah pada bagian Packages. `SUBMISSION.json` mencatat identitas, commit sumber, kemampuan beserta namespace, dan SHA-256 untuk pemeriksaan. Paket ini belum dimaksudkan untuk dipasang langsung oleh pengguna umum.

## Pengajuan dan batas tanda tangan

Sebelum mengirim, uji pemasangan dan seluruh fitur pada Windows, periksa kebutuhan WebView2 Runtime, lalu jalankan Windows App Certification Kit. Bahan deskripsi dan penjelasan `runFullTrust` tersedia pada [draf listing](store/LISTING-DRAFT.md); [kebijakan privasi publik](https://dinnnnosaurs.github.io/DinoScope/privacy.html) juga disiapkan. Lengkapi tangkapan layar asli, klasifikasi usia, serta kontak dukungan, dan tinjau seluruh informasi pada Partner Center. Pembuatan MSIX yang berhasil belum berarti lolos pemeriksaan ini.

Microsoft menandatangani paket MSIX setelah sertifikasi Store. Jalur ini tidak memberikan sertifikat pribadi yang bisa dipakai untuk menandatangani EXE/ZIP GitHub. Perbarui tautan unduhan dan status tanda tangan pada web hanya ketika listing Store yang disetujui benar-benar tersedia. Jangan menyebut ZIP GitHub sudah ditandatangani karena versi Store disetujui.

Referensi teknis: [pilihan penandatanganan](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), [komponen paket desktop](https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-manual-conversion), dan [MakeAppx](https://learn.microsoft.com/en-us/windows/msix/package/create-app-package-with-makeappx-tool).
