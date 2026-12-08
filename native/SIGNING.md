# DinoScope — jalur gratis melalui Microsoft Store

**Status: penyiapan paket MSIX. Akun penerbit, identitas paket, pemeriksaan Store, dan tanda tangan resmi masih menunggu penyelesaian.** Rilis ZIP GitHub tetap belum bertanda tangan. Tidak ada sertifikat penerbit yang telah diterbitkan atas nama pemilik.

## Pendaftaran penerbit

1. Mulai dari https://storedeveloper.microsoft.com/ dan pilih **Get started for free → Individual**. Jalur pendaftaran baru menyediakan akun individu tanpa biaya pendaftaran.
2. Masuk dengan akun Microsoft pribadi. Pemilik menyelesaikan pemeriksaan identitas dan persetujuan akun langsung di Microsoft. Dokumen identitas, swafoto, OTP, dan kredensial tidak perlu dibagikan ke repositori atau chat.
3. Buat aplikasi dan reservasi nama **DinoScope** jika tersedia. Jika nama tidak tersedia, tentukan nama tampilan yang tersedia sebelum pengemasan final.
4. Dari **Product identity**, salin nilai publik **Package/Identity/Name**, **Package/Identity/Publisher**, dan **Package/Properties/PublisherDisplayName**. Gunakan nilai persis dari Partner Center, termasuk Publisher yang biasanya berupa `CN=...`; jangan menebaknya dari nama pribadi.

Rujukan: [pendaftaran individu gratis](https://learn.microsoft.com/en-us/windows/apps/publish/whats-new-individual-developer), [identitas dan kesiapan paket](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist).

## Paket yang disiapkan

`native/store/AppxManifest.xml` mendeklarasikan aplikasi WinForms desktop x64 dengan satu kemampuan `runFullTrust`. Ini diperlukan untuk widget/tray desktop pada izin pengguna biasa. Tidak ada permintaan izin administrator, kamera, mikrofon, atau mulai otomatis. EXE dan seluruh aset antarmuka dimasukkan ke MSIX.

`scripts/Build-StorePackage.ps1` memakai MakeAppx dari Windows SDK dengan validasi tetap aktif. Skrip membuat ikon Store dari logo DinoScope, memeriksa ulang identitas dalam arsip serta hash payload penting, dan menghasilkan MSIX, SHA-256, serta `SUBMISSION.json`. Skrip tidak membuat sertifikat uji, tidak mengimpor kunci privat, dan tidak mengunggah paket ke Store.

### Pemeriksaan awal tanpa identitas penerbit

Pada GitHub Actions **Build DinoScope Windows Island**, setiap build memeriksa paket awal menggunakan identitas CI. Hasilnya berada dalam artefak **DinoScope-Store-preflight**, terpisah dari ZIP publik. Ini hanya membuktikan proses pengemasan berjalan; bukan penerbit terverifikasi atau aplikasi yang sudah lolos sertifikasi.

Untuk menjalankan di Windows setelah build dan ekspor antarmuka:

```powershell
.\scripts\Build-StorePackage.ps1 -Preflight
```

### Paket final untuk pengajuan

Setelah tiga nilai identitas tersedia, buka Actions → **Build DinoScope Windows Island → Run workflow**. Isi ketiga kolom `store_identity_name`, `store_publisher`, dan `store_publisher_display_name`. Hasil unsigned berada pada artefak **DinoScope-Store-submission**. Jangan mengisi sebagian kolom: build menolak identitas yang tidak lengkap.

Atau jalankan dari akar repositori di Windows:

```powershell
$parameters = @{
    IdentityName = 'GANTI_DENGAN_PACKAGE_IDENTITY_NAME'
    Publisher = 'CN=GANTI_DENGAN_PUBLISHER_DARI_PARTNER_CENTER'
    PublisherDisplayName = 'GANTI_DENGAN_PUBLISHER_DISPLAY_NAME'
    Version = '1.5.0.0'
}
.\scripts\Build-StorePackage.ps1 @parameters
```

Gunakan direktori keluaran baru untuk setiap build. Empat bagian versi diperlukan; bagian terakhir `0`, dan versi harus dinaikkan untuk pembaruan. Nama tampilan manifest harus sesuai nama yang direservasi. Paket final tidak dapat diselesaikan hanya dengan nama legal penerbit: ketiga nilai identitas Partner Center diperlukan.

## Pengajuan dan batas tanda tangan

Sebelum mengirim, uji pemasangan dan seluruh fitur pada Windows, periksa kebutuhan WebView2 Runtime, lalu jalankan Windows App Certification Kit. Bahan deskripsi dan penjelasan `runFullTrust` tersedia pada [draf listing](store/LISTING-DRAFT.md); [kebijakan privasi publik](https://dinnnnosaurs.github.io/DinoScope/privacy.html) juga disiapkan. Lengkapi tangkapan layar asli, klasifikasi usia, serta kontak dukungan, dan tinjau seluruh informasi pada Partner Center. Pembuatan MSIX yang berhasil belum berarti lolos pemeriksaan ini.

Microsoft menandatangani paket MSIX setelah sertifikasi Store. Jalur ini tidak memberikan sertifikat pribadi yang bisa dipakai untuk menandatangani EXE/ZIP GitHub. Perbarui tautan unduhan dan status tanda tangan pada web hanya ketika listing Store yang disetujui benar-benar tersedia. Jangan menyebut ZIP GitHub sudah ditandatangani karena versi Store disetujui.

Referensi teknis: [pilihan penandatanganan](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), [komponen paket desktop](https://learn.microsoft.com/en-us/windows/msix/desktop/desktop-to-uwp-manual-conversion), dan [MakeAppx](https://learn.microsoft.com/en-us/windows/msix/package/create-app-package-with-makeappx-tool).
