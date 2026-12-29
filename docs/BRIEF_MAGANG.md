# Brief magang — InaBooth AI Creative Studio

Acuan penilaian adalah [LAST PROJECT ASSIGNMENT — INATECHNO INTERNSHIP.pdf](<LAST PROJECT ASSIGNMENT — INATECHNO INTERNSHIP.pdf>). Ini proyek tim yang mencakup riset, pengembangan, pengujian, dan integrasi produk. Gunakan [checklist serah terima](SERAH_TERIMA.md) untuk mencatat bukti.

**Target demo akhir.** Admin mengetik “Buat bingkai wisuda bernuansa krem dan hijau dengan ornamen daun”, memilih layout, melihat hasil dengan foto contoh, mengoreksi desain seperlunya, lalu menyimpan draf. Admin berwenang meninjau, menyetujui, dan menerbitkannya di katalog dev/staging. Frame muncul pada build InaBooth yang kompatibel tanpa menerbitkan build aplikasi baru untuk setiap frame.

**Titik awal ZIP.** Lab sudah mengimpor satu fixture JSON, memvalidasi kandidat, menyunting data frame, lalu menyimpan draf bingkai dan tema di memori. PNG Kebun Senja adalah hasil render contoh yang disertakan. Generasi dari prompt, preview dinamis, ekspor, dan integrasi mobile menjadi pekerjaan tim.

## Modul yang wajib dikerjakan

| Modul PDF §C                              | Hasil yang harus ditunjukkan                                                                                                                                                      |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1 · AI Theme Generator                   | Dari prompt, hasilkan nama koleksi, deskripsi, palet, rekomendasi tipografi, dan ornamen. Font yang digunakan harus berlisensi sesuai kebutuhan komersial.                        |
| C2 · AI Frame Generator                   | Buat variasi desain dari beberapa kategori, pilihan format strip/4R, dan jumlah slot yang cocok dengan format.                                                                    |
| C3 · Smart Layout Generator               | Hasilkan posisi dan ukuran slot yang terstruktur dengan rasio, margin, jarak antarslot, dan area dekorasi yang dapat diperiksa.                                                   |
| C4 · AI Background & Decoration Generator | Hasilkan latar, pattern, ilustrasi, stiker, dan dekorasi yang dapat dipakai dalam komposisi. Catat asal dan hak penggunaan aset.                                                  |
| C5 · Frame Composition Engine             | Padukan layout, dekorasi, dan mask secara deterministik. Hasil harus dapat dirender oleh editor InaBooth, dengan jendela foto yang terbuka.                                       |
| C6 · Preview & Editing Tools              | Render pratinjau dengan foto contoh. Uji perubahan slot, warna, teks, dan dekorasi, serta regenerasi. Tampilkan hasil terbaru dan status gagal yang bisa ditindaklanjuti.         |
| C7 · Admin Dashboard Integration          | Implementasikan Generate → Preview → Edit → Save Draft → Review → Approve → Publish. Admin menetapkan nama, kategori dan tier Free/Pro. Publikasi dibatasi ke admin berwenang.    |
| C8 · InaBooth Mobile Integration          | Publikasikan versi frame di dev/staging dan buktikan build uji yang sama mengambil frame terbaru. Buka frame pada editor dan verifikasi posisi foto.                              |
| C9 · AI Quality Validation                | Uji ukuran file, dimensi, rasio, alpha PNG, posisi slot dan kompatibilitas frame. Gagalkan preview atau publikasi jika aset tidak valid.                                          |
| C10 · Security & Cost Management          | Simpan API key di server. Ukur pemakaian dan estimasi biaya tiap generasi. Batasi request dan budget, catat kegagalan serta penggunaan, dan cegah biaya ganda dari request ulang. |

## Spesifikasi minimum yang diuji

