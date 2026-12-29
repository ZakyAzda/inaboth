# Naskah & Panduan Demo (Dari Awal sampai Akhir)

Dokumen ini berisi urutan langkah dan narasi yang siap digunakan untuk **presentasi** maupun **rekam video demonstrasi** tugas akhir magang **InaBooth AI Creative Studio**.

---

## Bagian 1: Persiapan & Setup Awal (Dari `git clone` di PowerShell)

Buka **PowerShell** (atau Terminal VS Code), lalu ikuti langkah berikut berurutan:

1. **Clone repository dan masuk ke foldernya (wajib `cd` ke folder project):**
   ```powershell
   git clone <URL_REPOSITORY_ANDA>
   cd inabooth-ai-generator
   ```
   *(Pastikan di folder tersebut ada file `package.json` dan `package-lock.json` sebelum menjalankan `npm ci`.)*

2. **Instalasi dependensi (cukup sekali di awal):**
   ```powershell
   npm ci
   npm --prefix admin ci
   ```
   *(Jika suatu saat `package-lock.json` belum ada, gunakan `npm install` dan `npm --prefix admin install`.)*

3. **Terminal 1 — Jalankan Backend API:**
   ```powershell
   npm run dev:backend
   ```
   *Narasi:* "Pertama, kita jalankan server backend InaBooth AI Creative Studio pada port 3070. Server ini menangani generasi prompt, Smart Layout, komposisi PNG 300 DPI, validasi kualitas, kontrol biaya/keamanan, serta API katalog."

4. **Terminal 2 (tab baru di folder `inabooth-ai-generator`) — Jalankan Admin Dashboard:**
   ```powershell
   npm --prefix admin run dev
   ```
   Lalu buka browser ke `http://127.0.0.1:5173`.

---

## Bagian 2: Demo Alur Utama di Web Admin Dashboard

1. **Generate & Preview dari Prompt (C1, C2, C3, C4, C6)**
   - Di panel **AI Creative Studio**, pilih preset **"Wisuda Krem & Hijau"** (atau ketik: *"Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun"*).
   - Pilih **Format cetak**: `Photo Strip 2×6 in (600×1800 px)` atau `Photo 4R 4×6 in (1200×1800 px)` dan **Jumlah foto** `1–6`.
   - Klik **Generate & Preview**.
   - *Narasi:* "Hanya dari satu prompt, sistem menghasilkan tema bilingual, palet warna kontras tinggi, tipografi berlisensi komersial (SIL OFL), Smart Layout, serta langsung merender pratinjau dengan foto contoh. Badge hijau memastikan frame lolos validasi 300 DPI dan kanal alpha transparan."

2. **Regenerasi Varian & Ekspor PNG 300 DPI (C5, C9)**
   - Klik **Regenerasi Varian** untuk menunjukkan variasi ornamen baru.
   - Klik **Ekspor PNG 300 DPI** untuk mengunduh file PNG siap cetak dengan jendela foto transparan.

3. **Edit & Simpan Draf (C6, C7)**
   - Klik **Edit & Simpan Draf**.
   - Tunjukkan bahwa admin bisa mengubah nama, kategori, tier **Free / Pro**, palet warna, dan memastikan kotak **Hak lisensi dikonfirmasi** tercentang, lalu klik **Simpan**.
   - *Narasi:* "Draf tersimpan dengan status `DRAFT` dan checksum SHA-256."

4. **Alur Persetujuan Admin: Review → Approve → Publish (C7 & RBAC)**
   - Klik ID frame di tabel (misalnya `frame_911`), lalu klik **Submit Review** (status menjadi `IN_REVIEW`).
   - Ubah dropdown **Role** di header kanan atas dari `CATALOG_EDITOR` menjadi **`OWNER (Approver)`**.
   - Klik **Approve** (`APPROVED`), lalu klik **Publish** (`PUBLISHED`).
   - *Narasi:* "Publikasi dibatasi hanya untuk admin berwenang (`OWNER`/`OPERATIONS`), sehingga editor biasa tidak bisa langsung menerbitkan ke produksi."

5. **Verifikasi Katalog Mobile Dev/Staging (C8)**
   - Buka tab baru ke `http://127.0.0.1:3070/v1/catalog/mobile/frames`.
   - *Narasi:* "Frame yang baru saja di-publish langsung muncul di feed katalog mobile beserta definisi dan layout-nya, tanpa perlu merilis ulang aplikasi InaBooth."

---

## Bagian 3: Demo Otomatis & Koleksi 20 Frame (Terminal)

Jalankan perintah berikut di terminal untuk menunjukkan verifikasi otomatis seluruh sistem:

```sh
# 1. Jalankan demo alur lengkap end-to-end di terminal
node tools/demo-e2e.cjs

# 2. Hasilkan koleksi 20 frame original dalam 7 kategori tema
node tools/generate-collection.cjs

# 3. Jalankan seluruh unit & integration test (backend + admin)
npm run lint
npm test
npm --prefix admin test
```

*Narasi penutup:* "Seluruh 10 modul (C1–C10), koleksi minimal 20 frame dalam 7 kategori tema, validasi 300 DPI, serta alur approval hingga katalog mobile telah teruji dan berjalan sesuai ketentuan."
