# Kopay — publik vs privat

Keputusan pendiri (18 Des 2026): dana dan data itu privat. Tidak ada yang
pindah dari privat ke publik tanpa keputusan Hosen.

## Boleh publik (repo submisi, sesudah pindai bersih + persetujuan Hosen)
- Aplikasi demo (`src/`, `public/`, `brand/`, `index.html`)
- README produk, desain keamanan/kepatuhan, logo/banner
- `LICENSE` (semua hak dilindungi), `.env.example` (hanya endpoint publik, tanpa nilai rahasia)
- Hasil audit eksternal cetakan pool, sesudah ada

## Privat selamanya (tidak masuk repo publik)
- Mesin pemrosesan transaksi & logika relayer produksi
- Kredensial Heliax, API key, dan semua secret — hanya di server privat Kopay,
  tidak pernah di variabel `VITE_` (ikut terbundel ke JavaScript publik)
- Detail penyusunan catatan gaji & anti-penyalahgunaan
- Data perusahaan/karyawan: tidak pernah dikirim/disimpan Kopay sama sekali — tetap di perusahaan. Yang privat di Kopay hanya mesin, relayer, dan kredensial
- Rencana bisnis, keuangan, negosiasi ventura/akuisisi

## Gerbang sebelum push publik pertama
1. Jalankan `node scripts/check-public-repo.mjs` — harus bersih.
2. Baca utuh daftar file yang akan ter-commit (`git status` + `git diff --cached --stat`).
3. Persetujuan eksplisit Hosen untuk push.
