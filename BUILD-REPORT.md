# BUILD-REPORT — Ember Clash

Entry name: **Ember Clash** — Kira the Ember Fox vs Bram the Stone Golem.
Bounty: best-two-player-fighting-game-20261129-1200 (pot $100, juara 1 $20).
Build session: 29 Nov 2026, dimulai ~19:06 WIB (setelah entries dibuka 19:00 WIB).

## Game

Game fighting 2 pemain orisinal, satu layar, canvas 2D prosedural (tanpa aset
pinjaman, tanpa nama/karakter/musik game komersial). Dua petarung dengan
siluet dan warna beda jelas — Kira si rubah api (oranye, ramping, telinga +
ekor) vs Bram si golem batu (abu-biru, lebar, bahu batu + sambungan bercahaya)
— di arena tebing saat matahari terbenam yang kontras dan tidak mengganggu
sprite. Health bar, timer 60 detik, pip kemenangan ronde, best-of-3 (pertama
menang 2 ronde). Ronde berakhir dengan layar "K.O.!" + nama pemenang; match
berakhir dengan layar "<NAMA> WINS!" dan rematch lewat klik/Enter.

Gerakan (tiap jurus punya startup / active / recovery berbeda):
- Jab — jangkauan 84 px, damage 5, startup 4f, recovery 8f (cepat, pendek).
- Kick — jangkauan 122 px, damage 9, startup 8f, recovery 14f.
- Heavy — jangkauan 158 px, damage 14, startup 14f, recovery 24f (jauh, sakit,
  recovery lama — mudah dihukum kalau meleset).
- Special — projectile (Ember Bolt / Stone Shard), damage 10, cooldown 3 detik.
- Lompat dan block (block menahan semua damage kecuali chip 1–3 + knockback
  kecil, dengan animasi perisai yang terbaca).

Feel: hit-stop 3–6 frame saat kena, hit sparks di titik benturan, screen
shake, knockback, flash putih saat kena, suara synth WebAudio (pukulan, block,
lompat, special, K.O., plus loop bass sederhana). Input buffer 9 frame —
jurus yang ditekan sedikit lebih awal tetap keluar.

Kontrol (satu keyboard, didokumentasikan di layar start):
- P1 (Kira): A/D gerak, W lompat, S block, F jab, G kick, H special.
- P2 (Bram): panah kiri/kanan gerak, panah atas lompat, panah bawah block,
  "," jab, "." kick, "/" special.
- Mouse/Enter: mulai, pause (P/Esc), rematch.

## File

| File | Ukuran | Pekerjaan |
|---|---|---|
| game/index.html | 836 byte | Halaman game, muat module dari game/src/ |
| game/src/config.js | 2.651 byte | Konstanta, data petarung, data jurus |
| game/src/input.js | 3.548 byte | Keyboard + mouse, buffer input |
| game/src/fighter.js | 5.132 byte | State machine petarung |
| game/src/combat.js | 3.331 byte | Hitbox, jangkauan, damage, block, projectile |
| game/src/render.js | 19.573 byte | Gambar petarung, stage, sparks, HUD |
| game/src/audio.js | 3.542 byte | Synth WebAudio |
| game/src/main.js | 9.324 byte | Game loop, ronde, timer, skor |
| game/src/shots.js | 3.962 byte | Mode deterministik ?shot= untuk screenshot |
| main.ts | ~10 KB | Hand-in: salin game/ + screenshots/, tulis dossier.json (komentar header ditulis ulang; vendor/makefun-game.ts byte-identik starter) |
| screenshots/1-cover.jpg | 67.850 byte | Clash: jab vs kick + sparks |
| screenshots/2-fight.jpg | 107.695 byte | Layar start + kontrol kedua pemain |
| screenshots/3-special.jpg | 67.552 byte | Ember Bolt melayang, Bram block |
| screenshots/4-ko.jpg | 74.449 byte | K.O.! Bram rebah, Kira menang ronde 1 |

Semua screenshot 1280x720 px, render asli dari kode game di headless
Chromium (mode ?shot=, seed 7, deterministik), bukan edit/komposit.
Semua referensi di game/ adalah file lokal — tidak ada network request.

## Brief juri — cara masing-masing dipenuhi

1. Game fighting 2 pemain lengkap: dua petarung satu layar, health bar, jurus
   dengan jangkauan berbeda, ronde berakhir dengan pemenang — terlihat jelas
   di keempat screenshot (cover = clash, 4-ko = layar K.O. + pemenang).
2. Fun & depth: 4 jurus dengan reach/recovery berbeda (84/122/158 px;
   recovery 8/14/24 frame), block + chip damage, special ber-cooldown,
   matchup yang bisa dipelajari (heavy jauh tapi mudah dihukum).
3. Feel & polish: hit-stop 3–6 frame, sparks di titik benturan, block
   terbaca (perisai + animasi guard), input buffer 9 frame, screen shake.
4. Look & originality: Kira vs Bram orisinal (bukan karakter komersial),
   stage matahari terbenam yang tidak mengganggu sprite, sparks yang
   mendarat tepat di titik benturan.
5. Structure: source terpecah 8 file, satu file satu pekerjaan, nama sesuai
   fungsinya (lihat tabel di atas).

## Verifikasi lokal

- `node --check` semua 8 modul game/src: 8/8 OK (parse sebagai ES module).
- Test logika Node (`test-combat.mjs`, fighter.js + combat.js): **15 passed,
  0 failed** — jalan, lompat + mendarat, jab kena di jarak dekat dan meleset
  di luar jangkauan, heavy menjangkau lebih jauh dari jab, block hanya chip,
  heavy KO di health rendah, projectile special kena, cooldown special jalan,
  frame data heavy lebih lambat dari jab.
- Play-test live di headless Chromium via CDP (`test-live.mjs`, keyboard
  event asli): **12 passed, 0 failed** — title load, Enter mulai fight,
  timer jalan, P1 jalan (A/D), lompat (W), jab mengurangi health P2, block P2
  hanya chip, special P2 melempar projectile + cooldown, ronde berakhir
  banner K.O. + kemenangan ronde tercatat. Zero console error selama
  load maupun play.
- Screenshot: 4/4 render asli ?shot=, 1280x720, masing-masing ≤256 KiB,
  diperiksa visual (cover clash, start, special, KO).
- `node main.ts` 2x (MAKEFUN_OUTPUT_DIR berbeda): output **byte-identik**
  (diff -r kosong, sha256 semua file sama). dossier.json 478.324 byte
  (< 1,5 MiB).
- game/index.html 836 byte (≤1 MiB); game/ total 51.899 byte.
- Tanpa network request: grep game/ tidak menemukan URL eksternal; tidak ada
  failed request di log Chromium.

## Cara mereproduksi

```sh
cd entry
node serve.ts --port 8901        # lalu buka http://localhost:8901/
# Screenshot (seed 7, deterministik):
#   ?shot=clash / ?shot=start / ?shot=special / ?shot=ko
node test-combat.mjs             # 15 test logika
node test-live.mjs http://localhost:8901/index.html?seed=7   # 12 test live (CDP)
MAKEFUN_OUTPUT_DIR=/tmp/out1 node main.ts
MAKEFUN_OUTPUT_DIR=/tmp/out2 node main.ts
diff -r /tmp/out1 /tmp/out2      # harus kosong (byte-identik)
```

## Status

Entry SELESAI + terverifikasi lokal. BELUM dibuat repo, BELUM push, BELUM
submit — menunggu persetujuan Dims.
