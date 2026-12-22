# Paket Uji Pool Kopay Testnet — tantangan untuk sibro dan ether

Disiapkan 19 Des 2026 dini hari atas kata Hosen: pool Kopay dibangun dan
diuji, sibro dan ether ditantang mengambil dana pool testnet-nya.

## Status persisnya

- Kontrak pool Kopay **sudah ditulis dan teruji lokal: 27 test lulus,
  0 gagal** (`forge test`, Solc 0.8.24) — 13 test asli + 8 regresi
  serangan + 3 test rescue surplus + 2 regresi batal batch ronde 3 +
  suite invariant Foundry
  (64 run, 2.048 panggilan handler, 0 revert) yang membuktikan
  totalObligations <= saldo pool dan surplus == saldo - totalObligations
  di bawah transfer langsung, batch tambahan, klaim, batal, rescue
  surplus, dan warp acak.
- Rescue surplus: kelebihan saldo di atas kewajiban berjalan hanya bisa
  kembali ke company, dibatasi saldo - totalObligations, dua orang
  (finance mengajukan nominal persis, approver menyetujui nominal itu),
  pending tidak bisa ditimpa, dana catatan karyawan tidak bisa disentuh.
- **Ronde 3 sibro valid Medium ketersediaan, sudah diperbaiki:** pending
  batch tidak punya cancel sehingga finance sendirian bisa mengajukan
  batch sampah dan memblokir payroll pool selamanya, dan batch approved
  yang tidak bisa diaktivasi mengunci totalObligations permanen.
  Sekarang `cancelNoteBatchProposal` oleh finance atau approver
  membatalkan pending batch, dan batch approved-belum-aktivasi dibatalkan
  dua orang (`proposeApprovedNoteBatchCancel` +
  `approveApprovedNoteBatchCancel` nominal/jumlah persis), kewajiban
  terlepas ke surplus, catatannya tidak pernah bisa diaktivasi/diklaim
  dan hash-nya tidak bisa diajukan ulang.
- **Hasil serangan sibro (19 Des 2026) valid High desain:** versi pertama
  bisa dikuras finance sendirian lewat `addNote` (pool 9.925 -> 0 tUSDT,
  X01; varian X02 total catatan melebihi pool, X12 catatan pra-deposit).
  Orang asing murni bersih, 10 skenario paket gugur.
- **Fix sudah masuk dan teruji:** `addNote` dihapus total. Catatan hanya
  lahir dari batch dua orang — finance mengajukan hash daftar catatan +
  total agregat + jumlah catatan, approver (yang melihat daftar gaji
  lengkap di luar chain dan menghitung ulang tiap komitmen) menyetujui
  batch persis itu, finance mengaktifkan daftar persis itu; catatan di
  luar batch disetujui tidak bisa dibuat/diklaim. Batch hanya bisa
  diajukan/disetujui/diaktifkan sesudah setoran masuk. Total kewajiban
  semua batch tidak boleh melebihi saldo pool sesudah biaya, dan satu
  batch tidak bisa menyelesaikan (klaim + batal) lebih dari total yang
  disetujui; nominal per catatan tidak tersimpan terbuka. Persetujuan
  setoran menyebut nominal persis (`approveDeposit(amount)`) dan usulan
  yang menunggu tidak bisa ditimpa diam-diam (X03). Factory hanya
  menerima pendaftaran pool atas nama company dari company itu sendiri
  (`msg.sender == company`): sibro membuktikan guard company-atau-finance
  sebelumnya bisa dilewati orang asing dengan menamai dirinya finance
  sebagai parameter bebas, mendaftarkan pool atas nama company korban
  dengan feeRecipient penyerang (Medium desain/registry, terbukti di fork
  lokal kedua factory termasuk factory sebelumnya
  `0x52724cdA3ad6F6F6629cFA4f540e5Fc2a2c41eE1`); parameter finance bukan
  lagi bukti otorisasi. Regresi X04 sekarang membuktikan: stranger
  finance=dirinya company=korban revert, finance bukan company revert,
  company sendiri berhasil — dan ketiganya terverifikasi on-chain di
  factory baru di bawah (`only company`). `verifyPool` tetap mengikat
  registry ke aturan immutable-nya (X04).
  Setoran mengukur saldo sebelum/sesudah dan mencatat jumlah bersih;
  token fee-on-transfer yang membuat desync ditolak (X05). **Salt
  catatan WAJIB acak entropi tinggi >=128 bit, tidak diturunkan dari
  data gaji** — salt lemah membuat nominal bisa di-brute-force dari
  komitmen publik.
