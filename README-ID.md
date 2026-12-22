# Kopay — Privacy in public

**Kopay — Privacy in public** (privasi di ruang publik). Gaji karyawan
rahasia di BNB Chain. Tagline resmi yang ditetapkan pendiri pada
19 Desember 2026: transaksinya dan aturannya publik di smart chain
(jaringan blockchain) dan bisa diverifikasi siapa pun, tapi gaji siapa
berapa tetap privat.

Dibuat untuk **BNB Chain Privacy Hackathon**, track **AnomaPay**
("Onchain Privacy Made Easy", pool hadiah $10.000). Proyek draf di
HackQuest: https://www.hackquest.io/projects/Kopay

Kopay membuat perusahaan bisa menyetor gaji bulanan di BSC (BNB Smart
Chain). **Setiap setoran membuat kontrak pool rahasia baru yang terpisah,
milik perusahaan itu sendiri**, untuk form/siklus gaji setoran tersebut
(keputusan pendiri: "setiap setoran pool berbeda kontrak") — tidak ada
satu kontrak raksasa bersama. Kopay hanya perangkat lunak, tidak pernah
jadi kustodian (pemegang dana), tidak punya kunci admin, dan tidak bisa
menarik dana pool. Setiap karyawan hanya bisa mengklaim dengan tanda
tangannya sendiri, ke alamat mana pun yang dia pilih. Jumlah gaji dan
penerimanya tersembunyi dari publik, sedangkan perusahaan tetap punya
laporan gajinya sendiri. Kalau karyawan kehilangan HP, pemulihan jarak
jauh dengan penjaga 2-dari-3 (perusahaan memverifikasi identitas di
sistem HR-nya sendiri, misalnya lewat video call, tapi tidak pernah bisa
memberi akses sendirian; tidak ada data identitas yang masuk ke Kopay)
mengembalikan akses sesudah masa tunggu keamanan.

**Kopay tidak memegang data perusahaan dan tidak memegang data
karyawan. Kopay hanya menjalankan privasi gaji karyawan.**

## Desain keamanan pool

Pool adalah wadah dana gaji rahasia milik perusahaan.

- **Satu kontrak pool per setoran (isolasi sejak desain).** Setiap
  setoran membuat kontrak pool baru yang terpisah, milik perusahaan itu,
  untuk siklus gaji setoran tersebut, dengan batas maksimum (cap) yang
  ditetapkan tim Finance-nya; setoran di atas batas ditolak. Tidak ada
  satu kontrak raksasa bersama. Bug atau serangan pada satu pool hanya
  bisa mengancam dana setoran itu — bukan setoran lain, bukan perusahaan
  lain, dan bukan siklus berikutnya. Setoran berikutnya memakai kontrak
  baru yang bisa membawa perbaikan cetakan terbaru.
- **Satu cetakan teraudit, dicap per setoran.** Setiap pool adalah
  salinan persis dari satu cetakan pool yang diaudit sekali; siapa pun
  bisa memverifikasi pool itu cocok dengan sidik jari cetakan teraudit.
  Audit ulang hanya perlu bila cetakannya sendiri berubah, bukan untuk
  setiap pool, perusahaan, atau setoran.
- **Pool lama tetap bisa diklaim, tanpa kedaluwarsa.** Catatan gaji yang
  sudah terbuka di pool lama tetap berlaku sampai karyawan
  mengklaimnya. Karyawan yang menyimpan gaji beberapa bulan punya
  catatan di beberapa pool; aplikasi menampilkan total saldo yang bisa
  dia klaim.
- **Respons bila ada bug.** Kalau bug ditemukan di sebuah pool, setoran
  baru ke pool itu dihentikan dan perusahaan memakai pool baru untuk
  setoran berikutnya.
- **Tanpa kunci admin, tanpa upgrade.** Tidak ada siapa pun — bukan
  Kopay, bukan HRD, bukan Finance — yang bisa menguras pool atau
  mengubah aturannya sesudah dana masuk, termasuk biaya layanan yang
  disepakati (0,75% dari setoran).
- **Jalan keluar terikat tanda tangan, anti-putar-ulang (anti-replay).**
  Setiap jalan keluar dana terikat tanda tangan yang mencakup
  perusahaan, pool, bulan gaji, jumlah, alamat tujuan, dan nonce sekali
  pakai (nomor acak yang hanya berlaku satu kali). Tanda tangan klaim
  tidak bisa dipakai ulang untuk bulan, pool, atau penerima lain.
