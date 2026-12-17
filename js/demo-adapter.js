// Adaptor demo lokal untuk pengujian penuh di browser tanpa menyentuh server GAS produksi.
window.DemoAdapter = (function () {
  var LS_KEY = 'simpus_hub_demo_db_v2';

  var HTML_DEMO = [
    '<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><style>',
    'body{font-family:system-ui,-apple-system,sans-serif;margin:0;padding:18px;background:#F7F8FC;color:#1E2433;line-height:1.5}',
    '.box{background:#fff;border:1px solid #D6DDF0;border-radius:14px;padding:16px;margin-bottom:12px}',
    'label{display:block;font-size:12px;font-weight:700;margin-bottom:4px;color:#1E2433}',
    'input{width:100%;box-sizing:border-box;padding:9px 11px;border:1px solid #7C879E;border-radius:10px;margin-bottom:10px;font-size:13px}',
    'button{background:#4A5EE8;color:#fff;border:0;border-radius:10px;padding:10px 16px;font-weight:700;cursor:pointer;font-size:13px}',
    'button:hover{background:#3B4FE0}',
    'pre{background:#161B28;color:#F1F4FB;padding:14px;border-radius:12px;overflow:auto;font-size:12.5px;margin:0}',
    '</style></head><body>',
    '<div class="box"><h3 style="margin:0 0 6px">Simulator Cantuman Metadata MARC21 Ringkas</h3>',
    '<p style="margin:0 0 12px;font-size:13px;color:#4B5565">Contoh materi interaktif format index.html (HTML, CSS, dan JavaScript internal) yang berjalan terisolasi di dalam dashboard.</p>',
    '<label for="j">Judul Buku (Tag 245)</label><input id="j" value="Management Information Systems">',
    '<label for="p">Pengarang Utama (Tag 100)</label><input id="p" value="Laudon, Kenneth C.">',
    '<label for="d">Nomor Klasifikasi DDC (Tag 082)</label><input id="d" value="658.4038">',
    '<button type="button" onclick="buat()">Bangkitkan Cantuman MARC</button></div>',
    '<pre id="out"></pre>',
    '<script>function buat(){var j=document.getElementById("j").value;var p=document.getElementById("p").value;var d=document.getElementById("d").value;',
    'document.getElementById("out").textContent="082 04 $a "+d+"\\n100 1# $a "+p+"\\n245 10 $a "+j+" / $c "+p+"\\n650 #0 $a Management information systems.";}buat();</script>',
    '</body></html>'
  ].join('');

  function defaultDB() {
    return {
      users: [
        { id: 'USR-01', username: 'dosen', nama_lengkap: 'Dosen Pengampu SIMPUS', role: 'admin', instansi_prodi: 'Prodi IPII', aktif: true, created_at: '2026-12-01' },
        { id: 'USR-02', username: 'mahasiswa', nama_lengkap: 'Mahasiswa Demo IPII', role: 'peserta', instansi_prodi: 'Prodi IPII', aktif: true, created_at: '2026-12-02' }
      ],
      materi: [
        {
          id: 'MAT-01', kode_bab: 'BAB1',
          judul_materi: 'Checklist Audit Kesiapan Migrasi SLiMS ke INLISLite',
          deskripsi_singkat: 'Panduan pemetaan ruas bibliografi MARC, validasi eksemplar, dan uji pilot sebelum migrasi sistem otomasi perpustakaan.',
          tipe_konten: 'tulis',
          konten: 'Tahapan audit kesiapan migrasi basis data perpustakaan:\n\n1. Pemetaan Standar Metadata: pastikan seluruh cantuman memiliki minimal ruas judul (245), tajuk pengarang (100), penerbitan (260/264), dan nomor panggil (082).\n2. Validasi Eksemplar dan Barcode: bersihkan nomor induk ganda sebelum ekspor CSV atau MARC.\n3. Uji Coba Pilot: jalankan impor 50 cantuman sampel lalu periksa tampilan OPAC dan riwayat sirkulasi aktif.\n4. Pelatihan Pustakawan: dokumentasikan SOP peminjaman, pengembalian, serta cadangan berkala basis data.',
          has_drive_file: false, urutan: 1, status_aktif: true, penulis: 'Dosen Pengampu SIMPUS', updated_at: '2026-12-16 09:00'
        },
        {
          id: 'MAT-02', kode_bab: 'BAB1',
          judul_materi: 'Lab Mini HTML: Generator Cantuman MARC21',
          deskripsi_singkat: 'Materi paket index.html lengkap (HTML, CSS, dan JS) yang diunggah dosen dan berjalan langsung di dashboard.',
          tipe_konten: 'html_bundle',
          konten: HTML_DEMO,
          has_drive_file: true, urutan: 2, status_aktif: true, penulis: 'Dosen Pengampu SIMPUS', updated_at: '2026-12-16 14:20'
        }
      ],
      babTambahan: [],
      progress: [
        { id: 'PRG-01', username: 'mahasiswa', nama_lengkap: 'Mahasiswa Demo IPII', kode_modul: 'BAB1', judul_modul: 'Bab 1: Teori & Praktik SIMPUS', status: 'Selesai', persentase: 100, updated_at: '2026-12-15 09:20' }
      ],
      evaluasi: [
        { id: 'EVL-01', username: 'mahasiswa', nama_lengkap: 'Mahasiswa Demo IPII', sistem_dievaluasi: 'SLiMS 9 Bulian', tipe_responden: 'Pemustaka', skor_syq: 4.1, skor_inq: 3.6, skor_svq: 4.0, skor_use: 3.9, skor_usf: 4.2, skor_net: 4.3, rata_rata: 4.02, kategori_mutu: 'Baik', prioritas_perbaikan: 'Kualitas Informasi', created_at: '2026-12-16 10:15' }
      ],
      keputusan: [
        { id: 'KPT-01', username: 'mahasiswa', nama_lengkap: 'Mahasiswa Demo IPII', skenario: 'Evaluasi Holistik & Akreditasi', bobot_cakupan: 5, bobot_adopsi: 2, bobot_audit: 4, bobot_keringkasan: 2, skor_dm: 78, skor_tam: 58, skor_eucs: 65, rekomendasi_utama: 'DeLone & McLean (2003)', created_at: '2026-12-16 11:05' }
      ],
      jadwal: [
        { id: 'JDW-01', hari_label: 'Sen', tanggal_angka: '14', bulan: 'Des', judul_agenda: 'Kuliah Bab 1: SIM dan Evolusi ILS ke LSP', kode_modul: 'bab1', aktif: false },
        { id: 'JDW-02', hari_label: 'Sel', tanggal_angka: '15', bulan: 'Des', judul_agenda: 'Praktik Lab 1: Arsitektur SLiMS dan INLISLite', kode_modul: 'bab1', aktif: false },
        { id: 'JDW-03', hari_label: 'Kam', tanggal_angka: '17', bulan: 'Des', judul_agenda: 'Workshop Bab 2: Kuesioner DeLone dan McLean', kode_modul: 'bab2', aktif: true },
        { id: 'JDW-04', hari_label: 'Jum', tanggal_angka: '18', bulan: 'Des', judul_agenda: 'Diskusi Bab 3: D&M vs TAM vs EUCS', kode_modul: 'bab3', aktif: false },
        { id: 'JDW-05', hari_label: 'Sab', tanggal_angka: '19', bulan: 'Des', judul_agenda: 'Review 16 Referensi Ilmiah APA 7th', kode_modul: 'referensi', aktif: false }
      ],
      templates: [
        {
          id: 'TPL-DEMO1', kode: 'SERT', nama: 'Sertifikat Penyelesaian Modul SIMPUS (Demo)',
          modul: 'SIMPUS', engine: 'docs', fileId: 'DEMO_DOC_TEMPLATE_ID',
          bidang: JSON.stringify([
            { kunci: 'NAMA_PESERTA', sistem: false, tipe: 'text', label: 'Nama Peserta' },
            { kunci: 'NILAI_AKHIR', sistem: false, tipe: 'number', label: 'Nilai Akhir' },
            { kunci: 'CATATAN', sistem: false, tipe: 'textarea', label: 'Catatan Dosen' }
          ]),
          keluaran: 'pdf', versi: 1, aktif: true, diperbarui: '2026-12-16 08:00'
        }
      ],
      dokumen: [
        {
          id: 'DOC-DEMO1', templateId: 'TPL-DEMO1', versi: 1, nomor: '001/SERT/XII/2026',
          status: 'TERBIT', dataIsian: '{"NAMA_PESERTA":"Mahasiswa Demo IPII"}',
          kodeVerifikasi: 'DEMO2026SIMPUSVERIF1', hashPdf: 'e3b0c44298fc1c149afbf4c8996fb924',
          berkas: JSON.stringify({ pdfId: 'DEMO_PDF_1', url: '#dokumen-demo', nama: 'SERT_001-SERT-XII-2026.pdf' }),
          dibuat: '2026-12-16 12:00', terbit: '2026-12-16 12:00', oleh: 'dosen'
        }
      ],
      pengaturan: {
        institusi_nama: 'Prodi Ilmu Perpustakaan & Informasi Islam',
        institusi_alamat: 'Banjarmasin, Kalimantan Selatan',
        keep_warm: 'on',
        verif_base_url: '',
        theme_primary: '#4A5EE8',
        theme_hero_start: '#4458E0',
        theme_hero_end: '#3647C4',
        theme_canvas: '#DCDFFC',
        spreadsheet_id_mask: 'DEMO••••••2026',
        materi_folder_mask: 'DRIV••••••HTML',
        versi: '2.0.0'
      }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    var d = defaultDB();
    save(d);
    return d;
  }

  function save(db) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(db)); } catch (e) {}
  }

  function now() { return new Date().toISOString().slice(0, 16).replace('T', ' '); }

  function parseToken(t) {
    try { return t ? JSON.parse(atob(t)) : null; } catch (e) { return null; }
  }

  function makeToken(u) {
    return btoa(JSON.stringify({ id: u.id, username: u.username, role: u.role, nama_lengkap: u.nama_lengkap, instansi_prodi: u.instansi_prodi }));
  }

  function analitik(db) {
    var peserta = db.users.filter(function (u) { return u.role !== 'admin'; });
    var totalP = peserta.length;
    var matAktif = db.materi.filter(function (m) { return m.status_aktif; });
    var babs = ['BAB1', 'BAB2', 'BAB3'];
    var ketuntasan = babs.map(function (k) {
      var n = db.progress.filter(function (p) { return p.kode_modul === k && p.status === 'Selesai'; }).length;
      return { kode: k, jumlah: n, persen: totalP ? Math.min(100, Math.round((n / totalP) * 100)) : 0 };
    });
    var matSelesai = db.progress.filter(function (p) { return String(p.kode_modul).indexOf('MAT-') === 0 && p.status === 'Selesai'; }).length;
    ketuntasan.push({ kode: 'MATERI', jumlah: matSelesai, persen: (totalP && matAktif.length) ? Math.min(100, Math.round((matSelesai / (totalP * matAktif.length)) * 100)) : 0 });

    var dmKeys = ['skor_syq', 'skor_inq', 'skor_svq', 'skor_use', 'skor_usf', 'skor_net'];
    var dmAvg = dmKeys.map(function (k) {
      if (!db.evaluasi.length) return 0;
      return Number((db.evaluasi.reduce(function (s, e) { return s + (Number(e[k]) || 0); }, 0) / db.evaluasi.length).toFixed(2));
    });

    var mc = { 'DeLone & McLean (2003)': 0, 'Technology Acceptance Model (TAM)': 0, 'End-User Computing Satisfaction (EUCS)': 0 };
    db.keputusan.forEach(function (k) { mc[k.rekomendasi_utama] = (mc[k.rekomendasi_utama] || 0) + 1; });
    var topModel = 'Belum ada data', maxM = 0;
    Object.keys(mc).forEach(function (n) { if (mc[n] > maxM) { maxM = mc[n]; topModel = n; } });
    var totalBabSelesai = db.progress.filter(function (p) { return babs.indexOf(p.kode_modul) !== -1 && p.status === 'Selesai'; }).length;

    return {
      kpi: {
        totalPeserta: totalP,
        rataProgres: totalP ? Math.min(100, Math.round((totalBabSelesai / (totalP * 3)) * 100)) : 0,
        totalEvaluasi: db.evaluasi.length,
        materiAktif: matAktif.length,
        topModel: topModel
      },
      ketuntasan: ketuntasan,
      dimensiDM: [
        { kode: 'SYQ', label: 'Kualitas Sistem', skor: dmAvg[0] },
        { kode: 'INQ', label: 'Kualitas Informasi', skor: dmAvg[1] },
        { kode: 'SVQ', label: 'Kualitas Layanan', skor: dmAvg[2] },
        { kode: 'USE', label: 'Penggunaan', skor: dmAvg[3] },
        { kode: 'USF', label: 'Kepuasan', skor: dmAvg[4] },
        { kode: 'NET', label: 'Manfaat Bersih', skor: dmAvg[5] }
      ],
      distribusiModel: Object.keys(mc).map(function (n) { return { nama: n, jumlah: mc[n] }; })
    };
  }

  function exec(action, payload, token) {
    var db = load();
    var p = payload || {};
    var u = parseToken(token);
    var ok = function (d) { return { ok: true, success: true, data: d, ms: 24, v: '2.0.0-demo' }; };
    var fail = function (code, msg, fields) { return { ok: false, success: false, error: { code: code, message: msg, fields: fields || null }, ms: 18, v: '2.0.0-demo' }; };

    if (action === 'batch') {
      return ok((p.calls || []).slice(0, 10).map(function (c) { return exec(c.action, c.payload || {}, token); }));
    }

    if (action === 'auth.login') {
      var uname = String(p.username || '').trim().toLowerCase();
      var pass = String(p.password || '').trim();
      if (!uname || !pass) return fail('VALIDATION', 'Username dan kata sandi wajib diisi.');
      var found = db.users.find(function (x) { return x.username.toLowerCase() === uname; });
      if (!found && (uname === 'admin' || uname === 'darurat')) found = db.users[0];
      if (!found && uname === 'peserta') found = db.users[1];
      if (!found) return fail('AUTH_FAILED', 'Akun tidak ditemukan di mode demo lokal. Gunakan tombol masuk demo di bawah.');
      var tok = makeToken(found);
      var out = ok({ token: tok, user: found });
      if (p._sesudah) out.sesudah = p._sesudah.map(function (c) { return exec(c[0], c[1] || {}, tok); });
      return out;
    }

    if (action === 'doc.verify') {
      var kode = String(p.kode || '').trim();
      var d = db.dokumen.find(function (x) { return x.kodeVerifikasi === kode; });
      if (!d) return ok({ valid: false, message: 'Kode verifikasi tidak ditemukan.' });
      return ok({ valid: d.status === 'TERBIT', nomor: d.nomor, status: d.status, terbit: d.terbit, hashPdf: d.hashPdf });
    }

    function temaObj() {
      return {
        primary: db.pengaturan.theme_primary || '#4A5EE8',
        hero_start: db.pengaturan.theme_hero_start || '#4458E0',
        hero_end: db.pengaturan.theme_hero_end || '#3647C4',
        canvas: db.pengaturan.theme_canvas || '#DCDFFC'
      };
    }

    function buildMenu(adm) {
      var menu = [
        { id: 'dashboard', label: 'Dashboard Materi', grup: 'Utama' },
        { id: 'bab1', label: 'Bab 1: SIM & SIMPUS', grup: 'Modul Inti' },
        { id: 'bab2', label: 'Bab 2: Evaluasi D&M', grup: 'Modul Inti' },
        { id: 'bab3', label: 'Bab 3: Komparasi Model', grup: 'Modul Inti' }
      ];
      (db.babTambahan || []).filter(function (b) { return adm || b.status_aktif; })
        .sort(function (a, b) { return (a.urutan || 99) - (b.urutan || 99); })
        .forEach(function (b) {
          menu.push({ id: 'bab:' + b.kode_bab, label: b.kode_bab + ': ' + b.judul_bab, grup: 'Modul Inti', dinamis: true, kode_bab: b.kode_bab });
        });
      menu.push({ id: 'referensi', label: 'Referensi APA 7th', grup: 'Pustaka', badge: 16 });
      if (adm) menu.push({ id: 'admin', label: 'Panel Dosen', grup: 'Manajemen' });
      return menu;
    }

    if (action === 'public.boot') {
      return ok({
        me: null,
        menu: buildMenu(false),
        branding: { app: 'SIMPUS Learning Hub', org: db.pengaturan.institusi_nama, alamat: db.pengaturan.institusi_alamat, versi: '2.0.0' },
        tema: temaObj(),
        ringkas: { materiAktifCount: db.materi.filter(function (m) { return m.status_aktif; }).length }
      });
    }

    if (action === 'public.data') {
      var pubMats = db.materi.filter(function (m) { return m.status_aktif; }).sort(function (a, b) { return a.urutan - b.urutan; })
        .map(function (m) { var copy = Object.assign({}, m); delete copy.konten; return copy; });
      var pubBabs = (db.babTambahan || []).filter(function (b) { return b.status_aktif; }).sort(function (a, b) { return a.urutan - b.urutan; });
      return ok({
        progress: [], evaluasi: [], keputusan: [], jadwal: db.jadwal,
        materi: pubMats, babTambahan: pubBabs, users: [], analitik: null, tema: temaObj()
      });
    }

    if (action === 'materi.getContent') {
      var mp = db.materi.find(function (x) { return x.id === p.id; });
      if (!mp) return fail('NOT_FOUND', 'Materi tidak ditemukan.');
      if ((!u || u.role !== 'admin') && !mp.status_aktif) return fail('FORBIDDEN', 'Materi ini sedang diarsipkan.');
      return ok(mp);
    }

    if (action === 'bab.list') {
      var admList = u && u.role === 'admin';
      return ok((db.babTambahan || []).filter(function (b) { return admList || b.status_aktif; }));
    }

    if (!u) return fail('AUTH_REQUIRED', 'Sesi tidak valid. Silakan masuk kembali.');
    var isAdmin = u.role === 'admin';

    function runSesudah(res) {
      if (res.ok && p._sesudah) res.sesudah = p._sesudah.map(function (c) { return exec(c[0], c[1] || {}, token); });
      return res;
    }

    if (action === 'auth.logout') return ok({ keluar: true });

    if (action === 'auth.boot') {
      return ok({
        me: u,
        menu: buildMenu(isAdmin),
        branding: { app: 'SIMPUS Learning Hub', org: db.pengaturan.institusi_nama, alamat: db.pengaturan.institusi_alamat, versi: '2.0.0' },
        tema: temaObj(),
        ringkas: { materiAktifCount: db.materi.filter(function (m) { return m.status_aktif; }).length }
      });
    }

    if (action === 'dash.data') {
      var mats = db.materi.filter(function (m) { return isAdmin || m.status_aktif; }).sort(function (a, b) { return a.urutan - b.urutan; })
        .map(function (m) { var copy = Object.assign({}, m); delete copy.konten; return copy; });
      var babs = (db.babTambahan || []).filter(function (b) { return isAdmin || b.status_aktif; }).sort(function (a, b) { return a.urutan - b.urutan; });
      return ok({
        progress: isAdmin ? db.progress : db.progress.filter(function (x) { return x.username === u.username; }),
        evaluasi: isAdmin ? db.evaluasi : db.evaluasi.filter(function (x) { return x.username === u.username; }),
        keputusan: isAdmin ? db.keputusan : db.keputusan.filter(function (x) { return x.username === u.username; }),
        jadwal: db.jadwal,
        materi: mats,
        babTambahan: babs,
        users: isAdmin ? db.users : [],
        analitik: isAdmin ? analitik(db) : null,
        tema: temaObj()
      });
    }

    if (action === 'materi.save') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen pengampu.');
      if (!String(p.judul_materi || '').trim()) return fail('VALIDATION', 'Judul materi wajib diisi.', { judul_materi: 'Wajib diisi.' });
      if (!String(p.konten || '').trim()) return fail('VALIDATION', 'Isi materi tidak boleh kosong.', { konten: 'Wajib diisi.' });
      var existing = p.id ? db.materi.find(function (x) { return x.id === p.id; }) : null;
      var rec = {
        id: existing ? existing.id : ('MAT-' + Date.now().toString().slice(-6)),
        kode_bab: String(p.kode_bab || 'UMUM').toUpperCase(),
        judul_materi: String(p.judul_materi).trim(),
        deskripsi_singkat: String(p.deskripsi_singkat || '').trim(),
        tipe_konten: p.tipe_konten === 'html_bundle' ? 'html_bundle' : 'tulis',
        konten: String(p.konten),
        has_drive_file: p.tipe_konten === 'html_bundle',
        urutan: Math.max(1, parseInt(p.urutan, 10) || 1),
        status_aktif: p.status_aktif !== false,
        penulis: u.nama_lengkap,
        updated_at: now()
      };
      if (existing) Object.assign(existing, rec);
      else db.materi.push(rec);
      save(db);
      return runSesudah(ok(rec));
    }

    if (action === 'materi.toggle') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      var mt = db.materi.find(function (x) { return x.id === p.id; });
      if (!mt) return fail('NOT_FOUND', 'Materi tidak ditemukan.');
      mt.status_aktif = !mt.status_aktif;
      mt.updated_at = now();
      save(db);
      return runSesudah(ok(mt));
    }

    if (action === 'materi.delete') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      db.materi = db.materi.filter(function (x) { return x.id !== p.id; });
      save(db);
      return runSesudah(ok({ id: p.id, dihapus: true }));
    }

    if (action === 'progress.save') {
      var idx = db.progress.findIndex(function (x) { return x.username === u.username && x.kode_modul === p.kode_modul; });
      var pr = { id: idx >= 0 ? db.progress[idx].id : 'PRG-' + Date.now(), username: u.username, nama_lengkap: u.nama_lengkap, kode_modul: p.kode_modul, judul_modul: p.judul_modul || p.kode_modul, status: p.status || 'Selesai', persentase: Number(p.persentase) || 100, updated_at: now() };
      if (idx >= 0) db.progress[idx] = pr; else db.progress.push(pr);
      save(db);
      return runSesudah(ok(pr));
    }

    if (action === 'evaluasi.save') {
      if (!String(p.sistem_dievaluasi || '').trim()) return fail('VALIDATION', 'Nama sistem wajib diisi.', { sistem_dievaluasi: 'Wajib diisi.' });
      var vals = [p.skor_syq, p.skor_inq, p.skor_svq, p.skor_use, p.skor_usf, p.skor_net].map(function (v) { return Number(v) || 3; });
      var avg = Number((vals.reduce(function (a, b) { return a + b; }, 0) / 6).toFixed(2));
      var mutu = avg <= 1.8 ? 'Sangat Kurang' : avg <= 2.6 ? 'Kurang' : avg <= 3.4 ? 'Cukup' : avg <= 4.2 ? 'Baik' : 'Sangat Baik';
      var ins = [{ n: 'Kualitas Sistem', s: vals[0] }, { n: 'Kualitas Informasi', s: vals[1] }, { n: 'Kualitas Layanan', s: vals[2] }].sort(function (a, b) { return a.s - b.s; });
      var ev = {
        id: 'EVL-' + Date.now(), username: u.username, nama_lengkap: u.nama_lengkap,
        sistem_dievaluasi: String(p.sistem_dievaluasi).trim(), tipe_responden: p.tipe_responden || 'Pemustaka',
        skor_syq: vals[0], skor_inq: vals[1], skor_svq: vals[2], skor_use: vals[3], skor_usf: vals[4], skor_net: vals[5],
        rata_rata: avg, kategori_mutu: mutu, prioritas_perbaikan: ins[0].n, created_at: now()
      };
      db.evaluasi.unshift(ev);
      save(db);
      return runSesudah(ok(ev));
    }

    if (action === 'keputusan.save') {
      var kp = Object.assign({ id: 'KPT-' + Date.now(), username: u.username, nama_lengkap: u.nama_lengkap, created_at: now() }, p);
      delete kp._sesudah;
      db.keputusan.unshift(kp);
      save(db);
      return runSesudah(ok(kp));
    }

    if (action === 'user.add') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      if (db.users.some(function (x) { return x.username.toLowerCase() === String(p.username || '').trim().toLowerCase(); })) {
        return fail('DUPLICATE', 'Username sudah terdaftar.', { username: 'Username sudah digunakan.' });
      }
      var nu = { id: 'USR-' + Date.now().toString().slice(-6), username: String(p.username).trim(), nama_lengkap: String(p.nama_lengkap).trim(), role: p.role === 'admin' ? 'admin' : 'peserta', instansi_prodi: String(p.instansi_prodi || 'Prodi IPII').trim(), aktif: true, created_at: now().slice(0, 10) };
      db.users.push(nu);
      save(db);
      return runSesudah(ok(nu));
    }

    if (action === 'user.delete') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      var tgt = db.users.find(function (x) { return x.id === p.id; });
      if (!tgt) return fail('NOT_FOUND', 'Akun tidak ditemukan.');
      if (tgt.username === u.username) return fail('FORBIDDEN', 'Akun aktif tidak dapat dihapus.');
      db.users = db.users.filter(function (x) { return x.id !== p.id; });
      save(db);
      return runSesudah(ok({ id: p.id, dihapus: true }));
    }

    if (action === 'user.importBatch') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      var impRows = Array.isArray(p.rows) ? p.rows : [];
      if (!impRows.length) return fail('VALIDATION', 'Daftar mahasiswa kosong.');
      var existing = {};
      db.users.forEach(function (x) { existing[x.username.toLowerCase()] = 1; });
      var ins = 0, skp = 0, accs = [];
      impRows.forEach(function (r) {
        var un = String(r.username || '').trim();
        var nm = String(r.nama_lengkap || '').trim();
        if (!un || un.length < 3 || !nm || existing[un.toLowerCase()]) { skp++; return; }
        existing[un.toLowerCase()] = 1;
        var autoP = String(r.password || '').trim().length < 6;
        var pwd = autoP ? ('Mhs' + Math.random().toString(36).slice(2, 9)) : String(r.password).trim();
        db.users.push({
          id: 'USR-' + Date.now().toString().slice(-5) + ins,
          username: un, nama_lengkap: nm,
          role: r.role === 'admin' ? 'admin' : 'peserta',
          instansi_prodi: String(r.instansi_prodi || db.pengaturan.institusi_nama).trim(),
          aktif: true, created_at: now().slice(0, 10)
        });
        accs.push({ username: un, nama_lengkap: nm, password_awal: autoP ? pwd : '(sesuai berkas)', role: r.role === 'admin' ? 'admin' : 'peserta' });
        ins++;
      });
      save(db);
      return runSesudah(ok({ inserted: ins, skipped: skp, accounts: accs }));
    }

    if (action === 'bab.save') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      db.babTambahan = db.babTambahan || [];
      var kodeB = String(p.kode_bab || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      if (!kodeB || ['BAB1', 'BAB2', 'BAB3'].indexOf(kodeB) > -1) return fail('VALIDATION', 'Gunakan kode bab baru seperti BAB4 atau BAB5.');
      if (!String(p.judul_bab || '').trim() || !String(p.konten_utama || '').trim()) return fail('VALIDATION', 'Judul dan konten bab wajib diisi.');
      var exB = p.id ? db.babTambahan.find(function (x) { return x.id === p.id; }) : null;
      if (!exB && db.babTambahan.some(function (x) { return x.kode_bab === kodeB; })) return fail('DUPLICATE', 'Kode bab ' + kodeB + ' sudah ada.');
      var recB = {
        id: exB ? exB.id : ('BABMOD-' + Date.now().toString().slice(-6)),
        kode_bab: kodeB,
        urutan: Math.max(4, parseInt(p.urutan, 10) || (4 + db.babTambahan.length)),
        judul_bab: String(p.judul_bab).trim(),
        subjudul: String(p.subjudul || '').trim(),
        warna_aksen: /^#[0-9A-Fa-f]{6}$/.test(String(p.warna_aksen || '')) ? String(p.warna_aksen) : '#0E7490',
        ringkasan_teori: String(p.ringkasan_teori || '').trim(),
        konten_utama: String(p.konten_utama).trim(),
        status_aktif: p.status_aktif !== false,
        updated_at: now()
      };
      if (exB) Object.assign(exB, recB); else db.babTambahan.push(recB);
      save(db);
      return runSesudah(ok(recB));
    }

    if (action === 'bab.delete') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      db.babTambahan = (db.babTambahan || []).filter(function (x) { return x.id !== p.id; });
      save(db);
      return runSesudah(ok({ id: p.id, dihapus: true }));
    }

    if (action === 'jadwal.save') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      if (p.aktif) db.jadwal.forEach(function (j) { j.aktif = false; });
      var nj = { id: 'JDW-' + Date.now().toString().slice(-6), hari_label: p.hari_label, tanggal_angka: p.tanggal_angka, bulan: p.bulan || 'Des', judul_agenda: p.judul_agenda, kode_modul: p.kode_modul || 'bab1', aktif: !!p.aktif };
      db.jadwal.push(nj);
      save(db);
      return runSesudah(ok(nj));
    }

    if (action === 'jadwal.setAktif') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      db.jadwal.forEach(function (j) { j.aktif = j.id === p.id; });
      save(db);
      return runSesudah(ok({ id: p.id, aktif: true }));
    }

    if (action === 'jadwal.delete') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      db.jadwal = db.jadwal.filter(function (j) { return j.id !== p.id; });
      save(db);
      return runSesudah(ok({ id: p.id, dihapus: true }));
    }

    if (action === 'doc.list') return ok({ templates: db.templates, dokumen: db.dokumen });

    if (action === 'doc.registerTemplate') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      var tpl = {
        id: 'TPL-' + Date.now().toString().slice(-5), kode: String(p.kode || 'DOC').toUpperCase(),
        nama: String(p.nama || 'Template Baru').trim(), modul: 'SIMPUS', engine: 'docs', fileId: String(p.fileId || 'DEMO'),
        bidang: JSON.stringify([{ kunci: 'NAMA_PESERTA', sistem: false, tipe: 'text', label: 'Nama Peserta' }, { kunci: 'CATATAN', sistem: false, tipe: 'textarea', label: 'Catatan' }]),
        keluaran: 'pdf', versi: 1, aktif: true, diperbarui: now()
      };
      db.templates.push(tpl);
      save(db);
      return runSesudah(ok(tpl));
    }

    if (action === 'doc.terbitkan') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      var num = String(db.dokumen.length + 1).padStart(3, '0') + '/SIMPUS/XII/2026';
      var kv = 'DEMO' + Math.random().toString(36).slice(2, 10).toUpperCase() + 'SIMPUS';
      var doc = {
        id: 'DOC-' + Date.now().toString().slice(-6), templateId: p.templateId, versi: 1, nomor: num,
        status: 'TERBIT', dataIsian: JSON.stringify(p.dataIsian || {}), kodeVerifikasi: kv,
        hashPdf: 'a94a8fe5ccb19ba61c4c0873d391e987',
        berkas: JSON.stringify({ pdfId: 'DEMO_PDF', url: '#dokumen-demo', nama: num.replace(/\//g, '-') + '.pdf' }),
        dibuat: now(), terbit: now(), oleh: u.username
      };
      db.dokumen.unshift(doc);
      save(db);
      return runSesudah(ok(doc));
    }

    if (action === 'migrasi.pindai' || action === 'migrasi.jalankan') {
      if (!isAdmin) return fail('FORBIDDEN', 'Khusus dosen.');
      if (!String(p.sourceId || '').trim()) return fail('VALIDATION', 'Masukkan ID atau URL spreadsheet lama.');
      return ok({
        dryRun: action === 'migrasi.pindai',
        sumber: 'Simulasi Spreadsheet Lama (' + String(p.sourceId).slice(0, 14) + '...)',
        ringkasan: [
          { tab: 'Users', inserted: 2, updated: 0, skipped: 1 },
          { tab: 'Progress_Belajar', inserted: 4, updated: 1, skipped: 0 },
          { tab: 'Evaluasi_DM2003', inserted: 3, updated: 0, skipped: 0 }
        ]
      });
    }

    if (action === 'sistem.getPengaturan') return ok(db.pengaturan);
    if (action === 'sistem.simpanPengaturan') {
      if (p.INSTITUSI_NAMA) db.pengaturan.institusi_nama = p.INSTITUSI_NAMA;
      if (p.INSTITUSI_ALAMAT) db.pengaturan.institusi_alamat = p.INSTITUSI_ALAMAT;
      if (p.KEEP_WARM) db.pengaturan.keep_warm = p.KEEP_WARM;
      if (p.VERIF_BASE_URL) db.pengaturan.verif_base_url = p.VERIF_BASE_URL === '__HAPUS__' ? '' : p.VERIF_BASE_URL;
      if (p.THEME_PRIMARY) db.pengaturan.theme_primary = p.THEME_PRIMARY;
      if (p.THEME_HERO_START) db.pengaturan.theme_hero_start = p.THEME_HERO_START;
      if (p.THEME_HERO_END) db.pengaturan.theme_hero_end = p.THEME_HERO_END;
      if (p.THEME_CANVAS) db.pengaturan.theme_canvas = p.THEME_CANVAS;
      save(db);
      return runSesudah(ok({ tersimpan: Object.keys(p), tema: temaObj() }));
    }
    if (action === 'sistem.bersihkanCache') return ok({ dibersihkan: true });
    if (action === 'auth.gantiSandi') return ok({ pesan: 'Kata sandi diperbarui (simulasi mode demo).' });

    return fail('NOT_FOUND', 'Aksi demo tidak dikenal: ' + action);
  }

  return {
    panggil: function (req) {
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(exec(req.action, req.payload, req.token)); }, 55);
      });
    },
    reset: function () { localStorage.removeItem(LS_KEY); }
  };
})();
