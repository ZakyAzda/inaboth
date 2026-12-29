# Pasang ke InaBooth saat ini

Paket ini memuat dua lingkungan. Lab lokal menjalankan React dan API draf loopback untuk mahasiswa, dengan penyimpanan draf di memori. Integrasi memakai admin React dan backend NestJS InaBooth pada checkout privat milik maintainer. Tidak perlu source mobile di lab. PNG dalam `examples/` adalah referensi statis.

## Berkas yang dibawa ke checkout privat

Salin tiga berkas ini ke path yang ditunjukkan.

| Dari repo magang                                    | Ke root InaBooth                            |
| --------------------------------------------------- | ------------------------------------------- |
| `admin/src/GeneratorImport.tsx`                     | `admin/src/GeneratorImport.tsx`             |
| `backend/src/generator-draft.ts`                    | `backend/src/generator-draft.ts`            |
| `backend/integration/admin-generator.controller.ts` | `backend/src/admin-generator.controller.ts` |

Dari root checkout privat, ganti `/lokasi/inabooth-ai-generator` dengan lokasi paket magang lalu jalankan:

```sh
git apply --check /lokasi/inabooth-ai-generator/backend/integration/inabooth-catalog.patch
git apply /lokasi/inabooth-ai-generator/backend/integration/inabooth-catalog.patch
npm --prefix backend run build
npm --prefix backend test
npm --prefix admin run build
npm --prefix admin test
```

Patch mendaftarkan controller NestJS dan menambahkan impor kandidat pada form Catalog. Bila patch tidak lagi cocok, terapkan perubahan yang sama pada `backend/src/app.ts` dan `admin/src/Catalog.tsx` di working tree privat. Pertahankan client API, role, aksi katalog, renderer, dan layanan penyimpanan yang ada. Controller validasi hanya mengembalikan draf yang lolos dan memakai `runtime.admin.require(request, "catalog.write")`, sehingga session, Origin dan CSRF tetap diperiksa oleh implementasi InaBooth.

## Jalur permintaan

| Operasi                   | Route di InaBooth                                                                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validasi kandidat         | `POST /v1/admin/catalog/generator/validate` dari controller baru                                                                                    |
| Daftar dan detail bingkai | `GET /v1/admin/catalog/frames` dan `GET /v1/admin/catalog/frames/:id/:version`                                                                      |
| Simpan atau edit bingkai  | `POST /v1/admin/catalog/frames` atau `PUT /v1/admin/catalog/frames/:id/:version` dengan `{ frame }`                                                 |
| Simpan tema               | `PUT /v1/admin/catalog/campaigns/:id` dengan `{ campaign }`. Di checkout privat gunakan alur Campaigns dan pilih ID baru jika membuat kampanye baru |
| Pratinjau dan publikasi   | Tinjau definisi dari server, render dengan tool internal, unggah preview, lalu gunakan tombol publish katalog sesuai runbook                        |

Gunakan hasil `GeneratorImport` untuk mengisi form bingkai. Lab juga mendemonstrasikan menyimpan tema dari kandidat setelah frame tersimpan. Pada patch privat, UI publikasi dan Campaigns yang sudah ada tetap menjadi jalur operasi. Untuk membuat tema dari hasil generator di checkout privat, petakan `proposal.campaign` ke form Campaigns dan biarkan editor meninjau ID, tanggal dan frame ID. Endpoint kampanye mengubah konfigurasi jika ID sudah ada.

## Tugas pengembangan

Implementasikan adapter provider di server untuk menghasilkan blok `candidate` dari brief. Bangun dan tinjau blok `review` secara terpisah melalui editor atau server. Uji akses `catalog.write`, CSRF, idempotensi, moderasi, batas biaya, timeout ambigu, dan versi draf. Gunakan jalur draf yang sudah ada setelah hasil lolos. Untuk tahap staging, maintainer menyiapkan akun internal, kunci provider di server, dan batas biaya yang disetujui. Identitas latihan dari `admin/src/main.tsx` dan HTTP adapter `backend/dev/server.cjs` hanya dipakai lab.

## Layout baru, aset raster dan katalog mobile

Kontrak pada patch saat ini hanya memasang validasi dan impor draf frame deklaratif ke Catalog. Alur review/approve, worker preview, pembangkitan aset, dan dukungan format baru harus diimplementasikan dan dibuktikan dalam proyek magang.

1. **Uji jalur yang sudah kompatibel.** Bentuk draf dengan layout bawaan yang sesuai, jalankan renderer internal, lalu uji publikasi katalog dev/staging. Gunakan definisi dan checksum yang dibuat oleh server untuk setiap versi draf.
2. **Sepakati perluasan kontrak.** Untuk layout buatan Smart Layout dan aset raster, sepakati skema JSON berversi, metadata lisensi, batas dimensi/ukuran, checksum, dan aturan kompatibilitas dengan maintainer. Uji pengurai pada data lama dan data baru. Gunakan penyimpanan privat, manifest tertandatangani, dan validasi skema serta checksum di aplikasi.
3. **Uji penerimaan mobile bersama maintainer.** Gunakan build dev/staging yang mendukung format yang disepakati. Catat versi build dan nomor rilis katalog. Publish frame uji, refresh katalog pada instalasi yang sama, pilih frame di editor, isi slot, dan cek preview serta ekspor. Uji apakah proyek yang menyimpan versi lama tetap bisa dibuka setelah frame diperbarui atau ditarik.
4. **Jaga lingkup akses.** Mahasiswa mengerjakan modul di repo magang. Maintainer menyediakan akses dev/staging yang diperlukan atau menjalankan pengujian renderer dan mobile bersama mahasiswa. Tahap dev/staging dapat memerlukan satu integrasi aplikasi untuk mendukung format baru. Setelah format didukung, penambahan frame baru tidak memerlukan build aplikasi per frame.