- **Hanya dua jalan keluar.** Karyawan mengklaim bulan yang sudah
  terbuka dengan tanda tangannya sendiri; dana kembali ke perusahaan
  hanya bila Finance menandatangani pembatalan bulan yang belum terbuka
  saat karyawan resign, atau lewat proses kematian terverifikasi di
  bawah. Bahkan perusahaan pemilik pool tidak bisa mengambil kembali
  gaji yang sudah terbuka di luar proses itu.
- **Kalau karyawan meninggal.** Kopay tidak memakai penunjukan ahli
  waris dan tidak mengurus waris (keputusan pendiri). HRD atau Finance
  memverifikasi surat kematian resmi di catatan HR perusahaan sendiri;
  Kopay hanya menerima hasil persetujuannya, tidak pernah menerima surat
  kematian atau data karyawan. Sesudah persetujuan penjaga dan masa
  tunggu dengan notifikasi (seperti pemulihan HP hilang), hak atas
  catatan gaji karyawan beralih ke perusahaan, yang kemudian bisa
  menarik dananya. Penyelesaian dengan keluarga karyawan adalah
  tanggung jawab perusahaan di luar Kopay.
- **Kebijakan beban biaya klaim, dipilih perusahaan.** Saat menyiapkan
  pool, perusahaan memilih siapa menanggung biaya relayer/gas klaim
  karyawan (keputusan pendiri, karena ada perusahaan yang tidak mau
  menanggungnya): **perusahaan membayar** — karyawan menerima gaji utuh
  (pilihan bawaan) — atau **karyawan membayar** — biayanya dipotong dari
  klaim dalam stablecoin yang sama dan ditampilkan transparan di
  pratinjau klaim sebelum tanda tangan. Di kedua pilihan karyawan tidak
  pernah perlu punya BNB: gas abstraction AnomaPay (biaya gas dibayar
  memakai aset gaji itu sendiri) membuat karyawan cukup menandatangani
  maksud klaimnya dan biaya relayer dibayar dalam aset gaji. Kebijakan
  ini bagian dari aturan pool yang disepakati saat setoran; tidak bisa
  diubah sepihak untuk gaji yang sudah disetor, hanya untuk siklus
  setoran berikutnya. Angka biaya di build ini (0,35 USDT) adalah
  estimasi mock (simulasi) sampai relayer Heliax asli tersambung.
- **Rotasi kunci dua langkah.** Pemulihan dimulai dengan persetujuan
  penjaga 2-dari-3 (HRD, Finance, karyawan; opsional Kopay / orang
  kepercayaan), lalu dikonfirmasi hanya sesudah masa tunggu dengan
  notifikasi pembatalan; wallet lama dicabut. Pemulihan adalah fitur
  inti sejak hari pertama.
- **Kalau wallet perusahaan diretas** (keputusan pendiri). Setoran dan
  pembatalan bulan yang belum terbuka butuh persetujuan dua orang
  berbeda di perusahaan (misalnya Finance mengajukan, pejabat kedua
  menyetujui), jadi satu kunci Finance yang bocor tidak bisa sendirian
  membatalkan gaji atau menguras pool. Perusahaan tidak punya kunci
  admin atas gaji yang sudah terbuka — pool tidak punya kunci admin dan
  tidak bisa di-upgrade, dan Kopay bukan kustodian. Batas pool yang
  ditetapkan Finance membatasi paparan maksimum dari setoran tidak sah,
  dan setoran di atas batas ditolak. Pembatalan dan perubahan aturan
  ditulis ke catatan audit terenkripsi dan memicu notifikasi; aturan
  tidak bisa diubah sepihak untuk gaji yang sudah disetor, hanya untuk
  siklus setoran berikutnya. Kalau kunci perusahaan diduga bocor,
  perusahaan membekukan pengajuan baru dan mengganti penandatangannya
  lewat proses penjaga dengan masa tunggu, sementara catatan gaji yang
  sudah terkunci di pool tetap milik karyawan.
