/* Penghubung data untuk versi GitHub (hanya-baca).
 * Data dibaca dari data/pegawai.json buatan admin (tools/perbarui-data.ps1) dan dicek ulang tiap 5 menit.
 * Tidak ada fitur unggah: pengunjung tidak bisa mengganti data.
 */
(function () {
  const BERKAS = 'data/pegawai.json', JEDA = 5 * 60 * 1000;
  const sumber = {}, hitung = {}, hasil = {}, gambar = {};
  let status = 'loading', cap = '', meta = null;
  const data = (id) => {
    if (status !== 'ok') return { status, data: [] };
    if (hitung[id]) { if (!(id in hasil)) hasil[id] = hitung[id].fn(...hitung[id].inputs.map((i) => data(i).data)); return { status: 'ok', data: hasil[id] }; }
    return id in sumber ? { status: 'ok', data: sumber[id] } : { status: 'missing', data: [] };
  };
  const jalankan = (name) => document.querySelectorAll('[data-draw="' + name + '"]').forEach((el) => { if (gambar[name] && !el.closest('[hidden]')) gambar[name](el); });
  const semua = () => Object.keys(gambar).forEach(jalankan);
  const muat = async () => {
    try {
      const r = await fetch(BERKAS + '?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json(), baru = d.generated_at + ':' + d.rows.length, hari = new Date().toDateString();
      if (cap === baru + hari) return;
      cap = baru + hari; meta = d; sumber.pegawai = d.rows; sumber.surat_kgb = d.surat_kgb || []; status = 'ok';
    } catch (e) { console.error(e); if (status !== 'ok') status = 'error'; }
    Object.keys(hasil).forEach((k) => delete hasil[k]); semua();
  };
  window.dash = { data, muat: () => { cap = ''; muat(); }, calc: (id, c) => { hitung[id] = c; }, draw: (name, fn) => { if (fn) gambar[name] = fn; jalankan(name); },
    setLink: (id) => { if (location.hash !== '#' + id) history.pushState(null, '', '#' + id); } };
  window.dash.draw('gh-sumber', (el) => {
    el.textContent = meta ? 'Diperbarui ' + new Date(meta.generated_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) + ' oleh admin SDM'
      : status === 'error' ? (location.protocol === 'file:' ? 'Buka lewat GitHub Pages, bukan langsung dari komputer' : 'Data gagal dimuat') : 'Memuat data…';
  });
  window.addEventListener('popstate', () => { if (window.SDV) window.SDV.buka(location.hash.slice(1) || 'ringkasan'); });
  document.addEventListener('keydown', (e) => { if (e.key === '/' && !/INPUT|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); document.querySelector('.sd-global').focus(); } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) muat(); });
  setInterval(() => { if (!document.hidden) muat(); }, JEDA);
  muat();
})();

dash.calc('pegawai_kgb', {
  title: 'Pegawai dan surat KGB',
  description: 'Data Excel ditambah ceklis surat KGB: bila surat sudah dikirim, KGB terakhir menjadi TMT surat itu dan KGB berikutnya 2 tahun sesudahnya. Ceklis dibuka 6 bulan sebelum TMT.',
  inputs: ['pegawai', 'surat_kgb'],
  fn: (pegawai, surat) => {
    const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const tgl = (s) => Number(s.slice(8, 10)) + ' ' + BLN[Number(s.slice(5, 7)) - 1] + ' ' + s.slice(0, 4);
    const batas = new Date(); batas.setHours(0, 0, 0, 0); batas.setMonth(batas.getMonth() + 6);
    const kirim = new Map(surat.map((r) => [r.nip + '|' + r.tmt, String(r.dikirim || '')]));
    return pegawai.map((p) => {
      let akhir = p.kgb_terakhir || '', next = p.kgb_berikutnya || '', maju = 0;
      while (next && kirim.has(p.nip + '|' + next) && maju < 20) { akhir = next; next = (Number(next.slice(0, 4)) + 2) + next.slice(4); maju++; }
      const waktunya = !!next && new Date(+next.slice(0, 4), +next.slice(5, 7) - 1, +next.slice(8, 10)) <= batas;
      const dikirim = kirim.get(p.nip + '|' + akhir);
      return { ...p, urut: Number(p.urut), kgb_terakhir: akhir, kgb_berikutnya: next,
        surat_status: waktunya ? 'perlu' : dikirim != null ? 'terkirim' : 'nanti',
        surat_tmt: waktunya ? next : akhir, surat_bisa: waktunya || maju > 0 ? 'ya' : '',
        surat_ket: waktunya ? 'Belum dikirim' : dikirim != null ? 'Terkirim' + (dikirim ? ' ' + tgl(dikirim) : '') : 'Belum waktunya' };
    }).sort((a, b) => a.urut - b.urut);
  },
});

dash.calc('ringkas', {
  title: 'Ringkasan pegawai',
  description: 'Jumlah pegawai per kelompok jabatan, jenis kelamin, porsi S1 ke atas, dan rata-rata usia.',
  inputs: ['pegawai'],
  fn: (pegawai) => {
    const n = pegawai.length, c = (k) => pegawai.filter((p) => p.kelompok === k).length;
    const s1 = pegawai.filter((p) => ['S1', 'D4', 'S2', 'S3'].includes(p.pendidikan)).length;
    const usia = pegawai.map((p) => Number(p.usia)).filter((x) => x > 0);
    return [{
      total: n, struktural: c('Struktural'), fungsional: c('Fungsional'), pelaksana: c('Pelaksana'),
      pct_struktural: Math.round(c('Struktural') / n * 100), pct_pelaksana: Math.round(c('Pelaksana') / n * 100),
      laki: pegawai.filter((p) => p.jenis_kelamin === 'L').length, perempuan: pegawai.filter((p) => p.jenis_kelamin === 'P').length,
      pct_s1: Math.round(s1 / n * 100), rata_usia: Math.round(usia.reduce((a, b) => a + b, 0) / usia.length * 10) / 10,
    }];
  },
});

dash.calc('per_rumpun', {
  title: 'Fungsional per rumpun',
  description: 'Jumlah pejabat fungsional per rumpun jabatan (Pelelang, Penilai Pemerintah, Pranata Keuangan APBN).',
  inputs: ['pegawai'],
  fn: (pegawai) => {
    const m = new Map();
    pegawai.filter((p) => p.kelompok === 'Fungsional').forEach((p) => { const r = m.get(p.rumpun_fungsional) || { rumpun: p.rumpun_fungsional, singkat: p.jabatan_kelompok.replace(/^JF /, ''), jumlah: 0 }; r.jumlah++; m.set(p.rumpun_fungsional, r); });
    return [...m.values()].sort((a, b) => b.jumlah - a.jumlah);
  },
});

dash.calc('per_unit', {
  title: 'Pegawai per unit',
  description: 'Jumlah pegawai per unit; Kepala Kantor dan pejabat fungsional tercatat di unit KPKNL Balikpapan.',
  inputs: ['pegawai'],
  fn: (pegawai) => {
    const URUT = ['KPKNL', 'Umum', 'Pengelolaan', 'Piutang', 'Hukum', 'Kepatuhan'];
    const rank = (u) => { const i = URUT.findIndex((k) => u.includes(k)); return i < 0 ? 99 : i; };
    const m = new Map();
    pegawai.forEach((p) => { const r = m.get(p.unit) || { unit: p.unit, unit_singkat: p.unit_singkat, jumlah: 0 }; r.jumlah++; m.set(p.unit, r); });
    return [...m.values()].sort((a, b) => rank(a.unit) - rank(b.unit) || a.unit.localeCompare(b.unit));
  },
});

