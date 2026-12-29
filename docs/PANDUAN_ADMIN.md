# Panduan Penggunaan Admin — InaBooth AI Creative Studio

## 1. Membuat Desain dari Prompt (Generate → Preview)
1. Buka Admin Dashboard (`http://127.0.0.1:5173`).
2. Pada panel **AI Creative Studio**, masukkan prompt desain. Contoh:
   - Wisuda: `Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun`
   - Nusantara: `Bingkai batik kawung nusantara nuansa emas dan cokelat hangat`
   - Korea: `Photostrip korea pastel pink lembut dengan ornamen pita dan kilau`
   - Retro: `Bingkai retro film klasik 90an dengan ornamen bintang dan titik`
   - Minimalis: `Bingkai minimalis modern monokrom bersih dan rapi`
3. Pilih **Format cetak**:
   - `Photo Strip 2×6 in (600×1800 px)` — mendukung **1–4 foto**
   - `Photo 4R 4×6 in (1200×1800 px)` — mendukung **1–6 foto**
4. Klik **Generate & Preview**. Sistem akan menampilkan:
   - Judul tema, kategori, font berlisensi komersial, dan estimasi biaya.
   - Pratinjau visual frame dengan foto contoh.
   - Status **Validasi Kualitas** (dimensi, 300 DPI, alpha PNG).

## 2. Regenerasi, Edit & Ekspor PNG 300 DPI
- Klik **Regenerasi Varian** untuk menghasilkan variasi ornamen baru dari prompt yang sama.
- Klik **Ekspor PNG 300 DPI** untuk mengunduh file PNG transparan siap cetak.
- Klik **Edit & Simpan Draf** untuk membuka form editor, menyesuaikan nama, kategori, tier **Free/Pro** (`premium`), warna palet, layer, dan konfirmasi hak lisensi, lalu klik **Simpan**.

## 3. Alur Review, Approve & Publish
1. Sebagai **CATALOG_EDITOR**, buka detail draf frame lalu klik **Submit Review** (`DRAFT` → `IN_REVIEW`).
2. Untuk menyetujui dan menerbitkan, ubah peran ke **OWNER (Approver)** pada dropdown Role di header (pada staging/produksi, dilakukan oleh akun `OWNER`/`OPERATIONS` terpisah).
3. Klik **Approve** (`IN_REVIEW` → `APPROVED`), lalu klik **Publish** (`APPROVED` → `PUBLISHED`).
4. Frame yang berstatus `PUBLISHED` otomatis tersedia pada endpoint katalog mobile (`/v1/catalog/mobile/frames`).

## 4. Penanganan Kegagalan Umum
- **MODERATION_REJECTED / INVALID_PROMPT:** Perbaiki prompt agar tidak mengandung kata terlarang atau markup `< >`.
- **RATE_LIMITED / BUDGET_EXCEEDED:** Tunggu jendela 1 menit atau hubungi `OWNER` untuk meninjau anggaran AI.
- **QUALITY_VALIDATION_FAILED:** Pastikan dimensi, 300 DPI, dan slot foto valid sebelum ekspor/publikasi.
- **LICENSE_NOT_CONFIRMED:** Centang konfirmasi hak penggunaan komersial pada form frame sebelum `Publish`.