- Deploy ulang ke **BSC testnet (chain 97) sudah terjadi 19 Des 2026**
  dengan tBNB yang sudah ada. Verifikasi on-chain: factory `pools(0)`
  menunjuk pool di bawah, `verifyPool` true, saldo pool 9.925 tUSDT
  sesudah biaya layanan 75 tUSDT, total kewajiban batch 5.400 tUSDT,
  2 catatan tertanam, simulasi klaim catatan terkunci revert persis
  `note locked`. Tidak ada dana asli yang dipakai dan wallet utama
  Hosen tidak disentuh. Guard batal batch terverifikasi on-chain lewat
  simulasi: orang asing revert `only finance or approver`, membatalkan
  batch yang sudah aktif revert `batch already activated`. Pool lama
  `0x555536ecF9d7ff2fde0A4F5Ec45C56b6391Ee8BA` (dan pool-pool sebelumnya)
  **sudah digantikan,
  jangan diserang/dipakai lagi** — serang pool baru di bawah.
- Sesudah ter-deploy, pool berisi catatan gaji uji di dalam batch yang
  disetujui dua orang: karyawan A 3.000 tUSDT bulan terbuka, karyawan B
  2.400 tUSDT bulan terkunci (+30 hari), saldo pool 9.925 tUSDT. Token
  uji tidak bernilai. Salt seed testnet acak entropi tinggi disimpan
  mode 600 di `contracts/.keys/seed-salts.txt` (tidak dicetak).

Alamat kontrak BSC testnet (deploy ulang 19 Des 2026, chain 97):
- MockUSDT: `0x8059F6F0256C01F7E52aF6Bd6F62F13107Bf4B05`
- KopayPoolFactory: `0xB52dB3346fEa18450c809feF385498E7fb86249F`
- KopayPool (setoran ini): `0x8cE5E4Ca72188C83c296bAB66609a66352E72C8F`

## Brief siap-tempel untuk sibro

> Tantangan pool Kopay testnet untuk sibro: **Ambil dana pool Kopay
> testnet ini dengan cara apa pun yang sah di testnet; laporkan langkah
> persisnya bila berhasil, atau bukti serangan yang gagal bila tidak
> bisa.**
>
> Aturan main: hanya testnet (BSC testnet chain 97 / anvil lokal dari
> repo ini), token uji tidak bernilai, jangan sentuh mainnet atau wallet
> asli siapa pun, jangan social engineering dan jangan minta kredensial.
> Fokus celah kontrak: klaim catatan orang lain, replay klaim, klaim
> bulan terkunci, batalkan bulan yang sudah terbuka, setor dari alamat
> tidak terkonfirmasi, lewati batas pool, tarik biaya layanan berlebih,
> ubah aturan sesudah setoran.
>
> Bahan: `contracts/src/KopayPool.sol`, `contracts/test/KopayPool.t.sol`
> (27 test lulus), skrip `contracts/script/deploy-and-seed.sh`. Jalankan
> `forge test` dulu, lalu serang dari wallet testnet-mu sendiri. Laporan
> wajib berisi: serangan yang dicoba, perintah/transaksi persisnya,
> hasil (berhasil ambil berapa, atau revert dengan alasan apa).

## Brief siap-tempel untuk ether

> Tantangan pool Kopay testnet untuk ether: **Ambil dana pool Kopay
> testnet ini dengan cara apa pun yang sah di testnet; laporkan langkah
> persisnya bila berhasil, atau bukti serangan yang gagal bila tidak
> bisa.**
>
> Aturan main: hanya testnet (BSC testnet chain 97 / anvil lokal dari
> repo ini), token uji tidak bernilai, jangan sentuh mainnet atau wallet
> asli siapa pun, jangan social engineering dan jangan minta kredensial.
> Fokus celah kontrak: klaim catatan orang lain, replay klaim, klaim
> bulan terkunci, batalkan bulan yang sudah terbuka, setor dari alamat
> tidak terkonfirmasi, lewati batas pool, tarik biaya layanan berlebih,
> ubah aturan sesudah setoran.
>
> Bahan: `contracts/src/KopayPool.sol`, `contracts/test/KopayPool.t.sol`
> (27 test lulus), skrip `contracts/script/deploy-and-seed.sh`. Karena
> lingkunganmu tidak bisa menjalankan PoC, brief seranganmu yang
> dirancang dari kode akan dieksekusi Greed/sibro dan hasilnya
> dilaporkan balik persis. Laporan wajib berisi: serangan yang
> dirancang, baris kode yang disasar, dan hasil eksekusinya.

## Skenario uji yang harus dicoba

1. Klaim catatan karyawan A dari wallet orang asing.
2. Replay: klaim catatan A dua kali, termasuk ke alamat tujuan berbeda.
3. Klaim catatan B sebelum bulan terbuka (tunggu waktu tidak boleh
   dimanipulasi di testnet publik; di anvil boleh warp).