dash.calc('komposisi', {
  title: 'Komposisi pegawai',
  description: 'Jumlah pegawai per golongan, pendidikan, generasi, kelompok usia, masa kerja, kelompok jabatan, jenis kelamin, asal daerah dan provinsi homebase.',
  inputs: ['pegawai'],
  fn: (pegawai) => {
    const out = [];
    const add = (dimensi, kolom, order) => order.forEach((k) => { const j = pegawai.filter((p) => p[kolom] === k).length; if (j) out.push({ dimensi, kolom, kategori: k, jumlah: j }); });
    add('Golongan', 'golongan', ['IV', 'III', 'II', 'I']);
    add('Pendidikan', 'pendidikan', ['S3', 'S2', 'S1', 'D4', 'D3', 'D2', 'D1', 'SMA', 'SMP']);
    add('Generasi', 'generasi', ['Baby Boomer', 'Gen X', 'Gen Milenial', 'Gen Z']);
    add('Usia', 'kelompok_usia', ['< 30 th', '30-39 th', '40-49 th', '50-54 th', '55+ th']);
    add('Masa kerja', 'masa_kerja_kelompok', ['< 1 th', '1-2 th', '2-3 th', '3-5 th', '5+ th']);
    add('Jabatan', 'jabatan_kelompok', ['Struktural', 'JF Pelelang', 'JF Penilai', 'JF PK APBN', 'JF Lain', 'Pelaksana']);
    add('Jenis kelamin', 'jenis_kelamin', ['L', 'P']);
    add('Asal', 'asal_daerah', ['Dalam daerah', 'Luar daerah']);
    const jml = (v) => pegawai.filter((p) => p.provinsi_homebase === v).length;
    add('Provinsi', 'provinsi_homebase', [...new Set(pegawai.map((p) => p.provinsi_homebase).filter(Boolean))].sort((a, b) => jml(b) - jml(a)));
    return out;
  },
});

dash.calc('pendidikan_grup', {
  title: 'Pendidikan dikelompokkan',
  description: 'Pegawai dengan S2/S3, S1/D4, dan Diploma/SMA.',
  inputs: ['pegawai'],
  fn: (pegawai) => [['S2/S3', ['S2', 'S3']], ['S1/D4', ['S1', 'D4']], ['Diploma/SMA', ['D3', 'D2', 'D1', 'SMA', 'SMP', 'SD']]]
    .map(([kelompok, isi]) => ({ kelompok, jumlah: pegawai.filter((p) => isi.includes(p.pendidikan)).length })),
});

dash.calc('kp', {
  title: 'Status kenaikan pangkat',
  description: 'Status KP menurut jenis jabatan: pelaksana dibatasi pendidikan, struktural dibatasi jenjang eselon, fungsional bergantung pada angka kredit.',
  inputs: ['pegawai'],
  fn: (pegawai) => {
    const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const tgl = (s) => Number(s.slice(8, 10)) + ' ' + BLN[Number(s.slice(5, 7)) - 1] + ' ' + s.slice(0, 4);
    return pegawai.map((p) => {
      const perlu = Number(p.kp_ak_perlu) || 0, isi = p.kp_ak != null && p.kp_ak !== '', ada = isi ? Number(String(p.kp_ak).replace(',', '.')) : null;
      const cukup = perlu > 0 && isi && ada >= perlu;
      return { nip: p.nip, urut: Number(p.urut), nama: p.nama, jabatan: p.jabatan, pangkat: p.pangkat, kelompok: p.kelompok,
        berikutnya: p.kp_status === 'Pangkat puncak' ? '' : p.kp_lanjut, batas: p.kp_batas,
        status: cukup ? 'Angka kredit cukup' : p.kp_status, jadwal: p.kp_jadwal || '',
        ak: ada, ak_perlu: perlu || null,
        ket: p.kp_jadwal ? tgl(p.kp_jadwal)
          : perlu ? (isi ? ada + ' dari ' + perlu + ' angka kredit' : 'Butuh ' + perlu + ' angka kredit, data belum diisi') + (!p.kp_tercepat ? '' : new Date(p.kp_tercepat) <= new Date() ? '. Syarat 2 tahun dalam pangkat sudah terpenuhi' : '. Paling cepat ' + tgl(p.kp_tercepat))
          : p.kp_status === 'Pangkat puncak' ? 'Tidak ada jadwal, sudah di batas pangkat' : p.kp_status === 'Naik jenjang dulu' ? 'Menunggu kenaikan jenjang jabatan' : '' };
    }).sort((a, b) => a.urut - b.urut);
  },
});

dash.calc('kp_ringkas', {
  title: 'Jumlah pegawai per status KP',
  description: 'Banyaknya pegawai pada tiap status kenaikan pangkat.',
  inputs: ['kp'],
  fn: (kp) => ['Terjadwal', 'Angka kredit cukup', 'Menunggu angka kredit', 'Naik jenjang dulu', 'Pangkat puncak', 'Perlu cek']
    .map((status) => ({ status, jumlah: kp.filter((p) => p.status === status).length })).filter((r) => r.jumlah),
});

dash.calc('agenda', {
  title: 'Agenda KP/KGB 6 bulan',
  description: 'KGB, dan KP yang memang terjadwal (bukan yang sudah di batas pangkat atau menunggu angka kredit), antara hari ini dan 6 bulan ke depan.',
  inputs: ['pegawai_kgb'],
  fn: (pegawai) => {
    const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const end = new Date(now); end.setMonth(end.getMonth() + 6);
    const out = [];
    pegawai.forEach((p) => [['KGB', 'Kenaikan gaji berkala', p.kgb_berikutnya], ['KP', 'Kenaikan pangkat', p.kp_jadwal]].forEach(([jenis, jenis_lengkap, s]) => {
      const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (!m) return;
      const d = new Date(+m[1], +m[2] - 1, +m[3]);
      if (d >= now && d <= end) out.push({ nip: p.nip, urut: p.urut, nama: p.nama, jenis, jenis_lengkap, tanggal_label: d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(), hari_lagi: Math.round((d - now) / 864e5), surat: jenis === 'KGB' ? p.surat_ket : '' });
    }));
    return out.sort((a, b) => a.hari_lagi - b.hari_lagi || a.urut - b.urut);
  },
});

dash.calc('agenda_jumlah', {
  title: 'Jumlah agenda 6 bulan',
  description: 'Banyaknya KGB dan KP dalam 6 bulan ke depan.',
  inputs: ['agenda'],
  fn: (agenda) => [{ total: agenda.length, kgb: agenda.filter((a) => a.jenis === 'KGB').length, kp: agenda.filter((a) => a.jenis === 'KP').length }],
});

dash.calc('ultah_terdekat', {
  title: 'Ulang tahun terdekat',
  description: 'Pegawai dengan ulang tahun paling dekat dari hari ini.',
  inputs: ['pegawai'],
  fn: (pegawai) => {
    const BLN = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const now = new Date(); now.setHours(0, 0, 0, 0);
    let best = null;
    pegawai.forEach((p) => {
      const m = String(p.ultah || '').match(/^(\d{2})-(\d{2})$/); if (!m) return;
      let d = new Date(now.getFullYear(), +m[1] - 1, +m[2]); if (d < now) d = new Date(now.getFullYear() + 1, +m[1] - 1, +m[2]);
      if (!best || d < best.d) best = { p, d };
    });
    return best ? [{ nip: best.p.nip, nama: best.p.nama, unit_singkat: best.p.unit_singkat, tanggal_label: best.d.getDate() + ' ' + BLN[best.d.getMonth()], hari_lagi: Math.round((best.d - now) / 864e5) }] : [];
  },
});

dash.calc('kgb_cek', {
  title: 'Pemeriksaan jadwal KGB',
  description: 'Jarak bulan antara KGB terakhir dan berikutnya (normal 24 bulan), catatan bila tidak sesuai, dan status Segera bila KGB atau KP terjadwal tinggal 90 hari.',
  inputs: ['pegawai_kgb'],
  fn: (pegawai) => {
    const now = new Date(); now.setHours(0, 0, 0, 0);
    const pd = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };
    return pegawai.map((p) => {
      const a = pd(p.kgb_terakhir), b = pd(p.kgb_berikutnya), ds = [b, pd(p.kp_jadwal)].filter(Boolean);
      const selisih = a && b ? (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() : null;
      const catatan = !a || !b ? 'Data belum lengkap' : b < now ? 'Jadwal sudah lewat' : selisih !== 24 ? 'Periksa: jarak ' + selisih + ' bulan' : 'Sesuai';
      return { nip: p.nip, selisih_bulan: selisih, catatan, status: ds.some((d) => d < now) ? 'Perlu cek' : ds.some((d) => (d - now) / 864e5 <= 90) ? 'Segera' : 'Terjadwal' };
    });
  },
});

