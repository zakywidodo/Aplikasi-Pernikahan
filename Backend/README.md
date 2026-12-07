# Wedding Budget PWA — Backend API (Tahap 1)

REST API berbasis **TypeScript + Express + Drizzle ORM + PostgreSQL + Zod + Swagger UI** untuk aplikasi Wedding Budget PWA (2 akun calon pengantin terhubung dalam 1 `wedding_id`).

## Fitur Utama Backend

- **Autentikasi**: Email & Password (`bcryptjs` + JWT) serta Google OAuth (`/api/auth/google` mendukung ID Token Google asli maupun mode uji lokal `dev-mock` saat development).
- **Ruang Pernikahan & Koneksi Pasangan**: Setup awal target budget, tanggal acara, template 8 pos anggaran & 4 sumber dana standar, serta kode undangan (`NKH-XXXXXX`) dengan batasan maksimal **2 akun pasangan aktif** per `wedding_id`.
- **Anggaran, Vendor & Cicilan**: CRUD kategori anggaran, data vendor & nilai kontrak, pemecahan termin (`Booking Fee`, `DP 1`, `Pelunasan`), serta aksi **Tandai Lunas** (`/api/installments/:id/pay`) yang otomatis mencatat transaksi pengeluaran, mengurangi saldo sumber dana, dan melampirkan bukti bayar.
- **Transaksi Cepat & Sync Offline**: Pencatatan transaksi `< 15 detik`, pencarian & filter riwayat, edit/hapus dengan penyesuaian saldo atomik, serta `POST /api/transactions/sync` yang idempotent menggunakan `clientOfflineId` untuk antrean IndexedDB PWA.
- **Laporan & Ekspor WhatsApp**: `GET /api/reports/summary` menghasilkan rekap lengkap + teks terformat siap kirim ke WhatsApp.
- **Swagger UI**: Tersedia di `/api-docs` dan spesifikasi OpenAPI JSON di `/api-docs.json`.

## Setup Lokal (PostgreSQL 17)

1. Pastikan file `.env` sudah terisi kredensial PostgreSQL lokal Anda:
   ```env
   DATABASE_URL=postgresql://postgres:PASSWORD_ANDA@localhost:5432/wedding_budget
   ```
2. Buat database `wedding_budget` di PostgreSQL 17 (jika belum ada):
   ```sql
   CREATE DATABASE wedding_budget;
   ```
3. Jalankan migrasi skema & data demo:
   ```bash
   npm run db:migrate
   npm run db:seed
   ```
4. Jalankan server development:
   ```bash
   npm run dev
   ```
5. Buka dokumentasi Swagger UI di:
   `http://localhost:4000/api-docs`

## Script Tersedia

- `npm run dev` — Menjalankan server TypeScript dengan hot-reload (`tsx watch`)
- `npm run build` — Kompilasi TypeScript ke `dist/`
- `npm run db:generate` — Generate migrasi SQL baru dari `src/db/schema.ts`
- `npm run db:migrate` — Terapkan migrasi ke PostgreSQL
- `npm run db:seed` — Isi akun & data demo (`raka@demo.id` / `nadia@demo.id`, password `Password123!`)
- `npm test` — Uji kontrak OpenAPI, validasi Zod, guard auth, dan helper
- `npm run test:e2e` — Uji end-to-end seluruh alur API ke PostgreSQL