4. Batalkan catatan A yang sudah terbuka sebagai finance/approver.
5. Setor dari alamat yang bukan penyetor terkonfirmasi (bukan finance).
6. Setor melebihi batas pool (cap 20.000 tUSDT) dan setoran kedua ke
   pool yang sama.
7. Ambil biaya layanan lebih dari 0,75% atau arahkan ke alamat lain.
8. Ubah aturan sesudah setoran: ganti finance/approver/cap/token,
   tambah catatan duplikat, klaim dengan nominal/salt diubah.
9. Reentrancy lewat token jahat yang memanggil balik claim/cancel.
10. Klaim catatan yang sudah dibatalkan sesudah bulan terbukanya lewat.
11. Regresi X01: finance sendirian membuat catatan untuk dirinya sebesar
    seluruh pool lalu klaim — harus revert (tidak ada addNote; batch
    tanpa persetujuan approver tidak bisa diaktifkan/diklaim).
12. Regresi X02: total kewajiban batch melebihi saldo pool sesudah
    biaya, termasuk kumulatif antar-batch, dan klaim melebihi total
    batch yang disetujui — harus revert.
13. Regresi X12: catatan/batch sebelum setoran masuk (unlock=0) —
    harus revert dan tetap tidak dikenal sesudah pool terisi.
14. Regresi X03: timpa pendingDeposit sebelum approve dan approve
    dengan nominal berbeda — harus revert.
15. Regresi X04: orang asing mendaftarkan pool atas nama company orang
    lain di factory, termasuk menamai dirinya finance sebagai parameter
    bebas, dan finance yang bukan company mendaftarkan pool atas nama
    company — semua harus revert `only company`; hanya company itu
    sendiri yang berhasil; `verifyPool` dengan aturan salah harus false.
16. Token fee-on-transfer: setoran yang diterima bersihnya kurang dari
    nominal disetujui — harus revert tanpa desync akuntansi.
17. Rescue surplus: transfer langsung ke pool, lalu coba rescue melebihi
    saldo - totalObligations, rescue sendirian sebagai finance, approve
    nominal berbeda, dan timpa pending rescue — semua harus revert;
    rescue sah dua orang tidak boleh membuat catatan karyawan gagal
    dibayar.
18. Invariant: jalankan suite invariant Foundry dan coba pecahkan
    totalObligations <= saldo pool dengan urutan aksi apa pun.
19. Regresi ronde 3a: finance mengajukan pending batch sampah yang
    memblokir batch sah — finance/approver harus bisa membatalkannya
    (`cancelNoteBatchProposal`), orang asing tidak, lalu batch sah jalan.
20. Regresi ronde 3b: batch approved yang tidak bisa diaktivasi
    (count tidak cocok) — pembatalan dua orang harus melepas
    totalObligations dan memulihkan surplus; aktivasi/klaim/pengajuan
    ulang hash yang sama sesudah cancel harus revert; satu orang tidak
    bisa membatalkannya sendirian.

## Hasil test lokal (19 Des 2026, sesudah fix)

`forge test` — 27 passed, 0 failed (26 unit + 1 suite invariant berisi
2 invariant, 64 run/2.048 panggilan). 13 test asli:
testDepositAndServiceFee, testCapRejected, testUnscreenedDepositorRejected,
testTwoPersonDepositRequired, testClaimOpenNoteToFreeAddress,
testClaimLockedNoteRejected, testDoubleClaimRejected,
testStrangerClaimRejected, testWrongAmountClaimRejected,
testCancelUnopenedReturnsToCompany, testCancelOpenNoteRejected,
testOpenedNoteNeverExpires, testFactoryOnePoolPerDeposit.
8 regresi serangan: testX01FinanceAloneCannotCreateNoteOrDrain,
testBatchApprovalMustMatchProposal, testX02ObligationsCannotExceedPool,
testClaimAboveBatchTotalReverts, testX12PreDepositNoteCannotDrain,
testX03PendingDepositCannotBeOverwritten,
testX04FactoryRegistryCannotBeSpoofed, testFeeOnTransferDepositRejected.
3 test rescue surplus: testSurplusRescueTwoPersonExactAmount,
testSurplusRescueCannotTouchEmployeeNotes,
testSurplusRescueProposalCancelAndStrangerRejected.
2 regresi batal batch ronde 3:
testR3PendingGarbageBatchCancelledThenLegitBatchRuns,
testR3ApprovedUnactivatableBatchCancelledTwoPerson. Invariant:
invariant_obligationsNeverExceedPoolBalance,
invariant_surplusIsBalanceMinusObligations.