- Batas jujurnya: isolasi per setoran membatasi seberapa banyak yang
  bisa diancam satu bug; ini pencegahan, bukan janji dana tidak akan
  pernah hilang. Kopay tidak menawarkan dana diasuransikan atau sistem
  yang tidak bisa diretas; audit dilakukan sebelum setoran asli dalam
  jumlah besar.

## Privasi dengan kepatuhan

**Privacy for employees, transparency for compliance** (privasi untuk
karyawan, transparansi untuk kepatuhan). Kopay adalah infrastruktur
gaji untuk perusahaan terverifikasi — bukan mixer (alat pencampur dana),
dan bukan cara menyembunyikan asal dana. Perorangan yang mau mencuci
uang tidak punya pintu masuk ke Kopay: dia harus menjalankan perusahaan
asli, mendaftarkan karyawan asli, dan menyetor gaji asli, yang justru
membuat dananya makin terlacak, bukan makin tersembunyi.

- **Tidak ada KYC atau data perusahaan yang disebar ke Kopay**
  (keputusan pendiri, 18 Des 2026). KYC adalah verifikasi identitas.
  Kopay tidak menerima atau menyimpan KYC perusahaan, profil
  perusahaan, atau data pribadi HRD/Finance; perusahaan menyimpan
  datanya sendiri. Kopay hanya menerima alamat wallet perusahaan, peran
  penandatangan, dan form gaji: Pay Address karyawan beserta jumlah,
  bulan, dan tanggal terbukanya. Pay Address adalah alamat penerima
  rahasia karyawan. Nama dan email karyawan tidak wajib ada di Kopay;
  tetap di sistem HR perusahaan sendiri.
- **Verifikasi tanpa menyerahkan dokumen.** Pihak pemeriksa tepercaya
  memeriksa perusahaan; Kopay hanya menerima hasil lolosnya, dan
  dokumennya tidak pernah melewati atau disimpan Kopay. Batas jujurnya:
  kepatuhan lalu bertumpu pada pemeriksa itu dan perusahaan, jadi hasil
  verifikasinya sendiri harus bisa diaudit.
- **Alamat penyetor terkonfirmasi bersih sebelum transaksi apa pun.**
  Perusahaan lebih dulu memberikan alamat wallet penyetornya; alamat itu
  disaring dari paparan sanksi, kaitan dengan mixer, umur dan aktivitas
  alamat, sumber dana, dan pola transaksi. Hanya sesudah lolos
  perusahaan boleh bertransaksi, dan kontrak pool hanya menerima setoran
  dari alamat penyetor yang sudah disetujui itu. Penyaringan diulang
  berkala dan sebelum setoran besar.
- **Pemulihan adalah satu-satunya pengecualian persetujuan manusia.**
  Pemulihan kehilangan akses butuh kunci 1 dan kunci 2 — dua persetujuan
  penjaga dari set 2-dari-3 (HRD, Finance, karyawan) — ditambah masa
  tunggu dengan notifikasi pembatalan.
- **Tidak ada pool perorangan, tidak ada setoran bebas.** Perorangan
  tidak bisa membuka pool atau menyetor dana sembarangan. Setiap setoran
  harus cocok dengan form gaji: daftar karyawan, jumlah gaji per bulan,
  dan tanggal setiap bulan terbuka.
- **Sumber dana tetap terlihat.** Total setoran perusahaan publik di
  chain, jadi dari mana uangnya berasal bisa dilacak. Hanya pembagian
  ke gaji perorangan yang tetap privat.
- **Hanya dua jalan keluar dana.** Karyawan yang berhak mengklaim bulan
  yang sudah terbuka dengan tanda tangannya sendiri, atau dana kembali
  ke perusahaan yang sama — Finance membatalkan bulan yang belum
  terbuka, atau proses kematian terverifikasi (surat kematian resmi
  diverifikasi HRD atau Finance di catatan perusahaan sendiri,
  persetujuan penjaga, masa tunggu). Tidak ada jalan keluar ketiga bagi
  orang luar untuk menarik ke alamat sembarangan.
- **Batas pool, jejak audit, bukti selektif.** Setiap pool punya batas
  maksimum yang ditetapkan Finance; setiap setoran, klaim, dan
  pembatalan disimpan di catatan audit terenkripsi; dan auditor atau
  regulator yang berhak bisa ditunjukkan satu siklus gaji tanpa membuka
  gaji setiap karyawan.
