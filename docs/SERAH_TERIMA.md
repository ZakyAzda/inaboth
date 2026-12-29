# Checklist serah terima tim

Gunakan daftar ini untuk PDF bagian E, G, dan H. Isi tautan artefak dan hasil aktual saat pekerjaan selesai. Catat pengujian fixture lab sebagai bukti lokal. Lampirkan bukti terpisah untuk generasi provider dan penerimaan staging.

| No. | Deliverable PDF §E                    | Bukti yang dilampirkan                                                                                  | Status saat ini                            |
| --- | ------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 1   | Source code AI Creative Studio        | `backend/src/{smart-layout,ai-provider,composition-engine,quality-validator}.ts`, `admin/src/GeneratorStudio.tsx` | Selesai & teruji                           |
| 2   | Source backend atau integrasi API     | `backend/dev/server.cjs`, `backend/integration/admin-generator.controller.ts`, `test/ai-studio.test.cjs` | Selesai & teruji                           |
| 3   | Admin dashboard yang dapat dijalankan | Alur Generate → Preview → Edit → Save Draft → Review → Approve → Publish di `admin/src/Catalog.tsx`     | Selesai & teruji lokal                     |
| 4   | Integrasi aplikasi dev/staging        | Endpoint katalog mobile `GET /v1/catalog/mobile/frames` teruji di `test/ai-studio.test.cjs`             | Teruji di lab; siap uji di checkout privat |
| 5   | Minimal 20 frame original dari tools  | 20 frame di `output/collection/` hasil `node tools/generate-collection.cjs`                             | **Selesai (20/20 lolos validasi)**         |
| 6   | Minimal 5 kategori tema               | 7 kategori aktual: `graduation`, `nusantara`, `korean`, `retro`, `birthday`, `couple`, `minimalist`     | **Selesai (7 kategori)**                   |
| 7   | Dokumentasi arsitektur dan API        | [ARSITEKTUR_API.md](ARSITEKTUR_API.md) dan [INTEGRASI.md](INTEGRASI.md)                                 | Selesai                                    |
| 8   | Dokumentasi instalasi dan konfigurasi | [INSTALASI_KONFIGURASI.md](INSTALASI_KONFIGURASI.md)                                                    | Selesai                                    |
| 9   | Dokumentasi penggunaan admin          | [PANDUAN_ADMIN.md](PANDUAN_ADMIN.md)                                                                    | Selesai                                    |
| 10  | Laporan testing dan estimasi biaya AI | [LAPORAN_TESTING_BIAYA.md](LAPORAN_TESTING_BIAYA.md)                                                    | Selesai                                    |
| 11  | Video demonstrasi tools               | Rekaman demo end-to-end tim saat presentasi                                                             | Disiapkan oleh tim                         |
| 12  | Presentasi hasil pengembangan         | Slide presentasi & penjelasan kontribusi tiap anggota                                                   | Disiapkan oleh tim                         |

## Inventaris koleksi (20 Frame Original · 7 Kategori)

| ID & Versi | Nama & Kategori Tema | Format & Slot | JSON / PNG / Thumbnail / Preview | Hak Aset & Sumber | Hasil Validasi |
| --- | --- | --- | --- | --- | --- |
| `frame_101` v1 | Wisuda Elegan · `graduation` | STRIP (600×1800) · 3 slot | `output/collection/frame_101_graduation_strip_3slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_102` v1 | Wisuda Elegan · `graduation` | 4R (1200×1800) · 4 slot | `output/collection/frame_102_graduation_4r_4slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_103` v1 | Wisuda Elegan · `graduation` | 4R (1200×1800) · 1 slot | `output/collection/frame_103_graduation_4r_1slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_104` v1 | Pesona Nusantara · `nusantara` | STRIP (600×1800) · 4 slot | `output/collection/frame_104_nusantara_strip_4slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_105` v1 | Pesona Nusantara · `nusantara` | 4R (1200×1800) · 6 slot | `output/collection/frame_105_nusantara_4r_6slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_106` v1 | Pesona Nusantara · `nusantara` | 4R (1200×1800) · 2 slot | `output/collection/frame_106_nusantara_4r_2slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_107` v1 | Pastel Seoul · `korean` | STRIP (600×1800) · 3 slot | `output/collection/frame_107_korean_strip_3slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_108` v1 | Pastel Seoul · `korean` | 4R (1200×1800) · 4 slot | `output/collection/frame_108_korean_4r_4slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_109` v1 | Pastel Seoul · `korean` | STRIP (600×1800) · 2 slot | `output/collection/frame_109_korean_strip_2slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_110` v1 | Kilas Retro · `retro` | STRIP (600×1800) · 4 slot | `output/collection/frame_110_retro_strip_4slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_111` v1 | Kilas Retro · `retro` | 4R (1200×1800) · 5 slot | `output/collection/frame_111_retro_4r_5slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_112` v1 | Kilas Retro · `retro` | 4R (1200×1800) · 3 slot | `output/collection/frame_112_retro_4r_3slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_113` v1 | Pesta Meriah · `birthday` | STRIP (600×1800) · 3 slot | `output/collection/frame_113_birthday_strip_3slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_114` v1 | Pesta Meriah · `birthday` | 4R (1200×1800) · 4 slot | `output/collection/frame_114_birthday_4r_4slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_115` v1 | Pesta Meriah · `birthday` | STRIP (600×1800) · 1 slot | `output/collection/frame_115_birthday_strip_1slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_116` v1 | Momen Berdua · `couple` | STRIP (600×1800) · 2 slot | `output/collection/frame_116_couple_strip_2slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_117` v1 | Momen Berdua · `couple` | 4R (1200×1800) · 4 slot | `output/collection/frame_117_couple_4r_4slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_118` v1 | Momen Berdua · `couple` | 4R (1200×1800) · 2 slot | `output/collection/frame_118_couple_4r_2slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_119` v1 | Garis Minimalis · `minimalist` | STRIP (600×1800) · 3 slot | `output/collection/frame_119_minimalist_strip_3slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |
| `frame_120` v1 | Garis Minimalis · `minimalist` | 4R (1200×1800) · 6 slot | `output/collection/frame_120_minimalist_4r_6slot.*` | Proprietary Inatechno (AI Studio) | LOLOS (300 DPI, Alpha OK) |

## Laporan tes dan biaya

Lihat rincian lengkap pada [LAPORAN_TESTING_BIAYA.md](LAPORAN_TESTING_BIAYA.md).

## Kontribusi anggota

| Anggota | Modul dan tanggung jawab | PR atau artefak | Bagian yang didemokan |
| --- | --- | --- | --- |
| *(Isi nama anggota tim)* | *(C1–C10 sesuai pembagian tim)* | *(Link branch/PR)* | *(Bagian demo masing-masing)* |
