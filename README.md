# Dashboard SDM — KPKNL Balikpapan

Dashboard kepegawaian interaktif (profil, komposisi, agenda Kenaikan Pangkat/KGB, homebase,
ulang tahun). **Hanya-baca:** pengunjung tidak dapat mengunggah atau mengubah data.
Data hanya berasal dari `data/pegawai.json` yang disiapkan admin.

```
dashboard-sdm/
├── index.html          # halaman dashboard
├── assets/
│   ├── style.css       # tema hijau, font Poppins
│   └── app.js          # grafik, interaksi, pemuatan data
├── data/
│   ├── pegawai.json    # data pegawai (dibuat admin dari Excel)
│   └── README.md
└── .gitignore          # mencegah file Excel/CSV ikut ter-commit
```

## Alur pembaruan data

1. Admin menaruh Excel terbaru *Profiling Pegawai KPKNL Balikpapan.xlsx* di folder kerja Claude
   (`DASHBOARD PEGAWAI/`), lalu meminta Claude memperbarui data.
2. Claude menjalankan `tools/perbarui-data.ps1`, yang menghasilkan `dashboard-sdm/data/pegawai.json`
   dan sekaligus memperbarui dashboard Claude.
3. Admin mengunggah `data/pegawai.json` yang baru ke repository GitHub (*Add file → Upload files* → folder `data`) lalu commit.
4. Dashboard GitHub memuat data baru dalam ±5 menit, tanpa perlu dimuat ulang.

Skrip juga mengoreksi provinsi homebase yang salah di Excel (mis. Kab. Sidoarjo → Jawa Timur),
dan memasukkan Kepala Kantor serta pejabat fungsional (Pelelang, Penilai Pemerintah, PK APBN) ke
unit **KPKNL Balikpapan** karena bertanggung jawab langsung kepada Kepala KPKNL.

### Ceklis surat KGB

Ceklis **Surat KGB** hanya diisi admin di dashboard Claude. Setelah dicentang, KGB terakhir menjadi TMT
surat tersebut dan KGB berikutnya maju 2 tahun. Dashboard GitHub hanya menampilkan hasilnya, setelah
Claude memperbarui `data/pegawai.json` dan file itu diunggah ke repository.

## Upload ke GitHub & aktifkan GitHub Pages

1. Buat repository baru (mis. `dashboard-sdm`).
2. *Add file → Upload files* → seret **isi** folder `dashboard-sdm` → *Commit changes*.
3. *Settings → Pages*: Source **Deploy from a branch**, Branch **main** / **root** → *Save*.
4. Dashboard tersedia di `https://<username>.github.io/dashboard-sdm/`.

> `index.html` yang dibuka langsung dari komputer (file://) tidak dapat memuat data;
> buka lewat GitHub Pages atau server web.

## ⚠️ Privasi

`pegawai.json` berisi nama, NIP, jabatan, homebase, dan tanggal KGB/KP. Data ini tidak memuat NIK, NPWP,
nomor HP, email, alamat, atau data kesehatan, tetapi **repository publik dapat dibaca siapa saja**.
Pertimbangkan repository **privat** (GitHub Pages untuk repo privat memerlukan paket berbayar/organisasi)
atau hosting intranet kantor. Jangan pernah mengunggah file Excel aslinya.

## Interaksi (klik untuk rincian)

| Klik | Halaman rincian |
|------|-----------------|
| Kartu **Total Pegawai** | Daftar semua pegawai: Nama, NIP, Jabatan, Unit |
| Kartu **Struktural / Fungsional / Pelaksana** | Kartu profil pegawai pada kelompok tersebut |
| Chip **Pelelang / Penilai / PK APBN** | Daftar pejabat fungsional rumpun tersebut |
| Batang unit | Daftar pegawai unit tersebut |
| Batang **Golongan, Pendidikan, Generasi, Jabatan, Usia, Masa kerja, Asal daerah, Provinsi, Jenis kelamin** | Daftar pegawai: NIP, pangkat, pendidikan, generasi, kelompok usia, masa kerja di satker, kota homebase, asal daerah |
| Nama di **KGB Terdekat / Agenda**, baris tabel, tombol **Rincian KGB** | KGB terakhir & berikutnya, jarak bulan, KP terakhir & berikutnya, serta tabel recheck KGB seluruh pegawai |

Tombol **← Kembali** atau `Esc` kembali ke dashboard.
**Asal daerah**: *Dalam daerah* = provinsi homebase Kalimantan Timur/Kalimantan Utara; selain itu *Luar daerah*.

### Arti status

- **Segera**: KGB/KP jatuh dalam ≤ 90 hari.
- **Perlu cek**: tanggal "berikutnya" sudah lewat (data belum diperbarui atau pegawai tidak naik).
- **Terjadwal**: tidak ada agenda dekat.
