# Dokumentasi Instalasi & Konfigurasi — InaBooth AI Creative Studio

## 1. Prasyarat Lingkungan
- **Node.js:** `>= 20.19.0` (teruji pada `v22.19.0`)
- **npm:** `>= 10.x`
- **OS:** Windows / macOS / Linux

## 2. Instalasi Lokal
Jalankan perintah berikut dari root repository:

```sh
npm ci
npm --prefix admin ci
```

## 3. Variabel Environment (Server-Side)
Jangan pernah menyimpan nilai rahasia atau API key di dalam repository. Set variabel berikut hanya di lingkungan server:

| Variabel | Wajib | Default | Fungsi |
| --- | --- | --- | --- |
| `AI_PROVIDER` | Tidak | `local` (otomatis `gemini` jika `GEMINI_API_KEY` diisi) | Memilih adapter provider (`gemini` atau `local`) |
| `GEMINI_API_KEY` | Hanya mode `gemini` | *(kosong)* | API key Google Gemini di sisi server |
| `GEMINI_MODEL` | Tidak | `gemini-2.0-flash` | Model Gemini untuk generasi terstruktur |
| `AI_RATE_LIMIT_PER_MIN` | Tidak | `20` | Batas request per menit per aktor |
| `AI_BUDGET_CAP_USD` | Tidak | `10.0` | Batas anggaran total server (USD) |
| `AI_PROVIDER_TIMEOUT_MS` | Tidak | `15000` | Batas waktu tunggu panggilan provider AI (ms) |

## 4. Menjalankan Lab Lokal
1. **Terminal 1 (Backend API):**
   ```sh
   npm run dev:backend
   ```
   Server berjalan pada `http://127.0.0.1:3070`.

2. **Terminal 2 (Admin Dashboard):**
   ```sh
   npm --prefix admin run dev
   ```
   Buka `http://127.0.0.1:5173`.

## 5. Menjalankan Tes, Batch Koleksi & Build
```sh
npm run lint
npm test
npm --prefix admin test
npm --prefix admin run build
node tools/generate-collection.cjs
```

## 6. Langkah Integrasi Staging / Checkout Privat
Ikuti panduan lengkap pada [INTEGRASI.md](INTEGRASI.md) untuk menyalin komponen ke checkout NestJS/React privat maintainer dan menerapkan `backend/integration/inabooth-catalog.patch`.