- **Urusan internal perusahaan tetap urusan perusahaan.** Besaran gaji,
  siapa saja di daftar karyawan, penipuan karyawan fiktif, sengketa
  internal, dan urusan keluarga adalah tanggung jawab perusahaan. Kopay
  hanya menjaga privasi gaji dan aturan pool yang tertulis di form gaji.
- **Gaji tetap berbentuk crypto.** Kopay tidak pernah mengonversi gaji
  ke rupiah atau mata uang fiat apa pun; gaji tetap dalam stablecoin
  gaji dari setoran sampai klaim.
- **Dua jenis akun.** Akun perusahaan dengan peran penandatangan
  Finance dan HRD, dan akun karyawan yang memegang keyring karyawan itu
  sendiri. Keyring adalah kumpulan kunci rahasia karyawan. Karyawan
  dikenal perusahaan di sistem HR perusahaan sendiri; Kopay hanya
  melihat Pay Address di form gaji. Karyawan privat dari publik dan dari
  sesama karyawan.

**Mencuci uang lewat Kopay sengaja dibuat sulit** (keputusan pendiri,
19 Des 2026). Alamat penyetor wajib terkonfirmasi bersih dulu — sanksi,
kaitan mixer, sumber dana, dan pola transaksi — dan pool hanya menerima
setoran dari alamat yang lolos itu. Setiap setoran harus cocok form gaji
dan di bawah batas pool per setoran yang terisolasi. Dana hanya punya
dua jalan keluar: klaim karyawan yang berhak, atau kembali ke perusahaan
yang sama. Setiap setoran membuat pool baru yang tercatat dan bisa
diaudit, dan tidak ada dana bebas masuk-keluar seperti mixer.

Kepatuhan bertumpu pada penyaringan alamat, pihak pemeriksa dan
perusahaan, serta audit. Kepatuhan di sini adalah komitmen desain, bukan
jaminan hukum. Verifikasi perusahaan, penyaringan, dan kewajiban
pelaporan dijalankan bersama perusahaan operator sebelum gaji asli
berjalan di Kopay.

## Cara menjalankan

Syarat: Node.js 22+.

```bash
npm install
npm run dev        # pengembangan lokal
npm run build      # cek tipe + build produksi
npm run preview    # pratinjau build produksi
```

Konfigurasi opsional: salin `.env.example` ke `.env.local`. Endpoint
publik Anoma dari docs resmi adalah bawaannya; tidak ada nilai
kredensial yang masuk ke repo ini. Kredensial Heliax, begitu terbit,
**hanya untuk server**: jangan pernah menaruh secret (kunci rahasia) di
variabel `VITE_`, karena Vite membundel nilai itu ke JavaScript publik
sisi klien. Repo publik menampilkan aplikasi dan desain keamanannya;
mesin transaksi, relayer, dan kredensial tetap di repo privat Kopay;
data identitas perusahaan dan karyawan tidak pernah dikirim ke Kopay
sama sekali.

## Yang sudah bekerja hari ini

- **Overview (halaman utama)** — model privasi (apa yang tetap privat,
  siapa melihat apa, aturan apa yang ditegakkan), desain keamanan pool
  (satu kontrak pool per setoran, isolasi, pool lama tanpa kedaluwarsa),
  "If the company wallet is hacked" (kalau wallet perusahaan diretas:
  persetujuan dua orang, tanpa kunci admin atas gaji yang sudah terbuka,
  batas pool, audit + notifikasi, penggantian penandatangan), "Privacy
  with compliance" (privasi dengan kepatuhan: hanya perusahaan
  terverifikasi, tidak ada pool perorangan, sumber dana terlihat, dua
  jalan keluar, jejak audit terenkripsi), statistik pool, catatan
  aktivitas, dan status integrasi AnomaPay dengan probe endpoint
  baca-saja (pemeriksaan keterjangkauan tanpa mengubah apa pun).
- **Company dashboard (dasbor perusahaan)** — menambah baris form gaji
  (label demo mensimulasikan tampilan HR perusahaan sendiri; Kopay hanya
  menerima Pay Address, jumlah, bulan, dan tanggal terbuka), menyetor ke
  pool rahasia baru milik perusahaan untuk setoran/siklus itu dengan
  batas yang ditetapkan Finance (setoran di atas batas ditolak),
  menyesuaikan batas, memilih kebijakan beban biaya klaim (perusahaan
  membayar, bawaan, atau karyawan membayar), dan membatalkan bulan yang
  belum terbuka saat resign (dana kembali ke perusahaan; bulan yang
  sudah terbuka tetap milik karyawan).