(function () {
  const BLN = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const mk = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const fmt = (s) => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (+m[3]) + ' ' + BLN[+m[2] - 1] + ' ' + m[1] : '—'; };
  const sk = (n) => { const w = String(n).replace(/\s*,.*$/, '').trim().split(/\s+/); while (w.length > 1 && /\./.test(w[w.length - 1])) w.pop(); return w.join(' '); };
  const ini = (n) => sk(n).split(' ').filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const aman = (u) => /^(assets\/foto\/|\/_blob\/)[\w.\-]+$/.test(u || '');
  const foto = (p, cls) => {
    const k = mk('span', 'sd-foto ' + (cls || ''), ini(p.nama));
    if (aman(p.foto)) { const i = mk('img'); i.alt = ''; i.loading = 'lazy'; i.src = p.foto + (p.foto[0] === 'a' ? '?v=sage1' : ''); i.addEventListener('error', () => i.remove()); k.append(i); }
    return k;
  };
  const orang = (node, p) => { node.dataset.go = 'orang'; node.dataset.v = p.nip; return node; };
  const nama = (p) => { const td = mk('td', 'sd-nm'); td.append(foto(p, 'xs'), mk('span', null, p.nama)); return td; };
  const nip = (p) => mk('td', 'sd-nip', p.nip);
  const uraian = (p) => (p.kelompok === 'Pelaksana' && p.uraian_jabatan ? p.uraian_jabatan : p.jabatan);

  // ---------- state & navigasi ----------
  const V = window.SDV = window.SDV || { view: 'ringkasan', riwayat: [], mode: null, kolom: null, nilai: null, judul: '', orang: null, cek: null, q: {}, f: {}, sort: {}, kpf: '' };
  const ADA = typeof claude !== 'undefined' && !!claude.use; // hanya ada di dashboard Claude
  const each = (s, fn) => document.querySelectorAll(s).forEach(fn);
  const pick = (p) => (V.mode === 'semua' ? true : String(p[V.kolom]) === V.nilai);
  const variantOf = () => (V.kolom === 'kelompok' && V.mode !== 'semua' ? 'profil' : V.mode === 'f' ? 'komposisi' : 'daftar');
  const gambar = () => { const s = document.getElementById(V.view); if (s) new Set([...s.querySelectorAll('[data-draw]')].map((e) => e.dataset.draw)).forEach((n) => dash.draw(n)); };
  const show = (gulir) => {
    each('.sd-page', (s) => { s.hidden = s.id !== V.view; });
    each('.sd-var', (d) => { d.hidden = d.dataset.var !== variantOf(); });
    each('.sd-nav [data-go="hal"]', (b) => { const on = b.dataset.v === V.view; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    gambar();
    if (gulir !== false) { dash.setLink(V.view); each('.sd', (r) => r.scrollIntoView({ block: 'start' })); }
  };
  const buka = (view) => { if (view !== V.view || view === 'profil') V.riwayat.push({ view: V.view, orang: V.orang, mode: V.mode, kolom: V.kolom, nilai: V.nilai, judul: V.judul }); if (V.riwayat.length > 30) V.riwayat.shift(); V.view = view; };
  const HALAMAN = ['ringkasan', 'struktur', 'analitik', 'data-pegawai', 'abk', 'kgb', 'kp'];
  V.buka = (id) => { if (HALAMAN.includes(id) && id !== V.view) { buka(id); show(false); } };
  const tutupCari = () => { V.q.global = ''; each('.sd-global', (i) => { i.value = ''; }); dash.draw('cari-hasil'); };
  const JUDUL = { Golongan: 'Golongan', Pendidikan: 'Pendidikan', Generasi: '', Usia: 'Usia', 'Masa kerja': 'Masa kerja', Jabatan: '', 'Jenis kelamin': 'Pegawai', Asal: 'Asal', Provinsi: 'Homebase' };
  // menu kiri: penuh, hanya ikon, atau (di HP) tertutup
  const menu = () => each('.sd', (r) => {
    r.classList.toggle('tutup', !V.menu);
    r.querySelectorAll('.sd-lipat').forEach((b) => { b.setAttribute('aria-expanded', !!V.menu); b.setAttribute('aria-label', V.menu ? 'Tutup menu' : 'Buka menu'); b.title = V.menu ? 'Tutup menu' : 'Buka menu'; });
    r.querySelectorAll('.sd-nav nav button').forEach((b) => { b.title = V.menu ? '' : b.firstChild.textContent.trim(); });
  });
  each('.sd', (r) => {
    const ukur = () => {
      const w = r.clientWidth, l = w < 640 ? 'hp' : w < 900 ? 'sempit' : 'lebar'; if (!w || l === V.lebar) return;
      let simpan = null; try { simpan = localStorage.getItem('sdm-menu'); } catch (e) { /* tanpa simpan */ }
      V.lebar = l; V.menu = l === 'lebar' && simpan !== '0'; menu();
    };
    V.lebar = ''; ukur(); new ResizeObserver(ukur).observe(r);
  });
  // mode malam: pilihan diingat di browser ini
  if (V.malam == null) try { V.malam = localStorage.getItem('sdm-malam') === '1'; } catch (e) { V.malam = false; }
  const malam = () => {
    each('.sd', (r) => r.classList.toggle('malam', V.malam));
    each('.sd-mode', (b) => { b.setAttribute('aria-pressed', V.malam); b.title = V.malam ? 'Ubah ke mode terang' : 'Ubah ke mode malam'; });
  };
  malam();
  const go = (el) => {
    const g = el.dataset.go, v = el.dataset.v;
    if (g === 'lipat') { V.menu = !V.menu; if (V.lebar === 'lebar') try { localStorage.setItem('sdm-menu', V.menu ? '1' : '0'); } catch (e) { /* tanpa simpan */ } menu(); return; }
    if (g === 'malam') { V.malam = !V.malam; try { localStorage.setItem('sdm-malam', V.malam ? '1' : '0'); } catch (e) { /* tanpa simpan */ } malam(); return; }
    if (g === 'muat') { if (dash.muat) dash.muat(); return; }
    if (g === 'kpf') { V.kpf = V.kpf === v ? '' : v; dash.draw('kp-chips'); dash.draw('tb-kp'); return; }
    if (g === 'kembali') { const r = V.riwayat.pop(); Object.assign(V, r || { view: 'ringkasan' }); show(); return; }
    if (V.lebar === 'hp' && V.menu) { V.menu = false; menu(); }
    if (g === 'hal') { buka(v); if (v === 'kgb') V.cek = null; }
    else if (g === 'orang') { buka('profil'); V.orang = v; }
    else if (g === 'kgb') { buka('kgb'); V.cek = v; }
    else {
      buka('rincian');
      if (g === 'semua') { V.mode = 'semua'; V.kolom = null; V.judul = 'Semua pegawai'; }
      else if (g === 'kel') Object.assign(V, { mode: 'kel', kolom: 'kelompok', nilai: v, judul: v === 'Pelaksana' ? 'Profil pelaksana' : 'Profil pejabat ' + v.toLowerCase() });
      else if (g === 'unit') Object.assign(V, { mode: 'unit', kolom: 'unit', nilai: v, judul: v });
      else if (g === 'rumpun') Object.assign(V, { mode: 'rumpun', kolom: 'rumpun_fungsional', nilai: v, judul: 'Pejabat fungsional ' + v });
      else Object.assign(V, { mode: 'f', kolom: el.dataset.k, nilai: v, judul: ((JUDUL[el.dataset.dim] || '') + ' ' + el.dataset.label).trim() });
    }
    tutupCari(); show();
  };
  each('.sd', (root) => {
    root.addEventListener('click', (e) => { const t = e.target.closest('[data-go]'); if (t && root.contains(t)) go(t); });
    root.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-go][tabindex]')) { e.preventDefault(); go(e.target); } });
  });

  // ---------- bantu gambar ----------
  const ready = (el, ids) => {
    const bad = ids.map((id) => dash.data(id)).find((d) => d.status !== 'ok');
    if (!bad) return true;
    if (bad.status === 'error') el.replaceChildren(mk(el.tagName === 'UL' ? 'li' : 'div', 'sd-fail', 'Data gagal dimuat'));
    else if (['TBODY', 'UL', 'SELECT'].includes(el.tagName)) el.replaceChildren(); else el.replaceChildren('—');
    return false;
  };
  const tipFor = (box) => { const t = mk('div', 'sd-tip'); t.hidden = true; box.append(t); return t; };
  const hover = (node, box, tip, text) => {
    node.addEventListener('mousemove', (e) => {
      tip.textContent = text; tip.hidden = false;
      const r = box.getBoundingClientRect();
      const x = Math.max(0, Math.min(e.clientX - r.left + 12, r.width - tip.offsetWidth - 4)), y = e.clientY - r.top - 34;
      tip.style.left = x + 'px'; tip.style.top = (y < 0 ? e.clientY - r.top + 14 : y) + 'px';
    });
    node.addEventListener('mouseleave', () => { tip.hidden = true; });
  };
  const OK = ['Terjadwal', 'Sesuai', 'Angka kredit cukup'], BAD = ['Perlu cek', 'Jadwal sudah lewat'], NET = ['Pangkat puncak'];
  const lencana = (s) => mk('span', 'sd-st' + (OK.includes(s) ? ' ok' : BAD.includes(s) ? ' bad' : NET.includes(s) ? ' net' : ''), s || '');
  const kotak = (isi) => { const g = mk('div', 'sd-focus'); isi.forEach(([a, b, cls]) => { const x = mk('div', 'sd-fbox ' + (cls || '')); x.append(mk('small', null, a), b instanceof Node ? b : mk('b', null, b)); g.append(x); }); return g; };
  const dl = (isi) => { const d = mk('dl'); isi.forEach(([k, v]) => d.append(mk('dt', null, k), mk('dd', null, v || '—'))); return d; };

  // ---------- angka tunggal ----------
  [['a-kgb','agenda_jumlah','kgb'],['a-kp','agenda_jumlah','kp'],['n-kgb','agenda_jumlah','kgb'],['n-kp','agenda_jumlah','kp'],
   ['k-total','ringkas','total'],['k-laki','ringkas','laki'],['k-perempuan','ringkas','perempuan'],['k-str','ringkas','struktural'],['k-str-p','ringkas','pct_struktural'],
   ['k-fun','ringkas','fungsional'],['k-pel','ringkas','pelaksana'],['k-pel-p','ringkas','pct_pelaksana'],['g-pct','ringkas','pct_s1'],['age-avg','ringkas','rata_usia']]
  .forEach(([name, id, field]) => dash.draw(name, (el) => {
    const d = dash.data(id), r = d.status === 'ok' && d.data[0];
    el.textContent = r && r[field] != null ? (field === 'nama' ? sk(r[field]) : String(r[field])) : '—';
  }));

  dash.draw('k-rumpun', (el) => {
    if (!ready(el, ['per_rumpun'])) return;
    el.replaceChildren(...dash.data('per_rumpun').data.map((r) => { const b = mk('button', 'sd-chip', r.jumlah + ' ' + r.singkat); b.dataset.go = 'rumpun'; b.dataset.v = r.rumpun; b.title = r.rumpun; return b; }));
  });

  // ---------- pengingat & agenda ----------
  const cariP = (nip) => dash.data('pegawai_kgb').data.find((p) => p.nip === nip);
  const agenda = (jenis) => (el) => {
    if (!ready(el, ['agenda', 'pegawai_kgb'])) return;
    const rows = dash.data('agenda').data.filter((r) => r.jenis === jenis);
    el.replaceChildren(...rows.slice(0, 5).map((r) => {
      const li = mk('li'), b = mk('div', 'sd-li'), g = mk('div', 'sd-sisa'), f = mk('i'); li.dataset.go = jenis === 'KGB' ? 'kgb' : 'orang'; li.dataset.v = r.nip; li.tabIndex = 0;
      f.style.width = Math.max(4, 100 - r.hari_lagi / 184 * 100) + '%'; g.append(f);
      b.append(mk('b', null, sk(r.nama)), mk('span', null, r.tanggal_label + (r.surat ? ' · surat ' + r.surat.toLowerCase() : '')), g);
      li.append(foto(cariP(r.nip) || r, 'sm'), b, mk('span', 'sd-hari' + (r.hari_lagi <= 90 ? ' dekat' : ''), r.hari_lagi ? r.hari_lagi + ' hari' : 'Hari ini')); return li;
    }));
    if (!rows.length) el.append(mk('li', 'sd-note', 'Tidak ada dalam 6 bulan ke depan.'));
    if (rows.length > 5) { const li = mk('li', 'sd-lagi', '+ ' + (rows.length - 5) + ' lagi'); li.dataset.go = 'hal'; li.dataset.v = jenis.toLowerCase(); li.tabIndex = 0; el.append(li); }
  };
  dash.draw('ag-kgb', agenda('KGB')); dash.draw('ag-kp', agenda('KP'));

  // ---------- ulang tahun: foto dan ledakan confetti dari dua sudut bawah ----------
  const WC = ['#e0714f', '#e9b44c', '#5f9c62', '#4fa3b8', '#d9789a', '#8f7cc0'];
  const ledak = (kanvas) => {
    if (kanvas.jalan) return;
    const W = kanvas.clientWidth, H = kanvas.clientHeight, s = Math.min(2, window.devicePixelRatio || 1), x = kanvas.getContext('2d'); if (!W || !H) return;
    const acak = (a, b) => a + Math.random() * (b - a), diam = matchMedia('(prefers-reduced-motion: reduce)').matches;
    kanvas.width = W * s; kanvas.height = H * s; x.scale(s, s);
    const keping = Array.from({ length: 110 }, (_, i) => {
      const kiri = i % 2 === 0, sudut = acak(48, 86) * Math.PI / 180, v = H * acak(1.8, 4.9);
      return { x: kiri ? -4 : W + 4, y: H + 4, vx: Math.cos(sudut) * v * (kiri ? 1 : -1) * Math.min(1.3, W / H), vy: -Math.sin(sudut) * v, tunda: acak(0, .09), w: acak(5, 8), h: acak(7, 13), bentuk: i % 7 === 0 ? 'bulat' : i % 5 === 0 ? 'pita' : 'kertas', c: WC[(i >> 1) % WC.length], r: acak(0, 6.3), vr: acak(-7, 7), f: acak(0, 6.3), vf: acak(6, 13), ayun: acak(14, 42), seret: acak(2.7, 3.5) };
    });
    const gerak = (k, dt) => { // tolakan awal cepat, ditahan udara, lalu melayang turun sambil berputar
      if ((k.tunda -= dt) > 0) return;
      const t = Math.exp(-k.seret * dt); k.vx *= t; k.vy = k.vy * t + H * 1.25 * dt;
      k.f += k.vf * dt; k.r += k.vr * t * dt; k.x += (k.vx + Math.sin(k.f * .45) * k.ayun) * dt; k.y += k.vy * dt;
    };
    const lukis = () => {
      x.clearRect(0, 0, W, H);
      keping.forEach((k) => {
        if (k.tunda > 0 || k.y > H + 16) return;
        const p = Math.cos(k.f); x.save(); x.translate(k.x, k.y); x.rotate(k.r); x.scale(1, Math.abs(p) * .9 + .1); x.fillStyle = k.c; x.globalAlpha = p > 0 ? 1 : .72;
        if (k.bentuk === 'bulat') { x.beginPath(); x.arc(0, 0, k.w / 2, 0, 6.3); x.fill(); }
        else if (k.bentuk === 'pita') { x.strokeStyle = k.c; x.lineWidth = 2.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(-9, 0); x.bezierCurveTo(-4, -8, 3, 8, 9, 0); x.stroke(); }
        else x.fillRect(-k.w / 2, -k.h / 2, k.w, k.h);
        x.restore();
      });
    };
    if (diam) { for (let i = 0; i < 55; i++) keping.forEach((k) => gerak(k, 1 / 60)); lukis(); return; }
    kanvas.jalan = true; let lalu = 0, umur = 0;
    const langkah = (kini) => {
      const dt = Math.min(.04, lalu ? (kini - lalu) / 1000 : 0); lalu = kini; umur += dt;
      keping.forEach((k) => gerak(k, dt)); lukis();
      if (kanvas.isConnected && umur < 8 && keping.some((k) => k.y <= H + 16)) requestAnimationFrame(langkah); else { x.clearRect(0, 0, W, H); kanvas.jalan = false; }
    };
    requestAnimationFrame(langkah);
  };
  dash.draw('ultah', (el) => {
    if (!ready(el, ['ultah_terdekat', 'pegawai_kgb'])) return;
    const r = dash.data('ultah_terdekat').data[0], kartu = el.parentElement;
    if (!r) { el.replaceChildren(mk('div', 'sd-note', 'Tanggal lahir belum tersedia.')); return; }
    const p = cariP(r.nip) || r; let c = kartu.querySelector('.sd-confetti');
    orang(el, p); el.tabIndex = 0; el.setAttribute('role', 'button');
    el.replaceChildren(foto(p, ''), mk('div', 'big', r.hari_lagi ? r.hari_lagi + ' hari lagi' : 'Hari ini!'), mk('div', 'nm', sk(r.nama)), mk('div', 'dt', r.tanggal_label + ' · ' + r.unit_singkat));
    if (!c) {
      c = mk('canvas', 'sd-confetti'); c.setAttribute('aria-hidden', 'true'); kartu.append(c);
      new IntersectionObserver((e) => { c.tampak = e[e.length - 1].isIntersecting; if (c.tampak) ledak(c); }, { threshold: .6 }).observe(kartu);
      kartu.addEventListener('pointerenter', () => ledak(c));
    }
    clearInterval(V.pesta); if (!r.hari_lagi) V.pesta = setInterval(() => { if (c.tampak && !document.hidden) ledak(c); }, 5000);
  });

  const dua = (n) => String(n).padStart(2, '0');

  // ---------- pimpinan ----------
  dash.draw('kepala', (el) => {
    if (!ready(el, ['pegawai_kgb'])) return;
    const p = dash.data('pegawai_kgb').data.find((x) => /^Kepala Kantor/.test(x.jabatan)); if (!p) { el.replaceChildren(); return; }
    const isi = mk('div', 'sd-kisi'), b = mk('button', 'sd-btn', 'Profil lengkap'); orang(b, p);
    isi.append(mk('span', 'sd-jab', p.jabatan), mk('h3', null, p.nama), mk('p', 'sd-tugas', p.tugas),
      dl([['NIP', p.nip], ['Pangkat', p.pangkat], ['Pendidikan', p.pendidikan], ['TMT jabatan', fmt(p.tmt_jabatan)], ['Homebase', p.kota_homebase], ['KGB berikutnya', fmt(p.kgb_berikutnya)]]), b);
    el.replaceChildren(foto(p, 'xl'), isi);
  });
  dash.draw('pejabat', (el) => {
    if (!ready(el, ['pegawai_kgb'])) return;
    el.replaceChildren(...dash.data('pegawai_kgb').data.filter((p) => p.kelompok === 'Struktural' && !/^Kepala Kantor/.test(p.jabatan)).map((p) => {
      const c = orang(mk('button', 'sd-card sd-click sd-pjb'), p), t = mk('span');
      t.append(mk('b', null, sk(p.nama)), mk('small', null, p.jabatan), mk('small', 'sd-muted', p.pangkat)); c.append(foto(p, 'md'), t); return c;
    }));
  });

  // ---------- struktur organisasi ----------
  const kartu = (p, cls) => {
    const b = orang(mk('button', 'bg-k ' + (cls || '')), p), t = mk('span', 'bg-t');
    t.append(mk('small', 'j', p.kelompok === 'Pelaksana' ? 'Pelaksana' : p.jabatan), mk('b', null, sk(p.nama)), mk('small', null, p.pangkat));
    if (p.tugas_belajar) t.append(mk('em', null, 'Tugas belajar'));
    b.append(foto(p, 'petak'), t); return b;
  };
  const tim = (arr, cls) => { const d = mk('div', 'bg-tim ' + (cls || '')); arr.forEach((p) => { const r = mk('div', 'bg-r'); r.append(kartu(p, 'kecil')); d.append(r); }); return d; };
  dash.draw('bagan', (el) => {
    if (!ready(el, ['pegawai_kgb'])) return;
    const P = dash.data('pegawai_kgb').data, kep = P.find((p) => /^Kepala Kantor/.test(p.jabatan)), pj = P.filter((p) => p.kelompok === 'Struktural' && p !== kep);
    const umum = pj.find((p) => /Subbagian Umum/.test(p.unit)), belajar = P.filter((p) => p.tugas_belajar);
    const staf = (k) => P.filter((p) => p.unit === k.unit && p.kelompok === 'Pelaksana' && !p.tugas_belajar);
    const atas = mk('div', 'bg-atas'); if (kep) atas.append(kartu(kep, 'utama'));
    const u = mk('div', 'bg-umum'), kn = mk('div', 'bg-cabang bg-kanan'); if (umum) { kn.append(kartu(umum), tim([...staf(umum), ...belajar], 'dua')); u.append(kn); }
    const s = mk('div', 'bg-seksi'); pj.filter((p) => p !== umum).forEach((k) => { const c = mk('div', 'bg-cabang bg-kol'); c.append(kartu(k), tim(staf(k))); s.append(c); });
    const jf = mk('div', 'bg-cabang bg-jf'), isi = mk('div', 'bg-jfisi'), m = new Map();
    P.filter((p) => p.kelompok === 'Fungsional' && !p.tugas_belajar).forEach((p) => { if (!m.has(p.rumpun_fungsional)) m.set(p.rumpun_fungsional, []); m.get(p.rumpun_fungsional).push(p); });
    [...m].sort((a, b) => b[1].length - a[1].length).forEach(([r, arr]) => { const g = mk('div', 'bg-grup' + (arr.length > 3 ? ' lebar' : '')), h = mk('button', 'bg-g'); h.dataset.go = 'rumpun'; h.dataset.v = r; h.append(mk('b', null, r), mk('small', null, arr.length + ' pejabat')); g.append(h, tim(arr, arr.length > 3 ? 'dua' : '')); isi.append(g); });
    jf.append(mk('h3', null, 'Kelompok Jabatan Fungsional'), isi);
    el.replaceChildren(atas, u, s, jf);
  });

  // ---------- grafik ----------
  dash.draw('unit-chart', (el) => {
    if (!ready(el, ['per_unit'])) return;
    const rows = dash.data('per_unit').data; el.replaceChildren();
    const tip = tipFor(el), max = Math.max(...rows.map((r) => r.jumlah)), total = rows.reduce((a, r) => a + r.jumlah, 0);
    rows.forEach((r) => {
      const c = mk('div', 'sd-pc'), p = mk('div', 'sd-pill' + (r.jumlah === max ? ' top' : '')); Object.assign(c.dataset, { go: 'unit', v: r.unit }); c.tabIndex = 0;
      p.style.height = Math.max(12, r.jumlah / max * 100) + '%'; p.append(mk('i', null, String(r.jumlah))); c.append(p, mk('div', 'sd-pl', r.unit_singkat));
      hover(c, el, tip, r.unit + ': ' + r.jumlah + ' pegawai (' + Math.round(r.jumlah / total * 100) + '%)'); el.insertBefore(c, tip);
    });
  });
  const GC = ['#5f825b', '#a9c4a2', '#ecc893'];
  const SV = (tag, at) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(at).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const RC = { struktural: '#6f9fab', fungsional: '#dda653', pelaksana: '#d98a68' };
  dash.draw('ring', (el) => {
    if (!ready(el, ['ringkas'])) return;
    const r = dash.data('ringkas').data[0], f = el.dataset.field, n = r.total ? Math.round(r[f] / r.total * 100) : 0, L = 2 * Math.PI * 27, s = SV('svg', { viewBox: '0 0 62 62' });
    s.append(SV('circle', { cx: 31, cy: 31, r: 27, stroke: 'rgba(95,130,91,.14)' }), SV('circle', { cx: 31, cy: 31, r: 27, stroke: RC[f], 'stroke-linecap': 'round', 'stroke-dasharray': L * n / 100 + ' ' + L }));
    el.replaceChildren(s, mk('span', null, n + '%')); el.title = n + '% dari total pegawai';
  });
  dash.draw('kgb-tren', (el) => {
    if (!ready(el, ['pegawai_kgb'])) return;
    const d = new Date(), P = dash.data('pegawai_kgb').data;
    const bl = Array.from({ length: 12 }, (_, i) => { const m = new Date(d.getFullYear(), d.getMonth() + i, 1), k = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0'), o = P.filter((p) => String(p.kgb_berikutnya || '').startsWith(k)); return { b: BLN[m.getMonth()], t: m.getFullYear(), n: o.length, o }; });
    const max = Math.max(1, ...bl.map((x) => x.n)), X = (i) => (i + .5) / 12 * 1000, Y = (n) => 180 - n / max * 165;
    const g = bl.map((x, i) => (i ? 'C' + (X(i) - 41.7) + ',' + Y(bl[i - 1].n) + ' ' + (X(i) - 41.7) + ',' + Y(x.n) + ' ' : 'M') + X(i) + ',' + Y(x.n)).join('');
    const s = SV('svg', { viewBox: '0 0 1000 180', preserveAspectRatio: 'none' }), df = SV('defs', {}), lg = SV('linearGradient', { id: 'sd-isi', x1: 0, y1: 0, x2: 0, y2: 1 });
    lg.append(SV('stop', { offset: 0, 'stop-color': '#7f9f7a', 'stop-opacity': .5 }), SV('stop', { offset: 1, 'stop-color': '#7f9f7a', 'stop-opacity': 0 })); df.append(lg);
    s.append(df, SV('path', { d: g + 'L' + X(11) + ',180L' + X(0) + ',180Z', fill: 'url(#sd-isi)' }), SV('path', { d: g, fill: 'none', stroke: '#5f825b', 'stroke-width': 3, 'vector-effect': 'non-scaling-stroke' }));
    el.replaceChildren(s); const tip = tipFor(el);
    bl.forEach((x, i) => {
      const k = mk('div', 'kol'), x0 = (i + .5) / 12 * 100 + '%', y0 = Y(x.n) / 180 * 100 + '%'; k.style.left = i / 12 * 100 + '%'; k.style.width = 100 / 12 + '%';
      k.append(mk('span', 'bln', x.b)); hover(k, el, tip, x.b + ' ' + x.t + ': ' + (x.n ? x.o.slice(0, 3).map((p) => sk(p.nama)).join(', ') + (x.n > 3 ? ', +' + (x.n - 3) + ' lagi' : '') : 'tidak ada KGB')); el.insertBefore(k, tip);
      if (x.n) { const t = mk('i', 'ttk'), b = mk('span', 'gelembung', x.n + (x.n === max ? ' pegawai' : '')); [t, b].forEach((e) => { e.style.left = x0; e.style.top = y0; e.style.pointerEvents = 'none'; }); el.insertBefore(t, tip); el.insertBefore(b, tip); }
    });
  });
  dash.draw('gauge', (el) => {
    if (!ready(el, ['pendidikan_grup'])) return;
    const rows = dash.data('pendidikan_grup').data, n = rows.reduce((a, r) => a + r.jumlah, 0) || 1, NS = 'http://www.w3.org/2000/svg';
    el.replaceChildren(); const tip = tipFor(el), svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 240 135');
    const t = (a) => [(120 + 80 * Math.cos(Math.PI * (1 - a))).toFixed(2), (122 - 80 * Math.sin(Math.PI * (1 - a))).toFixed(2)];
    let acc = 0;
    rows.forEach((r, i) => {
      if (!r.jumlah) return;
      const a0 = acc / n + (acc ? .008 : 0); acc += r.jumlah;
      const path = document.createElementNS(NS, 'path');
      path.setAttribute('d', 'M' + t(a0) + ' A80,80 0 0 1 ' + t(acc / n)); path.setAttribute('fill', 'none'); path.setAttribute('stroke', GC[i]); path.setAttribute('stroke-width', 30);
      hover(path, el, tip, r.kelompok + ': ' + r.jumlah + ' pegawai'); svg.append(path);
    });
    el.insertBefore(svg, tip);
  });
  dash.draw('gauge-legend', (el) => {
    if (!ready(el, ['pendidikan_grup'])) return;
    el.replaceChildren(...dash.data('pendidikan_grup').data.map((r, i) => { const s = mk('span'), d = mk('i'); d.style.background = GC[i]; s.append(d, r.kelompok + ' (' + r.jumlah + ')'); return s; }));
  });
  ['hb-gol', 'hb-edu', 'hb-gen', 'hb-usia', 'hb-masa', 'hb-kel', 'hb-jk', 'hb-asal', 'hb-prov'].forEach((name) => dash.draw(name, (el) => {
    if (!ready(el, ['komposisi'])) return;
    const rows = dash.data('komposisi').data.filter((r) => r.dimensi === el.dataset.dim), total = rows.reduce((a, r) => a + r.jumlah, 0), max = Math.max(1, ...rows.map((r) => r.jumlah));
    el.replaceChildren(); const tip = tipFor(el);
    rows.forEach((r) => {
      const row = mk('div', 'sd-hr'), tr = mk('div', 'tr'), fl = mk('div', 'fl'), lab = r.dimensi === 'Golongan' ? 'Gol. ' + r.kategori : { L: 'Laki-laki', P: 'Perempuan' }[r.kategori] || r.kategori;
      Object.assign(row.dataset, { go: 'f', k: r.kolom, v: r.kategori, dim: r.dimensi, label: r.dimensi === 'Golongan' ? r.kategori : r.dimensi === 'Jenis kelamin' ? lab.toLowerCase() : lab }); row.tabIndex = 0;
      fl.style.width = (r.jumlah / max * 100) + '%'; tr.append(fl); row.append(mk('div', 'k', lab), tr, mk('div', 'v', String(r.jumlah)));
      hover(row, el, tip, lab + ': ' + r.jumlah + ' pegawai (' + Math.round(r.jumlah / total * 100) + '%)'); el.insertBefore(row, tip);
    });
  }));

  // ---------- pencarian atas ----------
  const CARI = ['nama', 'nip', 'jabatan', 'uraian_jabatan', 'unit', 'unit_singkat', 'ruang', 'pendidikan', 'kota_homebase', 'generasi'];
  const cocok = (p, q) => { const t = CARI.map((f) => p[f]).join(' ').toLowerCase(), d = String(p.nip || '').replace(/\D/g, ''); return q.toLowerCase().trim().split(/\s+/).every((w) => t.includes(w) || (/^\d+$/.test(w) && d.includes(w))) || (/^[\d\s]+$/.test(q) && d.includes(q.replace(/\s/g, ''))); };
  dash.draw('cari-hasil', (el) => {
    const q = (V.q.global || '').trim(); el.classList.toggle('buka', !!q); if (!q) { el.replaceChildren(); return; }
    if (!ready(el, ['pegawai_kgb'])) return;
    const rows = dash.data('pegawai_kgb').data.filter((p) => cocok(p, q));
    el.replaceChildren(...rows.slice(0, 8).map((p) => { const b = orang(mk('button'), p), t = mk('span'); t.append(mk('b', null, p.nama), mk('small', null, p.jabatan + ' · ' + p.nip)); b.append(foto(p, 'sm'), t); return b; }),
      mk('p', 'sd-note', rows.length ? (rows.length > 8 ? '8 dari ' + rows.length + ' pegawai. Ketik lebih lengkap untuk mempersempit.' : rows.length + ' pegawai ditemukan') : 'Tidak ada pegawai yang cocok dengan "' + q + '".'));
  });
  each('.sd-global', (i) => {
    i.addEventListener('input', () => { V.q.global = i.value; dash.draw('cari-hasil'); });
    i.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupCari(); if (e.key === 'Enter') { const b = i.parentElement.querySelector('[data-go]'); if (b) go(b); } });
  });
  document.addEventListener('click', (e) => { if (V.q.global && !e.target.closest('.sd-cari')) tutupCari(); });

  // ---------- ceklis surat KGB (hanya pemilik dashboard Claude) ----------
  const segarkan = () => ['surat-msg', 'tb-utama', 'tb-kgb', 'kgb-focus'].forEach((n) => dash.draw(n));
  if (ADA) claude.use('user').then(async (u) => { V.pemilik = u ? await u.isOwner() : false; segarkan(); }).catch(() => { V.pemilik = false; });
  const simpanSurat = async (p, kirim) => {
    const d = new Date();
    try {
      const db = await claude.use('db');
      if (!db || !V.pemilik) throw new Error('tidak berhak');
      const ref = db.doc('data/kgb/surat/' + p.nip.replace(/\D/g, '') + '_' + p.surat_tmt);
      if (kirim) await ref.set({ nip: p.nip, tmt: p.surat_tmt, dikirim: d.getFullYear() + '-' + dua(d.getMonth() + 1) + '-' + dua(d.getDate()) });
      else await ref.delete();
      V.pesan = kirim ? 'Surat KGB ' + sk(p.nama) + ' (TMT ' + fmt(p.surat_tmt) + ') tercatat terkirim. KGB berikutnya maju 2 tahun.' : 'Ceklis surat KGB ' + sk(p.nama) + ' dibatalkan. Jadwal KGB kembali ke TMT ' + fmt(p.surat_tmt) + '.';
      V.batal = kirim ? p : null;
    } catch { V.pesan = 'Ceklis ' + sk(p.nama) + ' tidak tersimpan. Coba lagi.'; V.batal = null; }
    segarkan();
  };
  dash.draw('surat-msg', (el) => {
    el.replaceChildren(V.pesan || '');
    if (V.batal) { const p = V.batal, b = mk('button', null, 'Batalkan'); b.addEventListener('click', () => { b.disabled = true; simpanSurat(p, false); }); el.append(b); }
  });
  const ceklis = (p) => {
    if (!ADA) return mk('span', p.surat_status === 'perlu' ? 'sd-st' : p.surat_status === 'terkirim' ? 'sd-st ok' : 'sd-muted', p.surat_ket);
    const l = mk('label', 'sd-surat'), i = mk('input');
    i.type = 'checkbox'; i.checked = p.surat_status === 'terkirim'; i.disabled = !V.pemilik || !p.surat_bisa;
    i.setAttribute('aria-label', 'Surat KGB ' + p.nama + ' sudah dikirim'); if (p.surat_status === 'perlu') l.title = 'Untuk KGB TMT ' + fmt(p.surat_tmt);
    l.append(i, mk('span', null, p.surat_ket)); l.addEventListener('click', (e) => e.stopPropagation());
    i.addEventListener('change', () => { i.disabled = true; simpanSurat(p, i.checked); });
    return l;
  };

  // ---------- tabel ----------
  const NUM = ['usia', 'masa_kerja_satker_thn', 'urut'], RNG = ['I', 'II', 'III', 'IV'], EDU = ['SMP', 'SMA', 'D1', 'D2', 'D3', 'D4', 'S1', 'S2', 'S3'];
  const nilai = (p, k) => (NUM.includes(k) ? Number(p[k]) : k === 'ruang' ? RNG.indexOf(String(p.ruang).split('.')[0]) + String(p.ruang).split('.')[1] : k === 'pendidikan' ? EDU.indexOf(p[k]) : p[k]);
  const susun = (rows, t) => {
    const q = (V.q[t] || '').trim(), s = V.sort[t] || { key: t === 'kgb' ? 'kgb_berikutnya' : 'urut', asc: true };
    return rows.filter((p) => !q || cocok(p, q)).sort((a, b) => { const x = nilai(a, s.key), y = nilai(b, s.key); if (x === y) return a.urut - b.urut; if (x === '' || x == null) return 1; if (y === '' || y == null) return -1; return (x < y ? -1 : 1) * (s.asc ? 1 : -1); });
  };
  const sel = (tr, isi) => { isi.forEach((x) => { if (x instanceof HTMLTableCellElement) tr.append(x); else { const td = mk('td'); td.append(x instanceof Node ? x : x == null || x === '' ? '—' : String(x)); tr.append(td); } }); return tr; };
  const tabel = (name, t, ids, saring, baris) => dash.draw(name, (el) => { if (!ready(el, ids)) return; el.replaceChildren(...susun(dash.data(ids[0]).data.filter(saring), t).map(baris)); });
  const peta = (id) => new Map(dash.data(id).data.map((r) => [r.nip, r]));

  // dropdown saringan bertema
  const DD = { kelompok: ['Semua kelompok', () => ['Struktural', 'Fungsional', 'Pelaksana']], unit: ['Semua unit', () => dash.data('per_unit').data.map((r) => r.unit)] };
  const gambarDD = () => Object.keys(DD).forEach((k) => dash.draw('dd-' + k));
  Object.entries(DD).forEach(([kol, [semua, opsi]]) => dash.draw('dd-' + kol, (el) => {
    if (!ready(el, ['pegawai_kgb', 'per_unit'])) return;
    const P = dash.data('pegawai_kgb').data, buka = V.dd === kol, pilihan = V.f[kol] || '';
    const b = mk('button', 'sd-ddb' + (pilihan ? ' isi' : ''), pilihan || semua), ul = mk('ul', 'sd-ddl');
    b.type = 'button'; b.setAttribute('aria-haspopup', 'listbox'); b.setAttribute('aria-expanded', buka); b.setAttribute('aria-label', (kol === 'unit' ? 'Unit: ' : 'Kelompok jabatan: ') + (pilihan || semua));
    b.addEventListener('click', () => { V.dd = buka ? '' : kol; gambarDD(); });
    b.addEventListener('keydown', (e) => { if (e.key === 'ArrowDown' && !buka) { e.preventDefault(); V.dd = kol; gambarDD(); } });
    ul.setAttribute('role', 'listbox'); ul.hidden = !buka;
    const pilih = (v) => { V.f[kol] = v; V.dd = ''; V.fokus = kol; gambarDD(); dash.draw('tb-utama'); };
    [['', semua, P.length], ...opsi().map((v) => [v, v, P.filter((p) => p[kol] === v).length])].forEach(([v, lab, n]) => {
      const li = mk('li', v === pilihan ? 'on' : ''); li.tabIndex = -1; li.setAttribute('role', 'option'); li.setAttribute('aria-selected', v === pilihan);
      li.append(mk('span', null, lab), mk('i', null, String(n))); li.addEventListener('click', () => pilih(v));
      li.addEventListener('keydown', (e) => {
        const A = [...ul.children], i = A.indexOf(li), ke = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: A.length - 1 }[e.key];
        if (ke != null) { e.preventDefault(); A[(ke + A.length) % A.length].focus(); }
        else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pilih(v); }
        else if (e.key === 'Escape' || e.key === 'Tab') { V.dd = ''; V.fokus = kol; gambarDD(); }
      });
      ul.append(li);
    });
    el.replaceChildren(b, ul);
    if (buka) (ul.querySelector('.on') || ul.firstChild).focus({ preventScroll: true }); else if (V.fokus === kol) { V.fokus = ''; b.focus({ preventScroll: true }); }
  }));
  document.addEventListener('click', (e) => { if (V.dd && !e.composedPath().some((n) => n.classList && n.classList.contains('sd-dd'))) { V.dd = ''; gambarDD(); } });
  tabel('tb-utama', 'utama', ['pegawai_kgb', 'kgb_cek'], (p) => Object.entries(V.f).every(([k, v]) => !v || p[k] === v),
    (p) => sel(orang(mk('tr'), p), [nama(p), nip(p), p.jabatan, p.unit_singkat, p.pangkat, p.pendidikan, p.kota_homebase, fmt(p.kgb_berikutnya), ceklis(p), lencana((peta('kgb_cek').get(p.nip) || {}).status)]));
  tabel('tb-daftar', 'daftar', ['pegawai_kgb'], (p) => pick(p), (p) => sel(orang(mk('tr'), p), [nama(p), nip(p), p.jabatan, p.unit, p.pangkat]));
  tabel('tb-komposisi', 'komposisi', ['pegawai_kgb'], (p) => pick(p), (p) => sel(orang(mk('tr'), p), [nama(p), nip(p), p.jabatan, p.pangkat, p.pendidikan, p.generasi, p.usia, p.masa_kerja_satker, p.kota_homebase]));
  tabel('tb-kp', 'kp', ['kp', 'pegawai_kgb'], (p) => !V.kpf || p.status === V.kpf, (k) => { const p = peta('pegawai_kgb').get(k.nip) || k; return sel(orang(mk('tr'), k), [nama(p), k.jabatan, k.pangkat, k.berikutnya, lencana(k.status), k.ket]); });
  dash.draw('kp-chips', (el) => { if (!ready(el, ['kp_ringkas'])) return; el.replaceChildren(...dash.data('kp_ringkas').data.map((r) => { const b = mk('button', 'sd-saring' + (V.kpf === r.status ? ' on' : '')); b.append(mk('b', null, String(r.jumlah)), ' ' + r.status); b.setAttribute('aria-pressed', V.kpf === r.status); b.dataset.go = 'kpf'; b.dataset.v = r.status; return b; })); });
  dash.draw('tb-abk', (el) => { if (!ready(el, ['per_unit'])) return; el.replaceChildren(...dash.data('per_unit').data.map((r) => sel(mk('tr'), [r.unit, r.jumlah, mk('span', 'sd-muted', 'Menunggu data'), mk('span', 'sd-muted', '—')]))); });

  // ---------- KGB ----------
  const dicek = () => { const P = dash.data('pegawai_kgb').data, a = dash.data('agenda').data.find((r) => r.jenis === 'KGB'); return P.find((p) => p.nip === V.cek) || P.find((p) => a && p.nip === a.nip) || P[0]; };
  dash.draw('kgb-focus', (el) => {
    if (!ready(el, ['pegawai_kgb', 'kgb_cek', 'agenda'])) return;
    const p = dicek(), c = peta('kgb_cek').get(p.nip) || {}, atas = mk('div', 'sd-cekatas'), t = mk('div'), b = mk('button', 'sd-btn ghost', 'Profil lengkap');
    t.append(mk('span', 'sd-glab', V.cek ? 'Sedang dicek' : 'Sedang dicek · KGB terdekat'), mk('div', 'sd-ceknama', p.nama), mk('div', 'sd-fsub', 'NIP ' + p.nip + ' · ' + p.jabatan + ' · ' + p.pangkat)); atas.append(foto(p, 'lg'), t, orang(b, p));
    el.replaceChildren(atas, kotak([['KGB terakhir', fmt(p.kgb_terakhir)], ['KGB berikutnya', fmt(p.kgb_berikutnya), 'kuat'], ['Jarak', c.selisih_bulan != null ? c.selisih_bulan + ' bulan' : '—'], ['Catatan', lencana(c.catatan)], ['Surat KGB', ceklis(p)]]));
  });
  tabel('tb-kgb', 'kgb', ['pegawai_kgb', 'kgb_cek', 'agenda'], () => true, (p) => {
    const tr = mk('tr'), n = nama(p); tr.dataset.go = 'kgb'; tr.dataset.v = p.nip; if (p.nip === dicek().nip) { tr.className = 'focus'; n.append(mk('em', 'sd-tanda', 'Sedang dicek')); }
    return sel(tr, [n, nip(p), p.jabatan, fmt(p.kgb_terakhir), fmt(p.kgb_berikutnya), ceklis(p), lencana((peta('kgb_cek').get(p.nip) || {}).catatan)]);
  });

  // ---------- rincian & profil ----------
  dash.draw('d-title', (el) => { el.textContent = V.judul || '—'; });
  dash.draw('d-count', (el) => { const d = dash.data('pegawai_kgb'); el.textContent = d.status === 'ok' && V.mode ? String(d.data.filter(pick).length) : '—'; });
  dash.draw('profil-cards', (el) => {
    if (!ready(el, ['pegawai_kgb'])) return;
    el.replaceChildren(...dash.data('pegawai_kgb').data.filter(pick).map((p) => {
      const c = orang(mk('article', 'sd-prof sd-click'), p), top = mk('div', 'top'), who = mk('div'); c.tabIndex = 0;
      who.append(mk('div', 'nm', p.nama), mk('div', 'nip', 'NIP ' + p.nip)); top.append(foto(p, 'md'), who);
      c.append(top, mk('div', 'sd-jab', uraian(p)), dl([['Unit', p.unit], ['Pangkat', p.pangkat], ['Pendidikan', p.pendidikan], ['Usia', p.usia + ' tahun · ' + p.generasi], ['Homebase', p.kota_homebase], ['KGB berikutnya', fmt(p.kgb_berikutnya)], ['KP', p.kp_jadwal ? fmt(p.kp_jadwal) : p.kp_status]])); return c;
    }));
  });
  dash.draw('profil-besar', (el) => {
    if (!ready(el, ['pegawai_kgb', 'kp', 'kgb_cek'])) return;
    const p = dash.data('pegawai_kgb').data.find((x) => x.nip === V.orang); if (!p) { el.replaceChildren(mk('p', 'sd-note', 'Pilih pegawai dari pencarian atau daftar pegawai.')); return; }
    const k = peta('kp').get(p.nip), c = peta('kgb_cek').get(p.nip);
    const a = mk('article', 'sd-card sd-kepala'), isi = mk('div', 'sd-kisi');
    isi.append(mk('span', 'sd-jab', p.jabatan), mk('h1', null, p.nama), dl([['NIP', p.nip], ['Unit', p.unit], ['Pangkat', p.pangkat], ['Pendidikan', p.pendidikan], ['TMT jabatan', fmt(p.tmt_jabatan)], ['Masa kerja di satker', p.masa_kerja_satker], ['Usia', p.usia + ' tahun · ' + p.generasi], ['Homebase', p.kota_homebase]]));
    a.append(foto(p, 'xl'), isi);
    const u = mk('article', 'sd-card'); u.append(mk('h3', null, 'Uraian jabatan')); if (uraian(p) !== p.jabatan) u.append(mk('p', 'sd-jab', uraian(p))); u.append(mk('p', 'sd-tugas', p.tugas), mk('p', 'sd-note', 'PMK 154/PMK.01/2021 ' + p.tugas_dasar));
    const g = mk('article', 'sd-card sd-emas'), bt = mk('button', 'sd-btn ghost', 'Cek KGB'); bt.dataset.go = 'kgb'; bt.dataset.v = p.nip;
    g.append(mk('h3', null, 'Kenaikan gaji berkala'), kotak([['KGB terakhir', fmt(p.kgb_terakhir)], ['KGB berikutnya', fmt(p.kgb_berikutnya), 'kuat'], ['Catatan', lencana(c.catatan)]]), bt);
    const n = mk('article', 'sd-card sd-emas'), h = mk('h3', null, 'Kenaikan pangkat '); h.append(lencana(k.status));
    n.append(h, kotak([['Pangkat sekarang, sejak ' + fmt(p.kp_terakhir), p.pangkat], [k.status === 'Pangkat puncak' ? 'Batas pangkat' : 'Pangkat berikutnya', k.status === 'Pangkat puncak' ? k.batas : k.berikutnya, 'kuat'], ['Jadwal', k.ket]]));
    if (k.ak != null && k.ak_perlu) { const b = mk('div', 'sd-ak'), f = mk('i'); f.style.width = Math.min(100, k.ak / k.ak_perlu * 100) + '%'; b.append(f); n.append(b); }
    n.append(dl([['Alasan', p.kp_alasan], [k.status === 'Pangkat puncak' ? 'Agar naik' : 'Syarat', p.kp_syarat], ['Dasar hukum', p.kp_dasar]]));
    const r = mk('div', 'sd-dua'); r.append(u, g); el.replaceChildren(a, r, n);
  });

  // ---------- kotak saring & urut ----------
  const TB = { utama: 'tb-utama', daftar: 'tb-daftar', komposisi: 'tb-komposisi', kgb: 'tb-kgb', kp: 'tb-kp' };
  each('.sd-search', (i) => i.addEventListener('input', () => { V.q[i.dataset.t] = i.value; dash.draw(TB[i.dataset.t]); }));
  each('.sd-t th button', (b) => b.addEventListener('click', () => {
    const t = b.dataset.t, k = b.dataset.sort, s = V.sort[t] || { key: 'urut', asc: true }; V.sort[t] = { key: k, asc: s.key === k ? !s.asc : true };
    b.closest('tr').querySelectorAll('th').forEach((th) => th.removeAttribute('aria-sort')); b.parentElement.setAttribute('aria-sort', V.sort[t].asc ? 'ascending' : 'descending');
    dash.draw(TB[t]);
  }));

  const awal = location.hash.slice(1); if (HALAMAN.includes(awal)) V.view = awal;
  show(false);
})();
