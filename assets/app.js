/* Dashboard SDM KPKNL Balikpapan
 * Hanya-baca: data dimuat dari data/pegawai.json yang dibuat oleh admin
 * (tools/perbarui-data.ps1 dari Excel "Profiling Pegawai KPKNL Balikpapan.xlsx").
 * Pengunjung tidak bisa mengunggah atau mengganti data dari halaman ini.
 * Dashboard mengecek ulang data/pegawai.json tiap 5 menit, jadi setelah file
 * baru di-commit ke GitHub tampilan ikut terbarui otomatis.
 */
(function () {
  "use strict";

  const CONFIG = {
    dataFile: "data/pegawai.json",
    pollMs: 5 * 60 * 1000,
    agendaMonths: 6,
    soonDays: 90,
  };

  /* ---------------- helpers ---------------- */
  const $ = (s, el = document) => el.querySelector(s);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const norm = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim().toLowerCase();
  const clean = (s) => String(s == null ? "" : s).replace(/\s+/g, " ").trim();
  const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const BULAN_P = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const DAY = 86400000;
  const fmtDate = (d) => d ? `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}` : "—";
  const fmtLong = (d) => d ? `${d.getDate()} ${BULAN_P[d.getMonth()]} ${d.getFullYear()}` : "—";
  const pct = (a, b) => b ? Math.round((a / b) * 100) : 0;
  const daysBetween = (a, b) => Math.round((b - a) / DAY);
  const isoDate = (s) => { const m = String(s || "").match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; };

  function initials(name) {
    const parts = clean(name).replace(/,.*$/, "").split(" ").filter((w) => /^[A-Za-z]/.test(w) && !/\.$/.test(w));
    return ((parts[0] || "?")[0] + (parts[1] ? parts[1][0] : "")).toUpperCase();
  }
  function shortName(name) {
    const w = clean(name).replace(/\s*,.*$/, "").split(" ");
    while (w.length > 1 && /\./.test(w[w.length - 1])) w.pop(); // buang gelar di belakang
    return w.join(" ") || clean(name);
  }
  const unitShort = (u) => {
    const s = clean(u);
    if (/umum/i.test(s)) return "Umum";
    if (/^kpknl/i.test(s)) return "KPKNL";
    const words = s.replace(/^(seksi|subbagian|subbag|bagian)\s+/i, "").split(" ").filter((w) => !/^(dan|&|di)$/i.test(w));
    return words.length <= 1 ? words.join("") : words.map((w) => w[0].toUpperCase()).join("");
  };

  /* ---------------- data JSON -> objek pegawai ---------------- */
  function fromRow(r, idx) {
    const kgb = isoDate(r.kgb_terakhir), kgbNext = isoDate(r.kgb_berikutnya);
    const m = String(r.ultah || "").match(/^(\d{2})-(\d{2})$/);
    // surat KGB (hanya-baca; dicentang admin di dashboard Claude). Siklus baru dibuka 6 bulan sebelum TMT.
    const batas = today(); batas.setMonth(batas.getMonth() + CONFIG.agendaMonths);
    const surat = kgbNext && kgbNext <= batas ? ["Belum dikirim", "st-soon"] : r.surat_dikirim ? ["✓ Terkirim " + fmtDate(isoDate(r.surat_dikirim)), "st-ok"] : ["Belum waktunya", ""];
    return {
      id: idx, nama: clean(r.nama), nip: clean(r.nip), pangkat: clean(r.pangkat), ruang: r.ruang || "", gol: r.golongan || "",
      jabatan: clean(r.jabatan), kel: r.kelompok, rumpun: r.rumpun_fungsional || "", unit: r.unit, unitShort: r.unit_singkat || unitShort(r.unit),
      edu: r.pendidikan || "—", jk: r.jenis_kelamin, usia: r.usia == null || r.usia === "" ? null : Number(r.usia), usiaBin: r.kelompok_usia || "",
      generasi: r.generasi || "", masaThn: r.masa_kerja_satker_thn == null || r.masa_kerja_satker_thn === "" ? null : Number(r.masa_kerja_satker_thn), masaBin: r.masa_kerja_kelompok || "",
      masaTxt: r.masa_kerja_satker || "", kota: r.kota_homebase || "", prov: r.provinsi_homebase || "", asal: r.asal_daerah || "", jabKel: r.jabatan_kelompok || r.kelompok,
      lahir: m ? new Date(2000, +m[1] - 1, +m[2]) : null, // hanya bulan & tanggal (untuk ulang tahun)
      kp: isoDate(r.kp_terakhir), kpNext: isoDate(r.kp_berikutnya), kgb, kgbNext,
      surat, suratTxt: surat[0],
      kgbGap: kgb && kgbNext ? (kgbNext.getFullYear() - kgb.getFullYear()) * 12 + kgbNext.getMonth() - kgb.getMonth() : null,
    };
  }

  /* ---------------- state ---------------- */
  const S = { people: [], sheet: "", source: null, fileName: "", modified: null, hash: "", sort: { key: "kgbNext", asc: true }, query: "" };

  /* ---------------- rendering ---------------- */
  const tip = $("#tooltip");
  function bindTip(node, text) {
    node.addEventListener("mousemove", (e) => {
      tip.textContent = text; tip.hidden = false;
      const w = tip.offsetWidth, hh = tip.offsetHeight;
      let x = e.clientX + 14, y = e.clientY + 14;
      if (x + w > innerWidth - 8) x = e.clientX - w - 14;
      if (y + hh > innerHeight - 8) y = e.clientY - hh - 14;
      tip.style.left = x + "px"; tip.style.top = y + "px";
    });
    node.addEventListener("mouseleave", () => { tip.hidden = true; });
  }
  const countBy = (arr, fn) => arr.reduce((m, x) => { const k = fn(x); if (k != null && k !== "") m.set(k, (m.get(k) || 0) + 1); return m; }, new Map());

  function statusOf(p) {
    const t0 = today();
    const ds = [p.kgbNext, p.kpNext].filter(Boolean);
    if (ds.some((d) => d < t0)) return { cls: "st-late", txt: "Perlu cek" };
    if (ds.some((d) => daysBetween(t0, d) <= CONFIG.soonDays)) return { cls: "st-soon", txt: "Segera" };
    return { cls: "st-ok", txt: "Terjadwal" };
  }

  function render() {
    const P = S.people, n = P.length;
    $("#empty").hidden = n > 0; $("#content").hidden = n === 0 || D.view === "detail";
    if (!n) return;
    const t0 = today();

    // KPI
    const kel = countBy(P, (p) => p.kel);
    const L = P.filter((p) => p.jk === "L").length, Pr = P.filter((p) => p.jk === "P").length;
    $("#k-total").textContent = n;
    $("#k-gender").textContent = `${L} laki-laki · ${Pr} perempuan`;
    for (const [k, id] of [["Struktural", "str"], ["Fungsional", "fun"], ["Pelaksana", "pel"]]) {
      const v = kel.get(k) || 0;
      $("#k-" + id).textContent = v;
      const pp = $("#k-" + id + "-p"); if (pp) pp.textContent = pct(v, n) + "%";
    }
    // rincian rumpun fungsional
    const rb = $("#k-rumpun"); rb.replaceChildren();
    const RS = { "Pelelang": "Pelelang", "Penilai Pemerintah": "Penilai", "Pranata Keuangan APBN": "PK APBN" };
    [...countBy(P.filter((p) => p.kel === "Fungsional"), (p) => p.rumpun)].sort((a, b) => b[1] - a[1]).forEach(([u, v]) => {
      const b = el("button", "chip", `${v} ${RS[u] || u}`); b.dataset.go = "rumpun"; b.dataset.v = u; b.title = u;
      rb.append(b);
    });

    // Unit pill chart
    const rank = (u) => (/^KPKNL/.test(u) ? 0 : u === "Subbagian Umum" ? 1 : 10);
    const units = [...countBy(P, (p) => p.unit)].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
    const max = Math.max(...units.map((u) => u[1]));
    const sorted = units.map((u) => u[1]).sort((a, b) => a - b);
    const median = sorted[Math.floor(sorted.length / 2)];
    const box = $("#chart-unit"); box.replaceChildren();
    units.forEach(([u, v]) => {
      const col = el("div", "pill-col"); col.dataset.go = "unit"; col.dataset.v = u;
      const pill = el("div", "pill " + (v === max ? "top" : v >= median ? "mid" : v > 1 ? "light" : "hatch"));
      pill.style.height = Math.max(14, (v / max) * 100) + "%";
      const lab = el("span", "pill-val", String(v)); pill.append(lab);
      col.append(pill, el("div", "pill-lab", unitShort(u)));
      bindTip(col, `${u}: ${v} pegawai (${pct(v, n)}%)`);
      box.append(col);
    });
    $("#unit-note").textContent = `${units.length} unit`;

    // Agenda (KP & KGB dalam N bulan)
    const horizon = new Date(t0); horizon.setMonth(horizon.getMonth() + CONFIG.agendaMonths);
    const events = [];
    P.forEach((p) => {
      if (p.kgbNext && p.kgbNext >= t0 && p.kgbNext <= horizon) events.push({ type: "KGB", p, d: p.kgbNext });
      if (p.kpNext && p.kpNext >= t0 && p.kpNext <= horizon) events.push({ type: "KP", p, d: p.kpNext });
    });
    events.sort((a, b) => a.d - b.d);
    $("#agenda-range").textContent = `${CONFIG.agendaMonths} bln · ${events.length}`;
    $("#nav-agenda-count").textContent = events.length;
    const ag = $("#agenda-list"); ag.replaceChildren();
    if (!events.length) ag.append(el("li", "ag-empty", `Tidak ada KP/KGB dalam ${CONFIG.agendaMonths} bulan ke depan.`));
    events.slice(0, 6).forEach((e) => {
      const li = el("li"); li.dataset.go = "kgb"; li.dataset.v = e.p.nip;
      li.append(el("span", "ag-ico " + e.type.toLowerCase(), e.type));
      const b = el("div", "ag-body");
      b.append(el("div", "ag-name", shortName(e.p.nama)), el("div", "ag-date", `${e.type === "KP" ? "Kenaikan Pangkat" : "Gaji Berkala"} · ${fmtDate(e.d)}`));
      li.append(b); bindTip(li, `${e.p.nama}\n${e.p.jabatan}\n${e.type === "KP" ? "Kenaikan Pangkat" : "Kenaikan Gaji Berkala"}: ${fmtLong(e.d)}`);
      ag.append(li);
    });

    // Reminder (event terdekat)
    const nx = events[0];
    if (nx) {
      const dd = daysBetween(t0, nx.d);
      $("#rem-type").textContent = nx.type === "KP" ? "Kenaikan Pangkat" : "Kenaikan Gaji Berkala";
      $("#rem-title").textContent = shortName(nx.p.nama);
      $("#rem-time").textContent = `${fmtLong(nx.d)} · ${dd === 0 ? "hari ini" : dd + " hari lagi"}`;
    } else {
      $("#rem-type").textContent = "Agenda"; $("#rem-title").textContent = "Tidak ada agenda dekat"; $("#rem-time").textContent = `${CONFIG.agendaMonths} bulan ke depan`;
    }

    // KGB terdekat (people list)
    const kgbList = P.filter((p) => p.kgbNext).sort((a, b) => a.kgbNext - b.kgbNext);
    const upcoming = kgbList.filter((p) => p.kgbNext >= t0).slice(0, 5);
    const pl = $("#kgb-list"); pl.replaceChildren();
    const avBg = ["#f9d9cf", "#d6efdf", "#dcd8f5", "#f8e7c4", "#d3e8f6"];
    upcoming.forEach((p, i) => {
      const li = el("li"); li.dataset.go = "kgb"; li.dataset.v = p.nip;
      const av = el("div", "pp-av", initials(p.nama)); av.style.background = avBg[i % avBg.length];
      const body = el("div", "pp-body");
      const sub = el("div", "pp-sub"); sub.append(document.createTextNode(`${p.unitShort} · KGB `), el("b", null, fmtDate(p.kgbNext)));
      body.append(el("div", "pp-name", shortName(p.nama)), sub);
      const dd = daysBetween(t0, p.kgbNext);
      const st = dd <= CONFIG.soonDays ? el("span", "status st-soon", `${dd} hari`) : el("span", "status st-ok", `${Math.round(dd / 30)} bln`);
      li.append(av, body, st); pl.append(li);
    });
    if (!upcoming.length) pl.append(el("li", "ag-empty", "Tidak ada data KGB berikutnya."));

    // Gauge pendidikan
    renderGauge(P);

    // Ulang tahun terdekat
    let best = null;
    P.forEach((p) => {
      if (!p.lahir) return;
      let d = new Date(t0.getFullYear(), p.lahir.getMonth(), p.lahir.getDate());
      if (d < t0) d = new Date(t0.getFullYear() + 1, p.lahir.getMonth(), p.lahir.getDate());
      if (!best || d < best.d) best = { p, d };
    });
    if (best) {
      const dd = daysBetween(t0, best.d);
      $("#bday-count").textContent = dd === 0 ? "Hari ini 🎉" : `${dd} hari lagi`;
      $("#bday-name").textContent = shortName(best.p.nama);
      $("#bday-date").textContent = `${best.d.getDate()} ${BULAN_P[best.d.getMonth()]} · ${best.p.unitShort}`;
    }

    // Analitik
    const ordered = (key, order) => [...countBy(P, (p) => p[key])].sort((a, b) => (order.indexOf(a[0]) + 1 || 99) - (order.indexOf(b[0]) + 1 || 99));
    hbars("#chart-gol", ordered("gol", ["IV", "III", "II", "I"]), n, "gol", (k) => "Gol. " + k, "Golongan ");
    hbars("#chart-edu", ordered("edu", ["S3", "S2", "S1", "D4", "D3", "D2", "D1", "SMA", "SMP"]), n, "edu", null, "Pendidikan ");
    hbars("#chart-gen", ordered("generasi", ["Baby Boomer", "Gen X", "Gen Milenial", "Gen Z"]), n, "generasi", null, "");
    hbars("#chart-jab", ordered("jabKel", ["Struktural", "JF Pelelang", "JF Penilai", "JF PK APBN", "JF Lain", "Pelaksana"]), n, "jabKel", null, "");
    const provs = [...countBy(P, (p) => p.prov)].sort((a, b) => b[1] - a[1]);
    hbars("#chart-prov", provs, n, "prov", null, "Homebase ");

    const ages = P.filter((p) => p.usia != null);
    cols("#chart-age", ordered("usiaBin", ["< 30 th", "30-39 th", "40-49 th", "50-54 th", "55+ th"]), "usiaBin", "Usia ");
    $("#age-avg").textContent = ages.length ? `rata-rata ${(ages.reduce((s, p) => s + p.usia, 0) / ages.length).toFixed(1)} th` : "";
    cols("#chart-tenure", ordered("masaBin", ["< 1 th", "1-2 th", "2-3 th", "3-5 th", "5+ th"]), "masaBin", "Masa kerja ");
    renderGender(L, Pr);
    const dalam = P.filter((p) => p.asal === "Dalam daerah").length, luar = P.filter((p) => p.asal === "Luar daerah").length;
    renderSplit("#chart-asal", [["Dalam daerah", dalam, "var(--g800)"], ["Luar daerah", luar, "var(--g400)"]], "asal");

    // filters + table
    fillSelect("#f-unit", [...new Set(P.map((p) => p.unit))].sort());
    fillSelect("#f-kel", ["Struktural", "Fungsional", "Pelaksana"].filter((k) => kel.get(k)));
    renderTable();

    $("#subtitle").textContent = `Profil, komposisi, dan agenda kepegawaian · sheet "${S.sheet}" · ${n} pegawai.`;
    renderDetail();
    $("#foot").textContent = `Sumber: ${S.fileName || "—"} · sheet ${S.sheet} · data diperbarui ${S.modified ? S.modified.toLocaleString("id-ID") : "—"} · dimuat ${new Date().toLocaleTimeString("id-ID")}`;
  }

  // data-go="f": klik -> daftar pegawai dengan p[key] === value
  const setGo = (node, key, value, title) => { node.dataset.go = "f"; node.dataset.k = key; node.dataset.v = value; node.dataset.title = title; };
  function hbars(sel, data, total, key, labelFn, titlePrefix) {
    const box = $(sel); box.replaceChildren();
    const max = Math.max(1, ...data.map((d) => d[1]));
    data.forEach(([k, v]) => {
      const lab = labelFn ? labelFn(k) : k;
      const row = el("div", "hb-row");
      const tr = el("div", "hb-track"), f = el("div", "hb-fill"); f.style.width = (v / max) * 100 + "%"; tr.append(f);
      row.append(el("div", "hb-lab", lab), tr, el("div", "hb-val", String(v)));
      bindTip(row, `${lab}: ${v} pegawai (${pct(v, total)}%) · klik untuk daftar`);
      if (key) setGo(row, key, k, (titlePrefix || "") + k);
      box.append(row);
    });
  }
  function cols(sel, data, key, titlePrefix) {
    const box = $(sel); box.replaceChildren();
    const max = Math.max(1, ...data.map((d) => d[1]));
    data.forEach(([k, v]) => {
      const c = el("div", "col"), b = el("div", "col-bar");
      b.style.height = Math.max(3, (v / max) * 100) + "%"; b.append(el("span", null, String(v)));
      c.append(b, el("div", "col-lab", k)); bindTip(c, `${k}: ${v} pegawai · klik untuk daftar`);
      setGo(c, key, k, (titlePrefix || "") + k);
      box.append(c);
    });
  }
  function renderSplit(sel, parts, key) {
    const box = $(sel); box.replaceChildren();
    const t = parts.reduce((a, p) => a + p[1], 0) || 1;
    const bar = el("div", "split-bar"), lg = el("div", "split-legend");
    parts.forEach(([lab, v, color], i) => {
      const seg = el("div", null, pct(v, t) + "%"); seg.style.flex = v || 0.0001; seg.style.background = color;
      setGo(seg, key, lab, "Asal " + lab.toLowerCase()); bindTip(seg, `${lab}: ${v} pegawai · klik untuk daftar`); bar.append(seg);
      const l = el("div"); if (i) l.style.textAlign = "right"; setGo(l, key, lab, "Asal " + lab.toLowerCase());
      l.append(el("b", null, String(v)), document.createTextNode(lab)); lg.append(l);
    });
    box.append(bar, lg);
  }
  function renderGender(L, P) {
    const box = $("#chart-gender"); box.replaceChildren();
    const t = L + P || 1;
    const bar = el("div", "split-bar");
    const a = el("div", null, pct(L, t) + "%"); a.style.flex = L; a.style.background = "var(--g800)";
    const b = el("div", null, pct(P, t) + "%"); b.style.flex = P; b.style.background = "var(--g400)";
    bindTip(a, `Laki-laki: ${L} · klik untuk daftar`); bindTip(b, `Perempuan: ${P} · klik untuk daftar`);
    setGo(a, "jk", "L", "Pegawai laki-laki"); setGo(b, "jk", "P", "Pegawai perempuan");
    bar.append(a, b);
    const lg = el("div", "split-legend");
    const l1 = el("div"); l1.append(el("b", null, String(L)), document.createTextNode("Laki-laki"));
    const l2 = el("div"); l2.style.textAlign = "right"; l2.append(el("b", null, String(P)), document.createTextNode("Perempuan"));
    lg.append(l1, l2); box.append(bar, lg);
  }

  function renderGauge(P) {
    const n = P.length;
    const pasca = P.filter((p) => /^S[23]$/.test(p.edu)).length;
    const s1 = P.filter((p) => /^(S1|D4)$/.test(p.edu)).length;
    const other = n - pasca - s1;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg"); svg.setAttribute("viewBox", "0 0 240 140");
    const defs = document.createElementNS(ns, "defs");
    defs.innerHTML = '<pattern id="hatchG" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#9aa39d" stroke-width="2.4"/></pattern>';
    svg.append(defs);
    const cx = 120, cy = 124, r = 92, w = 30;
    const arc = (a0, a1) => {
      const p = (a) => [cx + r * Math.cos(Math.PI * (1 - a)), cy - r * Math.sin(Math.PI * (1 - a))];
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > 0.5 ? 1 : 0} 1 ${x1},${y1}`;
    };
    const segs = [[pasca, "var(--g900)", "S2/S3"], [s1, "var(--g500)", "S1/D4"], [other, "url(#hatchG)", "Diploma/SMA"]];
    let acc = 0; const gap = 0.012;
    segs.forEach(([v, color, lab]) => {
      if (!v) return;
      const a0 = acc / n, a1 = (acc + v) / n; acc += v;
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", arc(a0 + (a0 > 0 ? gap : 0), a1 - (a1 < 1 ? gap : 0)));
      path.setAttribute("fill", "none"); path.setAttribute("stroke", color); path.setAttribute("stroke-width", w);
      path.setAttribute("stroke-linecap", "butt");
      if (color.startsWith("url")) { path.setAttribute("stroke", color); }
      svg.append(path); bindTip(path, `${lab}: ${v} pegawai (${pct(v, n)}%)`);
    });
    const t1 = document.createElementNS(ns, "text"); t1.setAttribute("x", cx); t1.setAttribute("y", cy - 16); t1.setAttribute("text-anchor", "middle");
    t1.setAttribute("font-size", "38"); t1.setAttribute("font-weight", "700"); t1.setAttribute("fill", "#171a18"); t1.textContent = pct(pasca + s1, n) + "%";
    const t2 = document.createElementNS(ns, "text"); t2.setAttribute("x", cx); t2.setAttribute("y", cy + 2); t2.setAttribute("text-anchor", "middle");
    t2.setAttribute("font-size", "11"); t2.setAttribute("fill", "#8a918c"); t2.textContent = "berpendidikan S1 ke atas";
    svg.append(t1, t2);
    $("#gauge").replaceChildren(svg);
    const lg = $("#gauge-legend"); lg.replaceChildren();
    [["var(--g900)", `S2/S3 (${pasca})`], ["var(--g500)", `S1/D4 (${s1})`], ["hatch", `Diploma/SMA (${other})`]].forEach(([c, t]) => {
      const s = el("span"); const i = el("i", c === "hatch" ? "hatch" : ""); if (c !== "hatch") i.style.background = c; s.append(i, document.createTextNode(t)); lg.append(s);
    });
  }

  function fillSelect(sel, vals) {
    const s = $(sel), cur = s.value;
    while (s.options.length > 1) s.remove(1);
    vals.forEach((v) => { const o = el("option", null, v); o.value = v; s.append(o); });
    if (vals.includes(cur)) s.value = cur;
  }

  const suratTd = (p) => { const td = el("td"); td.append(p.surat[1] ? el("span", "status " + p.surat[1], p.surat[0]) : el("span", "muted", p.surat[0])); return td; };
  function renderTable() {
    const q = norm(S.query), fu = $("#f-unit").value, fk = $("#f-kel").value;
    let rows = S.people.filter((p) =>
      (!fu || p.unit === fu) && (!fk || p.kel === fk) &&
      (!q || norm([p.nama, p.jabatan, p.unit, p.pangkat, p.edu, p.nip].join(" ")).includes(q)));
    const { key, asc } = S.sort;
    rows.sort((a, b) => {
      const x = a[key], y = b[key];
      if (x == null || x === "") return 1; if (y == null || y === "") return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
    });
    const tb = $("#tbody"); tb.replaceChildren();
    rows.forEach((p) => {
      const tr = el("tr"); tr.dataset.go = "kgb"; tr.dataset.v = p.nip;
      const nm = el("td", "nm", p.nama); nm.append(el("small", null, p.nip));
      const st = statusOf(p);
      const tdS = el("td"); tdS.append(el("span", "status " + st.cls, st.txt));
      tr.append(nm, el("td", null, p.jabatan), el("td", null, p.unitShort), el("td", null, p.pangkat || p.ruang),
        el("td", null, p.edu), el("td", null, p.usia != null ? p.usia + " th" : "—"), el("td", null, p.kota || "—"),
        el("td", null, fmtDate(p.kgbNext)), suratTd(p), el("td", null, fmtDate(p.kpNext)), tdS);
      tb.append(tr);
    });
    $("#table-count").textContent = `${rows.length} dari ${S.people.length} pegawai`;
    document.querySelectorAll("#content .tbl th[data-sort]").forEach((th) => {
      th.classList.toggle("sorted", th.dataset.sort === key); th.classList.toggle("asc", th.dataset.sort === key && asc);
    });
  }

  /* ---------------- halaman rincian ---------------- */
  const D = { view: "main", mode: null, k: null, v: null, title: "", focus: null, q: {}, sort: { daftar: { key: "nama", asc: true }, komposisi: { key: "nama", asc: true }, kgb: { key: "kgbNext", asc: true } } };
  const pickP = (p) => {
    if (D.mode === "semua" || D.mode === "kgb") return true;
    if (D.mode === "kel") return p.kel === D.v;
    if (D.mode === "unit") return p.unit === D.v;
    if (D.mode === "rumpun") return p.rumpun === D.v;
    if (D.mode === "f") return String(p[D.k]) === D.v;
    return true;
  };
  const variant = () => (D.mode === "semua" || D.mode === "unit" || D.mode === "rumpun" ? "daftar" : D.mode === "kel" ? "profil" : D.mode === "kgb" ? "kgb" : "komposisi");

  function go(node) {
    const g = node.dataset.go;
    if (g === "kembali") { D.view = "main"; showView(); return; }
    D.view = "detail"; D.focus = null;
    if (g === "semua") { D.mode = "semua"; D.title = "Semua pegawai"; }
    else if (g === "kel") { D.mode = "kel"; D.v = node.dataset.v; D.title = node.dataset.v === "Pelaksana" ? "Profil pelaksana" : "Profil pejabat " + node.dataset.v.toLowerCase(); }
    else if (g === "unit") { D.mode = "unit"; D.v = node.dataset.v; D.title = node.dataset.v; }
    else if (g === "rumpun") { D.mode = "rumpun"; D.v = node.dataset.v; D.title = "Pejabat fungsional " + node.dataset.v; }
    else if (g === "f") { D.mode = "f"; D.k = node.dataset.k; D.v = node.dataset.v; D.title = node.dataset.title || node.dataset.v; }
    else if (g === "kgb") { D.mode = "kgb"; D.focus = node.dataset.v || null; D.title = "Rincian KGB & recheck"; }
    showView();
  }
  function showView() {
    const det = D.view === "detail";
    $("#rincian").hidden = !det;
    $("#content").hidden = det || !S.people.length;
    $(".page-head").hidden = det;
    if (det) renderDetail();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const sortRows = (rows, t, fields) => {
    const q = norm(D.q[t] || ""), s = D.sort[t];
    return rows.filter((p) => !q || norm(fields.map((f) => p[f]).join(" ")).includes(q)).sort((a, b) => {
      const x = a[s.key], y = b[s.key];
      if (x == null || x === "") return 1; if (y == null || y === "") return -1;
      return (x < y ? -1 : x > y ? 1 : 0) * (s.asc ? 1 : -1);
    });
  };
  const SF = ["nama", "nip", "jabatan", "unit", "unitShort", "ruang", "edu", "kota", "prov", "generasi"];
  const fillBody = (t, rows, rowFn) => {
    const tb = $(`.dtbl[data-t="${t}"] tbody`); tb.replaceChildren(...rows.map(rowFn));
    document.querySelectorAll(`.dtbl[data-t="${t}"] th[data-sort]`).forEach((th) => {
      th.classList.toggle("sorted", th.dataset.sort === D.sort[t].key); th.classList.toggle("asc", th.dataset.sort === D.sort[t].key && D.sort[t].asc);
    });
  };
  const tds = (tr, vals) => vals.forEach((v) => tr.append(el("td", null, v == null || v === "" ? "—" : String(v))));
  const kgbNote = (p) => !p.kgb || !p.kgbNext ? ["Data belum lengkap", "st-soon"] : p.kgbNext < today() ? ["Jadwal sudah lewat", "st-late"] : p.kgbGap !== 24 ? [`Periksa: jarak ${p.kgbGap} bulan`, "st-soon"] : ["Sesuai", "st-ok"];

  function renderDetail() {
    if (D.view !== "detail") return;
    const v = variant();
    document.querySelectorAll("#rincian [data-var]").forEach((x) => { x.hidden = x.dataset.var !== v; });
    const rows = S.people.filter(pickP);
    $("#d-title").textContent = D.title;
    $("#d-count").textContent = `${rows.length} pegawai`;

    if (v === "daftar") fillBody("daftar", sortRows(rows, "daftar", SF), (p) => { const tr = el("tr"); tds(tr, [p.nama, p.nip, p.jabatan, p.unit]); return tr; });

    if (v === "komposisi") fillBody("komposisi", sortRows(rows, "komposisi", SF), (p) => {
      const tr = el("tr"); tds(tr, [p.nama, p.nip, p.pangkat, p.edu, p.generasi, p.usiaBin + (p.usia != null ? ` (${p.usia})` : ""), p.masaTxt, p.kota, p.asal]); return tr;
    });

    if (v === "profil") {
      const box = $("#profiles"); box.replaceChildren();
      rows.slice().sort((a, b) => (b.ruang > a.ruang ? 1 : b.ruang < a.ruang ? -1 : 0) || a.nama.localeCompare(b.nama)).forEach((p) => {
        const c = el("article", "prof"), top = el("div", "prof-top"), who = el("div");
        who.append(el("div", "prof-nm", p.nama), el("div", "prof-nip", "NIP " + p.nip));
        top.append(el("div", "prof-av", initials(p.nama)), who);
        const dl = el("dl");
        [["Unit", p.unit], ["Pangkat", p.pangkat], ["Pendidikan", p.edu], ["Usia", `${p.usia ?? "—"} th · ${p.generasi}`], ["Masa kerja", p.masaTxt],
         ["Homebase", `${p.kota || "—"}${p.asal ? " (" + p.asal.toLowerCase() + ")" : ""}`], ["KGB", `${fmtDate(p.kgb)} → ${fmtDate(p.kgbNext)}`], ["KP", `${fmtDate(p.kp)} → ${fmtDate(p.kpNext)}`]]
          .forEach(([k, val]) => dl.append(el("dt", null, k), el("dd", null, val)));
        const btn = el("button", "btn btn-outline btn-sm", "Recheck KGB"); btn.dataset.go = "kgb"; btn.dataset.v = p.nip;
        c.append(top, el("div", "prof-jab", p.jabatan), dl, btn); box.append(c);
      });
    }

    if (v === "kgb") {
      const fc = $("#kgb-focus"); fc.replaceChildren();
      const p = S.people.find((x) => x.nip === D.focus);
      if (!p) { fc.append(el("h3", null, "Pilih pegawai"), el("p", "muted small", "Klik salah satu baris di tabel untuk melihat KGB terakhir dan berikutnya.")); }
      else {
        const [note, cls] = kgbNote(p);
        const grid = el("div", "focus-grid");
        [["KGB terakhir", fmtLong(p.kgb)], ["KGB berikutnya", fmtLong(p.kgbNext)], ["Jarak", p.kgbGap != null ? p.kgbGap + " bulan" : "—"], ["Surat KGB", p.surat[0]], ["KP terakhir", fmtLong(p.kp)], ["KP berikutnya", fmtLong(p.kpNext)]]
          .forEach(([a, b]) => { const x = el("div", "fbox"); x.append(el("small", null, a), el("b", null, b)); grid.append(x); });
        fc.append(el("div", "focus-name", p.nama), el("div", "focus-sub", `NIP ${p.nip} · ${p.jabatan} · ${p.pangkat}`), grid, el("span", "status " + cls, note));
      }
      fillBody("kgb", sortRows(S.people, "kgb", SF), (q) => {
        const tr = el("tr"); tr.dataset.go = "kgb"; tr.dataset.v = q.nip; if (q.nip === D.focus) tr.className = "focus";
        const [note, cls] = kgbNote(q);
        tds(tr, [q.nama, q.nip, fmtDate(q.kgb), fmtDate(q.kgbNext)]); tr.append(suratTd(q)); tds(tr, [q.kgbGap]);
        const td = el("td"); td.append(el("span", "status " + cls, note)); tr.append(td);
        tds(tr, [fmtDate(q.kp), fmtDate(q.kpNext)]);
        return tr;
      });
    }
  }

  /* ---------------- data loading (hanya-baca) ---------------- */
  function setLive(state, text) {
    const pill = $("#live-pill"); pill.classList.toggle("on", state === true); pill.classList.toggle("warn", state === "warn");
    $("#live-text").textContent = text;
  }
  function setSource(meta) {
    $("#src-dot").className = "source-dot" + (meta ? " on" : " warn");
    $("#src-file").textContent = meta ? `${meta.source || "Profiling Pegawai"} · sheet ${meta.sheet || "-"}` : "Data belum tersedia";
    $("#src-meta").textContent = meta
      ? `Diperbarui ${meta.updated ? meta.updated.toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—"} oleh admin. Dicek ulang tiap ${CONFIG.pollMs / 60000} menit.`
      : "Hubungi admin SDM untuk memperbarui data.";
  }
  function flash() { const c = $("#content"); if (c.animate) c.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 450 }); }

  let lastStamp = "";
  async function load() {
    try {
      const r = await fetch(CONFIG.dataFile + "?t=" + Date.now(), { cache: "no-store" });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const doc = await r.json();
      const stamp = (doc.generated_at || "") + ":" + (doc.rows || []).length;
      if (stamp === lastStamp) { setLive(true, "Online · data terkini"); return; }
      lastStamp = stamp;
      S.people = (doc.rows || doc.data || doc).map(fromRow);
      S.sheet = doc.sheet || ""; S.fileName = doc.source || ""; S.modified = doc.generated_at ? new Date(doc.generated_at) : null;
      render(); flash();
      setSource({ source: doc.source, sheet: doc.sheet, updated: S.modified });
      setLive(true, "Online · data terkini");
    } catch (e) {
      console.error(e);
      if (!S.people.length) { render(); setSource(null); }
      setLive("warn", location.protocol === "file:" ? "Buka lewat GitHub Pages / server" : "Data gagal dimuat");
    }
  }

  /* ---------------- events ---------------- */
  $("#nav-reload").addEventListener("click", (e) => { e.preventDefault(); lastStamp = ""; load(); });
  $("#search").addEventListener("input", (e) => { S.query = e.target.value; if (S.people.length) renderTable(); });
  document.addEventListener("keydown", (e) => { if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); $("#search").focus(); } });
  ["#f-unit", "#f-kel"].forEach((s) => $(s).addEventListener("change", renderTable));
  document.querySelectorAll("#content .tbl th[data-sort]").forEach((th) => th.addEventListener("click", () => {
    const k = th.dataset.sort; S.sort = { key: k, asc: S.sort.key === k ? !S.sort.asc : true }; renderTable();
  }));
  // rincian: urut, cari, klik interaktif
  document.querySelectorAll(".dtbl th[data-sort]").forEach((th) => th.addEventListener("click", () => {
    const t = th.closest(".dtbl").dataset.t, k = th.dataset.sort, s = D.sort[t];
    D.sort[t] = { key: k, asc: s.key === k ? !s.asc : true }; renderDetail();
  }));
  document.querySelectorAll(".tsearch").forEach((i) => i.addEventListener("input", () => { D.q[i.dataset.t] = i.value; renderDetail(); }));
  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-go]");
    if (!t || !S.people.length) return;
    e.preventDefault(); tip.hidden = true; go(t);
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && D.view === "detail") { D.view = "main"; showView(); } });
  // nav highlight
  document.querySelectorAll(".nav a[href^='#']").forEach((a) => a.addEventListener("click", () => {
    if (a.getAttribute("href") === "#") return;
    if (D.view === "detail") { D.view = "main"; showView(); }
    document.querySelectorAll(".nav a").forEach((x) => x.classList.remove("active")); a.classList.add("active");
  }));
  // cek data baru & perbarui hitungan hari
  setInterval(() => { if (!document.hidden) load(); }, CONFIG.pollMs);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });

  load();
})();