- **Employee view (tampilan karyawan)** — membuat keyring SDK Anoma asli
  secara lokal, membagikan Pay Address, melihat pratinjau setiap klaim
  (gaji, estimasi biaya klaim, jumlah yang diterima sesuai kebijakan
  biaya perusahaan), dan mengklaim bulan yang terbuka ke alamat pilihan
  sendiri. Mengklaim bulan yang terkunci ditolak walau tanda tangannya
  sah.
- **Recovery (pemulihan)** — melaporkan HP hilang, verifikasi HRD,
  persetujuan penjaga 2-dari-3 (HRD, Finance, karyawan; opsional Kopay /
  orang kepercayaan), masa tunggu dengan notifikasi pembatalan, lalu
  rotasi kunci dan pencabutan wallet lama. Layar yang sama menyatakan
  proses kematian: tanpa penunjukan ahli waris; HRD atau Finance
  memverifikasi surat kematian resmi di catatan perusahaan sendiri, dan
  sesudah persetujuan penjaga dan masa tunggu, hak atas catatan gaji
  beralih ke perusahaan.
- **Saklar Public Eye (mata publik)** — berpindah antara yang dilihat
  publik (jumlah dan identitas tertutup) dan tampilan pemilik, di semua
  layar.
- **Connect wallet (sambung wallet)** — konektor injected wagmi untuk
  BSC / BSC testnet, baca-saja. Tidak ada transaksi yang dikirim dari
  build ini.
- Biaya layanan: 0,75% dari setoran perusahaan. Biaya relayer klaim
  terpisah dan mengikuti kebijakan beban biaya klaim perusahaan di atas
  (estimasi mock 0,35 USDT per klaim di state demo).

## Arsitektur: mock vs adapter Anoma

Semua layar berbagi satu penyimpan state (`src/lib/store.tsx`) supaya
alur perusahaan, karyawan, dan pemulihan tetap konsisten. Batas
adapternya ada di `src/lib/anoma.ts`:

- **Adapter mock (bawaan)** — mesin state lokal yang menjalankan aturan
  Kopay persis: batas pool, pembukaan bulan, catatan gaji sekali pakai,
  pembatalan resign, pemulihan penjaga. Keyring dan Pay Address asli
  (SDK, lihat di bawah); state pool dan klaim disimulasikan. Placeholder
  `kopay_mock_` hanya cadangan berlabel bila pembuatan kunci SDK gagal
  di browser.
- **Endpoint live (baca-saja)** — dikonfigurasi dengan endpoint publik
  dari docs resmi Anoma (docs.anoma.net/build-simple-app):
  - backend `https://backend.anoma.money`
  - indexer `https://indexer.anoma.money`
  - envio `https://envio.anoma.money/v1/graphql`

  Mode live hanya menjalankan probe keterjangkauan baca-saja. Panggilan
  yang memindahkan nilai (mint / transfer / burn, yaitu setor / transfer
  / tarik) tetap dimatikan sampai Heliax mengonfirmasi kredensial
  hackathon dan ada persetujuan eksplisit. Tidak ada transaksi mainnet
  dan tidak ada dana asli yang dipakai di build ini.

SDK: `@anomaorg/anoma-app-sdk@2.0.1`, dijalankan baca-saja pada
18 Des 2026 sesudah konfirmasi eksplisit. Temuan runtime (docs
menjelaskan permukaan API yang lebih lama):

- `initSdk()` ada (docs: `initWasm`); di Node gagal dengan
  `fetch failed` saat memuat binary WASM-nya, yang diselesaikan build
  browser sebagai aset.
- `createUserKeyring()` + `getPayAddressFromKeyring()` bekerja offline:
  Pay Address asli 184 karakter terbentuk, `isValidPayAddress`
  menghasilkan `true`, dan `decodePayAddress` memutar balik empat kunci
  publiknya. Alur Employee dan Recovery sekarang memakai ini beneran.
