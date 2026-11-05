# Folder data

`pegawai.json` adalah satu-satunya sumber data dashboard. File ini **dibuat oleh admin**
dari Excel *Profiling Pegawai KPKNL Balikpapan.xlsx* (lewat Claude atau skrip
`tools/perbarui-data.ps1` di luar repository ini). Dashboard tidak menyediakan fitur
unggah, sehingga pengunjung tidak dapat mengubah data.

Isi: nama, NIP, jabatan, unit, pangkat/golongan, pendidikan, usia, generasi, masa kerja di
satker, kota/provinsi homebase, tanggal KGB/KP terakhir & berikutnya, tanggal-bulan ulang tahun.
Tidak berisi NIK, NPWP, nomor HP, email, alamat, atau data kesehatan.

Untuk memperbarui: ganti `pegawai.json` dengan versi baru (GitHub → *Add file → Upload files*),
lalu commit. Dashboard memuat data baru dalam ±5 menit.

**Jangan** mengunggah file Excel ke folder ini.
