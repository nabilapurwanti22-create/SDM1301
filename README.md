# Dashboard SDM KPKNL Balikpapan

Dashboard kepegawaian interaktif. **Hanya-baca:** pengunjung tidak dapat mengunggah atau mengubah data.
Semua data berasal dari `data/pegawai.json` yang disiapkan admin.

```
dashboard-sdm/
├── index.html          # halaman dashboard
├── assets/
│   ├── style.css       # tampilan
│   ├── app.js          # grafik, interaksi, pemuatan data
│   └── foto/           # foto pegawai, persegi 720 px berlatar polos #E2ECDD, nama file = NIP tanpa spasi
├── data/
│   ├── pegawai.json    # data pegawai (dibuat dari Excel)
│   └── README.md
└── .gitignore          # mencegah file Excel/CSV ikut ter-commit
```

## Halaman

| Menu | Isi |
|------|-----|
| **Dashboard** | Jumlah pegawai, agenda KGB dan KP, infografis pegawai, grafik KGB 12 bulan, pimpinan. Menu kiri bisa ditutup, mode malam lewat tombol bulan di samping pencarian |
| **Struktur Organisasi** | Bagan dengan garis komando; klik kartu untuk profil |
| **Data Analitik** | Golongan, pendidikan, jabatan, generasi, usia, masa kerja, jenis kelamin, asal daerah, provinsi |
| **Daftar Pegawai** | Tabel semua pegawai, bisa disaring dan diurutkan |
| **Analisis Beban Kerja** | Disiapkan, menunggu data |
| **KGB** (menu agenda) | Pegawai yang sedang dicek di kotak kuning, daftar pegawai lain di bawahnya |
| **Kenaikan Pangkat** (menu agenda) | Aturan per jenis jabatan dan status tiap pegawai |

Kotak pencarian di atas mencari nama, NIP, jabatan, seksi, pendidikan, dan kota homebase. Daftar pegawai diurutkan dari
jabatan tertinggi. Asal daerah hanya ditampilkan sebagai jumlah di Data Analitik.

## Mengunggah ke GitHub

**Tampilan atau foto berubah:** di repository, *Add file → Upload files*, seret **semua isi** folder `dashboard-sdm`
(termasuk `assets/foto`, `assets/logo`, dan `data`), lalu *Commit changes*. File lama dengan nama sama otomatis tertimpa.

**Hanya data yang berubah:** cukup unggah `data/pegawai.json` ke folder `data` di repository.

Pengaturan awal (sekali saja): *Settings → Pages*, Source **Deploy from a branch**, Branch **main** / **root**.

> `index.html` yang dibuka langsung dari komputer tidak dapat memuat data. Buka lewat GitHub Pages.

## Memperbarui data

1. Timpa *Profiling Pegawai KPKNL Balikpapan.xlsx* di folder `DASHBOARD PEGAWAI`, lalu minta Claude memperbarui data.
2. Claude menjalankan `tools/perbarui-data.ps1` dan memperbarui dashboard Claude.
3. Unggah `data/pegawai.json` yang baru ke GitHub.

**Angka kredit:** tambahkan kolom berjudul `Angka Kredit` di Excel untuk pejabat fungsional. Capaiannya akan muncul otomatis.

**Foto baru:** taruh di `assets/foto` dengan nama NIP tanpa spasi, misalnya `199001012015011001.jpg`.

**Ceklis surat KGB** hanya diisi admin di dashboard Claude. GitHub menampilkan hasilnya setelah `pegawai.json` baru diunggah.

Tampilan tidak diedit di folder ini. Sumbernya di `tools/halaman`, lalu dibangun dengan `tools/bangun-halaman.ps1`.

## Arti status

Jadwal KGB:

- **Segera**: KGB atau KP terjadwal dalam 90 hari.
- **Perlu cek**: jadwalnya sudah lewat.
- **Terjadwal**: tidak ada jadwal dalam 90 hari.

Kenaikan pangkat:

- **Terjadwal**: masih di bawah batas pangkat, jadwal mengikuti Excel.
- **Menunggu angka kredit**: pejabat fungsional; angka kredit belum cukup atau belum diisi.
- **Angka kredit cukup**: angka kredit di Excel sudah memenuhi syarat.
- **Naik jenjang dulu**: pangkat sudah di atas jenjang jabatan fungsionalnya.
- **Pangkat puncak**: sudah di batas pendidikan (pelaksana) atau jenjang eselon (struktural), jadi tidak ada jadwal.

## Privasi

Folder ini berisi nama, **foto**, NIP, jabatan, homebase, dan tanggal KGB/KP. NIK, NPWP, nomor HP, email, alamat, dan data
kesehatan tidak disertakan. **Repository publik dapat dibaca siapa saja.** Jangan pernah mengunggah file Excel aslinya.