- `allSupportedChains`, `IndexerClient`, `EnvioClient`, dan
  `TransferBackendClient` **tidak ada** di ekspor v2.0.1. Konfigurasi
  chain (termasuk BSC dan `forwarderAddress`-nya) adalah
  `SupportedChainConfig` yang diberikan respons konfigurasi jaringan
  backend — jadi membuktikan BSC dari runtime, dan setoran/klaim/
  penarikan apa pun, butuh akses backend.

## Status jujur (19 Des 2026)

- Ini adalah **kerangka aplikasi yang bekerja dengan state pool mock dan
  keyring SDK asli**, belum transfer privat asli. Catatan gaji dan klaim
  disimulasikan lokal; pembuatan keyring/Pay Address adalah SDK asli.
- **Kontrak pool sudah ditulis, diserang, diperbaiki, dan terbukti lokal
  (19 Des 2026):** satu pool per setoran milik perusahaan, hanya penyetor
  terkonfirmasi yang bisa menyetor, batas pool, catatan gaji berupa
  komitmen (nominal tidak tersimpan terbuka), klaim sekali oleh pemilik
  sesudah bulan terbuka ke alamat bebas, pembatalan finance hanya bulan
  belum terbuka, biaya layanan 0,75%, tanpa kunci admin, tanpa upgrade.
  Serangan sibro membuktikan versi pertama bisa dikuras finance sendirian
  lewat `addNote` (9.925 -> 0 tUSDT, High). Sudah diperbaiki: `addNote`
  dihapus — catatan hanya lahir dari batch yang diajukan finance (hash
  daftar catatan + total agregat) dan disetujui approver persis itu,
  sesudah setoran masuk; total kewajiban tidak boleh melebihi saldo pool
  sesudah biaya dan satu batch tidak bisa menyelesaikan lebih dari total
  yang disetujui; persetujuan setoran menyebut nominal persis dan usulan
  yang menunggu tidak bisa ditimpa; hanya company itu sendiri yang bisa
  mendaftarkan pool atas namanya di factory (`msg.sender == company` —
  sibro membuktikan guard company-atau-finance sebelumnya bisa dilewati
  karena finance parameter bebas yang bisa dinamai orang asing sebagai
  dirinya); akuntansi setoran mengukur jumlah
  bersih yang diterima dan menolak token fee-on-transfer. Salt catatan
  WAJIB acak entropi tinggi (>=128 bit, tidak diturunkan dari data gaji)
  atau nominal bisa ditebak dari komitmen publik. Tidak ada batch yang
  bisa mengunci pool (ronde 3 sibro, Medium ketersediaan): usulan batch
  yang menunggu bisa dibatalkan finance atau approver
  (`cancelNoteBatchProposal`) sehingga batch sampah tidak memblokir gaji
  selamanya, dan batch yang sudah disetujui tapi belum diaktivasi bisa
  dibatalkan dua orang, kewajibannya terlepas kembali ke surplus dan
  catatannya tidak pernah bisa diaktivasi/diklaim sesudahnya.
  `forge test`:
  **27 lulus, 0 gagal** (13 asli + 8 regresi serangan + 3 test rescue
  surplus + 2 regresi batal batch ronde 3 + suite invariant Foundry 64 run/2.048 panggilan handler yang
  membuktikan total kewajiban <= saldo pool dan surplus == saldo - total
  kewajiban di bawah transfer, batch, klaim, batal, rescue, dan warp
  acak). Kelebihan saldo di atas kewajiban berjalan (mis. transfer
  langsung ke pool) hanya bisa diselamatkan kembali ke perusahaan,
  dibatasi saldo - total kewajiban, dengan dua orang menyetujui nominal
  persis; dana catatan karyawan tidak bisa disentuh rescue.
