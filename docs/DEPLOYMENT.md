# Deployment

Panduan dan rencana deploy Personal Money Tracker ke satu server Linux kecil, diakses privat lewat Tailscale.

## Keputusan

| Hal | Pilihan | Alasan |
|---|---|---|
| Server | Ubuntu 20.04 x86_64, 1 vCPU, ~1 GB RAM, 58 GB disk | Cukup untuk Nuxt + SQLite satu pengguna |
| Laptop (build) | macOS ARM64 | Beda arsitektur dengan server, jadi `node_modules` tidak dibawa; `npm install` dijalankan di server |
| Akses | Tailscale (`tailscale serve`), tanpa domain dan tanpa port web publik | Tidak ada layanan aplikasi yang terekspos ke internet; HTTPS `*.ts.net` otomatis |
| Database | SQLite di `/var/lib/money-tracker/db.sqlite` | Di luar folder release, aman saat deploy ulang |
| Build | Di laptop | `nuxt build` berisiko kehabisan RAM di server 1 GB |
| Process manager | systemd | Bawaan, auto-restart |
| Reverse proxy | Tidak ada | Tailscale menangani HTTPS; Nitro listen di `127.0.0.1:3000` |
| Bot Telegram | Ditunda | Long polling (tanpa port publik) atau webhook self-signed khusus Telegram; diputuskan nanti |

## Arsitektur

```
HP / laptop (Tailscale) ──▶ tailscale serve (HTTPS *.ts.net) ──▶ 127.0.0.1:3000 (Nitro) ──▶ db.sqlite
```

```
/opt/money-tracker/
  releases/<timestamp>/
    server/            # hasil build (+ node_modules produksi, + migrate.mjs)
    public/
    drizzle/           # file migration
  current -> releases/<timestamp>
  backup.sh
/var/lib/money-tracker/db.sqlite     # data (chmod 700, milik moneytracker)
/var/backups/money-tracker/          # backup harian + pre-deploy (.sqlite.gz)
/etc/money-tracker.env               # rahasia, root:root 600
/etc/systemd/system/money-tracker.service
/etc/systemd/system/money-tracker-backup.{service,timer}
```

Aplikasi berjalan sebagai user sistem `moneytracker` (tanpa login shell). Firewall `ufw` hanya mengizinkan port 22.

## Variabel environment (`/etc/money-tracker.env`)

```
NUXT_AUTH_PASSWORD=<password kuat>
NUXT_SESSION_PASSWORD=<openssl rand -base64 48>
NUXT_DATABASE_URL=file:/var/lib/money-tracker/db.sqlite
NITRO_HOST=127.0.0.1
NITRO_PORT=3000
```

Aplikasi menolak start kalau password kosong atau secret session kurang dari 32 karakter.

## Berkas di repo

| Berkas | Fungsi |
|---|---|
| `scripts/migrate.mjs` | Menjalankan migration lewat `drizzle-orm/libsql/migrator`, tanpa `drizzle-kit`. Idempotent |
| `deploy/deploy.sh` | Build, kirim release, install dependency, backup, migrate, ganti symlink, health check, rollback otomatis |
| `deploy/install-units.sh` | Memasang unit systemd dan `backup.sh` ke server |
| `deploy/money-tracker.service` | Service aplikasi (dengan hardening dasar) |
| `deploy/money-tracker-backup.{service,timer}` | Backup harian 03:00 WIB |
| `deploy/backup.sh` | `sqlite3 .backup` + integrity check + gzip, simpan 14 hari |

## Status

| Fase | Isi | Status |
|---|---|---|
| 0 | Prasyarat (server, `.pem`, Tailscale) | Selesai |
| 1 | Persiapan server: swap 1 GB, `ufw`, Node 22, `sqlite3`, Tailscale, user dan folder | Selesai |
| 2 | Berkas deploy di repo (dokumen ini dan folder `deploy/`, `scripts/`) | Selesai |
| 3 | Deploy pertama | Belum |
| 4 | Backup di luar server dan uji restore | Belum |

## Fase 3: Deploy pertama

Prasyarat di Tailscale admin console (sekali): aktifkan **MagicDNS** dan **HTTPS Certificates**.

