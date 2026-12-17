// Aplikasi SPA SIMPUS Learning Hub: router instan, materi dinamis (tulis & index.html), 3 lab, analitik, DocEngine, dan migrasi.
(function () {
  var Net = window.SimpusNet;
  var Sesi = Net.Sesi;
  var API = Net.API;
  var Data = Net.Data;
  var Q = Net.Q;
  var T = Net.T;
  var D = window.SIMPUS_DATA;
  var Ikon = window.Ikon;

  var THEME_PRESETS = [
    { id: 'indigo', nama: 'Royal Indigo', primary: '#4A5EE8', hero_start: '#4458E0', hero_end: '#3647C4', canvas: '#DCDFFC' },
    { id: 'biru', nama: 'Biru Akademik', primary: '#1E40AF', hero_start: '#1E3A8A', hero_end: '#1D4ED8', canvas: '#DBEAFE' },
    { id: 'hijau', nama: 'Hijau Zamrud', primary: '#047857', hero_start: '#065F46', hero_end: '#047857', canvas: '#D1FAE5' },
    { id: 'teal', nama: 'Teal Samudra', primary: '#0E7490', hero_start: '#155E75', hero_end: '#0E7490', canvas: '#CFFAFE' },
    { id: 'marun', nama: 'Merah Marun', primary: '#9F1239', hero_start: '#881337', hero_end: '#BE123C', canvas: '#FFE4E6' },
    { id: 'slate', nama: 'Slate Klasik', primary: '#334155', hero_start: '#1E293B', hero_end: '#334155', canvas: '#E2E8F0' }
  ];

  var BAB_COLOR_OPTIONS = [
    { hex: '#0E7490', label: 'Teal Samudra' },
    { hex: '#2563EB', label: 'Biru Cerah' },
    { hex: '#047857', label: 'Hijau Zamrud' },
    { hex: '#C2410C', label: 'Oranye Hangat' },
    { hex: '#BE185D', label: 'Merah Mawar' },
    { hex: '#6D28D9', label: 'Ungu Akademik' }
  ];

  var State = {
    page: 'dashboard',
    seq: 0,
    boot: null,
    dash: null,
    brandTheme: null,
    draftTheme: null,
    activeRow: 'BAB1',
    materiFilter: 'ALL',
    readerId: null,
    readerData: null,
    archMode: 'sim_perpustakaan',
    archStep: 0,
    dmFilter: 'ALL',
    dmItemMode: 'pemustaka',
    dmDims: JSON.parse(JSON.stringify(D.dmDimensions)),
    decPreset: 'akreditasi',
    decWeights: Object.assign({}, D.decisionPresets[0].w),
    decSelectedModel: 'dm2003',
    decRanked: [],
    refFilter: 'ALL',
    refQuery: '',
    calIdx: 0,
    adminTab: 'rekap',
    adminMateriSub: 'materi',
    adminSearch: '',
    adminActiveEvalId: '',
    editMateriId: '',
    editBabId: '',
    materiMode: 'tulis',
    importPreview: [],
    importResult: null,
    importPasteText: '',
    docState: null,
    selectedTplId: '',
    migResult: null,
    sysConfig: null,
    lastFocusEl: null
  };

  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isLoggedIn() { return !!(Sesi.me && Sesi.token); }

  // Penyimpanan lokal ringan bagi pengunjung frontoffice yang belajar tanpa login.
  var GuestStore = {
    KEY: 'simpus_guest_local_v1',
    load: function () {
      try {
        var raw = localStorage.getItem(this.KEY);
        if (raw) {
          var p = JSON.parse(raw);
          return {
            doneCodes: Array.isArray(p.doneCodes) ? p.doneCodes : [],
            evaluasi: Array.isArray(p.evaluasi) ? p.evaluasi : [],
            keputusan: Array.isArray(p.keputusan) ? p.keputusan : []
          };
        }
      } catch (e) {}
      return { doneCodes: [], evaluasi: [], keputusan: [] };
    },
    save: function (obj) {
      try { localStorage.setItem(this.KEY, JSON.stringify(obj)); } catch (e) {}
    },
    addDone: function (kode) {
      var g = this.load();
      if (g.doneCodes.indexOf(kode) === -1) g.doneCodes.push(kode);
      this.save(g);
    },
    addEval: function (rec) {
      var g = this.load();
      g.evaluasi.unshift(rec);
      g.evaluasi = g.evaluasi.slice(0, 15);
      this.save(g);
    },
    addDec: function (rec) {
      var g = this.load();
      g.keputusan.unshift(rec);
      g.keputusan = g.keputusan.slice(0, 15);
      this.save(g);
    }
  };

  window.SimpusBar = (function () {
    var count = 0;
    return {
      mulai: function () {
        count++;
        var b = el('topProgressBar');
        if (b) { b.classList.remove('fin'); b.classList.add('on'); }
      },
      selesai: function () {
        count = Math.max(0, count - 1);
        if (count > 0) return;
        var b = el('topProgressBar');
        if (b) {
          b.classList.remove('on');
          b.classList.add('fin');
          setTimeout(function () { b.classList.remove('fin'); }, 260);
        }
      }
    };
  })();

  function toast(msg, type) {
    var stack = el('toastStack');
    if (!stack) return;
    var item = document.createElement('div');
    item.className = 'toast-item ' + (type === 'bad' ? 'toast-bad' : type === 'info' ? 'toast-info' : 'toast-ok');
    item.textContent = msg;
    stack.appendChild(item);
    setTimeout(function () { item.remove(); }, 3400);
  }

  function copyText(text, label) {
    var ok = function () { toast(label || 'Teks berhasil disalin.', 'info'); };
    var fallback = function () {
      openModal('Salin Teks Secara Manual',
        '<p style="font-size:13px;margin-bottom:10px">Pilih teks di bawah lalu tekan Ctrl+C untuk menyalin.</p>' +
        '<textarea class="textarea" readonly id="manualCopyTa">' + esc(text) + '</textarea>'
      );
      setTimeout(function () { var ta = el('manualCopyTa'); if (ta) { ta.focus(); ta.select(); } }, 50);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok, fallback);
    } else {
      fallback();
    }
  }

  // Utilitas warna untuk kustomisasi tema dosen dengan penjaga kontras WCAG AA otomatis.
  function parseHex(hex) {
    var s = String(hex || '').replace('#', '').trim();
    if (!/^[0-9A-Fa-f]{6}$/.test(s)) return [74, 94, 232];
    return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  }

  function toHex(rgb) {
    return '#' + rgb.map(function (n) {
      var v = Math.max(0, Math.min(255, Math.round(n)));
      return (v < 16 ? '0' : '') + v.toString(16).toUpperCase();
    }).join('');
  }

  function mixRgb(a, b, ratio) {
    return [
      a[0] + (b[0] - a[0]) * ratio,
      a[1] + (b[1] - a[1]) * ratio,
      a[2] + (b[2] - a[2]) * ratio
    ];
  }

  function relLum(rgb) {
    var c = rgb.map(function (v) {
      var n = v / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }

  function contrastRatio(hexA, hexB) {
    var l1 = relLum(parseHex(hexA));
    var l2 = relLum(parseHex(hexB));
    var hi = Math.max(l1, l2);
    var lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function ensureSafePrimary(hex) {
    var rgb = parseHex(hex);
    var out = toHex(rgb);
    var guard = 0;
    while (contrastRatio(out, '#FFFFFF') < 4.6 && guard < 18) {
      rgb = mixRgb(rgb, [0, 0, 0], 0.09);
      out = toHex(rgb);
      guard++;
    }
    return out;
  }

  function buildThemeFromPrimary(hex, customOverride) {
    var safe = ensureSafePrimary(hex);
    var rgb = parseHex(safe);
    var heroStart = (customOverride && /^#[0-9A-Fa-f]{6}$/.test(customOverride.hero_start))
      ? ensureSafePrimary(customOverride.hero_start)
      : toHex(mixRgb(rgb, [0, 0, 0], 0.08));
    var heroEnd = (customOverride && /^#[0-9A-Fa-f]{6}$/.test(customOverride.hero_end))
      ? ensureSafePrimary(customOverride.hero_end)
      : toHex(mixRgb(rgb, [0, 0, 0], 0.22));
    var canvas = (customOverride && /^#[0-9A-Fa-f]{6}$/.test(customOverride.canvas))
      ? customOverride.canvas
      : toHex(mixRgb(rgb, [255, 255, 255], 0.82));
    return { primary: safe, hero_start: heroStart, hero_end: heroEnd, canvas: canvas };
  }

  function applyBrandTheme(tema) {
    var base = buildThemeFromPrimary((tema && tema.primary) || '#4A5EE8', tema);
    State.brandTheme = base;
    var root = document.documentElement;
    var isDark = root.getAttribute('data-theme') === 'dark';
    var rgb = parseHex(base.primary);
    var onWhite = ensureSafePrimary(toHex(mixRgb(rgb, [0, 0, 0], 0.14)));
    root.style.setProperty('--primary-on-white', onWhite);

    if (isDark) {
      var darkPrimary = toHex(mixRgb(rgb, [255, 255, 255], 0.08));
      var darkText = toHex(mixRgb(rgb, [255, 255, 255], 0.56));
      var darkHover = toHex(mixRgb(rgb, [255, 255, 255], 0.16));
      var darkActive = toHex(mixRgb(rgb, [22, 27, 40], 0.78));
      var darkHeroS = toHex(mixRgb(parseHex(base.hero_start), [0, 0, 0], 0.14));
      var darkHeroE = toHex(mixRgb(parseHex(base.hero_end), [0, 0, 0], 0.22));
      root.style.setProperty('--bg-canvas', '#090C14');
      root.style.setProperty('--bg-active-menu', darkActive);
      root.style.setProperty('--primary', ensureSafePrimary(darkPrimary));
      root.style.setProperty('--primary-text', darkText);
      root.style.setProperty('--primary-hover', ensureSafePrimary(darkHover));
      root.style.setProperty('--primary-alpha', 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.30)');
      root.style.setProperty('--active-row', ensureSafePrimary(base.hero_start));
      root.style.setProperty('--hero-start', darkHeroS);
      root.style.setProperty('--hero-end', darkHeroE);
      root.style.setProperty('--shadow-shell', '0 20px 60px -15px rgba(0, 0, 0, 0.55)');
      root.style.setProperty('--shadow-focus', '0 8px 18px rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.36)');
    } else {
      var lightText = toHex(mixRgb(rgb, [0, 0, 0], 0.14));
      var lightHover = toHex(mixRgb(rgb, [0, 0, 0], 0.12));
      var lightActive = toHex(mixRgb(rgb, [255, 255, 255], 0.90));
      root.style.setProperty('--bg-canvas', base.canvas);
      root.style.setProperty('--bg-active-menu', lightActive);
      root.style.setProperty('--primary', base.primary);
      root.style.setProperty('--primary-text', ensureSafePrimary(lightText));
      root.style.setProperty('--primary-hover', ensureSafePrimary(lightHover));
      root.style.setProperty('--primary-alpha', 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.22)');
      root.style.setProperty('--active-row', base.primary);
      root.style.setProperty('--hero-start', base.hero_start);
      root.style.setProperty('--hero-end', base.hero_end);
      root.style.setProperty('--shadow-shell', '0 20px 60px -15px rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.18)');
      root.style.setProperty('--shadow-focus', '0 8px 18px rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',0.26)');
    }
  }

  function syncBrandTheme(tema) {
    if (!tema || !tema.primary) return;
    applyBrandTheme(tema);
    try { localStorage.setItem('simpus_brand_theme', JSON.stringify(State.brandTheme)); } catch (e) {}
  }

  // Tema terang dan gelap (disimpan di localStorage, keduanya terverifikasi WCAG AA).
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem('simpus_theme', theme); } catch (e) {}
    var ic = theme === 'dark' ? Ikon('sun', 18) : Ikon('moon', 18);
    var lbl = theme === 'dark' ? 'Beralih ke mode terang' : 'Beralih ke mode gelap';
    ['themeToggleBtn', 'loginThemeBtn'].forEach(function (id) {
      var b = el(id);
      if (b) { b.innerHTML = ic; b.setAttribute('aria-label', lbl); b.title = lbl; }
    });
    if (State.brandTheme) applyBrandTheme(State.brandTheme);
  }

  function initTheme() {
    var saved = 'light';
    try { saved = localStorage.getItem('simpus_theme') || 'light'; } catch (e) {}
    try {
      var savedBrand = localStorage.getItem('simpus_brand_theme');
      if (savedBrand) State.brandTheme = JSON.parse(savedBrand);
    } catch (e) {}
    applyTheme(saved);
    if (!State.brandTheme) applyBrandTheme(THEME_PRESETS[0]);
  }

  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme') || 'light';
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }

  // Modal Pratinjau universal (Escape menutup dialog dan mengembalikan fokus ke pemicu).
  function openModal(title, html, afterMount) {
    State.lastFocusEl = document.activeElement;
    el('modalTitle').textContent = title;
    el('modalBody').innerHTML = html;
    el('modalRoot').classList.remove('hidden');
    el('modalCloseBtn').focus();
    if (typeof afterMount === 'function') afterMount(el('modalBody'));
  }

  function closeModal() {
    var root = el('modalRoot');
    if (root.classList.contains('hidden')) return;
    root.classList.add('hidden');
    el('modalBody').innerHTML = '';
    if (State.lastFocusEl && typeof State.lastFocusEl.focus === 'function') State.lastFocusEl.focus();
  }

  function toggleDrawer(open) {
    var sb = el('leftSidebar');
    var bd = el('drawerBackdrop');
    var trigger = el('openDrawerBtn');
    sb.classList.toggle('open', open);
    bd.classList.toggle('hidden', !open);
    if (trigger) trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var closeBtn = el('closeDrawerBtn');
      if (closeBtn) closeBtn.focus();
    } else if (trigger && window.innerWidth < 760) {
      trigger.focus();
    }
  }

  function activeExtraBabs() {
    return ((State.dash && State.dash.babTambahan) || []).filter(function (b) { return b.status_aktif; });
  }

  function allExtraBabs() {
    return (State.dash && State.dash.babTambahan) || [];
  }

  // Pencarian cepat global (debounce 220ms).
  var runGlobalSearch = Net.debounce(function (raw) {
    var q = String(raw || '').trim().toLowerCase();
    var banner = el('searchBanner');
    var list = el('searchResults');
    if (q.length < 2) { banner.classList.add('hidden'); return; }

    var items = [
      { title: 'Bab 1: Teori SIM, Evolusi ILS ke LSP, SLiMS dan INLISLite', go: function () { navigateTo('bab1'); }, kw: 'sim ils lsp slims inlislite koha marc arsitektur tps mis' },
      { title: 'Bab 2: Evaluasi DeLone dan McLean (2003) + 24 Butir Kuesioner', go: function () { navigateTo('bab2'); }, kw: 'delone mclean 2003 kuesioner likert system information service quality net benefits' },
      { title: 'Bab 3: Komparasi D&M (2003), TAM, dan EUCS', go: function () { navigateTo('bab3'); }, kw: 'tam eucs davis doll torkzadeh wixom todd perbandingan keputusan model' }
    ];

    activeExtraBabs().forEach(function (b) {
      items.push({
        title: b.kode_bab + ': ' + b.judul_bab,
        go: function () { navigateTo('bab:' + b.kode_bab); },
        kw: (b.kode_bab + ' ' + b.judul_bab + ' ' + (b.subjudul || '') + ' ' + (b.ringkasan_teori || '')).toLowerCase()
      });
    });

    ((State.dash && State.dash.materi) || []).forEach(function (m) {
      items.push({
        title: 'Materi Dosen (' + m.kode_bab + '): ' + m.judul_materi,
        go: function () { openMaterialReader(m.id); },
        kw: (m.judul_materi + ' ' + m.deskripsi_singkat + ' ' + m.tipe_konten).toLowerCase()
      });
    });

    D.references.forEach(function (r) {
      items.push({
        title: 'Referensi APA 7th: ' + r.penulis + ' (' + r.tag + ')',
        go: function () { State.refQuery = r.penulis.split(' ')[0]; navigateTo('referensi'); },
        kw: (r.apa + ' ' + r.ringkasan + ' ' + r.id_bukti).toLowerCase()
      });
    });

    var hits = items.filter(function (it) { return it.title.toLowerCase().indexOf(q) > -1 || it.kw.indexOf(q) > -1; }).slice(0, 7);
    if (!hits.length) {
      list.innerHTML = '<div style="font-size:13px;color:var(--text-muted)">Tidak ada materi atau referensi yang cocok dengan kata kunci "' + esc(q) + '".</div>';
    } else {
      list.innerHTML = hits.map(function (h, i) {
        return '<button type="button" class="btn btn-sm" data-search-hit="' + i + '" style="justify-content:space-between;width:100%;font-weight:600">' +
          '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(h.title) + '</span>' +
          '<span style="color:var(--primary-text);flex-shrink:0">Buka</span></button>';
      }).join('');
      list.querySelectorAll('[data-search-hit]').forEach(function (btn) {
        btn.onclick = function () {
          var idx = Number(btn.getAttribute('data-search-hit'));
          el('globalSearch').value = '';
          banner.classList.add('hidden');
          hits[idx].go();
        };
      });
    }
    banner.classList.remove('hidden');
  }, 220);

  // Navigasi SPA instan dengan penjaga seq dan skeleton tertunda 90ms.
  function navigateTo(pageId, opts) {
    opts = opts || {};
    if (pageId === 'admin' && (!Sesi.me || Sesi.me.role !== 'admin')) {
      toast('Halaman Panel Dosen hanya dapat diakses oleh akun Admin.', 'bad');
      return;
    }
    State.page = pageId;
    State.seq++;
    toggleDrawer(false);
    renderSidebar();
    renderCurrentPage(opts);
    if (!opts.preserveScroll) {
      var ws = el('mainWorkspace');
      if (ws) ws.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
  }

  function openMaterialReader(materiId) {
    State.readerId = materiId;
    State.readerData = null;
    State.page = 'reader';
    State.seq++;
    var mySeq = State.seq;
    toggleDrawer(false);
    renderSidebar();

    var slot = el('pageSlot');
    // Tampilkan skeleton hanya bila pengambilan konten Google Drive melewati 90 ms.
    var skelTimer = setTimeout(function () {
      if (State.seq === mySeq && !State.readerData) {
        slot.innerHTML = '<div class="card" aria-busy="true"><div class="skeleton" style="height:28px;width:45%;margin-bottom:12px"></div><div class="skeleton" style="height:360px"></div><p style="font-size:12.5px;color:var(--text-muted);margin-top:10px">Memuat konten materi dari server dan Google Drive...</p></div>';
      }
    }, 90);

    Q('materi.getContent', { id: materiId }).then(function (data) {
      clearTimeout(skelTimer);
      if (State.seq !== mySeq) return;
      State.readerData = data;
      renderReaderPage();
    }).catch(function (err) {
      clearTimeout(skelTimer);
      if (State.seq !== mySeq) return;
      slot.innerHTML = '<div class="card"><div class="alert alert-bad" role="alert"><strong>Gagal memuat materi.</strong> ' + esc(err.message) + '</div>' +
        '<div style="display:flex;gap:8px;margin-top:14px">' +
        '<button type="button" class="btn btn-primary btn-sm" id="retryReaderBtn">Coba Muat Ulang</button>' +
        '<button type="button" class="btn btn-sm" id="backDashErrBtn">Kembali ke Dashboard</button></div></div>';
      el('retryReaderBtn').onclick = function () { openMaterialReader(materiId); };
      el('backDashErrBtn').onclick = function () { navigateTo('dashboard'); };
    });
  }

  function syncAuthControls() {
    var logged = isLoggedIn();
    var hLogin = el('headerLoginBtn');
    if (hLogin) hLogin.classList.toggle('hidden', logged);
    var footBtn = el('logoutBtn');
    if (footBtn) {
      footBtn.innerHTML = logged
        ? Ikon('logout', 17) + '<span>Keluar</span>'
        : Ikon('key', 17) + '<span>Masuk Akun</span>';
    }
    var passBtn = el('openPassModalBtn');
    if (passBtn) passBtn.classList.toggle('hidden', !logged);
  }

  function renderSidebar() {
    var nav = el('sidebarNav');
    var boot = State.boot || Sesi.boot;
    if (!nav || !boot) return;
    syncAuthControls();
    var icons = { dashboard: 'grid', bab1: 'book', bab2: 'clipboard', bab3: 'scale', referensi: 'library', admin: 'users' };
    var lastGrup = '';
    var html = '';
    (boot.menu || []).forEach(function (m) {
      if (m.grup && m.grup !== lastGrup) {
        lastGrup = m.grup;
        html += '<div class="nav-group-label">' + esc(m.grup) + '</div>';
      }
      var isAct = State.page === m.id || (State.page === 'reader' && m.id === 'dashboard');
      var icoKey = m.id.indexOf('bab:') === 0 ? 'book' : (icons[m.id] || 'file');
      html += '<button type="button" class="nav-btn' + (isAct ? ' active' : '') + '" data-nav="' + esc(m.id) + '" aria-current="' + (isAct ? 'page' : 'false') + '">' +
        Ikon(icoKey, 18) +
        '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(m.label) + '</span>' +
        (m.badge ? '<span class="nav-badge">' + esc(m.badge) + '</span>' : '') +
        '</button>';
    });
    nav.innerHTML = html;

    nav.querySelectorAll('[data-nav]').forEach(function (btn) {
      var target = btn.getAttribute('data-nav');
      btn.onclick = function () { navigateTo(target); };
      // Prefetch berbasis niat saat kursor atau fokus masuk ke tab Panel Dosen.
      var pre = function () {
        if (target === 'admin' && Sesi.me && Sesi.me.role === 'admin') {
          Data.prefetch([['doc.list', {}], ['sistem.getPengaturan', {}]], true);
        }
      };
      btn.addEventListener('mouseenter', pre, { passive: true });
      btn.addEventListener('focusin', pre, { passive: true });
    });
  }

  function renderRightPanel() {
    var boot = State.boot || Sesi.boot;
    if (Sesi.me) {
      var initials = String(Sesi.me.nama_lengkap || 'U').split(/\s+/).slice(0, 2).map(function (w) { return w[0] || ''; }).join('').toUpperCase();
      el('rightUserName').textContent = Sesi.me.nama_lengkap;
      el('rightUserMeta').textContent = (Sesi.me.role === 'admin' ? 'Dosen (Admin)' : 'Peserta') + ' | ' + (Sesi.me.instansi_prodi || 'Prodi IPII');
      el('rightUserAvatar').textContent = initials || 'U';
    } else {
      el('rightUserName').textContent = 'Pengunjung Publik';
      el('rightUserMeta').textContent = 'Frontoffice | Belajar Tanpa Login';
      el('rightUserAvatar').textContent = 'P';
    }
    if (boot && boot.branding) {
      el('brandOrgLabel').textContent = String(boot.branding.org || 'Prodi IPII').slice(0, 26);
    }
    syncAuthControls();

    // Kalender 5 hari
    var list = ((State.dash && State.dash.jadwal) || []).slice(-5);
    var strip = el('calStrip');
    var agendaBtn = el('calActiveAgenda');
    if (!list.length) {
      strip.innerHTML = '<div class="empty-inline" style="grid-column:1/-1;padding:10px">Belum ada jadwal kelas.</div>';
      agendaBtn.innerHTML = '<div style="font-size:12px;color:var(--text-muted)">Dosen belum menambahkan agenda belajar.</div>';
      agendaBtn.onclick = null;
    } else {
      var activeIdx = list.findIndex(function (j) { return String(j.aktif) === 'true'; });
      if (State.calIdx >= list.length) State.calIdx = activeIdx >= 0 ? activeIdx : 0;
      var cur = list[State.calIdx] || list[0];
      el('calMonthBadge').textContent = cur.bulan || 'Des';
      strip.innerHTML = list.map(function (j, idx) {
        return '<button type="button" class="cal-day' + (idx === State.calIdx ? ' active' : '') + '" data-cal-idx="' + idx + '" aria-pressed="' + (idx === State.calIdx ? 'true' : 'false') + '">' +
          '<small>' + esc(j.hari_label) + '</small><strong>' + esc(j.tanggal_angka) + '</strong></button>';
      }).join('');
      strip.querySelectorAll('[data-cal-idx]').forEach(function (b) {
        b.onclick = function () { State.calIdx = Number(b.getAttribute('data-cal-idx')); renderRightPanel(); };
      });
      agendaBtn.innerHTML = '<div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:var(--primary-text);margin-bottom:4px">' +
        '<span>Agenda ' + esc(cur.hari_label) + ', ' + esc(cur.tanggal_angka) + ' ' + esc(cur.bulan) + '</span><span>Buka modul</span></div>' +
        '<div style="font-size:12.5px;font-weight:700;color:var(--text-heading)">' + esc(cur.judul_agenda) + '</div>';
      agendaBtn.onclick = function () { navigateTo(cur.kode_modul || 'bab1'); };
    }

    // 5 Referensi unggulan
    var top5 = [D.references[0], D.references[1], D.references[2], D.references[10], D.references[11]];
    el('rightRefFeed').innerHTML = top5.map(function (r, idx) {
      return '<div class="feed-item">' +
        '<div style="display:flex;align-items:center;gap:9px;min-width:0">' +
        '<div class="feed-tag" aria-hidden="true">' + esc(r.tag) + '</div>' +
        '<div style="min-width:0"><div style="font-size:12.5px;font-weight:700;color:var(--text-heading);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.penulis) + '</div>' +
        '<div style="font-size:11px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(r.id_bukti) + '</div></div></div>' +
        '<div style="display:flex;gap:4px;flex-shrink:0">' +
        '<button type="button" class="btn btn-icon" style="width:32px;height:32px;border-radius:50%" data-copy-ref="' + idx + '" aria-label="Salin sitasi ' + esc(r.penulis) + '">' + Ikon('copy', 14) + '</button>' +
        '<a href="' + esc(r.url) + '" target="_blank" rel="noopener" class="btn btn-icon" style="width:32px;height:32px;border-radius:50%" aria-label="Buka tautan ' + esc(r.penulis) + '">' + Ikon('ext', 14) + '</a>' +
        '</div></div>';
    }).join('');
    el('rightRefFeed').querySelectorAll('[data-copy-ref]').forEach(function (b) {
      b.onclick = function () { copyText(top5[Number(b.getAttribute('data-copy-ref'))].apa, 'Sitasi APA 7th tersalin.'); };
    });
  }

  function userDoneCodes() {
    if (!isLoggedIn()) return GuestStore.load().doneCodes;
    if (!State.dash) return [];
    return (State.dash.progress || [])
      .filter(function (p) { return String(p.username) === Sesi.me.username && p.status === 'Selesai'; })
      .map(function (p) { return p.kode_modul; });
  }

  function markModuleDone(kode, judul) {
    if (!isLoggedIn()) {
      GuestStore.addDone(kode);
      renderCurrentPage({ preserveScroll: true });
      toast(judul + ' ditandai selesai di browser ini. Masuk akun bila ingin menyimpan ke kelas.', 'info');
      return;
    }
    // Optimistic UI: langsung catat selesai di memori agar tidak menunggu RTT server.
    if (State.dash && Sesi.me) {
      var list = State.dash.progress || [];
      var idx = list.findIndex(function (p) { return p.username === Sesi.me.username && p.kode_modul === kode; });
      var rec = { id: 'OPT-' + Date.now(), username: Sesi.me.username, nama_lengkap: Sesi.me.nama_lengkap, kode_modul: kode, judul_modul: judul, status: 'Selesai', persentase: 100, updated_at: 'Baru saja' };
      if (idx >= 0) list[idx] = rec; else list.push(rec);
      renderCurrentPage({ preserveScroll: true });
    }
    toast(judul + ' ditandai selesai.');

    T('progress.save', { kode_modul: kode, judul_modul: judul, status: 'Selesai', persentase: 100 }, { sesudah: [['dash.data', {}]] })
      .then(function () {
        var cachedDash = Data.c[Data.kunci('dash.data', {})];
        if (cachedDash && cachedDash.d) State.dash = cachedDash.d;
        renderCurrentPage({ preserveScroll: true });
      })
      .catch(function (err) {
        toast('Gagal menyinkronkan progres: ' + err.message, 'bad');
      });
  }

  function renderCurrentPage(opts) {
    if (State.page === 'dashboard') renderDashboardPage();
    else if (State.page === 'reader') renderReaderPage();
    else if (State.page === 'bab1') renderBab1Page(opts);
    else if (State.page === 'bab2') renderBab2Page(opts);
    else if (State.page === 'bab3') renderBab3Page(opts);
    else if (State.page.indexOf('bab:') === 0) renderDynamicBabPage(State.page.slice(4));
    else if (State.page === 'referensi') renderReferensiPage();
    else if (State.page === 'admin') renderAdminPage();
  }

  // Halaman 1: Dashboard Frontoffice (Materi Modul Inti, Materi Dosen & Ringkasan Progres)
  function renderDashboardPage() {
    var slot = el('pageSlot');
    if (!State.dash) {
      slot.innerHTML = '<div class="card"><div class="skeleton" style="height:120px;margin-bottom:14px"></div><div class="skeleton" style="height:180px"></div></div>';
      return;
    }

    var logged = isLoggedIn();
    var isAdmin = !!(Sesi.me && Sesi.me.role === 'admin');
    var done = userDoneCodes();
    var extraBabs = activeExtraBabs();
    var allCoreCodes = ['BAB1', 'BAB2', 'BAB3'].concat(extraBabs.map(function (b) { return b.kode_bab; }));
    var coreDone = allCoreCodes.filter(function (c) { return done.indexOf(c) > -1; }).length;
    var pct = allCoreCodes.length ? Math.round((coreDone / allCoreCodes.length) * 100) : 0;

    var guestData = logged ? null : GuestStore.load();
    var myEval = logged
      ? (State.dash.evaluasi || []).filter(function (e) { return e.username === Sesi.me.username; }).length
      : guestData.evaluasi.length;
    var myDec = logged
      ? (State.dash.keputusan || []).filter(function (k) { return k.username === Sesi.me.username; }).length
      : guestData.keputusan.length;
    var firstName = logged ? String(Sesi.me.nama_lengkap || 'Pembelajar').split(/\s+/)[0] : '';
    var materiAktif = (State.dash.materi || []).filter(function (m) { return m.status_aktif; });
    var filterCodes = ['ALL', 'BAB1', 'BAB2', 'BAB3'].concat(extraBabs.map(function (b) { return b.kode_bab; }), ['UMUM']);
    if (filterCodes.indexOf(State.materiFilter) === -1) State.materiFilter = 'ALL';
    var materiFiltered = materiAktif.filter(function (m) {
      return State.materiFilter === 'ALL' || m.kode_bab === State.materiFilter;
    });

    var coreCards = [
      {
        kode: 'BAB1', nav: 'bab1', labNav: 'bab1:lab1', labLabel: 'Buka Lab 1',
        accent: '#2563EB', badgeClass: 'badge-blue',
        judul: 'Bab 1: Teori & Praktik SIM dan SIM Perpustakaan',
        poin: [
          '3 dimensi SIM (organisasi, manajemen, teknologi) dan hierarki TPS/MIS/DSS/ESS.',
          'Evolusi Integrated Library System (ILS) menuju Library Services Platform (LSP).',
          'Studi ekosistem open-source SLiMS, INLISLite (Perpusnas RI), dan Koha.'
        ]
      },
      {
        kode: 'BAB2', nav: 'bab2', labNav: 'bab2:lab2', labLabel: 'Buka Lab 2',
        accent: '#C2410C', badgeClass: 'badge-warn',
        judul: 'Bab 2: Evaluasi Model DeLone & McLean (2003)',
        poin: [
          'Diagram kausal 6 dimensi (System, Information, Service Quality hingga Net Benefits).',
          'Peta 24 butir kuesioner siap pakai untuk pemustaka maupun staf back-office.',
          'Simulator perhitungan skor Likert 1 sampai 5 dan penentuan prioritas perbaikan.'
        ]
      },
      {
        kode: 'BAB3', nav: 'bab3', labNav: 'bab3:lab3', labLabel: 'Buka Lab 3',
        accent: '#BE185D', badgeClass: 'badge-bad',
        judul: 'Bab 3: Komparasi Model D&M (2003), TAM, dan EUCS',
        poin: [
          'Perbandingan fokus, variabel inti, panjang instrumen, dan batasan riset.',
          'Struktur klasik TAM (Davis, 1989) dan integrasi konseptual Wixom dan Todd (2005).',
          'Matriks bobot keputusan interaktif untuk memilih model evaluasi penelitian.'
        ]
      }
    ];

    extraBabs.forEach(function (b) {
      var lines = String(b.ringkasan_teori || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
      if (!lines.length) {
        lines = [b.subjudul || 'Modul pembelajaran lanjutan yang disusun oleh dosen pengampu.'];
      }
      coreCards.push({
        kode: b.kode_bab, nav: 'bab:' + b.kode_bab, labNav: '', labLabel: '',
        accent: b.warna_aksen || '#0E7490', badgeClass: 'badge-indigo',
        judul: b.kode_bab + ': ' + b.judul_bab,
        poin: lines.slice(0, 3)
      });
    });

    var rows = [
      { id: 'BAB1', nama: 'Bab 1: Teori & Praktik SIMPUS', topik: 'SIM, ILS/LSP, SLiMS, INLISLite', status: done.indexOf('BAB1') > -1 ? 'Selesai' : 'Siap Dipelajari', dot: done.indexOf('BAB1') > -1 ? '#047857' : '#D97706', go: function () { navigateTo('bab1'); } },
      { id: 'BAB2', nama: 'Bab 2: Evaluasi DeLone & McLean', topik: '6 Dimensi & 24 Butir Kuesioner', status: done.indexOf('BAB2') > -1 ? 'Selesai' : 'Siap Dipelajari', dot: done.indexOf('BAB2') > -1 ? '#047857' : '#2563EB', go: function () { navigateTo('bab2'); } },
      { id: 'BAB3', nama: 'Bab 3: Komparasi D&M, TAM, EUCS', topik: 'Trade-off & Integrasi Wixom-Todd', status: done.indexOf('BAB3') > -1 ? 'Selesai' : 'Siap Dipelajari', dot: done.indexOf('BAB3') > -1 ? '#047857' : '#D97706', go: function () { navigateTo('bab3'); } }
    ];
    extraBabs.forEach(function (b) {
      rows.push({
        id: b.kode_bab,
        nama: b.kode_bab + ': ' + b.judul_bab,
        topik: b.subjudul || 'Bab lanjutan dari dosen',
        status: done.indexOf(b.kode_bab) > -1 ? 'Selesai' : 'Siap Dipelajari',
        dot: done.indexOf(b.kode_bab) > -1 ? '#047857' : (b.warna_aksen || '#0E7490'),
        go: function () { navigateTo('bab:' + b.kode_bab); }
      });
    });
    rows.push(
      { id: 'LAB2', nama: 'Lab 2: Simulasi Likert D&M (2003)', topik: myEval + ' evaluasi tersimpan', status: myEval > 0 ? 'Tersimpan' : 'Siap Praktik', dot: myEval > 0 ? '#047857' : 'var(--primary)', go: function () { navigateTo('bab2', { scrollId: 'lab2' }); } },
      { id: 'LAB3', nama: 'Lab 3: Matriks Keputusan Model', topik: myDec + ' keputusan tersimpan', status: myDec > 0 ? 'Tersimpan' : 'Siap Praktik', dot: myDec > 0 ? '#047857' : '#BE185D', go: function () { navigateTo('bab3', { scrollId: 'lab3' }); } }
    );

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:20px">' +
      '<section class="hero-banner" aria-label="Ringkasan belajar">' +
        '<div>' +
          '<h1>' + (logged ? ('Selamat Datang, ' + esc(firstName)) : 'Selamat Datang di SIMPUS Learning Hub') + '</h1>' +
          '<p>' + (logged
            ? ('Progres Anda saat ini: ' + coreDone + ' dari ' + allCoreCodes.length + ' bab modul selesai (' + pct + '%), ' + materiAktif.length + ' materi dosen aktif tersedia, dan ' + (myEval + myDec) + ' catatan praktik tersimpan.')
            : ('Pelajari langsung ' + allCoreCodes.length + ' bab modul inti, ' + materiAktif.length + ' materi dosen, 3 laboratorium interaktif, dan 16 referensi APA 7th tanpa harus login. Masuk akun bila ingin menyimpan progres ke kelas.')) + '</p>' +
          '<div class="hero-actions">' +
            '<button type="button" class="btn btn-white btn-sm" id="heroContinueBtn">' + (logged ? 'Lanjutkan Belajar' : 'Mulai Belajar Bab 1') + '</button>' +
            '<button type="button" class="btn btn-ghost-hero btn-sm" id="heroRefsBtn">Buka 16 Referensi APA 7th</button>' +
            (!logged ? '<button type="button" class="btn btn-ghost-hero btn-sm" id="heroLoginBtn">Masuk Akun Kelas</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="hero-art" aria-hidden="true">' +
          '<svg width="136" height="112" viewBox="0 0 140 116" fill="none">' +
            '<circle cx="96" cy="56" r="40" fill="#FFFFFF" fill-opacity="0.14"/>' +
            '<rect x="24" y="40" width="66" height="46" rx="10" fill="#FFFFFF"/>' +
            '<rect x="34" y="50" width="28" height="5" rx="2.5" fill="var(--primary)"/>' +
            '<rect x="34" y="60" width="44" height="4" rx="2" fill="var(--bg-active-menu)"/>' +
            '<rect x="34" y="69" width="32" height="4" rx="2" fill="var(--bg-active-menu)"/>' +
            '<circle cx="102" cy="35" r="11" fill="#FDE2CA"/>' +
            '<path d="M91 33C91 26 96 21 103 21C109 21 114 26 114 33C111 30 106 29 101 29C96 29 93 31 91 33Z" fill="#1E2433"/>' +
            '<path d="M84 87C84 68 92 57 103 57C114 57 122 68 122 87H84Z" fill="#FFFFFF"/>' +
            '<rect x="74" y="69" width="34" height="22" rx="4" fill="#1E2433"/>' +
            '<circle cx="91" cy="80" r="2.5" fill="#FFFFFF" fill-opacity="0.7"/>' +
          '</svg>' +
        '</div>' +
      '</section>' +

      '<section aria-label="Modul dan fitur utama">' +
        '<div class="sec-head"><h2 class="sec-title">Akses Cepat Modul &amp; Lab</h2><button type="button" class="btn btn-primary btn-sm" id="dashAllBabBtn">Buka Bab 1</button></div>' +
        '<div class="cat-grid">' +
          '<button type="button" class="cat-card" data-go="bab1"><div class="squircle" style="background:#2563EB">' + Ikon('book', 20) + '</div><div><div class="cat-title">Bab 1: SIMPUS</div><div class="cat-sub">Teori, ILS &amp; LSP</div></div></button>' +
          '<button type="button" class="cat-card" data-go="bab2"><div class="squircle" style="background:#C2410C">' + Ikon('clipboard', 20) + '</div><div><div class="cat-title">Bab 2: D&amp;M 2003</div><div class="cat-sub">24 Butir Kuesioner</div></div></button>' +
          '<button type="button" class="cat-card" data-go="bab3"><div class="squircle" style="background:#BE185D">' + Ikon('scale', 20) + '</div><div><div class="cat-title">Bab 3: Komparasi</div><div class="cat-sub">D&amp;M, TAM &amp; EUCS</div></div></button>' +
          '<button type="button" class="cat-card" data-go="lab2"><div class="squircle" style="background:#0E7490">' + Ikon('flask', 20) + '</div><div><div class="cat-title">3 Lab Interaktif</div><div class="cat-sub">Simulasi &amp; Hitung</div></div></button>' +
          '<button type="button" class="cat-card" data-go="referensi"><div class="squircle" style="background:#6D28D9">' + Ikon('library', 20) + '</div><div><div class="cat-title">Referensi APA</div><div class="cat-sub">16 Sumber Valid</div></div></button>' +
        '</div>' +
      '</section>' +

      '<section aria-label="Materi modul inti langsung di frontoffice">' +
        '<div class="sec-head">' +
          '<div><h2 class="sec-title">Materi Modul Inti (Langsung Dipelajari)</h2><p class="sec-sub">Seluruh pokok bahasan inti dan bab lanjutan tampil langsung di halaman depan dan dapat dipelajari tanpa login.</p></div>' +
          (isAdmin ? '<button type="button" class="btn btn-sm" id="dashAddBabBtn">' + Ikon('plus', 15) + '<span>Tambah Bab Baru</span></button>' : '<span class="badge badge-ok">Akses Terbuka</span>') +
        '</div>' +
        '<div class="core-mod-grid">' + coreCards.map(function (c) {
          var isDone = done.indexOf(c.kode) > -1;
          return '<article class="core-mod-card">' +
            '<div style="display:flex;flex-direction:column;gap:10px">' +
              '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px">' +
                '<span class="badge ' + c.badgeClass + '">' + esc(c.kode) + '</span>' +
                (isDone ? '<span class="badge badge-ok">Selesai</span>' : '<span style="font-size:11.5px;color:var(--text-muted);font-weight:600">Terbuka</span>') +
              '</div>' +
              '<h3 style="font-size:14.5px;line-height:1.35">' + esc(c.judul) + '</h3>' +
              '<ul class="core-mod-points">' + c.poin.map(function (pt) { return '<li>' + esc(pt) + '</li>'; }).join('') + '</ul>' +
            '</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--border-soft)">' +
              '<button type="button" class="btn btn-primary btn-sm" data-open-core="' + esc(c.nav) + '">Pelajari ' + esc(c.kode) + '</button>' +
              (c.labNav ? '<button type="button" class="btn btn-sm" data-open-lab="' + esc(c.labNav) + '">' + esc(c.labLabel) + '</button>' : '') +
            '</div>' +
          '</article>';
        }).join('') + '</div>' +
      '</section>' +

      '<section aria-label="Materi langsung dari dosen">' +
        '<div class="sec-head">' +
          '<div><h2 class="sec-title">Materi Terbaru dari Dosen</h2><p class="sec-sub">Materi tulisan dan modul paket index.html yang diterbitkan langsung oleh dosen pengampu.</p></div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">' +
            '<div class="pill-row">' +
              filterCodes.map(function (f) {
                return '<button type="button" class="pill-btn' + (State.materiFilter === f ? ' active' : '') + '" data-mf="' + esc(f) + '">' + (f === 'ALL' ? 'Semua' : esc(f)) + '</button>';
              }).join('') +
            '</div>' +
            (isAdmin ? '<button type="button" class="btn btn-primary btn-sm" id="dashAddMatBtn">' + Ikon('plus', 15) + '<span>Tambah Materi</span></button>' : '') +
          '</div>' +
        '</div>' +
        (materiFiltered.length === 0
          ? '<div class="empty-box"><p style="font-weight:700;color:var(--text-heading);margin-bottom:6px">Belum ada materi dosen pada filter ini.</p>' +
            '<p style="margin-bottom:12px">Pilih filter "Semua" atau mulai pelajari modul inti Bab 1 terlebih dahulu.</p>' +
            '<button type="button" class="btn btn-sm" id="resetMatFilterBtn">Tampilkan Semua Materi</button></div>'
          : '<div class="materi-grid">' + materiFiltered.map(function (m) {
              var isHtml = m.tipe_konten === 'html_bundle';
              var isDone = done.indexOf(m.id) > -1;
              return '<article class="materi-card">' +
                '<div style="display:flex;flex-direction:column;gap:8px">' +
                  '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">' +
                    '<span class="badge badge-indigo">' + esc(m.kode_bab) + '</span>' +
                    '<span class="badge ' + (isHtml ? 'badge-blue' : 'badge-ok') + '">' + (isHtml ? 'index.html Interaktif' : 'Mode Tulis') + '</span>' +
                    (isDone ? '<span class="badge badge-ok">Selesai</span>' : '') +
                  '</div>' +
                  '<h3>' + esc(m.judul_materi) + '</h3>' +
                  '<p>' + esc(m.deskripsi_singkat || 'Klik tombol di bawah untuk membuka materi lengkap.') + '</p>' +
                '</div>' +
                '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:10px;border-top:1px solid var(--border-soft)">' +
                  '<span style="font-size:11.5px;color:var(--text-muted)">Diperbarui: ' + esc(m.updated_at || '-') + '</span>' +
                  '<button type="button" class="btn btn-primary btn-sm" data-open-mat="' + esc(m.id) + '">' +
                    (isHtml ? Ikon('code', 15) + '<span>Jalankan Materi</span>' : Ikon('book', 15) + '<span>Baca Materi</span>') +
                  '</button>' +
                '</div>' +
              '</article>';
            }).join('') + '</div>') +
      '</section>' +

      '<section class="card" aria-label="Progres pembelajaran dan evaluasi">' +
        '<div class="sec-head">' +
          '<div><h2 class="sec-title">Progres Pembelajaran &amp; Evaluasi</h2><p class="sec-sub">' +
            (logged ? 'Pilih baris untuk menyorot modul aktif, lalu klik Buka untuk melanjutkan.' : 'Progres belajar mandiri disimpan otomatis di browser ini. Masuk akun untuk menyinkronkan ke rekap kelas.') +
          '</p></div>' +
          '<span class="badge badge-indigo">' + pct + '% Bab Selesai</span>' +
        '</div>' +
        '<div class="table-scroll">' +
          '<table class="data-table">' +
            '<thead><tr><th>Modul / Praktik</th><th>Ringkasan Topik</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead>' +
            '<tbody>' + rows.map(function (r, idx) {
              var act = State.activeRow === r.id;
              return '<tr class="' + (act ? 'is-active' : '') + '" data-row-id="' + esc(r.id) + '">' +
                '<td>' + esc(r.nama) + '</td>' +
                '<td>' + esc(r.topik) + '</td>' +
                '<td><span class="status-wrap"><span class="status-dot" style="background:' + r.dot + '"></span>' + esc(r.status) + '</span></td>' +
                '<td><button type="button" class="btn btn-sm" data-row-open="' + idx + '">Buka</button></td>' +
              '</tr>';
            }).join('') + '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>' +
      '</div>';

    el('heroContinueBtn').onclick = function () {
      if (done.indexOf('BAB1') === -1) navigateTo('bab1');
      else if (done.indexOf('BAB2') === -1) navigateTo('bab2');
      else if (done.indexOf('BAB3') === -1) navigateTo('bab3');
      else if (extraBabs.length) navigateTo('bab:' + extraBabs[0].kode_bab);
      else if (materiAktif.length) openMaterialReader(materiAktif[0].id);
      else navigateTo('referensi');
    };
    el('heroRefsBtn').onclick = function () { navigateTo('referensi'); };
    if (el('heroLoginBtn')) el('heroLoginBtn').onclick = showLoginGate;
    el('dashAllBabBtn').onclick = function () { navigateTo('bab1'); };
    if (el('dashAddBabBtn')) {
      el('dashAddBabBtn').onclick = function () { State.adminTab = 'materi'; State.adminMateriSub = 'bab'; State.editBabId = ''; navigateTo('admin'); };
    }
    if (el('dashAddMatBtn')) {
      el('dashAddMatBtn').onclick = function () { State.adminTab = 'materi'; State.adminMateriSub = 'materi'; State.editMateriId = ''; navigateTo('admin'); };
    }
    if (el('resetMatFilterBtn')) {
      el('resetMatFilterBtn').onclick = function () { State.materiFilter = 'ALL'; renderDashboardPage(); };
    }
    slot.querySelectorAll('[data-go]').forEach(function (b) {
      b.onclick = function () {
        var g = b.getAttribute('data-go');
        if (g === 'lab2') navigateTo('bab2', { scrollId: 'lab2' });
        else navigateTo(g);
      };
    });
    slot.querySelectorAll('[data-open-core]').forEach(function (b) {
      b.onclick = function () { navigateTo(b.getAttribute('data-open-core')); };
    });
    slot.querySelectorAll('[data-open-lab]').forEach(function (b) {
      b.onclick = function () {
        var parts = b.getAttribute('data-open-lab').split(':');
        navigateTo(parts[0], { scrollId: parts[1] });
      };
    });
    slot.querySelectorAll('[data-mf]').forEach(function (b) {
      b.onclick = function () { State.materiFilter = b.getAttribute('data-mf'); renderDashboardPage(); };
    });
    slot.querySelectorAll('[data-open-mat]').forEach(function (b) {
      var id = b.getAttribute('data-open-mat');
      b.onclick = function () { openMaterialReader(id); };
      b.addEventListener('mouseenter', function () { Data.prefetch([['materi.getContent', { id: id }]], true); }, { passive: true });
    });
    slot.querySelectorAll('[data-row-id]').forEach(function (tr) {
      tr.onclick = function () { State.activeRow = tr.getAttribute('data-row-id'); renderDashboardPage(); };
    });
    slot.querySelectorAll('[data-row-open]').forEach(function (b) {
      b.onclick = function (e) { e.stopPropagation(); rows[Number(b.getAttribute('data-row-open'))].go(); };
    });
  }

  // Halaman Pembaca Bab Modul Lanjutan (Bab 4, Bab 5, dst.) yang ditambahkan dosen.
  function renderDynamicBabPage(kodeBab) {
    var slot = el('pageSlot');
    var b = allExtraBabs().find(function (x) { return x.kode_bab === kodeBab; });
    if (!b) {
      slot.innerHTML = '<div class="card"><div class="alert alert-warn">Bab modul <strong>' + esc(kodeBab) + '</strong> belum tersedia atau sudah diarsipkan.</div>' +
        '<button type="button" class="btn btn-primary btn-sm" id="backNotFoundBab" style="margin-top:12px">Kembali ke Dashboard</button></div>';
      el('backNotFoundBab').onclick = function () { navigateTo('dashboard'); };
      return;
    }

    var isDone = userDoneCodes().indexOf(b.kode_bab) > -1;
    var points = String(b.ringkasan_teori || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var related = ((State.dash && State.dash.materi) || []).filter(function (m) { return m.status_aktif && m.kode_bab === b.kode_bab; });

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<div>' +
          '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-sm" id="dynBabBackBtn">' + Ikon('back', 15) + '<span>Dashboard</span></button>' +
            '<span class="badge badge-indigo">' + esc(b.kode_bab) + ' | Modul Lanjutan</span>' +
          '</div>' +
          '<h1 style="font-size:21px;margin-top:8px">' + esc(b.judul_bab) + '</h1>' +
          (b.subjudul ? '<p style="font-size:13.5px;color:var(--text-body);margin-top:4px">' + esc(b.subjudul) + '</p>' : '') +
        '</div>' +
        '<button type="button" class="btn ' + (isDone ? 'btn-sm' : 'btn-success btn-sm') + '" id="doneDynBabBtn">' + Ikon('check', 16) + '<span>' + (isDone ? (esc(b.kode_bab) + ' Selesai') : ('Tandai ' + esc(b.kode_bab) + ' Selesai')) + '</span></button>' +
      '</div>' +

      (points.length
        ? '<section class="card" style="border-left:4px solid ' + esc(b.warna_aksen || 'var(--primary)') + '">' +
            '<h2 style="font-size:15px;margin-bottom:8px">Poin Kunci Pembelajaran</h2>' +
            '<ul style="margin:0;padding-left:18px;font-size:13.5px;display:flex;flex-direction:column;gap:6px">' +
              points.map(function (pt) { return '<li>' + esc(pt) + '</li>'; }).join('') +
            '</ul>' +
          '</section>'
        : '') +

      '<article class="card"><div class="reader-article">' + esc(b.konten_utama || 'Konten bab belum diisi.') + '</div></article>' +

      (related.length
        ? '<section aria-label="Materi dosen terkait bab ini">' +
            '<h2 class="sec-title" style="margin-bottom:10px">Materi Pendukung Dosen untuk ' + esc(b.kode_bab) + '</h2>' +
            '<div class="materi-grid">' + related.map(function (m) {
              var isHtml = m.tipe_konten === 'html_bundle';
              return '<article class="materi-card">' +
                '<div><div style="display:flex;gap:6px;margin-bottom:6px"><span class="badge badge-indigo">' + esc(m.kode_bab) + '</span>' +
                '<span class="badge ' + (isHtml ? 'badge-blue' : 'badge-ok') + '">' + (isHtml ? 'index.html' : 'Mode Tulis') + '</span></div>' +
                '<h3>' + esc(m.judul_materi) + '</h3><p>' + esc(m.deskripsi_singkat || '') + '</p></div>' +
                '<button type="button" class="btn btn-primary btn-sm" data-open-dyn-mat="' + esc(m.id) + '" style="align-self:flex-start">' + (isHtml ? 'Jalankan Materi' : 'Baca Materi') + '</button>' +
              '</article>';
            }).join('') + '</div>' +
          '</section>'
        : '') +
      '</div>';

    el('dynBabBackBtn').onclick = function () { navigateTo('dashboard'); };
    el('doneDynBabBtn').onclick = function () { markModuleDone(b.kode_bab, b.kode_bab + ': ' + b.judul_bab); };
    slot.querySelectorAll('[data-open-dyn-mat]').forEach(function (btn) {
      btn.onclick = function () { openMaterialReader(btn.getAttribute('data-open-dyn-mat')); };
    });
  }

  // Halaman Pembaca Materi Dinamis (Mode Tulis & Mode index.html Sandbox Iframe)
  function renderReaderPage() {
    var slot = el('pageSlot');
    var m = State.readerData;
    if (!m) return;
    var isHtml = m.tipe_konten === 'html_bundle';
    var isDone = userDoneCodes().indexOf(m.id) > -1;

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<button type="button" class="btn btn-sm" id="readerBackBtn">' + Ikon('back', 16) + '<span>Kembali ke Dashboard</span></button>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          (isHtml ? '<button type="button" class="btn btn-sm" id="readerFullBtn">' + Ikon('expand', 15) + '<span>Layar Penuh</span></button>' : '') +
          '<button type="button" class="btn ' + (isDone ? 'btn-sm' : 'btn-success btn-sm') + '" id="readerDoneBtn">' + Ikon('check', 16) + '<span>' + (isDone ? 'Materi Sudah Selesai' : 'Tandai Materi Selesai') + '</span></button>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px">' +
          '<span class="badge badge-indigo">' + esc(m.kode_bab) + '</span>' +
          '<span class="badge ' + (isHtml ? 'badge-blue' : 'badge-ok') + '">' + (isHtml ? 'Paket index.html (Terisolasi)' : 'Mode Tulis (Artikel)') + '</span>' +
          '<span style="font-size:12px;color:var(--text-muted)">Oleh ' + esc(m.penulis || 'Dosen Pengampu') + ' | ' + esc(m.updated_at || '') + '</span>' +
        '</div>' +
        '<h1 style="font-size:21px;margin-bottom:6px">' + esc(m.judul_materi) + '</h1>' +
        (m.deskripsi_singkat ? '<p style="font-size:13.5px;color:var(--text-body)">' + esc(m.deskripsi_singkat) + '</p>' : '') +
      '</div>' +

      (isHtml
        ? '<div class="sandbox-shell">' +
            '<div class="sandbox-bar">' +
              '<span style="font-size:12px;font-weight:700;color:var(--text-heading)">Kontainer Terisolasi index.html (HTML, CSS, JS)</span>' +
              '<button type="button" class="btn btn-sm" id="reloadFrameBtn">' + Ikon('refresh', 14) + '<span>Muat Ulang</span></button>' +
            '</div>' +
            '<iframe id="materiSandboxFrame" class="sandbox-frame" width="100%" height="540" sandbox="allow-scripts allow-forms allow-modals" title="Konten interaktif ' + esc(m.judul_materi) + '"></iframe>' +
          '</div>'
        : '<article class="card"><div class="reader-article">' + esc(m.konten || 'Isi materi belum tersedia.') + '</div></article>') +
      '</div>';

    el('readerBackBtn').onclick = function () { navigateTo('dashboard'); };
    el('readerDoneBtn').onclick = function () { markModuleDone(m.id, 'Materi: ' + m.judul_materi); };

    if (isHtml) {
      var mountFrame = function () {
        var f = el('materiSandboxFrame');
        if (f) f.srcdoc = m.konten || '<p>Konten HTML kosong.</p>';
      };
      mountFrame();
      el('reloadFrameBtn').onclick = mountFrame;
      el('readerFullBtn').onclick = function () {
        openModal('Layar Penuh: ' + m.judul_materi,
          '<iframe id="modalSandboxFrame" width="100%" height="620" style="width:100%;height:74vh;border:1px solid var(--border-soft);border-radius:12px;background:#fff" sandbox="allow-scripts allow-forms allow-modals" title="Pratinjau penuh ' + esc(m.judul_materi) + '"></iframe>',
          function () { el('modalSandboxFrame').srcdoc = m.konten || ''; }
        );
      };
    }
  }

  // Halaman Bab 1 + Lab Interaktif 1
  function renderBab1Page(opts) {
    var slot = el('pageSlot');
    var isDone = userDoneCodes().indexOf('BAB1') > -1;
    var nodes = D.archData[State.archMode];
    var active = nodes[State.archStep];

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<div><span class="badge badge-blue">Bab 1: Fondasi &amp; Praktik</span><h1 style="font-size:21px;margin-top:6px">Teori &amp; Praktik SIM dan SIM Perpustakaan</h1></div>' +
        '<button type="button" class="btn ' + (isDone ? 'btn-sm' : 'btn-success btn-sm') + '" id="doneBab1Btn">' + Ikon('check', 16) + '<span>' + (isDone ? 'Bab 1 Selesai' : 'Tandai Bab 1 Selesai') + '</span></button>' +
      '</div>' +

      '<div class="grid-2">' +
        '<article class="card" style="display:flex;flex-direction:column;gap:10px">' +
          '<h2 style="font-size:15px">1. Landasan Teori SIM</h2>' +
          '<p style="font-size:13.5px">Sistem Informasi Manajemen (SIM) adalah kerangka sosio-teknis terpadu yang menghubungkan kapabilitas teknologi dengan kinerja organisasi (Laudon &amp; Laudon, 2021).</p>' +
          '<ul style="margin:0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:6px">' +
            '<li><strong>3 Dimensi SIM:</strong> Organisasi (struktur, budaya), Manajemen (strategi, keputusan), dan Teknologi (perangkat keras, lunak, basis data, jaringan).</li>' +
            '<li><strong>Hierarki Informasi:</strong> Operasional (TPS), Manajemen Menengah (MIS dan DSS), dan Strategis (ESS).</li>' +
            '<li><strong>Evaluasi Keberhasilan:</strong> 6 dimensi kausal DeLone dan McLean (2003) menuju Net Benefits.</li>' +
          '</ul>' +
        '</article>' +
        '<article class="card" style="display:flex;flex-direction:column;gap:10px">' +
          '<h2 style="font-size:15px">2. Evolusi ILS menuju LSP</h2>' +
          '<p style="font-size:13.5px">SIM Perpustakaan berevolusi dari Integrated Library System (ILS) cetak menuju Library Services Platform (LSP) berbasis awan (Breeding, 2015):</p>' +
          '<ul style="margin:0;padding-left:18px;font-size:13px;display:flex;flex-direction:column;gap:6px">' +
            '<li><strong>Koleksi Hibrida:</strong> Menyatukan pengelolaan bahan cetak dan lisensi e-resource.</li>' +
            '<li><strong>Pengadaan Multiskema:</strong> Pembelian fisik, langganan elektronik, hingga akses terbuka.</li>' +
            '<li><strong>Metadata dan API:</strong> Mendukung MARC, Dublin Core, XML, BIBFRAME, dan API layanan discovery.</li>' +
          '</ul>' +
        '</article>' +
      '</div>' +

      '<section class="card">' +
        '<h2 style="font-size:15px;margin-bottom:12px">3. Perbandingan Praktik SIM Umum vs. SIM Perpustakaan</h2>' +
        '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Aspek</th><th>SIM Umum (Korporat)</th><th>SIM Perpustakaan (ILS / LSP)</th></tr></thead><tbody>' +
          '<tr><td><strong>Objek Data Utama</strong></td><td>Produk, stok gudang, keuangan, SDM, pelanggan</td><td>Cantuman bibliografi, eksemplar fisik, lisensi e-resource, pemustaka</td></tr>' +
          '<tr><td><strong>Standar Data Kunci</strong></td><td>Standar akuntansi, SKU/ERP, skema relasional internal</td><td>Standar bibliografi global: MARC, Dublin Core, BIBFRAME</td></tr>' +
          '<tr><td><strong>Transaksi (TPS)</strong></td><td>Penjualan, pembelian vendor, penggajian, faktur</td><td>Peminjaman, pengembalian, perpanjangan, denda, buku tamu, baca di tempat</td></tr>' +
          '<tr><td><strong>Layanan Mandiri</strong></td><td>Portal pelanggan, pelacakan pesanan, e-commerce</td><td>OPAC dengan facet search dan modul keanggotaan daring</td></tr>' +
          '<tr><td><strong>Keluaran MIS</strong></td><td>Laporan laba-rugi, arus kas, efisiensi rantai pasok</td><td>Statistik sirkulasi, tren subjek, stock opname, evaluasi pengadaan</td></tr>' +
        '</tbody></table></div>' +
      '</section>' +

      '<section class="card">' +
        '<h2 style="font-size:15px;margin-bottom:12px">4. Praktik Ekosistem Open-Source &amp; Keberlanjutan</h2>' +
        '<div class="grid-3">' +
          '<div class="card-subtle"><h3 style="font-size:13.5px;color:var(--primary-text);margin-bottom:6px">SLiMS (GNU GPL v3)</h3><p style="font-size:12.5px">Studi kasus Perpustakaan Institut Tazkia (Effendi, 2020) menunjukkan kustomisasi modul bibliografi (<code>dl_print.php</code>) mempercepat pencetakan label buku.</p></div>' +
          '<div class="card-subtle"><h3 style="font-size:13.5px;color:var(--ok-text);margin-bottom:6px">INLISLite (Perpusnas RI)</h3><p style="font-size:12.5px">Berbasis web dan standar metadata MARC dengan modul Back Office, Buku Tamu, Baca di Tempat, Kardeks Terbitan Berkala, OPAC Facet Search, dan Keanggotaan Online.</p></div>' +
          '<div class="card-subtle"><h3 style="font-size:13.5px;color:var(--warn-text);margin-bottom:6px">Keberlanjutan OSS</h3><p style="font-size:12.5px">Menurut Ahammad dkk. (2024), keberhasilan jangka panjang OSS (seperti Koha) memerlukan pelatihan staf, keahlian teknis internal, komunitas, pendanaan, dan tata kelola.</p></div>' +
        '</div>' +
      '</section>' +

      '<section id="lab1" class="card" style="border-color:var(--primary)">' +
        '<div class="sec-head">' +
          '<div><span class="badge badge-indigo">Lab Interaktif 1</span><h2 style="font-size:16px;margin-top:5px">Simulator Arsitektur SIM Umum vs. SIM Perpustakaan</h2></div>' +
          '<div class="pill-row">' +
            '<button type="button" class="pill-btn' + (State.archMode === 'sim_perpustakaan' ? ' active' : '') + '" data-arch-mode="sim_perpustakaan">SIM Perpustakaan</button>' +
            '<button type="button" class="pill-btn' + (State.archMode === 'sim_umum' ? ' active' : '') + '" data-arch-mode="sim_umum">SIM Umum</button>' +
          '</div>' +
        '</div>' +
        '<div class="grid-5" style="margin-bottom:14px">' + nodes.map(function (n, idx) {
          return '<button type="button" class="arch-node' + (idx === State.archStep ? ' active' : '') + '" data-arch-step="' + idx + '">' +
            '<small>Tahap ' + (idx + 1) + '</small><div style="font-size:12.5px;font-weight:700;margin-top:3px">' + esc(n.label) + '</div><small style="margin-top:4px">' + esc(n.layer) + '</small></button>';
        }).join('') + '</div>' +
        '<div class="alert alert-info" style="margin-bottom:14px"><strong>Umpan Balik:</strong> ' +
          (State.archMode === 'sim_perpustakaan'
            ? 'Pelaporan dan Evaluasi MIS memberikan umpan balik langsung ke Modul Akuisisi dan Pengadaan.'
            : 'MIS dan DSS memberikan umpan balik perencanaan stok ke Pengadaan dan Rantai Pasok.') +
        '</div>' +
        '<div class="card-subtle">' +
          '<div class="sec-head" style="margin-bottom:10px"><h3 style="font-size:14.5px">' + (State.archStep + 1) + '. ' + esc(active.label) + '</h3><span class="badge badge-indigo">' + esc(active.layer) + '</span></div>' +
          '<div class="grid-2">' +
            '<div class="card" style="padding:12px"><div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:4px">INPUT DATA</div><div style="font-size:13px">' + esc(active.input) + '</div></div>' +
            '<div class="card" style="padding:12px"><div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:4px">PROSES UTAMA</div><div style="font-size:13px">' + esc(active.proses) + '</div></div>' +
            '<div class="card" style="padding:12px"><div style="font-size:11px;font-weight:700;color:var(--text-muted);margin-bottom:4px">OUTPUT KEPUTUSAN</div><div style="font-size:13px">' + esc(active.output) + '</div></div>' +
            '<div class="card" style="padding:12px;background:var(--bg-active-menu)"><div style="font-size:11px;font-weight:700;color:var(--primary-text);margin-bottom:4px">CONTOH PRAKTIK NYATA</div><div style="font-size:13px;color:var(--text-heading)">' + esc(active.praktik) + '</div></div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;padding-top:12px;border-top:1px solid var(--border-soft)">' +
          '<strong style="font-size:13px;color:var(--primary-text)">Tahap ' + (State.archStep + 1) + ' / 5 (' + esc(active.layer) + ')</strong>' +
          '<div style="display:flex;gap:8px">' +
            '<button type="button" class="btn btn-sm" id="archPrevBtn">Sebelumnya</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="archNextBtn">Berikutnya</button>' +
          '</div>' +
        '</div>' +
      '</section>' +
      '</div>';

    el('doneBab1Btn').onclick = function () { markModuleDone('BAB1', 'Bab 1: Teori & Praktik SIMPUS'); };
    slot.querySelectorAll('[data-arch-mode]').forEach(function (b) {
      b.onclick = function () { State.archMode = b.getAttribute('data-arch-mode'); renderBab1Page({ preserveScroll: true }); };
    });
    slot.querySelectorAll('[data-arch-step]').forEach(function (b) {
      b.onclick = function () { State.archStep = Number(b.getAttribute('data-arch-step')); renderBab1Page({ preserveScroll: true }); };
    });
    el('archPrevBtn').onclick = function () { State.archStep = (State.archStep + 4) % 5; renderBab1Page({ preserveScroll: true }); };
    el('archNextBtn').onclick = function () { State.archStep = (State.archStep + 1) % 5; renderBab1Page({ preserveScroll: true }); };
    if (opts && opts.scrollId && el(opts.scrollId)) el(opts.scrollId).scrollIntoView({ behavior: 'smooth' });
  }

  function likertCat(v) {
    if (v <= 1.8) return 'Sangat Kurang';
    if (v <= 2.6) return 'Kurang';
    if (v <= 3.4) return 'Cukup';
    if (v <= 4.2) return 'Baik';
    return 'Sangat Baik';
  }

  // Halaman Bab 2 + Lab Interaktif 2 (24 Butir Kuesioner & Simulator Likert)
  function renderBab2Page(opts) {
    var slot = el('pageSlot');
    var isDone = userDoneCodes().indexOf('BAB2') > -1;
    var avg = State.dmDims.reduce(function (s, d) { return s + d.score; }, 0) / 6;
    var lowestInput = State.dmDims.filter(function (d) { return d.group === 'Input'; }).sort(function (a, b) { return a.score - b.score; })[0];
    var myHistory = isLoggedIn()
      ? ((State.dash && State.dash.evaluasi) || []).filter(function (e) { return e.username === Sesi.me.username; }).slice(0, 5)
      : GuestStore.load().evaluasi.slice(0, 5);
    var savedSys = (el('evalSysInput') && el('evalSysInput').value) || 'SLiMS 9 Bulian / OPAC Perpustakaan';
    var savedResp = (el('evalRespSelect') && el('evalRespSelect').value) || 'Pemustaka';

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<div><span class="badge badge-warn">Bab 2: Instrumen &amp; Pengukuran</span><h1 style="font-size:21px;margin-top:6px">Evaluasi SIMPUS Model DeLone &amp; McLean (2003)</h1></div>' +
        '<button type="button" class="btn ' + (isDone ? 'btn-sm' : 'btn-success btn-sm') + '" id="doneBab2Btn">' + Ikon('check', 16) + '<span>' + (isDone ? 'Bab 2 Selesai' : 'Tandai Bab 2 Selesai') + '</span></button>' +
      '</div>' +

      '<section class="card">' +
        '<h2 style="font-size:15px;margin-bottom:10px">Diagram Alur Kausal 6 Dimensi DeLone &amp; McLean (2003)</h2>' +
        '<div class="table-scroll">' +
          '<svg width="740" height="214" viewBox="0 0 760 220" role="img" aria-label="Diagram alur kausal 6 dimensi model DeLone dan McLean 2003" style="max-width:100%;height:auto">' +
            '<defs><marker id="arrB" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="var(--primary)"/></marker></defs>' +
            '<rect x="16" y="16" width="165" height="44" rx="10" fill="var(--bg-active-menu)" stroke="var(--primary)" stroke-width="1.5"/><text x="98" y="42" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-heading)">Information Quality</text>' +
            '<rect x="16" y="84" width="165" height="44" rx="10" fill="var(--bg-active-menu)" stroke="var(--primary)" stroke-width="1.5"/><text x="98" y="110" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-heading)">System Quality</text>' +
            '<rect x="16" y="152" width="165" height="44" rx="10" fill="var(--bg-active-menu)" stroke="var(--primary)" stroke-width="1.5"/><text x="98" y="178" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-heading)">Service Quality</text>' +
            '<rect x="275" y="34" width="175" height="50" rx="10" fill="var(--warn-bg)" stroke="#C2410C" stroke-width="1.5"/><text x="362" y="56" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-heading)">Intention to Use /</text><text x="362" y="72" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--warn-text)">Use</text>' +
            '<rect x="275" y="128" width="175" height="50" rx="10" fill="var(--warn-bg)" stroke="#C2410C" stroke-width="1.5"/><text x="362" y="157" text-anchor="middle" font-size="11.5" font-weight="700" fill="var(--text-heading)">User Satisfaction</text>' +
            '<rect x="555" y="80" width="180" height="54" rx="12" fill="var(--primary)"/><text x="645" y="111" text-anchor="middle" font-size="13" font-weight="700" fill="#FFFFFF">Net Benefits</text>' +
            '<line x1="181" y1="38" x2="272" y2="55" stroke="var(--primary)" stroke-width="1.5" marker-end="url(#arrB)"/>' +
            '<line x1="181" y1="106" x2="272" y2="66" stroke="var(--primary)" stroke-width="1.5" marker-end="url(#arrB)"/>' +
            '<line x1="181" y1="106" x2="272" y2="148" stroke="var(--primary)" stroke-width="1.5" marker-end="url(#arrB)"/>' +
            '<line x1="181" y1="174" x2="272" y2="158" stroke="var(--primary)" stroke-width="1.5" marker-end="url(#arrB)"/>' +
            '<line x1="362" y1="84" x2="362" y2="124" stroke="var(--primary)" stroke-width="1.5" marker-end="url(#arrB)" marker-start="url(#arrB)"/>' +
            '<line x1="450" y1="59" x2="552" y2="96" stroke="var(--primary)" stroke-width="1.8" marker-end="url(#arrB)"/>' +
            '<line x1="450" y1="153" x2="552" y2="118" stroke="var(--primary)" stroke-width="1.8" marker-end="url(#arrB)"/>' +
            '<path d="M 645 134 L 645 204 L 362 204 L 362 182" fill="none" stroke="var(--text-muted)" stroke-width="1.4" stroke-dasharray="4 3"/>' +
            '<text x="505" y="198" text-anchor="middle" font-size="10.5" fill="var(--text-muted)">Umpan Balik (Feedback Loop)</text>' +
          '</svg>' +
        '</div>' +
        '<div class="grid-2" style="margin-top:12px">' +
          '<div class="card-subtle" style="font-size:12.5px"><strong>Mandatory vs. Voluntary Use:</strong> Bagi staf back-office (wajib pakai SLiMS/INLISLite), ukur kedalaman fitur (nature of use). Bagi pemustaka (sukarela), fokus pada frekuensi dan niat pakai ulang.</div>' +
          '<div class="card-subtle" style="font-size:12.5px"><strong>Interval Likert (1 sampai 5):</strong> 1,00-1,80 Sangat Kurang | 1,81-2,60 Kurang | 2,61-3,40 Cukup | 3,41-4,20 Baik | 4,21-5,00 Sangat Baik (uji reliabilitas Cronbach Alpha minimal 0,70).</div>' +
        '</div>' +
      '</section>' +

      '<section id="lab2" class="card" style="border-color:#C2410C;display:flex;flex-direction:column;gap:16px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<div><span class="badge badge-warn">Lab Interaktif 2</span><h2 style="font-size:16px;margin-top:5px">Peta 24 Butir Kuesioner &amp; Simulator Skor Likert</h2></div>' +
          '<div class="card-subtle" style="display:flex;align-items:center;gap:12px;padding:8px 14px">' +
            '<div><div style="font-size:11px;color:var(--text-muted);font-weight:700">INDEKS TOTAL</div><div style="font-size:20px;font-weight:800;color:var(--primary-text);line-height:1.1">' + avg.toFixed(2) + '</div></div>' +
            '<span class="badge badge-indigo">' + likertCat(avg) + '</span>' +
          '</div>' +
        '</div>' +

        '<div class="form-grid card-subtle">' +
          '<div class="field"><label for="evalSysInput">Nama Sistem yang Dievaluasi</label><input id="evalSysInput" class="input" type="text" value="' + esc(savedSys) + '" /></div>' +
          '<div class="field"><label for="evalRespSelect">Tipe Responden</label><select id="evalRespSelect" class="select">' +
            '<option value="Pemustaka"' + (savedResp === 'Pemustaka' ? ' selected' : '') + '>Pemustaka (Mahasiswa / Dosen / Umum)</option>' +
            '<option value="Pustakawan Back-Office"' + (savedResp === 'Pustakawan Back-Office' ? ' selected' : '') + '>Pustakawan / Staf Back-Office</option>' +
          '</select></div>' +
        '</div>' +

        '<div class="grid-3">' + State.dmDims.map(function (d, i) {
          return '<div class="card-subtle">' +
            '<div style="display:flex;justify-content:space-between;font-size:13px;margin-bottom:6px"><label for="dmSl-' + i + '" style="font-weight:700;color:var(--text-heading)">' + esc(d.nama) + '</label><strong style="color:var(--primary-text)">' + d.score.toFixed(1) + '</strong></div>' +
            '<input id="dmSl-' + i + '" type="range" min="1" max="5" step="0.1" value="' + d.score + '" data-dm-slider="' + i + '" />' +
            '<div style="display:flex;justify-content:space-between;font-size:11.5px;color:var(--text-muted);margin-top:4px"><span>' + esc(d.group) + '</span><strong>' + likertCat(d.score) + '</strong></div>' +
          '</div>';
        }).join('') + '</div>' +

        '<div class="alert alert-warn" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
          '<div><strong>Prioritas Perbaikan Utama (Dimensi Input Terendah):</strong> ' + esc(lowestInput.nama) + ' (' + lowestInput.score.toFixed(1) + ', ' + likertCat(lowestInput.score) + ').</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="saveEvalBtn">' + Ikon('save', 15) + '<span>Simpan Hasil Evaluasi</span></button>' +
        '</div>' +

        '<div style="border-top:1px solid var(--border-soft);padding-top:14px">' +
          '<div class="sec-head">' +
            '<div class="pill-row">' +
              [{ id: 'ALL', nama: 'Semua (24)' }].concat(State.dmDims.map(function (d) { return { id: d.id, nama: d.id }; })).map(function (f) {
                return '<button type="button" class="pill-btn' + (State.dmFilter === f.id ? ' active' : '') + '" data-dm-f="' + f.id + '">' + f.nama + '</button>';
              }).join('') +
            '</div>' +
            '<div class="pill-row">' +
              '<button type="button" class="pill-btn' + (State.dmItemMode === 'pemustaka' ? ' active' : '') + '" data-dm-mode="pemustaka">Kuesioner Pemustaka</button>' +
              '<button type="button" class="pill-btn' + (State.dmItemMode === 'staf' ? ' active' : '') + '" data-dm-mode="staf">Adaptasi Staf</button>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;flex-direction:column;gap:8px;max-height:390px;overflow-y:auto;padding-right:4px">' +
            State.dmDims.map(function (d, di) {
              if (State.dmFilter !== 'ALL' && d.id !== State.dmFilter) return '';
              return d.items.map(function (it, ii) {
                return '<div class="card-subtle" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
                  '<div style="flex:1;min-width:220px">' +
                    '<div style="display:flex;gap:8px;align-items:center;margin-bottom:4px"><span class="badge badge-indigo">' + esc(it.kode) + '</span><strong style="font-size:12.5px;color:var(--text-heading)">' + esc(d.nama) + ': ' + esc(it.ind) + '</strong></div>' +
                    '<p style="font-size:13px">' + esc(State.dmItemMode === 'pemustaka' ? it.q : it.staf) + '</p>' +
                  '</div>' +
                  '<div style="display:flex;gap:4px">' + [1, 2, 3, 4, 5].map(function (n) {
                    return '<button type="button" class="likert-btn' + (it.val === n ? ' active' : '') + '" data-likert="' + di + ':' + ii + ':' + n + '" aria-label="Skor ' + n + ' untuk ' + esc(it.kode) + '">' + n + '</button>';
                  }).join('') + '</div>' +
                '</div>';
              }).join('');
            }).join('') +
          '</div>' +
        '</div>' +

        '<div style="border-top:1px solid var(--border-soft);padding-top:12px">' +
          '<h3 style="font-size:14px;margin-bottom:8px">Riwayat Evaluasi Tersimpan</h3>' +
          (myHistory.length === 0
            ? '<div class="empty-inline">Belum ada evaluasi tersimpan. Atur skor di atas lalu klik Simpan Hasil Evaluasi.</div>'
            : '<div style="display:flex;flex-direction:column;gap:8px">' + myHistory.map(function (e) {
                return '<div class="card-subtle" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
                  '<div><strong>' + esc(e.sistem_dievaluasi) + '</strong> <span style="color:var(--text-muted)">(' + esc(e.tipe_responden) + ')</span><div style="font-size:12px;color:var(--text-muted)">Prioritas: ' + esc(e.prioritas_perbaikan) + ' | ' + esc(e.created_at || '') + '</div></div>' +
                  '<span class="badge badge-indigo">' + esc(e.rata_rata) + ' (' + esc(e.kategori_mutu) + ')</span>' +
                '</div>';
              }).join('') + '</div>') +
        '</div>' +
      '</section>' +
      '</div>';

    el('doneBab2Btn').onclick = function () { markModuleDone('BAB2', 'Bab 2: Evaluasi DeLone & McLean'); };
    slot.querySelectorAll('[data-dm-slider]').forEach(function (inp) {
      inp.oninput = function () {
        var i = Number(inp.getAttribute('data-dm-slider'));
        var v = parseFloat(inp.value);
        State.dmDims[i].score = v;
        var rnd = Math.max(1, Math.min(5, Math.round(v)));
        State.dmDims[i].items.forEach(function (it) { it.val = rnd; });
        renderBab2Page({ preserveScroll: true });
      };
    });
    slot.querySelectorAll('[data-dm-f]').forEach(function (b) {
      b.onclick = function () { State.dmFilter = b.getAttribute('data-dm-f'); renderBab2Page({ preserveScroll: true }); };
    });
    slot.querySelectorAll('[data-dm-mode]').forEach(function (b) {
      b.onclick = function () { State.dmItemMode = b.getAttribute('data-dm-mode'); renderBab2Page({ preserveScroll: true }); };
    });
    slot.querySelectorAll('[data-likert]').forEach(function (b) {
      b.onclick = function () {
        var parts = b.getAttribute('data-likert').split(':').map(Number);
        State.dmDims[parts[0]].items[parts[1]].val = parts[2];
        var sum = State.dmDims[parts[0]].items.reduce(function (s, x) { return s + x.val; }, 0);
        State.dmDims[parts[0]].score = Number((sum / 4).toFixed(1));
        renderBab2Page({ preserveScroll: true });
      };
    });
    el('saveEvalBtn').onclick = function () {
      var btn = el('saveEvalBtn');
      var sysName = (el('evalSysInput').value || '').trim();
      if (!sysName) { toast('Nama sistem yang dievaluasi wajib diisi.', 'bad'); el('evalSysInput').focus(); return; }
      if (!isLoggedIn()) {
        GuestStore.addEval({
          id: 'GEVL-' + Date.now(),
          sistem_dievaluasi: sysName,
          tipe_responden: el('evalRespSelect').value,
          rata_rata: avg.toFixed(2),
          kategori_mutu: likertCat(avg),
          prioritas_perbaikan: lowestInput.nama,
          created_at: new Date().toISOString().slice(0, 16).replace('T', ' ')
        });
        toast('Simulasi evaluasi disimpan lokal di browser. Masuk akun untuk mengirim ke rekap kelas.', 'info');
        renderBab2Page({ preserveScroll: true });
        return;
      }
      btn.disabled = true;
      T('evaluasi.save', {
        sistem_dievaluasi: sysName,
        tipe_responden: el('evalRespSelect').value,
        skor_syq: State.dmDims[0].score,
        skor_inq: State.dmDims[1].score,
        skor_svq: State.dmDims[2].score,
        skor_use: State.dmDims[3].score,
        skor_usf: State.dmDims[4].score,
        skor_net: State.dmDims[5].score
      }, { sesudah: [['dash.data', {}]] }).then(function () {
        btn.disabled = false;
        var c = Data.c[Data.kunci('dash.data', {})];
        if (c && c.d) State.dash = c.d;
        toast('Hasil evaluasi DeLone dan McLean tersimpan ke database.');
        renderBab2Page({ preserveScroll: true });
      }).catch(function (err) {
        btn.disabled = false;
        toast(err.message, 'bad');
      });
    };
    if (opts && opts.scrollId && el(opts.scrollId)) el(opts.scrollId).scrollIntoView({ behavior: 'smooth' });
  }

  // Halaman Bab 3 + Lab Interaktif 3 (D&M vs TAM vs EUCS)
  function renderBab3Page(opts) {
    var slot = el('pageSlot');
    var isDone = userDoneCodes().indexOf('BAB3') > -1;
    var maxPts = Object.keys(State.decWeights).reduce(function (s, k) { return s + State.decWeights[k] * 5; }, 0);
    State.decRanked = D.decisionModels.map(function (m) {
      var raw = D.decisionCriteria.reduce(function (s, c) { return s + m.scores[c.id] * State.decWeights[c.id]; }, 0);
      return Object.assign({}, m, { pct: Math.round((raw / maxPts) * 100) });
    }).sort(function (a, b) { return b.pct - a.pct; });

    var activeModel = State.decRanked.find(function (m) { return m.id === State.decSelectedModel; }) || State.decRanked[0];
    var diff = State.decRanked[0].pct - State.decRanked[1].pct;

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<div><span class="badge badge-bad">Bab 3: Analisis Komparatif</span><h1 style="font-size:21px;margin-top:6px">Perbandingan Model D&amp;M (2003), TAM, dan EUCS</h1></div>' +
        '<button type="button" class="btn ' + (isDone ? 'btn-sm' : 'btn-success btn-sm') + '" id="doneBab3Btn">' + Ikon('check', 16) + '<span>' + (isDone ? 'Bab 3 Selesai' : 'Tandai Bab 3 Selesai') + '</span></button>' +
      '</div>' +

      '<section class="card">' +
        '<h2 style="font-size:15px;margin-bottom:12px">1. Perbandingan Konseptual &amp; Struktur Model</h2>' +
        '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Aspek</th><th>DeLone &amp; McLean (2003)</th><th>TAM (Davis, 1989)</th><th>EUCS (Doll &amp; Torkzadeh, 1988)</th></tr></thead><tbody>' +
          '<tr><td><strong>Fokus Utama</strong></td><td>Kesuksesan sistem holistik hingga Net Benefits</td><td>Penerimaan psikologis dan prediksi adopsi baru</td><td>Kepuasan pengguna akhir terhadap konten dan antarmuka</td></tr>' +
          '<tr><td><strong>Variabel Inti</strong></td><td>6 dimensi kausal + feedback loop</td><td>Perceived Usefulness (PU) dan Ease of Use (PEOU)</td><td>Content, Accuracy, Format, Ease of Use, Timeliness</td></tr>' +
          '<tr><td><strong>Layanan Staf</strong></td><td>Ya (Service Quality)</td><td>Tidak di model inti</td><td>Tidak tercakup</td></tr>' +
          '<tr><td><strong>Dampak Organisasi</strong></td><td>Ya (Net Benefits)</td><td>Berhenti di Actual Use</td><td>Berhenti di Satisfaction</td></tr>' +
          '<tr><td><strong>Instrumen Baku</strong></td><td>Relatif panjang (18-30+ butir)</td><td>Sangat ringkas (6+6 butir)</td><td>Ringkas (12 butir)</td></tr>' +
        '</tbody></table></div>' +
      '</section>' +

      '<section class="card">' +
        '<h2 style="font-size:15px;margin-bottom:10px">2. Struktur Klasik Technology Acceptance Model (TAM: Davis, 1989)</h2>' +
        '<div class="table-scroll">' +
          '<svg width="720" height="160" viewBox="0 0 740 165" role="img" aria-label="Diagram struktur klasik Technology Acceptance Model Davis 1989" style="max-width:100%;height:auto">' +
            '<rect x="10" y="55" width="115" height="52" rx="10" fill="var(--bg-tint)" stroke="var(--border-strong)" stroke-width="1.4"/><text x="67" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-heading)">External</text><text x="67" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-heading)">Variables</text>' +
            '<rect x="165" y="16" width="145" height="48" rx="10" fill="var(--bg-active-menu)" stroke="var(--primary)" stroke-width="1.5"/><text x="237" y="38" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-heading)">Perceived</text><text x="237" y="53" text-anchor="middle" font-size="11" font-weight="700" fill="var(--primary-text)">Usefulness (PU)</text>' +
            '<rect x="165" y="98" width="145" height="48" rx="10" fill="var(--bg-active-menu)" stroke="var(--primary)" stroke-width="1.5"/><text x="237" y="120" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-heading)">Perceived Ease</text><text x="237" y="135" text-anchor="middle" font-size="11" font-weight="700" fill="var(--primary-text)">of Use (PEOU)</text>' +
            '<rect x="355" y="55" width="110" height="52" rx="10" fill="var(--bad-bg)" stroke="#BE185D" stroke-width="1.5"/><text x="410" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-heading)">Attitude</text><text x="410" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="var(--bad-text)">Toward Using</text>' +
            '<rect x="500" y="55" width="105" height="52" rx="10" fill="var(--bad-bg)" stroke="#BE185D" stroke-width="1.5"/><text x="552" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="var(--text-heading)">Behavioral</text><text x="552" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="var(--bad-text)">Intention</text>' +
            '<rect x="635" y="55" width="95" height="52" rx="10" fill="var(--primary)"/><text x="682" y="78" text-anchor="middle" font-size="11" font-weight="700" fill="#FFFFFF">Actual</text><text x="682" y="94" text-anchor="middle" font-size="11" font-weight="700" fill="#FFFFFF">System Use</text>' +
            '<line x1="125" y1="72" x2="163" y2="45" stroke="var(--primary)" stroke-width="1.5"/><line x1="125" y1="90" x2="163" y2="118" stroke="var(--primary)" stroke-width="1.5"/><line x1="237" y1="98" x2="237" y2="66" stroke="var(--primary)" stroke-width="1.5"/><line x1="310" y1="40" x2="353" y2="70" stroke="var(--primary)" stroke-width="1.5"/><line x1="310" y1="122" x2="353" y2="92" stroke="var(--primary)" stroke-width="1.5"/><line x1="465" y1="81" x2="498" y2="81" stroke="var(--primary)" stroke-width="1.5"/><line x1="605" y1="81" x2="633" y2="81" stroke="var(--primary)" stroke-width="1.5"/>' +
          '</svg>' +
        '</div>' +
        '<p style="font-size:13px;margin-top:8px"><strong>Integrasi Wixom &amp; Todd (2005):</strong> Dimensi kualitas sistem dan informasi (object-based beliefs ala EUCS atau D&amp;M) dapat diposisikan sebagai anteseden bagi PU dan PEOU (behavioral beliefs ala TAM) untuk sekaligus mendiagnosis desain dan memprediksi adopsi.</p>' +
      '</section>' +

      '<section id="lab3" class="card" style="border-color:#BE185D;display:flex;flex-direction:column;gap:14px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<div><span class="badge badge-bad">Lab Interaktif 3</span><h2 style="font-size:16px;margin-top:5px">Alat Bantu Keputusan Model Evaluasi Perpustakaan</h2></div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="saveDecBtn">' + Ikon('save', 15) + '<span>Simpan Keputusan Model</span></button>' +
        '</div>' +
        '<div class="grid-2">' + D.decisionPresets.map(function (p) {
          return '<button type="button" class="pill-btn' + (State.decPreset === p.id ? ' active' : '') + '" data-preset="' + p.id + '" style="text-align:left">' + esc(p.label) + '</button>';
        }).join('') + '</div>' +
        '<div class="grid-2 card-subtle">' + D.decisionCriteria.map(function (c) {
          return '<div><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:4px"><label for="dw-' + c.id + '" style="font-weight:700;color:var(--text-heading)">' + esc(c.label) + '</label><strong style="color:var(--primary-text)">' + State.decWeights[c.id] + '/5</strong></div>' +
            '<input id="dw-' + c.id + '" type="range" min="1" max="5" step="1" value="' + State.decWeights[c.id] + '" data-dw="' + c.id + '" /></div>';
        }).join('') + '</div>' +
        '<div style="display:flex;flex-direction:column;gap:8px">' + State.decRanked.map(function (m, idx) {
          var isSel = activeModel.id === m.id;
          return '<button type="button" data-dec-mod="' + m.id + '" class="card-subtle" style="text-align:left;border:1.5px solid ' + (isSel ? 'var(--primary)' : 'var(--border-soft)') + ';background:' + (idx === 0 ? 'var(--bg-active-menu)' : 'var(--bg-tint)') + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px"><div style="display:flex;gap:8px;align-items:center"><strong>' + esc(m.nama) + '</strong>' + (idx === 0 ? '<span class="badge badge-indigo">Rekomendasi Utama</span>' : '') + '</div><strong style="color:var(--primary-text)">' + m.pct + '%</strong></div>' +
            '<div class="chart-bar-track"><div class="chart-bar-fill" style="width:' + m.pct + '%;background:' + (idx === 0 ? 'var(--primary)' : idx === 1 ? '#0E7490' : '#BE185D') + '"></div></div>' +
          '</button>';
        }).join('') + '</div>' +
        (diff < 8 ? '<div class="alert alert-info"><strong>Saran Pendekatan Integratif (Wixom &amp; Todd, 2005):</strong> Selisih dua model teratas kurang dari 8 poin. Pertimbangkan menggabungkan dimensi kualitas objek (EUCS atau D&amp;M) dengan persepsi kegunaan dan kemudahan (TAM).</div>' : '') +
        '<div class="card-subtle">' +
          '<h3 style="font-size:14px;margin-bottom:10px">Detail Model: ' + esc(activeModel.nama) + '</h3>' +
          '<div class="grid-2">' +
            '<div class="alert alert-ok"><strong style="display:block;margin-bottom:4px">Kelebihan Utama</strong><ul style="margin:0;padding-left:16px">' + activeModel.kelebihan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
            '<div class="alert alert-bad"><strong style="display:block;margin-bottom:4px">Kelemahan Utama</strong><ul style="margin:0;padding-left:16px">' + activeModel.kelemahan.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
          '</div>' +
          '<p style="font-size:12.5px;margin-top:10px"><strong>Contoh Objek Perpustakaan:</strong> ' + esc(activeModel.contoh) + '</p>' +
        '</div>' +
      '</section>' +
      '</div>';

    el('doneBab3Btn').onclick = function () { markModuleDone('BAB3', 'Bab 3: Komparasi D&M vs TAM vs EUCS'); };
    slot.querySelectorAll('[data-preset]').forEach(function (b) {
      b.onclick = function () {
        var pid = b.getAttribute('data-preset');
        var p = D.decisionPresets.find(function (x) { return x.id === pid; });
        State.decPreset = pid;
        State.decWeights = Object.assign({}, p.w);
        renderBab3Page({ preserveScroll: true });
      };
    });
    slot.querySelectorAll('[data-dw]').forEach(function (inp) {
      inp.oninput = function () {
        State.decPreset = 'kustom';
        State.decWeights[inp.getAttribute('data-dw')] = parseInt(inp.value, 10);
        renderBab3Page({ preserveScroll: true });
      };
    });
    slot.querySelectorAll('[data-dec-mod]').forEach(function (b) {
      b.onclick = function () { State.decSelectedModel = b.getAttribute('data-dec-mod'); renderBab3Page({ preserveScroll: true }); };
    });
    el('saveDecBtn').onclick = function () {
      var btn = el('saveDecBtn');
      var preset = D.decisionPresets.find(function (p) { return p.id === State.decPreset; });
      if (!isLoggedIn()) {
        GuestStore.addDec({
          id: 'GKPT-' + Date.now(),
          skenario: preset ? preset.label : 'Bobot Kustom',
          rekomendasi_utama: State.decRanked[0].nama,
          created_at: new Date().toISOString().slice(0, 16).replace('T', ' ')
        });
        toast('Keputusan model disimpan lokal di browser. Masuk akun untuk mengirim ke rekap kelas.', 'info');
        return;
      }
      btn.disabled = true;
      T('keputusan.save', {
        skenario: preset ? preset.label : 'Bobot Kustom',
        bobot_cakupan: State.decWeights.c1,
        bobot_adopsi: State.decWeights.c2,
        bobot_audit: State.decWeights.c3,
        bobot_keringkasan: State.decWeights.c4,
        skor_dm: State.decRanked.find(function (x) { return x.id === 'dm2003'; }).pct,
        skor_tam: State.decRanked.find(function (x) { return x.id === 'tam'; }).pct,
        skor_eucs: State.decRanked.find(function (x) { return x.id === 'eucs'; }).pct,
        rekomendasi_utama: State.decRanked[0].nama
      }, { sesudah: [['dash.data', {}]] }).then(function () {
        btn.disabled = false;
        var c = Data.c[Data.kunci('dash.data', {})];
        if (c && c.d) State.dash = c.d;
        toast('Keputusan pemilihan model tersimpan ke database.');
      }).catch(function (err) {
        btn.disabled = false;
        toast(err.message, 'bad');
      });
    };
    if (opts && opts.scrollId && el(opts.scrollId)) el(opts.scrollId).scrollIntoView({ behavior: 'smooth' });
  }

  // Halaman Direktori Referensi Ilmiah APA 7th
  function renderReferensiPage() {
    var slot = el('pageSlot');
    var q = State.refQuery.trim().toLowerCase();
    var filtered = D.references.filter(function (r) {
      var okBab = State.refFilter === 'ALL' || r.bab === State.refFilter;
      var okQ = !q || (r.apa + ' ' + r.ringkasan + ' ' + r.id_bukti + ' ' + r.tag).toLowerCase().indexOf(q) > -1;
      return okBab && okQ;
    });

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<div><span class="badge badge-indigo">Protokol 5 Titik Terverifikasi</span><h1 style="font-size:21px;margin-top:6px">Direktori Referensi Ilmiah (APA 7th)</h1></div>' +
        '<div class="pill-row">' + ['ALL', 'BAB1', 'BAB2', 'BAB3'].map(function (f) {
          return '<button type="button" class="pill-btn' + (State.refFilter === f ? ' active' : '') + '" data-rf="' + f + '">' + (f === 'ALL' ? 'Semua (16)' : f) + '</button>';
        }).join('') + '</div>' +
      '</div>' +
      '<div class="field"><label for="refFilterInp" class="sr-only">Cari referensi ilmiah</label><input id="refFilterInp" class="input" type="search" value="' + esc(State.refQuery) + '" placeholder="Cari penulis, tahun, DOI, atau kata kunci..." /></div>' +
      (filtered.length === 0
        ? '<div class="empty-box"><p style="font-weight:700;margin-bottom:8px">Tidak ada referensi yang cocok dengan pencarian Anda.</p><button type="button" class="btn btn-sm" id="resetRefBtn">Reset Filter Pencarian</button></div>'
        : '<div style="display:flex;flex-direction:column;gap:12px">' + filtered.map(function (r) {
            return '<article class="card" style="display:flex;flex-direction:column;gap:10px">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
                '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><span class="badge badge-indigo">' + esc(r.bab) + '</span><span class="badge badge-ok">Terverifikasi 5/5</span><span style="font-size:12px;color:var(--text-muted);font-weight:600">' + esc(r.id_bukti) + '</span></div>' +
                '<div style="display:flex;gap:6px">' +
                  '<button type="button" class="btn btn-sm" data-copy-apa="' + r.id + '">' + Ikon('copy', 14) + '<span>Salin APA</span></button>' +
                  '<a href="' + esc(r.url) + '" target="_blank" rel="noopener" class="btn btn-primary btn-sm">' + Ikon('ext', 14) + '<span>Buka Sumber</span></a>' +
                '</div>' +
              '</div>' +
              '<p style="font-size:13.5px;color:var(--text-heading);font-weight:500">' + esc(r.apa) + '</p>' +
              '<div class="grid-2">' +
                '<div class="card-subtle" style="font-size:12px"><strong>Ringkasan:</strong> ' + esc(r.ringkasan) + '</div>' +
                '<div class="alert alert-warn" style="font-size:12px;padding:10px 12px"><strong>Batasan Klaim:</strong> ' + esc(r.batasan) + '</div>' +
              '</div>' +
            '</article>';
          }).join('') + '</div>') +
      '</div>';

    slot.querySelectorAll('[data-rf]').forEach(function (b) {
      b.onclick = function () { State.refFilter = b.getAttribute('data-rf'); renderReferensiPage(); };
    });
    var inp = el('refFilterInp');
    if (inp) {
      inp.oninput = function () { State.refQuery = inp.value; renderReferensiPage(); };
      if (State.refQuery) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    }
    if (el('resetRefBtn')) el('resetRefBtn').onclick = function () { State.refFilter = 'ALL'; State.refQuery = ''; renderReferensiPage(); };
    slot.querySelectorAll('[data-copy-apa]').forEach(function (b) {
      b.onclick = function () {
        var r = D.references.find(function (x) { return x.id === Number(b.getAttribute('data-copy-apa')); });
        if (r) copyText(r.apa, 'Sitasi APA 7th disalin.');
      };
    });
  }

  // Halaman Panel Dosen (Admin): 5 Tab (Analitik, Materi Dosen, Akun & Jadwal, DocEngine, Migrasi & Pengaturan)
  function renderAdminPage() {
    var slot = el('pageSlot');
    var tabs = [
      { id: 'rekap', label: '1. Analitik & Rekap' },
      { id: 'materi', label: '2. Kelola Materi Dosen' },
      { id: 'users', label: '3. Akun & Jadwal' },
      { id: 'dokumen', label: '4. Dokumen & Sertifikat' },
      { id: 'migrasi', label: '5. Migrasi & Pengaturan' }
    ];

    slot.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="sec-head" style="margin-bottom:0">' +
        '<div><span class="badge badge-indigo">Panel Dosen Pengampu</span><h1 style="font-size:21px;margin-top:6px">Analitik Kelas, Materi Dinamis &amp; Tata Kelola</h1></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-sm" id="exportCsvBtn">' + Ikon('download', 15) + '<span>Unduh CSV / Excel</span></button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="printPdfBtn">' + Ikon('printer', 15) + '<span>Cetak / PDF</span></button>' +
        '</div>' +
      '</div>' +
      '<div class="pill-row" role="tablist">' + tabs.map(function (t) {
        return '<button type="button" role="tab" aria-selected="' + (State.adminTab === t.id ? 'true' : 'false') + '" class="pill-btn' + (State.adminTab === t.id ? ' active' : '') + '" data-adtab="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') + '</div>' +
      '<div id="adminTabBody"></div>' +
      '</div>';

    el('exportCsvBtn').onclick = exportRekapCSV;
    el('printPdfBtn').onclick = function () { window.print(); };
    slot.querySelectorAll('[data-adtab]').forEach(function (b) {
      b.onclick = function () { State.adminTab = b.getAttribute('data-adtab'); renderAdminPage(); };
    });

    if (State.adminTab === 'rekap') renderAdminRekap();
    else if (State.adminTab === 'materi') renderAdminMateri();
    else if (State.adminTab === 'users') renderAdminUsersJadwal();
    else if (State.adminTab === 'dokumen') renderAdminDokumen();
    else if (State.adminTab === 'migrasi') renderAdminMigrasi();
  }

  function renderAdminRekap() {
    var box = el('adminTabBody');
    var d = State.dash;
    if (!d || !d.analitik) { box.innerHTML = '<div class="empty-box">Data analitik sedang dimuat.</div>'; return; }
    var an = d.analitik;
    var q = State.adminSearch.trim().toLowerCase();
    var evalList = (d.evaluasi || []).filter(function (e) {
      return !q || (e.nama_lengkap + ' ' + e.sistem_dievaluasi + ' ' + e.prioritas_perbaikan).toLowerCase().indexOf(q) > -1;
    });
    if (!State.adminActiveEvalId && evalList.length) State.adminActiveEvalId = evalList[0].id;

    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="grid-4">' +
        '<div class="kpi-card"><div class="kpi-label">Total Peserta</div><div class="kpi-val">' + an.kpi.totalPeserta + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Rata-Rata Progres Bab</div><div class="kpi-val" style="color:var(--primary-text)">' + an.kpi.rataProgres + '%</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Evaluasi D&amp;M Masuk</div><div class="kpi-val" style="color:var(--ok-text)">' + an.kpi.totalEvaluasi + '</div></div>' +
        '<div class="kpi-card"><div class="kpi-label">Materi Dosen Aktif</div><div class="kpi-val">' + an.kpi.materiAktif + '</div></div>' +
      '</div>' +

      '<div class="grid-3">' +
        '<div class="card"><h3 style="font-size:14px;margin-bottom:12px">Ketuntasan Kelas per Bab &amp; Materi</h3>' + window.SimpusCharts.barKetuntasan(an.ketuntasan) + '</div>' +
        '<div class="card"><h3 style="font-size:14px;margin-bottom:12px">Rata-Rata 6 Dimensi D&amp;M Kelas</h3>' + window.SimpusCharts.radarDM(an.dimensiDM) + '</div>' +
        '<div class="card"><h3 style="font-size:14px;margin-bottom:12px">Distribusi Pilihan Model Riset</h3>' + window.SimpusCharts.donutModel(an.distribusiModel) + '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="sec-head">' +
          '<h3 style="font-size:15px">Rekap Evaluasi DeLone &amp; McLean (2003)</h3>' +
          '<div style="min-width:220px"><label for="adminSearchInp" class="sr-only">Filter rekap evaluasi</label><input id="adminSearchInp" class="input" style="min-height:38px" value="' + esc(State.adminSearch) + '" placeholder="Filter nama peserta atau sistem..." /></div>' +
        '</div>' +
        '<div class="table-scroll"><table class="data-table"><thead><tr><th>Peserta</th><th>Sistem Dievaluasi</th><th>Rata-Rata</th><th>Mutu</th><th>Prioritas Perbaikan</th></tr></thead><tbody>' +
          (evalList.length === 0
            ? '<tr><td colspan="5" style="text-align:center;color:var(--text-muted)">Belum ada data evaluasi yang cocok.</td></tr>'
            : evalList.map(function (e) {
                var act = State.adminActiveEvalId === e.id;
                return '<tr class="' + (act ? 'is-active' : '') + '" data-eval-row="' + esc(e.id) + '">' +
                  '<td>' + esc(e.nama_lengkap) + '</td><td>' + esc(e.sistem_dievaluasi) + '</td><td><strong>' + esc(e.rata_rata) + '</strong></td><td>' + esc(e.kategori_mutu) + '</td><td>' + esc(e.prioritas_perbaikan) + '</td></tr>';
              }).join('')) +
        '</tbody></table></div>' +
      '</div>' +

      '<div class="grid-2">' +
        '<div class="card"><h3 style="font-size:14.5px;margin-bottom:10px">Rekap Progres Modul Peserta</h3><div class="table-scroll"><table class="plain-table"><thead><tr><th>Peserta</th><th>Modul</th><th>Status</th><th>Waktu</th></tr></thead><tbody>' +
          ((d.progress || []).length ? d.progress.map(function (p) {
            return '<tr><td><strong>' + esc(p.nama_lengkap) + '</strong></td><td>' + esc(p.judul_modul) + '</td><td><span class="badge badge-ok">' + esc(p.status) + '</span></td><td>' + esc(p.updated_at || '-') + '</td></tr>';
          }).join('') : '<tr><td colspan="4" style="color:var(--text-muted)">Belum ada progres tercatat.</td></tr>') +
        '</tbody></table></div></div>' +

        '<div class="card"><h3 style="font-size:14.5px;margin-bottom:10px">Rekap Keputusan Model Evaluasi</h3><div class="table-scroll"><table class="plain-table"><thead><tr><th>Peserta</th><th>Skenario</th><th>Skor D&amp;M / TAM / EUCS</th><th>Rekomendasi</th></tr></thead><tbody>' +
          ((d.keputusan || []).length ? d.keputusan.map(function (k) {
            return '<tr><td><strong>' + esc(k.nama_lengkap) + '</strong></td><td>' + esc(k.skenario) + '</td><td>' + esc(k.skor_dm) + '% / ' + esc(k.skor_tam) + '% / ' + esc(k.skor_eucs) + '%</td><td><strong>' + esc(k.rekomendasi_utama) + '</strong></td></tr>';
          }).join('') : '<tr><td colspan="4" style="color:var(--text-muted)">Belum ada keputusan model.</td></tr>') +
        '</tbody></table></div></div>' +
      '</div>' +
      '</div>';

    var sInp = el('adminSearchInp');
    if (sInp) {
      sInp.oninput = function () { State.adminSearch = sInp.value; renderAdminRekap(); };
      if (State.adminSearch) { sInp.focus(); sInp.setSelectionRange(sInp.value.length, sInp.value.length); }
    }
    box.querySelectorAll('[data-eval-row]').forEach(function (tr) {
      tr.onclick = function () { State.adminActiveEvalId = tr.getAttribute('data-eval-row'); renderAdminRekap(); };
    });
  }

  function renderAdminMateri() {
    var box = el('adminTabBody');
    var list = (State.dash && State.dash.materi) || [];
    var extraBabs = allExtraBabs();
    var subNav =
      '<div class="pill-row" style="margin-bottom:2px">' +
        '<button type="button" class="pill-btn' + (State.adminMateriSub === 'materi' ? ' active' : '') + '" data-matsub="materi">A. Materi Dinamis (Tulis / index.html)</button>' +
        '<button type="button" class="pill-btn' + (State.adminMateriSub === 'bab' ? ' active' : '') + '" data-matsub="bab">B. Kelola Bab Modul Selanjutnya (' + (3 + extraBabs.length) + ' Bab)</button>' +
      '</div>';

    if (State.adminMateriSub === 'bab') {
      renderAdminBabForm(box, subNav, extraBabs);
      return;
    }

    var editing = State.editMateriId ? list.find(function (m) { return m.id === State.editMateriId; }) : null;
    var babOptions = [
      { kode: 'BAB1', label: 'BAB1 - Teori & Praktik SIMPUS' },
      { kode: 'BAB2', label: 'BAB2 - Evaluasi D&M (2003)' },
      { kode: 'BAB3', label: 'BAB3 - Komparasi Model' }
    ].concat(extraBabs.map(function (b) {
      return { kode: b.kode_bab, label: b.kode_bab + ' - ' + b.judul_bab };
    }), [{ kode: 'UMUM', label: 'UMUM - Materi Lintas Bab' }]);

    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      subNav +
      '<form id="materiForm" class="card" novalidate style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<h3 style="font-size:15.5px">' + (editing ? 'Ubah Materi Dosen' : 'Tambah Materi Baru ke Dashboard') + '</h3>' +
          (editing ? '<button type="button" class="btn btn-sm" id="cancelEditMatBtn">Batal Ubah</button>' : '') +
        '</div>' +
        '<div class="form-grid-3">' +
          '<div class="field" style="grid-column:span 2"><label for="matJudul">Judul Materi</label><input id="matJudul" class="input" required placeholder="Contoh: Praktik Katalogisasi MARC21 SLiMS" value="' + esc(editing ? editing.judul_materi : '') + '" /></div>' +
          '<div class="field"><label for="matBab">Kategori Bab</label><select id="matBab" class="select">' +
            babOptions.map(function (b) { return '<option value="' + esc(b.kode) + '"' + (editing && editing.kode_bab === b.kode ? ' selected' : '') + '>' + esc(b.label) + '</option>'; }).join('') +
          '</select></div>' +
        '</div>' +
        '<div class="form-grid-3">' +
          '<div class="field" style="grid-column:span 2"><label for="matDesc">Deskripsi Singkat (tampil di kartu Dashboard)</label><input id="matDesc" class="input" placeholder="Ringkasan 1-2 kalimat isi materi..." value="' + esc(editing ? editing.deskripsi_singkat : '') + '" /></div>' +
          '<div class="field"><label for="matUrut">Urutan Tampil</label><input id="matUrut" class="input" type="number" min="1" value="' + esc(editing ? editing.urutan : (list.length + 1)) + '" /></div>' +
        '</div>' +

        '<div>' +
          '<div style="font-size:12.5px;font-weight:700;color:var(--text-heading);margin-bottom:6px">Format Materi</div>' +
          '<div class="pill-row">' +
            '<button type="button" class="pill-btn' + (State.materiMode === 'tulis' ? ' active' : '') + '" data-mmode="tulis">' + Ikon('file', 14) + ' Mode Tulis (Artikel Teks)</button>' +
            '<button type="button" class="pill-btn' + (State.materiMode === 'html_bundle' ? ' active' : '') + '" data-mmode="html_bundle">' + Ikon('code', 14) + ' Mode Paket index.html (HTML + CSS + JS)</button>' +
          '</div>' +
        '</div>' +

        (State.materiMode === 'html_bundle'
          ? '<div class="dropzone">' +
              '<div><strong style="font-size:13px;color:var(--text-heading)">Unggah Berkas index.html dari Komputer</strong><div style="font-size:12px;color:var(--text-muted)">File besar otomatis disimpan ke Google Drive (folder SIMPUS_Materi_HTML) agar bebas batas 50.000 karakter sel Sheets.</div></div>' +
              '<label for="matHtmlFile" class="btn btn-sm">' + Ikon('upload', 15) + '<span>Pilih File .html</span></label>' +
              '<input id="matHtmlFile" type="file" accept=".html,.htm" class="sr-only" />' +
            '</div>' +
            '<div class="field"><label for="matKonten">Kode Lengkap index.html (HTML, CSS, dan JavaScript di dalamnya)</label>' +
              '<textarea id="matKonten" class="textarea code" placeholder="<!DOCTYPE html><html><head><style>...</style></head><body>...<script>...</script></body></html>"></textarea></div>'
          : '<div class="field"><label for="matKonten">Isi Materi Tulisan</label>' +
              '<textarea id="matKonten" class="textarea" placeholder="Ketik atau tempelkan teks materi perkuliahan Anda di sini..."></textarea></div>') +

        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">' +
          '<label for="matAktif" style="display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--text-heading)">' +
            '<input id="matAktif" type="checkbox"' + (!editing || editing.status_aktif ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--primary)" />' +
            'Terbitkan langsung di Dashboard mahasiswa</label>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-sm" id="previewMatBtn">' + Ikon('eye', 15) + '<span>Pratinjau Langsung</span></button>' +
            '<button type="submit" class="btn btn-primary btn-sm" id="saveMatBtn">' + Ikon('save', 15) + '<span>Simpan &amp; Terbitkan</span></button>' +
          '</div>' +
        '</div>' +
      '</form>' +

      '<div class="card">' +
        '<h3 style="font-size:15px;margin-bottom:12px">Daftar Materi Dosen (' + list.length + ')</h3>' +
        '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Urutan</th><th>Judul Materi</th><th>Bab</th><th>Format</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          (list.length === 0
            ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada materi dosen. Gunakan formulir di atas untuk menerbitkan materi pertama.</td></tr>'
            : list.map(function (m) {
                return '<tr><td>' + esc(m.urutan) + '</td><td><strong>' + esc(m.judul_materi) + '</strong><div style="font-size:11.5px;color:var(--text-muted)">' + esc(m.updated_at || '') + '</div></td>' +
                  '<td><span class="badge badge-indigo">' + esc(m.kode_bab) + '</span></td>' +
                  '<td><span class="badge ' + (m.tipe_konten === 'html_bundle' ? 'badge-blue' : 'badge-ok') + '">' + (m.tipe_konten === 'html_bundle' ? 'index.html' : 'Tulis') + '</span></td>' +
                  '<td><span class="badge ' + (m.status_aktif ? 'badge-ok' : 'badge-warn') + '">' + (m.status_aktif ? 'Aktif' : 'Arsip') + '</span></td>' +
                  '<td style="text-align:right;white-space:nowrap">' +
                    '<button type="button" class="btn btn-sm" data-mat-view="' + esc(m.id) + '" style="margin-right:4px">Buka</button>' +
                    '<button type="button" class="btn btn-sm" data-mat-edit="' + esc(m.id) + '" style="margin-right:4px">Ubah</button>' +
                    '<button type="button" class="btn btn-sm" data-mat-tog="' + esc(m.id) + '" style="margin-right:4px">' + (m.status_aktif ? 'Arsipkan' : 'Aktifkan') + '</button>' +
                    '<button type="button" class="btn btn-danger btn-sm" data-mat-del="' + esc(m.id) + '">Hapus</button>' +
                  '</td></tr>';
              }).join('')) +
        '</tbody></table></div>' +
      '</div>' +
      '</div>';

    box.querySelectorAll('[data-matsub]').forEach(function (b) {
      b.onclick = function () { State.adminMateriSub = b.getAttribute('data-matsub'); renderAdminMateri(); };
    });

    // Muat konten lama ke editor jika sedang dalam mode edit.
    if (editing) {
      Q('materi.getContent', { id: editing.id }).then(function (full) {
        var ta = el('matKonten');
        if (ta && full) ta.value = full.konten || '';
      }).catch(function () {});
    }

    if (el('cancelEditMatBtn')) {
      el('cancelEditMatBtn').onclick = function () { State.editMateriId = ''; State.materiMode = 'tulis'; renderAdminMateri(); };
    }
    box.querySelectorAll('[data-mmode]').forEach(function (b) {
      b.onclick = function () { State.materiMode = b.getAttribute('data-mmode'); renderAdminMateri(); };
    });
    if (el('matHtmlFile')) {
      el('matHtmlFile').onchange = function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          el('matKonten').value = String(reader.result || '');
          if (!el('matJudul').value.trim()) el('matJudul').value = f.name.replace(/\.html?$/i, '');
          toast('Berkas ' + f.name + ' berhasil dimuat ke editor (' + Math.round(f.size / 1024) + ' KB).', 'info');
        };
        reader.readAsText(f, 'UTF-8');
      };
    }
    el('previewMatBtn').onclick = function () {
      var judul = el('matJudul').value.trim() || 'Pratinjau Materi';
      var konten = el('matKonten').value || '';
      if (!konten.trim()) { toast('Isi materi masih kosong untuk dipratinjau.', 'bad'); return; }
      if (State.materiMode === 'html_bundle') {
        openModal('Pratinjau index.html: ' + judul,
          '<iframe id="prevMatFrame" width="100%" height="560" style="width:100%;height:70vh;border:1px solid var(--border-soft);border-radius:12px;background:#fff" sandbox="allow-scripts allow-forms allow-modals" title="Pratinjau HTML"></iframe>',
          function () { el('prevMatFrame').srcdoc = konten; }
        );
      } else {
        openModal('Pratinjau Artikel: ' + judul, '<div class="reader-article">' + esc(konten) + '</div>');
      }
    };
    el('materiForm').onsubmit = function (e) {
      e.preventDefault();
      var judul = el('matJudul').value.trim();
      var konten = el('matKonten').value;
      if (!judul) { toast('Judul materi wajib diisi.', 'bad'); el('matJudul').focus(); return; }
      if (!konten.trim()) { toast('Isi materi tidak boleh kosong.', 'bad'); el('matKonten').focus(); return; }
      var btn = el('saveMatBtn');
      btn.disabled = true;
      T('materi.save', {
        id: State.editMateriId || '',
        kode_bab: el('matBab').value,
        judul_materi: judul,
        deskripsi_singkat: el('matDesc').value.trim(),
        tipe_konten: State.materiMode,
        konten: konten,
        urutan: parseInt(el('matUrut').value, 10) || 1,
        status_aktif: el('matAktif').checked
      }, { sesudah: [['dash.data', {}]] }).then(function () {
        btn.disabled = false;
        State.editMateriId = '';
        var c = Data.c[Data.kunci('dash.data', {})];
        if (c && c.d) State.dash = c.d;
        toast('Materi berhasil disimpan dan diperbarui di Dashboard.');
        renderAdminMateri();
      }).catch(function (err) {
        btn.disabled = false;
        toast(err.message, 'bad');
      });
    };

    box.querySelectorAll('[data-mat-view]').forEach(function (b) {
      b.onclick = function () { openMaterialReader(b.getAttribute('data-mat-view')); };
    });
    box.querySelectorAll('[data-mat-edit]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-mat-edit');
        var item = list.find(function (x) { return x.id === id; });
        State.editMateriId = id;
        State.materiMode = (item && item.tipe_konten === 'html_bundle') ? 'html_bundle' : 'tulis';
        renderAdminMateri();
      };
    });
    box.querySelectorAll('[data-mat-tog]').forEach(function (b) {
      b.onclick = function () {
        T('materi.toggle', { id: b.getAttribute('data-mat-tog') }, { sesudah: [['dash.data', {}]] }).then(function () {
          var c = Data.c[Data.kunci('dash.data', {})];
          if (c && c.d) State.dash = c.d;
          toast('Status publikasi materi diperbarui.');
          renderAdminMateri();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    });
    box.querySelectorAll('[data-mat-del]').forEach(function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-mat-del');
        T('materi.delete', { id: id }, { sesudah: [['dash.data', {}]] }).then(function () {
          var c = Data.c[Data.kunci('dash.data', {})];
          if (c && c.d) State.dash = c.d;
          toast('Materi dan berkas terkait telah dihapus.', 'info');
          renderAdminMateri();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    });
  }

  function renderAdminBabForm(box, subNav, extraBabs) {
    var ed = State.editBabId ? extraBabs.find(function (x) { return x.id === State.editBabId; }) : null;
    var nextNum = 4 + extraBabs.length;
    var defaultCode = 'BAB' + nextNum;

    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      subNav +
      '<form id="babForm" class="card" novalidate style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<div><h3 style="font-size:15.5px">' + (ed ? ('Ubah ' + esc(ed.kode_bab)) : 'Tambah Materi Bab Selanjutnya (Bab 4, Bab 5, dst.)') + '</h3>' +
          '<p style="font-size:12.5px;color:var(--text-muted)">Bab yang ditambahkan otomatis tampil di menu samping, kartu Modul Inti Frontoffice, filter materi, dan tautan jadwal.</p></div>' +
          (ed ? '<button type="button" class="btn btn-sm" id="cancelEditBabBtn">Batal Ubah</button>' : '') +
        '</div>' +
        '<div class="form-grid-3">' +
          '<div class="field"><label for="babKode">Kode Bab</label><input id="babKode" class="input" required placeholder="Contoh: BAB4" value="' + esc(ed ? ed.kode_bab : defaultCode) + '" /></div>' +
          '<div class="field"><label for="babUrut">Urutan Bab</label><input id="babUrut" class="input" type="number" min="4" value="' + esc(ed ? ed.urutan : nextNum) + '" /></div>' +
          '<div class="field"><label for="babWarna">Warna Aksen Bab</label><select id="babWarna" class="select">' +
            BAB_COLOR_OPTIONS.map(function (c) {
              return '<option value="' + c.hex + '"' + ((ed ? ed.warna_aksen : '#0E7490') === c.hex ? ' selected' : '') + '>' + esc(c.label) + ' (' + c.hex + ')</option>';
            }).join('') +
          '</select></div>' +
        '</div>' +
        '<div class="form-grid">' +
          '<div class="field"><label for="babJudul">Judul Bab</label><input id="babJudul" class="input" required placeholder="Contoh: Tata Kelola &amp; Keamanan SIM Perpustakaan" value="' + esc(ed ? ed.judul_bab : '') + '" /></div>' +
          '<div class="field"><label for="babSub">Subjudul Singkat</label><input id="babSub" class="input" placeholder="Contoh: Kebijakan Akses, Audit Log, dan Backup Basis Data" value="' + esc(ed ? ed.subjudul : '') + '" /></div>' +
        '</div>' +
        '<div class="field"><label for="babRingkas">Poin Kunci Pembelajaran (1 poin per baris, tampil di kartu Frontoffice)</label>' +
          '<textarea id="babRingkas" class="textarea" style="min-height:92px" placeholder="Prinsip keamanan CIA Triad pada katalog dan data pemustaka.\nStrategi pencadangan (backup) otomatis basis data SLiMS dan INLISLite.\nProtokol audit log dan hak akses berbasis peran (RBAC).">' + esc(ed ? ed.ringkasan_teori : '') + '</textarea></div>' +
        '<div class="field"><label for="babKonten">Konten Lengkap Bab Modul</label>' +
          '<textarea id="babKonten" class="textarea" placeholder="Tulis penjelasan teori, studi kasus, dan langkah praktik untuk bab lanjutan ini...">' + esc(ed ? ed.konten_utama : '') + '</textarea></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">' +
          '<label for="babAktif" style="display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--text-heading)">' +
            '<input id="babAktif" type="checkbox"' + (!ed || ed.status_aktif ? ' checked' : '') + ' style="width:18px;height:18px;accent-color:var(--primary)" />' +
            'Terbitkan langsung di Sidebar &amp; Frontoffice</label>' +
          '<button type="submit" class="btn btn-primary btn-sm" id="saveBabBtn">' + Ikon('save', 15) + '<span>' + (ed ? 'Simpan Perubahan Bab' : 'Simpan &amp; Tambahkan Bab') + '</span></button>' +
        '</div>' +
      '</form>' +

      '<div class="card">' +
        '<h3 style="font-size:15px;margin-bottom:10px">Daftar Bab Lanjutan Tersimpan (' + extraBabs.length + ')</h3>' +
        '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Urutan</th><th>Kode &amp; Judul Bab</th><th>Status</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          (extraBabs.length === 0
            ? '<tr><td colspan="4" style="color:var(--text-muted)">Belum ada bab tambahan setelah Bab 3. Gunakan formulir di atas untuk menambahkan Bab 4, Bab 5, dan seterusnya.</td></tr>'
            : extraBabs.map(function (b) {
                return '<tr><td>' + esc(b.urutan) + '</td>' +
                  '<td><div style="display:flex;align-items:center;gap:8px"><span class="badge badge-indigo">' + esc(b.kode_bab) + '</span><strong>' + esc(b.judul_bab) + '</strong></div>' +
                  '<div style="font-size:11.5px;color:var(--text-muted);margin-top:2px">' + esc(b.subjudul || '-') + '</div></td>' +
                  '<td><span class="badge ' + (b.status_aktif ? 'badge-ok' : 'badge-warn') + '">' + (b.status_aktif ? 'Aktif' : 'Arsip') + '</span></td>' +
                  '<td style="text-align:right;white-space:nowrap">' +
                    '<button type="button" class="btn btn-sm" data-bab-open="' + esc(b.kode_bab) + '" style="margin-right:4px">Buka</button>' +
                    '<button type="button" class="btn btn-sm" data-bab-edit="' + esc(b.id) + '" style="margin-right:4px">Ubah</button>' +
                    '<button type="button" class="btn btn-danger btn-sm" data-bab-del="' + esc(b.id) + '">Hapus</button>' +
                  '</td></tr>';
              }).join('')) +
        '</tbody></table></div>' +
      '</div>' +
      '</div>';

    box.querySelectorAll('[data-matsub]').forEach(function (b) {
      b.onclick = function () { State.adminMateriSub = b.getAttribute('data-matsub'); renderAdminMateri(); };
    });
    if (el('cancelEditBabBtn')) {
      el('cancelEditBabBtn').onclick = function () { State.editBabId = ''; renderAdminMateri(); };
    }
    el('babForm').onsubmit = function (e) {
      e.preventDefault();
      var kode = el('babKode').value.trim().toUpperCase();
      var judul = el('babJudul').value.trim();
      var konten = el('babKonten').value.trim();
      if (!kode) { toast('Kode bab wajib diisi, misalnya BAB4.', 'bad'); el('babKode').focus(); return; }
      if (!judul) { toast('Judul bab wajib diisi.', 'bad'); el('babJudul').focus(); return; }
      if (!konten) { toast('Konten utama bab wajib diisi.', 'bad'); el('babKonten').focus(); return; }
      var btn = el('saveBabBtn');
      btn.disabled = true;
      T('bab.save', {
        id: State.editBabId || '',
        kode_bab: kode,
        urutan: parseInt(el('babUrut').value, 10) || nextNum,
        judul_bab: judul,
        subjudul: el('babSub').value.trim(),
        warna_aksen: el('babWarna').value,
        ringkasan_teori: el('babRingkas').value.trim(),
        konten_utama: konten,
        status_aktif: el('babAktif').checked
      }, { sesudah: [['auth.boot', {}], ['dash.data', {}]] }).then(function () {
        btn.disabled = false;
        State.editBabId = '';
        var cb = Data.c[Data.kunci('auth.boot', {})];
        var cd = Data.c[Data.kunci('dash.data', {})];
        if (cb && cb.d) { State.boot = cb.d; Sesi.simpanBoot(cb.d); }
        if (cd && cd.d) State.dash = cd.d;
        renderSidebar();
        toast('Bab ' + kode + ' tersimpan dan aktif di menu serta Frontoffice.');
        renderAdminMateri();
      }).catch(function (err) {
        btn.disabled = false;
        toast(err.message, 'bad');
      });
    };
    box.querySelectorAll('[data-bab-open]').forEach(function (b) {
      b.onclick = function () { navigateTo('bab:' + b.getAttribute('data-bab-open')); };
    });
    box.querySelectorAll('[data-bab-edit]').forEach(function (b) {
      b.onclick = function () { State.editBabId = b.getAttribute('data-bab-edit'); renderAdminMateri(); };
    });
    box.querySelectorAll('[data-bab-del]').forEach(function (b) {
      b.onclick = function () {
        T('bab.delete', { id: b.getAttribute('data-bab-del') }, { sesudah: [['auth.boot', {}], ['dash.data', {}]] }).then(function () {
          var cb = Data.c[Data.kunci('auth.boot', {})];
          var cd = Data.c[Data.kunci('dash.data', {})];
          if (cb && cb.d) { State.boot = cb.d; Sesi.simpanBoot(cb.d); }
          if (cd && cd.d) State.dash = cd.d;
          renderSidebar();
          toast('Bab modul tambahan telah dihapus.', 'info');
          renderAdminMateri();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    });
  }

  function renderAdminUsersJadwal() {
    var box = el('adminTabBody');
    var users = (State.dash && State.dash.users) || [];
    var jadwal = (State.dash && State.dash.jadwal) || [];
    var extraBabs = allExtraBabs();
    var validPreview = (State.importPreview || []).filter(function (r) { return r.valid; });
    var invalidPreviewCount = (State.importPreview || []).length - validPreview.length;

    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:18px">' +
      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<div><h3 style="font-size:15px">Impor Massal Data Mahasiswa (Excel .xlsx / CSV)</h3>' +
          '<p style="font-size:12.5px;color:var(--text-muted)">Unggah file <code>.xlsx</code> atau <code>.csv</code> (kolom: <code>username</code>/<code>nim</code>, <code>nama_lengkap</code>, <code>password</code> opsional, <code>instansi_prodi</code>, <code>role</code>). Duplikat otomatis dilewati dan ditulis dalam 1 batch.</p></div>' +
          '<button type="button" class="btn btn-sm" id="impTemplateBtn">' + Ikon('download', 14) + '<span>Unduh Template CSV</span></button>' +
        '</div>' +
        '<div class="dropzone">' +
          '<div><strong style="font-size:13px;color:var(--text-heading)">Pilih Berkas Excel (.xlsx) atau CSV dari Komputer</strong><div style="font-size:12px;color:var(--text-muted)">Diurai langsung di browser tanpa layanan pihak ketiga. Bila kolom password kosong, sandi acak aman dibuat otomatis.</div></div>' +
          '<label for="impUserFile" class="btn btn-primary btn-sm">' + Ikon('upload', 15) + '<span>Pilih .xlsx / .csv</span></label>' +
          '<input id="impUserFile" type="file" accept=".xlsx,.csv,.txt" class="sr-only" />' +
        '</div>' +
        '<div class="field"><label for="impPasteArea">Atau Tempel Langsung Baris CSV / Salinan Tabel Excel</label>' +
          '<textarea id="impPasteArea" class="textarea code" style="min-height:84px" placeholder="username,nama_lengkap,password,instansi_prodi,role\n220104091,Siti Aminah,Pass1234,Prodi IPII,peserta\n220104092,Ahmad Fauzi,,Prodi IPII,peserta">' + esc(State.importPasteText) + '</textarea></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-sm" id="impParsePasteBtn">Muat Pratinjau dari Teks</button>' +
          (State.importPreview.length ? '<button type="button" class="btn btn-sm" id="impClearBtn">Bersihkan Pratinjau</button>' : '') +
        '</div>' +
        (State.importPreview.length
          ? '<div class="card-subtle" style="display:flex;flex-direction:column;gap:10px">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
                '<div style="display:flex;gap:6px;flex-wrap:wrap"><span class="badge badge-ok">' + validPreview.length + ' Siap Diimpor</span>' +
                  (invalidPreviewCount ? '<span class="badge badge-warn">' + invalidPreviewCount + ' Tidak Valid (Dilewati)</span>' : '') + '</div>' +
                '<button type="button" class="btn btn-primary btn-sm" id="impSubmitBtn"' + (validPreview.length ? '' : ' disabled') + '>Impor ' + validPreview.length + ' Mahasiswa ke Database</button>' +
              '</div>' +
              '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Username / NIM</th><th>Nama Lengkap</th><th>Sandi</th><th>Prodi / Instansi</th><th>Status</th></tr></thead><tbody>' +
                State.importPreview.slice(0, 15).map(function (r) {
                  return '<tr><td><strong>' + esc(r.username || '-') + '</strong></td><td>' + esc(r.nama_lengkap || '-') + '</td>' +
                    '<td>' + (r.password ? 'Dari berkas' : '<span style="color:var(--text-muted)">Otomatis</span>') + '</td>' +
                    '<td>' + esc(r.instansi_prodi || 'Prodi IPII') + '</td>' +
                    '<td><span class="badge ' + (r.valid ? 'badge-ok' : 'badge-bad') + '">' + (r.valid ? 'Valid' : 'Cek NIM/Nama') + '</span></td></tr>';
                }).join('') +
              '</tbody></table></div>' +
              (State.importPreview.length > 15 ? '<div style="font-size:12px;color:var(--text-muted)">Menampilkan 15 dari ' + State.importPreview.length + ' baris terdeteksi.</div>' : '') +
            '</div>'
          : '') +
        (State.importResult
          ? '<div class="alert alert-ok" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
              '<div><strong>Impor Selesai:</strong> ' + State.importResult.inserted + ' akun berhasil ditambahkan, ' + State.importResult.skipped + ' baris dilewati (duplikat atau tidak valid).</div>' +
              ((State.importResult.accounts && State.importResult.accounts.length)
                ? '<button type="button" class="btn btn-sm" id="impDownloadCredsBtn">' + Ikon('download', 14) + '<span>Unduh Daftar Sandi Awal (CSV)</span></button>'
                : '') +
            '</div>'
          : '') +
      '</div>' +

      '<div class="card">' +
        '<h3 style="font-size:15px;margin-bottom:12px">Kelola Akun Pengguna (Sheet: Users, Total ' + users.length + ')</h3>' +
        '<form id="addUserForm" class="form-grid-3 card-subtle" style="margin-bottom:14px">' +
          '<div class="field"><label for="nuUser">Username</label><input id="nuUser" class="input" required placeholder="Contoh: mhs01" /></div>' +
          '<div class="field"><label for="nuPass">Kata Sandi Awal</label><input id="nuPass" class="input" type="password" required placeholder="Minimal 6 karakter" /></div>' +
          '<div class="field"><label for="nuNama">Nama Lengkap</label><input id="nuNama" class="input" required placeholder="Nama mahasiswa atau dosen" /></div>' +
          '<div class="field"><label for="nuRole">Peran</label><select id="nuRole" class="select"><option value="peserta">Peserta (Mahasiswa)</option><option value="admin">Admin (Dosen)</option></select></div>' +
          '<div class="field"><label for="nuInst">Instansi / Prodi</label><input id="nuInst" class="input" value="Prodi IPII" /></div>' +
          '<div class="field" style="justify-content:flex-end"><button type="submit" class="btn btn-primary" id="addUserBtn">Tambah Akun</button></div>' +
        '</form>' +
        '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Username</th><th>Nama Lengkap</th><th>Peran</th><th>Instansi</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          users.map(function (u) {
            var isSelf = Sesi.me && u.username === Sesi.me.username;
            return '<tr><td><strong>' + esc(u.username) + '</strong></td><td>' + esc(u.nama_lengkap) + '</td>' +
              '<td><span class="badge ' + (u.role === 'admin' ? 'badge-indigo' : 'badge-ok') + '">' + esc(u.role) + '</span></td>' +
              '<td>' + esc(u.instansi_prodi || '-') + '</td>' +
              '<td style="text-align:right">' + (isSelf ? '<span style="font-size:12px;color:var(--text-muted)">Aktif</span>' : '<button type="button" class="btn btn-danger btn-sm" data-del-user="' + esc(u.id) + '">Hapus</button>') + '</td></tr>';
          }).join('') +
        '</tbody></table></div>' +
      '</div>' +

      '<div class="card">' +
        '<h3 style="font-size:15px;margin-bottom:12px">Kelola Jadwal Belajar 5 Hari (Sheet: Jadwal_Belajar)</h3>' +
        '<form id="addJadwalForm" class="form-grid-3 card-subtle" style="margin-bottom:14px">' +
          '<div class="field"><label for="jdHari">Hari</label><input id="jdHari" class="input" required placeholder="Misal: Sab" /></div>' +
          '<div class="field"><label for="jdTgl">Tanggal</label><input id="jdTgl" class="input" required placeholder="Misal: 20" /></div>' +
          '<div class="field"><label for="jdBln">Bulan</label><input id="jdBln" class="input" required value="Des" /></div>' +
          '<div class="field" style="grid-column:span 2"><label for="jdJudul">Judul Agenda</label><input id="jdJudul" class="input" required placeholder="Contoh: Diskusi Studi Kasus Evaluasi SLiMS" /></div>' +
          '<div class="field"><label for="jdMod">Tautan Modul</label><select id="jdMod" class="select">' +
            '<option value="bab1">Bab 1</option><option value="bab2">Bab 2</option><option value="bab3">Bab 3</option>' +
            extraBabs.map(function (b) { return '<option value="bab:' + esc(b.kode_bab) + '">' + esc(b.kode_bab) + ': ' + esc(b.judul_bab) + '</option>'; }).join('') +
            '<option value="referensi">Referensi</option><option value="dashboard">Dashboard Materi</option>' +
          '</select></div>' +
          '<div style="grid-column:1/-1;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            '<label for="jdAktif" style="display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600"><input id="jdAktif" type="checkbox" checked style="width:18px;height:18px;accent-color:var(--primary)" /> Tandai sebagai hari aktif di kalender</label>' +
            '<button type="submit" class="btn btn-primary btn-sm">Tambah Jadwal</button>' +
          '</div>' +
        '</form>' +
        '<div style="display:flex;flex-direction:column;gap:8px">' + jadwal.map(function (j) {
          var isAct = String(j.aktif) === 'true';
          return '<div class="card-subtle" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">' +
            '<div><strong>' + esc(j.hari_label) + ', ' + esc(j.tanggal_angka) + ' ' + esc(j.bulan) + '</strong>: ' + esc(j.judul_agenda) + ' <span class="badge badge-indigo">' + esc(j.kode_modul) + '</span></div>' +
            '<div style="display:flex;gap:6px">' +
              (isAct ? '<span class="badge badge-ok">Aktif</span>' : '<button type="button" class="btn btn-sm" data-jad-act="' + esc(j.id) + '">Set Aktif</button>') +
              '<button type="button" class="btn btn-danger btn-sm" data-jad-del="' + esc(j.id) + '">Hapus</button>' +
            '</div>' +
          '</div>';
        }).join('') + '</div>' +
      '</div>' +
      '</div>';

    el('impTemplateBtn').onclick = function () {
      window.SimpusImporter.downloadTemplate();
      toast('Template CSV impor mahasiswa berhasil diunduh.', 'info');
    };
    el('impUserFile').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      window.SimpusImporter.parseFile(f).then(function (rows) {
        State.importPreview = rows;
        State.importResult = null;
        if (!rows.length) toast('Tidak ditemukan baris data di berkas. Pastikan baris pertama adalah header kolom.', 'bad');
        else toast(rows.length + ' baris terbaca dari ' + f.name + '.', 'info');
        renderAdminUsersJadwal();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };
    el('impParsePasteBtn').onclick = function () {
      State.importPasteText = el('impPasteArea').value;
      var rows = window.SimpusImporter.parseText(State.importPasteText);
      State.importPreview = rows;
      State.importResult = null;
      if (!rows.length) toast('Tidak ada baris data terbaca. Pastikan menyertakan baris header (misal: username,nama_lengkap).', 'bad');
      else toast(rows.length + ' baris siap dipratinjau.', 'info');
      renderAdminUsersJadwal();
    };
    if (el('impClearBtn')) {
      el('impClearBtn').onclick = function () { State.importPreview = []; State.importPasteText = ''; renderAdminUsersJadwal(); };
    }
    if (el('impSubmitBtn')) {
      el('impSubmitBtn').onclick = function () {
        var btn = el('impSubmitBtn');
        btn.disabled = true;
        T('user.importBatch', { rows: validPreview }, { sesudah: [['dash.data', {}]] }).then(function (res) {
          btn.disabled = false;
          var c = Data.c[Data.kunci('dash.data', {})];
          if (c && c.d) State.dash = c.d;
          State.importResult = res;
          State.importPreview = [];
          State.importPasteText = '';
          toast('Impor selesai: ' + res.inserted + ' mahasiswa ditambahkan, ' + res.skipped + ' dilewati.');
          renderAdminUsersJadwal();
        }).catch(function (err) {
          btn.disabled = false;
          toast(err.message, 'bad');
        });
      };
    }
    if (el('impDownloadCredsBtn')) {
      el('impDownloadCredsBtn').onclick = function () {
        var accs = (State.importResult && State.importResult.accounts) || [];
        var rows = [['username', 'nama_lengkap', 'password_awal', 'role']].concat(accs.map(function (a) {
          return [a.username, a.nama_lengkap, a.password_awal, a.role];
        }));
        var csv = '\uFEFF' + rows.map(function (r) {
          return r.map(function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; }).join(',');
        }).join('\r\n');
        var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'sandi-awal-mahasiswa-simpus-' + new Date().toISOString().slice(0, 10) + '.csv';
        a.click();
        URL.revokeObjectURL(url);
        toast('Daftar sandi awal mahasiswa berhasil diunduh.');
      };
    }

    el('addUserForm').onsubmit = function (e) {
      e.preventDefault();
      T('user.add', {
        username: el('nuUser').value.trim(),
        password: el('nuPass').value,
        nama_lengkap: el('nuNama').value.trim(),
        role: el('nuRole').value,
        instansi_prodi: el('nuInst').value.trim()
      }, { sesudah: [['dash.data', {}]] }).then(function () {
        var c = Data.c[Data.kunci('dash.data', {})];
        if (c && c.d) State.dash = c.d;
        toast('Akun baru berhasil dibuat dengan sandi ter-hash.');
        renderAdminUsersJadwal();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };

    box.querySelectorAll('[data-del-user]').forEach(function (b) {
      b.onclick = function () {
        T('user.delete', { id: b.getAttribute('data-del-user') }, { sesudah: [['dash.data', {}]] }).then(function () {
          var c = Data.c[Data.kunci('dash.data', {})];
          if (c && c.d) State.dash = c.d;
          toast('Akun telah dihapus.', 'info');
          renderAdminUsersJadwal();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    });

    el('addJadwalForm').onsubmit = function (e) {
      e.preventDefault();
      T('jadwal.save', {
        hari_label: el('jdHari').value.trim(),
        tanggal_angka: el('jdTgl').value.trim(),
        bulan: el('jdBln').value.trim(),
        judul_agenda: el('jdJudul').value.trim(),
        kode_modul: el('jdMod').value,
        aktif: el('jdAktif').checked
      }, { sesudah: [['dash.data', {}]] }).then(function () {
        var c = Data.c[Data.kunci('dash.data', {})];
        if (c && c.d) State.dash = c.d;
        toast('Agenda jadwal ditambahkan ke kalender.');
        renderRightPanel();
        renderAdminUsersJadwal();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };

    box.querySelectorAll('[data-jad-act]').forEach(function (b) {
      b.onclick = function () {
        T('jadwal.setAktif', { id: b.getAttribute('data-jad-act') }, { sesudah: [['dash.data', {}]] }).then(function () {
          var c = Data.c[Data.kunci('dash.data', {})];
          if (c && c.d) State.dash = c.d;
          renderRightPanel();
          renderAdminUsersJadwal();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    });
    box.querySelectorAll('[data-jad-del]').forEach(function (b) {
      b.onclick = function () {
        T('jadwal.delete', { id: b.getAttribute('data-jad-del') }, { sesudah: [['dash.data', {}]] }).then(function () {
          var c = Data.c[Data.kunci('dash.data', {})];
          if (c && c.d) State.dash = c.d;
          toast('Jadwal dihapus.', 'info');
          renderRightPanel();
          renderAdminUsersJadwal();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    });
  }

  // Tab 4 Admin: Doc Engine (Template Scanner Google Docs & Penerbitan PDF Ber-Verifikasi)
  function renderAdminDokumen() {
    var box = el('adminTabBody');
    if (!State.docState) {
      box.innerHTML = '<div class="card"><div class="skeleton" style="height:140px"></div></div>';
      Q('doc.list', {}).then(function (res) {
        State.docState = res;
        if (!State.selectedTplId && res.templates && res.templates.length) State.selectedTplId = res.templates[0].id;
        renderAdminDokumen();
      }).catch(function (err) { box.innerHTML = '<div class="alert alert-bad">' + esc(err.message) + '</div>'; });
      return;
    }

    var templates = State.docState.templates || [];
    var docs = State.docState.dokumen || [];
    var curTpl = templates.find(function (t) { return t.id === State.selectedTplId; }) || templates[0];
    var bidang = [];
    if (curTpl) {
      try { bidang = JSON.parse(curTpl.bidang || '[]').filter(function (b) { return !b.sistem; }); } catch (e) {}
    }

    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="grid-2">' +
        '<form id="regTplForm" class="card" style="display:flex;flex-direction:column;gap:12px">' +
          '<h3 style="font-size:15px">Daftarkan Template Google Docs</h3>' +
          '<p style="font-size:12.5px;color:var(--text-muted)">Sistem memindai penanda <code>{{NAMA_PESERTA}}</code>, <code>{{NOMOR}}</code>, dan <code>{{KODE_VERIFIKASI}}</code> dari dokumen Anda tanpa mengubah master.</p>' +
          '<div class="field"><label for="tplKode">Kode Jenis Dokumen</label><input id="tplKode" class="input" required value="SERT" placeholder="SERT / LAP" /></div>' +
          '<div class="field"><label for="tplNama">Nama Template</label><input id="tplNama" class="input" required placeholder="Sertifikat Kelulusan SIMPUS" /></div>' +
          '<div class="field"><label for="tplFileId">ID atau URL Google Docs Template</label><input id="tplFileId" class="input" required placeholder="https://docs.google.com/document/d/..." /></div>' +
          '<button type="submit" class="btn btn-primary btn-sm">Pindai &amp; Daftarkan Template</button>' +
        '</form>' +

        '<form id="pubDocForm" class="card" style="display:flex;flex-direction:column;gap:12px">' +
          '<h3 style="font-size:15px">Terbitkan Dokumen Resmi PDF</h3>' +
          (templates.length === 0
            ? '<div class="empty-inline">Daftarkan minimal satu template Google Docs di sebelah kiri terlebih dahulu.</div>'
            : '<div class="field"><label for="pubTplSel">Pilih Template</label><select id="pubTplSel" class="select">' +
                templates.map(function (t) { return '<option value="' + esc(t.id) + '"' + (curTpl && curTpl.id === t.id ? ' selected' : '') + '>' + esc(t.nama) + ' (' + esc(t.kode) + ')</option>'; }).join('') +
              '</select></div>' +
              bidang.map(function (b) {
                return '<div class="field"><label for="df-' + esc(b.kunci) + '">' + esc(b.label) + ' <code>{{' + esc(b.kunci) + '}}</code></label>' +
                  (b.tipe === 'textarea'
                    ? '<textarea id="df-' + esc(b.kunci) + '" class="textarea" style="min-height:80px" data-df="' + esc(b.kunci) + '"></textarea>'
                    : '<input id="df-' + esc(b.kunci) + '" class="input" type="' + esc(b.tipe || 'text') + '" data-df="' + esc(b.kunci) + '" />') +
                '</div>';
              }).join('') +
              '<button type="submit" class="btn btn-success btn-sm">Terbitkan PDF &amp; Kode Verifikasi</button>') +
        '</form>' +
      '</div>' +

      '<div class="card">' +
        '<h3 style="font-size:15px;margin-bottom:10px">Riwayat Dokumen Terbit (' + docs.length + ')</h3>' +
        '<div class="table-scroll"><table class="plain-table"><thead><tr><th>Nomor</th><th>Status</th><th>Kode Verifikasi</th><th>Hash SHA-256</th><th>Waktu Terbit</th><th style="text-align:right">Aksi</th></tr></thead><tbody>' +
          (docs.length === 0
            ? '<tr><td colspan="6" style="color:var(--text-muted)">Belum ada dokumen yang diterbitkan.</td></tr>'
            : docs.map(function (d) {
                var bk = {};
                try { bk = JSON.parse(d.berkas || '{}'); } catch (e) {}
                return '<tr><td><strong>' + esc(d.nomor) + '</strong></td><td><span class="badge badge-ok">' + esc(d.status) + '</span></td>' +
                  '<td><code>' + esc(d.kodeVerifikasi) + '</code></td><td style="font-family:var(--font-mono);font-size:11.5px">' + esc(String(d.hashPdf || '').slice(0, 14)) + '...</td>' +
                  '<td>' + esc(d.terbit || '-') + '</td>' +
                  '<td style="text-align:right;white-space:nowrap">' +
                    '<button type="button" class="btn btn-sm" data-copy-kv="' + esc(d.kodeVerifikasi) + '" style="margin-right:4px">Salin Kode</button>' +
                    (bk.url && bk.url !== '#dokumen-demo' ? '<a href="' + esc(bk.url) + '" target="_blank" rel="noopener" class="btn btn-primary btn-sm">Buka PDF</a>' : '') +
                  '</td></tr>';
              }).join('')) +
        '</tbody></table></div>' +
      '</div>' +
      '</div>';

    el('regTplForm').onsubmit = function (e) {
      e.preventDefault();
      T('doc.registerTemplate', {
        kode: el('tplKode').value.trim(),
        nama: el('tplNama').value.trim(),
        fileId: el('tplFileId').value.trim()
      }, { sesudah: [['doc.list', {}]] }).then(function () {
        var c = Data.c[Data.kunci('doc.list', {})];
        if (c && c.d) State.docState = c.d;
        toast('Template Google Docs berhasil dipindai dan didaftarkan.');
        renderAdminDokumen();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };

    if (el('pubTplSel')) {
      el('pubTplSel').onchange = function () { State.selectedTplId = el('pubTplSel').value; renderAdminDokumen(); };
    }
    if (el('pubDocForm')) {
      el('pubDocForm').onsubmit = function (e) {
        e.preventDefault();
        var dataIsian = {};
        box.querySelectorAll('[data-df]').forEach(function (inp) { dataIsian[inp.getAttribute('data-df')] = inp.value; });
        T('doc.terbitkan', { templateId: el('pubTplSel').value, dataIsian: dataIsian }, { sesudah: [['doc.list', {}]] }).then(function (doc) {
          var c = Data.c[Data.kunci('doc.list', {})];
          if (c && c.d) State.docState = c.d;
          toast('Dokumen ' + doc.nomor + ' diterbitkan.');
          renderAdminDokumen();
        }).catch(function (err) { toast(err.message, 'bad'); });
      };
    }
    box.querySelectorAll('[data-copy-kv]').forEach(function (b) {
      b.onclick = function () { copyText(b.getAttribute('data-copy-kv'), 'Kode verifikasi tersalin.'); };
    });
  }

  // Tab 5 Admin: Kustomisasi Warna Tema, Migrasi Spreadsheet & Pengaturan Script Properties
  function renderAdminMigrasi() {
    var box = el('adminTabBody');
    if (!State.sysConfig) {
      box.innerHTML = '<div class="card"><div class="skeleton" style="height:140px"></div></div>';
      Q('sistem.getPengaturan', {}).then(function (cfg) {
        State.sysConfig = cfg;
        renderAdminMigrasi();
      }).catch(function (err) { box.innerHTML = '<div class="alert alert-bad">' + esc(err.message) + '</div>'; });
      return;
    }

    var cfg = State.sysConfig;
    var curTheme = State.draftTheme || buildThemeFromPrimary(cfg.theme_primary || '#4A5EE8', {
      primary: cfg.theme_primary,
      hero_start: cfg.theme_hero_start,
      hero_end: cfg.theme_hero_end,
      canvas: cfg.theme_canvas
    });
    var cr = contrastRatio(curTheme.primary, '#FFFFFF').toFixed(2);

    box.innerHTML =
      '<div style="display:flex;flex-direction:column;gap:16px">' +
      '<div class="card" style="display:flex;flex-direction:column;gap:14px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<div><h3 style="font-size:15.5px">Kustomisasi Warna Tema Web (Ganti Warna Utama)</h3>' +
          '<p style="font-size:12.5px;color:var(--text-muted)">Pilih palet siap pakai atau tentukan warna kustom sendiri. Warna langsung diterapkan untuk seluruh pengunjung frontoffice dan tetap memenuhi kontras baca WCAG AA.</p></div>' +
          '<span class="badge badge-ok">Kontras Teks Putih ' + cr + ':1 (AA)</span>' +
        '</div>' +

        '<div class="swatch-grid">' + THEME_PRESETS.map(function (pr) {
          var isAct = curTheme.primary.toUpperCase() === pr.primary.toUpperCase();
          return '<button type="button" class="swatch-btn' + (isAct ? ' active' : '') + '" data-preset-theme="' + pr.id + '">' +
            '<span class="swatch-dot" style="background:' + pr.primary + '"></span>' +
            '<div><div>' + esc(pr.nama) + '</div><div style="font-size:11px;color:var(--text-muted);font-weight:500">' + pr.primary + '</div></div>' +
          '</button>';
        }).join('') + '</div>' +

        '<div class="form-grid-3 card-subtle">' +
          '<div class="field"><label for="themeColorPicker">Pilih Warna Kustom</label>' +
            '<input id="themeColorPicker" type="color" value="' + esc(curTheme.primary) + '" style="width:100%;height:42px;border-radius:10px;border:1.5px solid var(--border-strong);background:var(--bg-surface);padding:3px" /></div>' +
          '<div class="field"><label for="themeHexInput">Kode Warna HEX</label>' +
            '<input id="themeHexInput" class="input" value="' + esc(curTheme.primary) + '" maxlength="7" placeholder="#047857" /></div>' +
          '<div class="field" style="justify-content:flex-end"><div style="border-radius:12px;padding:10px 14px;color:#FFFFFF;font-size:12.5px;font-weight:700;background:linear-gradient(135deg,' + esc(curTheme.hero_start) + ',' + esc(curTheme.hero_end) + ')">Pratinjau Banner Hero &amp; Tombol Aktif</div></div>' +
        '</div>' +

        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-primary btn-sm" id="saveThemeBtn">' + Ikon('save', 15) + '<span>Simpan Warna Tema ke Server</span></button>' +
          '<button type="button" class="btn btn-sm" id="resetThemeBtn">Reset ke Royal Indigo (#4A5EE8)</button>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<h3 style="font-size:15px">Migrasi &amp; Sinkronisasi Delta dari Spreadsheet Lama</h3>' +
        '<p style="font-size:13px;color:var(--text-body)">Spreadsheet lama hanya dibaca tanpa pernah diubah. Sandi lama otomatis dikonversi ke hash + salt aman dan setiap baris di-upsert secara idempoten.</p>' +
        '<div class="field"><label for="migSourceInp">ID atau URL Google Spreadsheet Versi Lama</label><input id="migSourceInp" class="input" placeholder="https://docs.google.com/spreadsheets/d/..." /></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-sm" id="migDryBtn">' + Ikon('db', 15) + '<span>1. Pindai Dulu (Dry-Run)</span></button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="migRunBtn">2. Jalankan Delta-Sync</button>' +
        '</div>' +
        (State.migResult
          ? '<div class="card-subtle"><strong style="font-size:13px">' + (State.migResult.dryRun ? 'Hasil Pindai (Simulasi)' : 'Migrasi Selesai') + ': ' + esc(State.migResult.sumber) + '</strong>' +
            '<div class="table-scroll" style="margin-top:8px"><table class="plain-table"><thead><tr><th>Tab</th><th>Ditambah</th><th>Diperbarui</th><th>Dilewati</th></tr></thead><tbody>' +
            (State.migResult.ringkasan || []).map(function (r) {
              return '<tr><td><strong>' + esc(r.tab) + '</strong></td><td>' + r.inserted + '</td><td>' + r.updated + '</td><td>' + r.skipped + '</td></tr>';
            }).join('') + '</tbody></table></div></div>'
          : '') +
      '</div>' +

      '<form id="sysCfgForm" class="card" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="sec-head" style="margin-bottom:0">' +
          '<h3 style="font-size:15px">Pengaturan Sistem &amp; Keamanan Script Properties</h3>' +
          '<button type="button" class="btn btn-sm" id="clearSrvCacheBtn">' + Ikon('refresh', 14) + '<span>Bersihkan Cache Server</span></button>' +
        '</div>' +
        '<div class="alert alert-info" style="font-size:12.5px">Spreadsheet Aktif: <code>' + esc(cfg.spreadsheet_id_mask) + '</code> | Folder Materi Drive: <code>' + esc(cfg.materi_folder_mask) + '</code> | Versi Backend: <code>' + esc(cfg.versi) + '</code></div>' +
        '<div class="form-grid">' +
          '<div class="field"><label for="cfgInst">Nama Institusi / Prodi</label><input id="cfgInst" class="input" value="' + esc(cfg.institusi_nama) + '" /></div>' +
          '<div class="field"><label for="cfgAlmt">Alamat Institusi</label><input id="cfgAlmt" class="input" value="' + esc(cfg.institusi_alamat) + '" /></div>' +
          '<div class="field"><label for="cfgVerif">URL Dasar Verifikasi Dokumen (opsional)</label><input id="cfgVerif" class="input" value="' + esc(cfg.verif_base_url) + '" placeholder="https://situs-anda.vercel.app" /></div>' +
          '<div class="field"><label for="cfgWarm">Mode Keep-Warm Pemicu 1 Menit</label><select id="cfgWarm" class="select"><option value="on"' + (cfg.keep_warm !== 'off' ? ' selected' : '') + '>Aktif (on)</option><option value="off"' + (cfg.keep_warm === 'off' ? ' selected' : '') + '>Nonaktif (off)</option></select></div>' +
        '</div>' +
        '<div><button type="submit" class="btn btn-primary btn-sm">Simpan Pengaturan</button></div>' +
      '</form>' +
      '</div>';

    box.querySelectorAll('[data-preset-theme]').forEach(function (b) {
      b.onclick = function () {
        var pr = THEME_PRESETS.find(function (x) { return x.id === b.getAttribute('data-preset-theme'); });
        if (!pr) return;
        State.draftTheme = { primary: pr.primary, hero_start: pr.hero_start, hero_end: pr.hero_end, canvas: pr.canvas };
        applyBrandTheme(State.draftTheme);
        renderAdminMigrasi();
      };
    });
    el('themeColorPicker').oninput = function () {
      var val = el('themeColorPicker').value.toUpperCase();
      State.draftTheme = buildThemeFromPrimary(val);
      applyBrandTheme(State.draftTheme);
      el('themeHexInput').value = State.draftTheme.primary;
    };
    el('themeColorPicker').onchange = function () { renderAdminMigrasi(); };
    el('themeHexInput').onchange = function () {
      var raw = el('themeHexInput').value.trim();
      if (raw && raw[0] !== '#') raw = '#' + raw;
      if (!/^#[0-9A-Fa-f]{6}$/.test(raw)) { toast('Masukkan kode HEX 6 digit, misalnya #047857.', 'bad'); return; }
      State.draftTheme = buildThemeFromPrimary(raw.toUpperCase());
      applyBrandTheme(State.draftTheme);
      renderAdminMigrasi();
    };
    el('saveThemeBtn').onclick = function () {
      var t = State.draftTheme || curTheme;
      var btn = el('saveThemeBtn');
      btn.disabled = true;
      T('sistem.simpanPengaturan', {
        THEME_PRIMARY: t.primary,
        THEME_HERO_START: t.hero_start,
        THEME_HERO_END: t.hero_end,
        THEME_CANVAS: t.canvas
      }, { sesudah: [['auth.boot', {}], ['dash.data', {}]] }).then(function () {
        btn.disabled = false;
        syncBrandTheme(t);
        var cb = Data.c[Data.kunci('auth.boot', {})];
        var cd = Data.c[Data.kunci('dash.data', {})];
        if (cb && cb.d) { State.boot = cb.d; Sesi.simpanBoot(cb.d); }
        if (cd && cd.d) State.dash = cd.d;
        State.sysConfig = Object.assign({}, State.sysConfig, {
          theme_primary: t.primary, theme_hero_start: t.hero_start, theme_hero_end: t.hero_end, theme_canvas: t.canvas
        });
        State.draftTheme = null;
        toast('Warna tema web tersimpan di server dan berlaku untuk semua pengguna.');
        renderAdminMigrasi();
      }).catch(function (err) {
        btn.disabled = false;
        toast(err.message, 'bad');
      });
    };
    el('resetThemeBtn').onclick = function () {
      var def = THEME_PRESETS[0];
      State.draftTheme = { primary: def.primary, hero_start: def.hero_start, hero_end: def.hero_end, canvas: def.canvas };
      applyBrandTheme(State.draftTheme);
      el('saveThemeBtn').click();
    };

    el('migDryBtn').onclick = function () {
      Q('migrasi.pindai', { sourceId: el('migSourceInp').value.trim() }, { paksa: true }).then(function (res) {
        State.migResult = res;
        toast('Pindai dry-run selesai.');
        renderAdminMigrasi();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };
    el('migRunBtn').onclick = function () {
      T('migrasi.jalankan', { sourceId: el('migSourceInp').value.trim() }, { sesudah: [['dash.data', {}]] }).then(function (res) {
        State.migResult = res;
        var c = Data.c[Data.kunci('dash.data', {})];
        if (c && c.d) State.dash = c.d;
        toast('Delta-sync migrasi selesai.');
        renderAdminMigrasi();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };
    el('sysCfgForm').onsubmit = function (e) {
      e.preventDefault();
      T('sistem.simpanPengaturan', {
        INSTITUSI_NAMA: el('cfgInst').value.trim(),
        INSTITUSI_ALAMAT: el('cfgAlmt').value.trim(),
        VERIF_BASE_URL: el('cfgVerif').value.trim() || '__HAPUS__',
        KEEP_WARM: el('cfgWarm').value
      }).then(function () {
        State.sysConfig = null;
        toast('Pengaturan sistem tersimpan ke Script Properties.');
        renderAdminMigrasi();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };
    el('clearSrvCacheBtn').onclick = function () {
      T('sistem.bersihkanCache', {}).then(function () {
        Data.hapusSemua();
        toast('Cache server dan lokal dibersihkan. Memuat ulang data terbaru...', 'info');
        forceRefreshData();
      }).catch(function (err) { toast(err.message, 'bad'); });
    };
  }

  function exportRekapCSV() {
    var d = State.dash;
    if (!d) return;
    var rows = [
      ['Tipe', 'Peserta', 'Detail', 'Skor atau Status', 'Prioritas atau Catatan', 'Waktu']
    ].concat(
      (d.progress || []).map(function (p) { return ['Progres', p.nama_lengkap, p.judul_modul, p.status, p.persentase + '%', p.updated_at || '']; }),
      (d.evaluasi || []).map(function (e) { return ['Evaluasi D&M', e.nama_lengkap, e.sistem_dievaluasi, e.rata_rata + ' (' + e.kategori_mutu + ')', e.prioritas_perbaikan, e.created_at || '']; }),
      (d.keputusan || []).map(function (k) { return ['Keputusan Model', k.nama_lengkap, k.skenario, k.rekomendasi_utama, 'DM:' + k.skor_dm + '% TAM:' + k.skor_tam + '% EUCS:' + k.skor_eucs + '%', k.created_at || '']; })
    );
    var csv = '\uFEFF' + rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'rekap-simpus-hub-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast('Berkas CSV rekap kelas berhasil diunduh.');
  }

  function openVerifyDialog() {
    openModal('Verifikasi Keaslian Dokumen',
      '<form id="verifForm" style="display:flex;flex-direction:column;gap:12px">' +
        '<p style="font-size:13px;color:var(--text-body)">Masukkan kode verifikasi 20 karakter yang tertera pada sertifikat atau laporan resmi SIMPUS Learning Hub.</p>' +
        '<div class="field"><label for="verifCodeInp">Kode Verifikasi</label><input id="verifCodeInp" class="input" required placeholder="Contoh: DEMO2026SIMPUSVERIF1" /></div>' +
        '<button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-start">Periksa Keaslian</button>' +
        '<div id="verifOut"></div>' +
      '</form>',
      function () {
        el('verifForm').onsubmit = function (e) {
          e.preventDefault();
          var kode = el('verifCodeInp').value.trim();
          var out = el('verifOut');
          out.innerHTML = '<div class="skeleton" style="height:54px"></div>';
          API.panggil('doc.verify', { kode: kode }).then(function (r) {
            if (r && r.valid) {
              out.innerHTML = '<div class="alert alert-ok"><strong>Dokumen Sah dan Terverifikasi.</strong><div style="margin-top:4px;font-size:12.5px">Nomor: ' + esc(r.nomor) + ' | Terbit: ' + esc(r.terbit) + '<br>Hash SHA-256: <code>' + esc(r.hashPdf) + '</code></div></div>';
            } else {
              out.innerHTML = '<div class="alert alert-bad"><strong>Tidak Terverifikasi.</strong> ' + esc((r && r.message) || 'Kode dokumen tidak ditemukan.') + '</div>';
            }
          }).catch(function (err) {
            out.innerHTML = '<div class="alert alert-bad">' + esc(err.message) + '</div>';
          });
        };
      }
    );
  }

  function openChangePassDialog() {
    openModal('Ubah Kata Sandi Akun',
      '<form id="chgPassForm" style="display:flex;flex-direction:column;gap:12px">' +
        '<div class="field"><label for="cpOld">Kata Sandi Lama</label><input id="cpOld" class="input" type="password" required /></div>' +
        '<div class="field"><label for="cpNew">Kata Sandi Baru (minimal 8 karakter)</label><input id="cpNew" class="input" type="password" required minlength="8" /></div>' +
        '<button type="submit" class="btn btn-primary btn-sm" style="align-self:flex-start">Simpan Sandi Baru</button>' +
      '</form>',
      function () {
        el('chgPassForm').onsubmit = function (e) {
          e.preventDefault();
          T('auth.gantiSandi', { sandi_lama: el('cpOld').value, sandi_baru: el('cpNew').value }).then(function (r) {
            closeModal();
            toast((r && r.pesan) || 'Kata sandi diperbarui.');
          }).catch(function (err) { toast(err.message, 'bad'); });
        };
      }
    );
  }

  function showLoginGate() {
    el('appShellWrap').classList.add('hidden');
    el('loginView').classList.remove('hidden');
    if (el('loginAlert')) el('loginAlert').classList.add('hidden');
    setTimeout(function () { var u = el('loginUser'); if (u) u.focus(); }, 30);
  }

  function hideLoginGate() {
    el('loginView').classList.add('hidden');
    el('appShellWrap').classList.remove('hidden');
    if (!State.dash) bootPublicFrontoffice();
  }

  function forceRefreshData() {
    if (!isLoggedIn()) {
      Promise.all([Q('public.boot', {}, { paksa: true }), Q('public.data', {}, { paksa: true })]).then(function (arr) {
        State.boot = arr[0];
        State.dash = arr[1];
        syncBrandTheme((arr[0] && arr[0].tema) || (arr[1] && arr[1].tema));
        renderSidebar();
        renderRightPanel();
        renderCurrentPage({ preserveScroll: true });
        toast('Data frontoffice diperbarui (' + (API.lastMs || 0) + ' ms).', 'info');
      }).catch(function (err) { toast(err.message, 'bad'); });
      return;
    }
    Promise.all([Q('auth.boot', {}, { paksa: true }), Q('dash.data', {}, { paksa: true })]).then(function (arr) {
      State.boot = arr[0];
      Sesi.simpanBoot(arr[0]);
      State.dash = arr[1];
      syncBrandTheme((arr[0] && arr[0].tema) || (arr[1] && arr[1].tema));
      renderSidebar();
      renderRightPanel();
      renderCurrentPage({ preserveScroll: true });
      toast('Data diperbarui (' + (API.lastMs || 0) + ' ms).', 'info');
    }).catch(function (err) { toast(err.message, 'bad'); });
  }

  function enterShell(bootData, dashData) {
    State.boot = bootData;
    if (isLoggedIn()) Sesi.simpanBoot(bootData);
    State.dash = dashData;
    syncBrandTheme((bootData && bootData.tema) || (dashData && dashData.tema));
    el('loginView').classList.add('hidden');
    el('appShellWrap').classList.remove('hidden');
    el('demoModeBadge').classList.toggle('hidden', !API.isDemo());
    renderSidebar();
    renderRightPanel();
    navigateTo('dashboard');
    if (Sesi.me && Sesi.me.role === 'admin') {
      Data.prefetch([['doc.list', {}], ['sistem.getPengaturan', {}]]);
    }
  }

  function bootPublicFrontoffice(forceFresh) {
    if (!forceFresh) Data.pulihkanSesi();
    var cachedBoot = forceFresh ? null : Data.c[Data.kunci('public.boot', {})];
    var cachedDash = forceFresh ? null : Data.c[Data.kunci('public.data', {})];
    el('loginView').classList.add('hidden');
    el('appShellWrap').classList.remove('hidden');
    el('demoModeBadge').classList.toggle('hidden', !API.isDemo());

    if (cachedBoot && cachedBoot.d && cachedDash && cachedDash.d) {
      enterShell(cachedBoot.d, cachedDash.d);
    } else {
      syncAuthControls();
      renderRightPanel();
      el('pageSlot').innerHTML = '<div class="card"><div class="skeleton" style="height:120px;margin-bottom:14px"></div><div class="skeleton" style="height:200px"></div></div>';
    }

    var qOpts = forceFresh ? { paksa: true } : {};
    // 2 aksi baca dipanggil serentak -> otomatis digabung batcher menjadi 1 HTTP request!
    Promise.all([Q('public.boot', {}, qOpts), Q('public.data', {}, qOpts)]).then(function (arr) {
      var prevHash = Net.hashData(State.boot) + '|' + Net.hashData(State.dash);
      State.boot = arr[0];
      State.dash = arr[1];
      syncBrandTheme((arr[0] && arr[0].tema) || (arr[1] && arr[1].tema));
      if (forceFresh || prevHash !== (Net.hashData(arr[0]) + '|' + Net.hashData(arr[1]))) {
        renderSidebar();
        renderRightPanel();
        if (State.page === 'admin') State.page = 'dashboard';
        renderCurrentPage({ preserveScroll: true });
      }
    }).catch(function (err) {
      if (!State.dash) {
        el('pageSlot').innerHTML = '<div class="card"><div class="alert alert-bad">' + esc(err.message) + '</div></div>';
      }
    });
  }

  function doLogin(username, password) {
    var alertBox = el('loginAlert');
    var btn = el('loginSubmitBtn');
    alertBox.classList.add('hidden');
    el('errLoginUser').classList.add('hidden');
    el('errLoginPass').classList.add('hidden');

    if (!username) { el('errLoginUser').textContent = 'Username wajib diisi.'; el('errLoginUser').classList.remove('hidden'); return; }
    if (!password) { el('errLoginPass').textContent = 'Kata sandi wajib diisi.'; el('errLoginPass').classList.remove('hidden'); return; }

    btn.disabled = true;
    btn.textContent = 'Memverifikasi akun...';
    Data.hapusSemua();

    // Pola gas-scale-turbo2: login + auth.boot + dash.data selesai dalam 1 panggilan jaringan.
    T('auth.login', { username: username, password: password }, {
      lengkap: true,
      sesudah: [['auth.boot', {}], ['dash.data', {}]]
    }).then(function (res) {
      btn.disabled = false;
      btn.textContent = 'Masuk ke Dashboard';
      Sesi.simpan(res.data.token, res.data.user);
      var bootRes = res.sesudah && res.sesudah[0];
      var dashRes = res.sesudah && res.sesudah[1];
      if (bootRes && bootRes.ok && dashRes && dashRes.ok) {
        enterShell(bootRes.data, dashRes.data);
        toast('Selamat datang, ' + Sesi.me.nama_lengkap + '.');
        return;
      }
      Promise.all([Q('auth.boot', {}), Q('dash.data', {})]).then(function (arr) {
        enterShell(arr[0], arr[1]);
      });
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = 'Masuk ke Dashboard';
      alertBox.textContent = err.message || 'Login gagal.';
      alertBox.classList.remove('hidden');
    });
  }

  window.onSimpusSessionExpired = function (msg) {
    State.boot = null;
    State.dash = null;
    showLoginGate();
    toast(msg, 'bad');
  };

  window.onSimpusSilentUpdate = function (action, freshData) {
    if ((action === 'dash.data' || action === 'public.data') && freshData) {
      State.dash = freshData;
      syncBrandTheme(freshData.tema);
      renderRightPanel();
      renderCurrentPage({ preserveScroll: true });
    }
    if ((action === 'auth.boot' || action === 'public.boot') && freshData) {
      State.boot = freshData;
      syncBrandTheme(freshData.tema);
      renderSidebar();
    }
  };

  function mountStaticIcons() {
    el('togglePassBtn').innerHTML = Ikon('eye', 18);
    el('closeDrawerBtn').innerHTML = Ikon('close', 18);
    el('logoutBtn').innerHTML = Ikon('key', 17) + '<span>Masuk Akun</span>';
    el('icoMenuWrap').innerHTML = Ikon('menu', 18);
    el('icoSearchWrap').innerHTML = Ikon('search', 17);
    el('refreshBtn').innerHTML = Ikon('refresh', 15) + '<span>Segarkan</span>';
    el('quickLabBtn').innerHTML = Ikon('flask', 15) + '<span>Lab Praktik</span>';
    el('openPassModalBtn').innerHTML = Ikon('key', 16);
    el('icoMiniLab1').innerHTML = Ikon('cpu', 17);
    el('icoMiniLab2').innerHTML = Ikon('chart', 17);
    el('icoMiniLab3').innerHTML = Ikon('compass', 17);
  }

  function initEvents() {
    el('loginThemeBtn').onclick = toggleTheme;
    el('themeToggleBtn').onclick = toggleTheme;
    el('openVerifyBtn').onclick = openVerifyDialog;
    el('openPassModalBtn').onclick = openChangePassDialog;
    el('modalCloseBtn').onclick = closeModal;
    el('modalRoot').onclick = function (e) { if (e.target === el('modalRoot')) closeModal(); };
    el('openDrawerBtn').onclick = function () { toggleDrawer(true); };
    el('closeDrawerBtn').onclick = function () { toggleDrawer(false); };
    el('drawerBackdrop').onclick = function () { toggleDrawer(false); };
    el('refreshBtn').onclick = forceRefreshData;
    el('rightSeeRefsBtn').onclick = function () { navigateTo('referensi'); };
    if (el('headerLoginBtn')) el('headerLoginBtn').onclick = showLoginGate;
    if (el('backFrontofficeBtn')) el('backFrontofficeBtn').onclick = hideLoginGate;

    el('quickLabBtn').onclick = function () {
      if (State.page === 'bab1') navigateTo('bab1', { scrollId: 'lab1' });
      else if (State.page === 'bab3') navigateTo('bab3', { scrollId: 'lab3' });
      else navigateTo('bab2', { scrollId: 'lab2' });
    };

    document.querySelectorAll('[data-goto-lab]').forEach(function (b) {
      b.onclick = function () {
        var parts = b.getAttribute('data-goto-lab').split(':');
        navigateTo(parts[0], { scrollId: parts[1] });
      };
    });

    el('togglePassBtn').onclick = function () {
      var p = el('loginPass');
      p.type = p.type === 'password' ? 'text' : 'password';
    };

    el('loginForm').onsubmit = function (e) {
      e.preventDefault();
      doLogin(el('loginUser').value.trim(), el('loginPass').value);
    };

    el('btnDemoAdmin').onclick = function () { doLogin('dosen', 'demo-lokal'); };
    el('btnDemoPeserta').onclick = function () { doLogin('mahasiswa', 'demo-lokal'); };

    el('logoutBtn').onclick = function () {
      if (!isLoggedIn()) { showLoginGate(); return; }
      API.panggil('auth.logout', {}, { diam: true }).catch(function () {});
      Sesi.hapus();
      State.boot = null;
      State.dash = null;
      State.docState = null;
      State.sysConfig = null;
      State.draftTheme = null;
      State.page = 'dashboard';
      el('loginPass').value = '';
      toast('Anda telah keluar dan kembali ke Frontoffice publik.', 'info');
      bootPublicFrontoffice(true);
    };

    el('globalSearch').oninput = function (e) { runGlobalSearch(e.target.value); };
    el('closeSearchBtn').onclick = function () { el('globalSearch').value = ''; el('searchBanner').classList.add('hidden'); };

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        closeModal();
        toggleDrawer(false);
      }
    });
  }

  function bootApp() {
    initTheme();
    mountStaticIcons();
    initEvents();
    API.hangatkan('app');

    if (API.isDemo()) el('demoLoginStrip').classList.remove('hidden');

    // F5 tanpa menunggu: pulihkan sesi jika sudah login, atau langsung buka Frontoffice publik tanpa login.
    if (Sesi.muat() && Sesi.boot) {
      Data.pulihkanSesi();
      var cachedDash = Data.c[Data.kunci('dash.data', {})];
      enterShell(Sesi.boot, cachedDash ? cachedDash.d : null);
      Promise.all([
        API.panggil('auth.boot', {}, { diam: true }),
        Q('dash.data', {})
      ]).then(function (arr) {
        if (Net.hashData(arr[0]) !== Net.hashData(Sesi.boot)) {
          State.boot = arr[0];
          Sesi.simpanBoot(arr[0]);
          renderSidebar();
        }
        State.dash = arr[1];
        syncBrandTheme((arr[0] && arr[0].tema) || (arr[1] && arr[1].tema));
        renderRightPanel();
        renderCurrentPage({ preserveScroll: true });
      }).catch(function () {});
    } else {
      bootPublicFrontoffice();
    }
  }

  document.addEventListener('DOMContentLoaded', bootApp);
})();