- **Sudah di-deploy ulang dan diisi di BSC testnet (chain 97,
  19 Des 2026):** MockUSDT `0x8059F6F0256C01F7E52aF6Bd6F62F13107Bf4B05`, KopayPoolFactory
  `0xB52dB3346fEa18450c809feF385498E7fb86249F`, KopayPool (setoran ini) `0x8cE5E4Ca72188C83c296bAB66609a66352E72C8F`.
  Setoran 10.000 tUSDT; saldo pool terverifikasi on-chain 9.925 tUSDT
  sesudah biaya layanan 75 tUSDT, total kewajiban 5.400 tUSDT, satu
  catatan terbuka 3.000 tUSDT dan satu terkunci 2.400 tUSDT (+30 hari)
  di dalam batch yang disetujui dua orang; simulasi klaim catatan
  terkunci revert `note locked`; orang asing yang menamai dirinya finance
  dan finance yang bukan company sama-sama revert `only company` di
  `createPool`, terverifikasi on-chain; guard batal batch juga
  terverifikasi on-chain lewat simulasi (orang asing batal revert
  `only finance or approver`, membatalkan batch yang sudah aktif revert
  `batch already activated`). Pool lama
  `0x555536ecF9d7ff2fde0A4F5Ec45C56b6391Ee8BA` (dan pool sebelumnya
  `0xea71777A9c611a392F40221747ad29FA464e1c0D`,
  `0xdE67233bD254199fac2B3d458127d8763677d92e` serta pool pertama
  `0x10485e20Af7449Ed475Df96a9Ca4D392B4282eF0`) sudah digantikan — jangan
  dipakai. Token uji tidak bernilai, tidak ada dana asli. Paket uji:
  `contracts/PAKET-UJI-TESTNET.md`.
- Kredensial Heliax (backend / indexer / Envio) **belum terbit**;
  permintaan pengarahan sudah diposting di grup Telegram resmi BNB Hack
  dan menunggu balasan. Prasyarat docs menyatakan "contact Heliax for
  credentials" (hubungi Heliax untuk kredensial), jadi endpoint publik
  mungkin memakai allowlist (daftar izin) atau batas laju.
- Probe endpoint dari VM build pada 18 Des 2026: ketiga endpoint publik
  menghasilkan `curl: (52) Empty reply from server` (HTTP 000),
  sedangkan docs.anoma.net, anoma.net, anomapay.app, dan npm semuanya
  menghasilkan HTTP 200 dari jaringan yang sama. Jadi akses keluar umum
  bekerja; apakah anoma.money menolak jaringan ini atau butuh allowlist
  belum terbukti. Tombol probe di aplikasi memeriksa ulang dari browser
  pengunjung.
- Yang benar-benar butuh Heliax: konfigurasi jaringan backend
  (konfigurasi chain BSC + forwarder), pengambilan resource dari
  indexer, dan mint/transfer/burn yang memindahkan nilai apa pun.
  Keyring + Pay Address lokal tidak butuh kredensial.
- Catatan keamanan: AnomaPay menghentikan setoran pada 16 Des 2026
  karena masalah RISC Zero dan melaporkan pemulihan di hari yang sama —
  alasan lain build ini baca-saja sampai akses terkonfirmasi. Kopay
  tidak menjanjikan dana diasuransikan atau sistem yang tidak bisa
  diretas; perlindungannya adalah pencegahan (isolasi pool per setoran,
  batas pool, audit, tanpa kunci admin).

## Kepemilikan dan lisensi

Kopay dimiliki oleh **Ahmad Hosen** (© 2026, semua hak dilindungi —
lihat [LICENSE](LICENSE)). Mengirim Kopay ke BNB Chain Privacy
Hackathon tidak mengalihkan kepemilikan atau hak kekayaan intelektual
apa pun; lisensi apa pun ke penyelenggara/sponsor terbatas untuk
meninjau, menguji, menilai, dan memamerkan submisi, sesuai Syarat
Layanan HackQuest. Tidak ada pemakaian, penyalinan, perubahan, atau
penyebaran ulang yang diizinkan tanpa izin tertulis Ahmad Hosen
sebelumnya. Komponen pihak ketiga tetap di lisensinya masing-masing.

## Daftar periksa submisi (tenggat 15 Jan 2027, 23:59 UTC)

- [x] Pendaftaran HackQuest + proyek draf
- [x] Kerangka aplikasi dengan alur produk lengkap (repo ini)
- [x] Keyring + Pay Address SDK asli (offline, terverifikasi baca-saja)
- [ ] Kredensial Heliax → konfigurasi chain backend, setoran, klaim,
  penarikan
- [ ] Website aplikasi publik
- [ ] Postingan X memperkenalkan Kopay
- [ ] Video pitch
- [ ] Centang ulang track AnomaPay saat submit final dan verifikasi
  tersimpan
