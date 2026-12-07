# HelpYuu — Telkom University Service Marketplace

HelpYuu adalah platform marketplace jasa mikro khusus komunitas mahasiswa Telkom University. Mahasiswa dapat memposting kebutuhan harian di area kampus (antar jemput, pengiriman dokumen/barang, bersih-bersih kost, dan lainnya) serta bernegosiasi langsung dengan student helper terverifikasi KTM/KTP.

## Fitur Utama

### Customer
- Posting permintaan tugas dengan kategori, lokasi kampus (GKU, TULT, Asrama, dll.), dan estimasi budget.
- Bandingkan penawaran dari beberapa student helper dan negosiasi harga secara langsung.
- Terima penawaran, lanjutkan checkout Midtrans, dan pantau status pekerjaan serta pembayaran.

### Worker (Student Helper)
- Jelajahi pekerjaan yang tersedia di sekitar kampus berdasarkan kategori dan tingkat kesulitan.
- Kirim penawaran harga yang wajar, kelola pekerjaan aktif, dan perbarui status tugas.
- Bangun reputasi melalui rating dan riwayat penyelesaian tugas.

### Admin
- Verifikasi pendaftaran mahasiswa berbasis KTM sebelum akun aktif.
- Pantau pengguna, daftar pekerjaan, transaksi pembayaran (QRIS), dan analitik platform.

## Pembayaran Midtrans

Jika `Backend/.env` belum ada, salin dari `.env.example`, lalu jalankan `php artisan key:generate` di folder `Backend`. Untuk mencoba checkout, tambahkan kredensial Sandbox dari dashboard Midtrans ke `Backend/.env`:

```env
MIDTRANS_SERVER_KEY=SB-Mid-server-...
MIDTRANS_CLIENT_KEY=SB-Mid-client-...
MIDTRANS_IS_PRODUCTION=false
```

Jangan commit kredensial Midtrans. Untuk menerima notifikasi pembayaran, daftarkan URL backend `/api/v1/payments/midtrans/notifications` di konfigurasi notifikasi Midtrans. Saat menguji secara lokal, gunakan URL backend yang dapat dijangkau Midtrans atau tombol **Check status** di halaman Payments.

## Desain & Identitas Visual
[HelpYuu — Telkom University Service Marketplace (Figma)](https://www.figma.com/design/9ipaEmMWoYl9b5D6dsGFHi/HelpYuu-%E2%80%94-Telkom-University-Service-Marketplace)

## Kontributor
