# Laporan Testing & Estimasi Biaya AI — InaBooth AI Creative Studio

## 1. Ringkasan Eksekusi Pengujian

| Tanggal & Lingkungan | Kasus Uji & Perintah | Hasil / Exit Code | Cakupan Bukti |
| --- | --- | --- | --- |
| 2026-12-28 · Lokal Node v22.19.0 | `npm run lint` | Exit `0` (Lulus) | TypeScript strict check (`tsc --noEmit`) & syntax check JS |
| 2026-12-28 · Lokal Node v22.19.0 | `npm test` | Exit `0` (**11/11 lulus**) | Smart Layout (strip 1–4 & 4R 1–6), PNG 300 DPI RGBA alpha, moderasi, idempotensi, alur Generate→Publish→Mobile Feed, validasi & CSRF |
| 2026-12-28 · Lokal Vitest v4.1.12 | `npm --prefix admin test` | Exit `0` (**2/2 lulus**) | Impor kandidat same-origin & proteksi form editor React |
| 2026-12-28 · Lokal Vite v8.4.2 | `npm --prefix admin run build` | Exit `0` (Lulus) | Production bundle frontend admin |
| 2026-12-28 · Lokal Node v22.19.0 | `node tools/generate-collection.cjs` | Exit `0` (**20/20 lolos validasi**) | 20 frame original di 7 kategori, ekspor PNG 300 DPI + thumbnail + preview + JSON |

---

## 2. Pengukuran & Proyeksi Biaya AI

### A. Biaya Terukur (Mode Lab Lokal / Offline)
- **Provider:** `inabooth-semantic-local` (`inabooth-semantic-v1`) + Composition Engine prosedural lokal.
- **Pemakaian 20 frame batch (`node tools/generate-collection.cjs`):** `$0.000000` (gratis, deterministik, 0 panggilan eksternal).

### B. Proyeksi Biaya (Mode Cloud LLM — `gemini-2.0-flash`)
Mengacu pada konfigurasi adapter `backend/src/ai-provider.ts` (referensi harga 2026-12-28: input `$0.10 / 1M tokens`, output `$0.40 / 1M tokens`):

| Skenario | Model & Konfigurasi | Pemakaian Terukur / Estimasi | Estimasi per Generasi | Estimasi Batch 20 Frame |
| --- | --- | --- | --- | --- |
| Generasi Teks Tema & Desain | `gemini-2.0-flash` (`temperature: 0.7`, JSON mode) | ~180 input tokens + ~120 output tokens | **~$0.000066** | **~$0.00132** |
| Retry Idempoten | Cache `idempotencyKey` server | 0 token tambahan | **$0.000000** | **$0.000000** |
| Proyeksi + 20% Regenerasi Varian | `gemini-2.0-flash` + 4 regenerasi ekstra | 24 panggilan × 300 tokens | ~$0.000066 | **~$0.00158** |

**Asumsi & Catatan Keamanan:**
- Pemrosesan raster/komposisi PNG 300 DPI dan thumbnail dijalankan 100% di server menggunakan `composition-engine.ts` sehingga tidak menambah biaya API gambar eksternal.
- `CostAndSecurityManager` membatasi request per menit (`AI_RATE_LIMIT_PER_MIN=20`) dan total anggaran (`AI_BUDGET_CAP_USD=10.0`) untuk mencegah lonjakan biaya tak terduga.