1. Pasang unit dan skrip backup: `deploy/install-units.sh`
2. Buat `/etc/money-tracker.env` di server (`root:root`, `chmod 600`) dengan isi di atas.
3. Salin database lokal ke server, dengan salinan yang konsisten:
   ```bash
   sqlite3 data/db.sqlite ".backup '/tmp/db-copy.sqlite'"
   scp /tmp/db-copy.sqlite money-tracker:/tmp/db-copy.sqlite
   ssh money-tracker 'sudo install -o moneytracker -g moneytracker -m 600 /tmp/db-copy.sqlite /var/lib/money-tracker/db.sqlite && rm /tmp/db-copy.sqlite'
   rm /tmp/db-copy.sqlite
   ```
4. Deploy: `deploy/deploy.sh`
5. Di server: `sudo tailscale serve --bg 3000`, lalu pastikan `ufw` tidak menghalangi interface Tailscale: `sudo ufw allow in on tailscale0`.
6. Buka `https://money-tracker.<tailnet>.ts.net` dari perangkat yang login Tailscale.

**Gate verifikasi:**
- `systemctl status money-tracker` aktif
- Login berhasil; jumlah wallet dan transaksi sama dengan di laptop
- Cookie session memuat `HttpOnly` dan `Secure`
- `curl` ke IP publik server di port 3000 dan 443 tidak tersambung

## Deploy berikutnya

```bash
deploy/deploy.sh          # SKIP_TESTS=1 untuk melewati pnpm test
```

Skrip melakukan: test dan build, kirim release baru, `npm install --omit=dev` di server, backup `pre-deploy`, migration, pindah symlink `current`, restart, health check `GET /api/auth/me`. Kalau health check gagal, symlink dikembalikan ke release sebelumnya. Tiga release terakhir disimpan.

## Backup dan restore

- Timer `money-tracker-backup.timer` membuat backup harian di `/var/backups/money-tracker/` (14 hari).
- Salinan di luar server belum ada. Untuk sementara, tarik manual:
  ```bash
  rsync -az --rsync-path="sudo rsync" money-tracker:/var/backups/money-tracker/ ~/backups/money-tracker/
  ```
- Restore: hentikan service, ganti `db.sqlite` dengan hasil `gunzip`, pastikan pemilik `moneytracker`, lalu start service.
  ```bash
  sudo systemctl stop money-tracker
  gunzip -c /var/backups/money-tracker/<file>.sqlite.gz | sudo -u moneytracker tee /var/lib/money-tracker/db.sqlite >/dev/null
  sudo systemctl start money-tracker
  ```
- **Uji restore** minimal sekali sebelum mengandalkan data di server.

## Rollback

| Masalah | Tindakan |
|---|---|
| Release baru error | Otomatis oleh `deploy.sh`; manual: `ln -sfn releases/<lama> current` lalu restart |
| Migration merusak data | Hentikan service, pulihkan backup `pre-deploy`, rollback release |
| Lupa password atau secret | Ubah `/etc/money-tracker.env`, restart. Mengganti secret session membuat semua sesi logout |

## Risiko dan catatan

| Risiko | Mitigasi |
|---|---|
| Ubuntu 20.04 sudah melewati dukungan standar | Aktifkan Ubuntu Pro (ESM) atau upgrade OS; ditunda, dikerjakan menyusul |
| Binary native `libsql` tidak cocok glibc 2.31 | Diuji di deploy pertama; kalau gagal, pertimbangkan upgrade OS |
| Node dipasang dari tarball, tidak ikut update otomatis | Perbarui manual berkala (`/opt/node`) |
| Disk rusak atau server hilang | Backup harian, salinan di luar server, uji restore |
| Rate limit login hilang saat restart | Diterima untuk satu pengguna; server tidak terekspos publik |
| `http-proxy` (`127.0.0.1:8888`) milik keperluan lain | Tidak disentuh proyek ini; dipakai lewat SSH tunnel |
| Mac atau HP tanpa Tailscale tidak bisa mengakses | Cadangan: `ssh -L 3000:127.0.0.1:3000 money-tracker`, lalu buka `http://localhost:3000` |

## Di luar cakupan (nanti)
- Bot Telegram: route webhook dikecualikan dari middleware auth, dicek secret token dan chat ID.
- Penguncian periode laporan (closed reporting): diputuskan tidak perlu untuk saat ini.