| Pemeriksaan            | Kriteria                                                                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Photo Strip 2 × 6 inci | 600 × 1800 px dalam orientasi potret pada 300 DPI                                                                   |
| Photo 4R 4 × 6 inci    | 1200 × 1800 px dalam orientasi potret pada 300 DPI                                                                  |
| Jumlah foto            | Tunjukkan dukungan 1–6 foto dengan kasus uji pada kombinasi format dan layout yang kompatibel                       |
| Ekspor aset            | PNG dengan kanal alpha dan jendela foto transparan. Periksa dimensi dan metadata 300 DPI pada file akhir            |
| Katalog                | Thumbnail dan pratinjau yang cocok dengan versi frame; metadata frame dalam JSON; kategori dan tier Free/Pro        |
| Alur admin             | Draf bisa dibuka kembali, perubahan ditinjau, dan versi yang lolos disetujui sebelum publikasi oleh pihak berwenang |
| Integrasi              | Build uji yang sudah terpasang menemukan dan menggunakan versi frame baru dari katalog InaBooth dev/staging         |

Uji area aman untuk foto, dekorasi, caption, dan footer pada layout yang ditawarkan. Simpan hasil pemeriksaan decode PNG, ukuran berkas, alpha, dan dimensi secara terpisah dari inspeksi visual. Gunakan foto sintetis atau foto contoh berizin.

## Urutan pengerjaan yang disarankan

1. **Pahami sistem.** Jalankan lab, cek kontrak JSON, tes, dan patch integrasi. Pelajari arsitektur backend, katalog, dan renderer bersama maintainer. Kerjakan via branch pengembangan.
2. **Satu alur utuh.** Buat prompt → tema dan satu frame → pratinjau aktual → draf. Tambahkan adapter server, validasi keluaran, moderasi, pencatatan biaya, dan penanganan error. Uji respons rusak dan timeout sebelum percobaan berbayar.
3. **Perluas desain dan produksi aset.** Lengkapi Smart Layout, latar/dekorasi, komposisi, edit/regenerasi, thumbnail, kedua format cetak, dan tes kualitas. Hasilkan minimal 20 frame original melalui tool dalam minimal 5 kategori tema. Bedakan desain baru dari variasi warna.
4. **Integrasi dan serah terima.** Uji pengelolaan draf sampai publish berwenang dan katalog mobile pada dev/staging. Kumpulkan dokumen API, instalasi, panduan admin, bukti tes/biaya, video demo dan presentasi dengan kontribusi tiap anggota.

## Kontrak latihan dan batas integrasi

- Fixture memuat `candidate.theme` dan `candidate.frame`. `review` berisi metadata latihan. Kosakata bingkai, enum kategori, palet ARGB, dan aturan layer sudah ada di `backend/src/`. Alokasi ID, versi, checksum, hak, tier, dan jadwal publikasi aktual tetap dikendalikan server/editor.
- Kontrak katalog yang dipakai lab menerima layer deklaratif dan layout yang tersedia saat ini. Untuk tahap awal, cocokkan kandidat dengan layout yang kompatibel. Kerjakan Smart Layout dan aset raster sebagai keluaran terstruktur tambahan, lalu sepakati format versi dengan maintainer sebelum menyambungkannya ke katalog. Lihat [panduan integrasi](INTEGRASI.md#layout-baru-aset-raster-dan-katalog-mobile).
- Tetapkan skema layout yang menyimpan koordinat slot ternormalisasi, orientasi/rasio, urutan slot, dan area aman. Jika AI mengusulkan posisi slot, server harus memeriksa batas, jumlah foto, jarak, dan aturan tumpang tindih sebelum compositing. Gunakan mask yang dibuat renderer untuk jendela foto. Model tidak menetapkan hak penggunaan atau kewenangan publikasi.
- Test fixture mendukung pengujian offline dan tidak dihitung sebagai keluaran AI. Gunakan kredensial khusus staging dari server, batas biaya yang disetujui, pembatasan per aktor, dan idempotensi. Untuk status provider yang ambigu, rekonsiliasi sebelum retry berbayar.
- Jangan ubah fitur di luar lingkup. Jalankan review kode sebelum integrasi. Mentor atau admin berwenang menyetujui publikasi produksi secara terpisah. Setiap anggota menjelaskan kode dan kontribusinya, termasuk bagian yang dibantu AI coding tools.
