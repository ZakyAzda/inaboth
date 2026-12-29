# Dokumentasi Arsitektur & API — InaBooth AI Creative Studio

## 1. Alur Data End-to-End

1. **Prompt → AI Package (`POST /v1/admin/catalog/generator/generate`)**
   - Admin mengirim `prompt`, `format` (`strip` | `4r`), `slotCount` (`1..6`), dan opsional `category` / `idempotencyKey`.
   - `CostAndSecurityManager` memeriksa moderasi konten, *rate limit* per aktor, batas anggaran (`AI_BUDGET_CAP_USD`), dan *idempotency cache*.
   - `ai-provider.ts` memanggil Gemini API (bila `GEMINI_API_KEY` aktif) atau *semantic local generator*, lalu memvalidasi palet (WCAG kontras ≥ 4.5), tipografi berlisensi komersial (SIL OFL 1.1), dan layer katalog (`validateFrame`).
   - `smart-layout.ts` menghasilkan koordinat slot ternormalisasi, `pixelRect` 300 DPI, `safeAreas`, dan memeriksa batas/tumpang-tindih.

2. **Preview & Validasi Kualitas (`POST /v1/admin/catalog/generator/preview`)**
   - `composition-engine.ts` merender pratinjau dengan foto contoh sintetis (`withSamplePhotos: true`) dan versi ekspor transparan (`withSamplePhotos: false`).
   - `quality-validator.ts` mendekode PNG hasil ekspor dan memverifikasi: signature PNG, dimensi (`600×1800` untuk `strip`, `1200×1800` untuk `4r`), metadata `pHYs` **300 DPI (`11811 px/m`)**, kanal alpha RGBA (`colorType=6`), transparansi `alpha=0` di setiap slot, dan ukuran file.

3. **Ekspor Aset (`POST /v1/admin/catalog/generator/export`)**
   - Menghasilkan PNG 300 DPI transparan + thumbnail PNG + `qualityReport`. Gagal dengan HTTP `422 QUALITY_VALIDATION_FAILED` jika ada pemeriksaan yang tidak lolos.

4. **Alur Persetujuan Admin (`POST /v1/admin/catalog/frames` → `review` → `approve` → `publish`)**
   - `CATALOG_EDITOR` menyimpan draf (`DRAFT`) dan mengajukan review (`IN_REVIEW`).
   - Hanya `OWNER` atau `OPERATIONS` yang dapat menyetujui (`APPROVED`) dan menerbitkan (`PUBLISHED`, wajib `licenseConfirmed === true`).

5. **Katalog Mobile Dev/Staging (`GET /v1/catalog/mobile/frames`)**
   - Aplikasi InaBooth mengambil daftar frame `PUBLISHED` beserta `catalogVersion`, `sha256`, `definition`, dan `layout` tanpa perlu merilis build aplikasi baru per frame.

---

## 2. Daftar Endpoint API

| Method & Path | Role / Akses | Deskripsi |
| --- | --- | --- |
| `POST /v1/admin/catalog/generator/generate` | `CATALOG_EDITOR`, `OWNER`, `OPERATIONS` | Menghasilkan tema, frame, layout, dekorasi, dan catatan penggunaan/biaya AI |
| `POST /v1/admin/catalog/generator/preview` | `CATALOG_EDITOR`, `OWNER`, `OPERATIONS` | Render PNG pratinjau (dengan foto contoh) + thumbnail + `qualityReport` |
| `POST /v1/admin/catalog/generator/export` | `CATALOG_EDITOR`, `OWNER`, `OPERATIONS` | Ekspor PNG 300 DPI transparan siap cetak + thumbnail + validasi kualitas |
| `GET /v1/admin/catalog/generator/usage` | `OWNER`, `OPERATIONS`, `CATALOG_EDITOR` | Ringkasan pemakaian AI, sisa anggaran, dan riwayat request |
| `POST /v1/admin/catalog/generator/validate` | `CATALOG_EDITOR`, `OWNER` | Validasi kandidat JSON eksternal ke DTO katalog |
| `POST /v1/admin/catalog/frames` | `CATALOG_EDITOR`, `OWNER` | Simpan draf frame baru (`DRAFT`) |
| `PUT /v1/admin/catalog/frames/:id/:version` | `CATALOG_EDITOR`, `OWNER` | Perbarui draf frame |
| `POST /v1/admin/catalog/frames/:id/:version/review` | `CATALOG_EDITOR`, `OWNER` | Ajukan review (`DRAFT` → `IN_REVIEW`) |
| `POST /v1/admin/catalog/frames/:id/:version/approve` | `OWNER`, `OPERATIONS` | Setujui frame (`IN_REVIEW` → `APPROVED`) |
| `POST /v1/admin/catalog/frames/:id/:version/publish` | `OWNER`, `OPERATIONS` | Terbitkan ke katalog (`APPROVED` → `PUBLISHED`) |
| `GET /v1/catalog/mobile/frames` | Publik / Mobile Client | Feed katalog dev/staging untuk aplikasi InaBooth |

---

## 3. Kode Error & Keamanan
- **CSRF & Origin:** Semua request non-`GET` pada API admin wajib berasal dari origin `http://127.0.0.1:5173` (atau session + CSRF token pada backend NestJS privat).
- **Kode Error Standar:**
  - `402 BUDGET_EXCEEDED`: Batas anggaran AI tercapai.
  - `403 FORBIDDEN` / `CSRF_REJECTED`: Role tidak berwenang atau origin ditolak.
  - `409 INVALID_TRANSITION` / `DRAFT_EXISTS`: Transisi status tidak valid atau ID draf sudah ada.
  - `422 MODERATION_REJECTED` / `INVALID_PROMPT` / `QUALITY_VALIDATION_FAILED` / `LICENSE_NOT_CONFIRMED`.
  - `429 RATE_LIMITED`: Batas request per menit terlampaui.
  - `504 PROVIDER_TIMEOUT`: Timeout provider AI (status dicatat sebagai `AMBIGUOUS_TIMEOUT` untuk rekonsiliasi sebelum retry).
