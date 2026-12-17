// Lapisan jaringan dan data gas-scale-turbo2: POST text/plain tanpa preflight, SWR 30s, dedupe, batcher, write-through, sessionStorage.
(function () {
  var CFG = window.APP_CONFIG || {};
  var BACA = {};
  'public.boot public.data auth.boot dash.data materi.list materi.getContent bab.list jadwal.list user.list doc.list doc.verify migrasi.pindai sistem.getPengaturan'
    .split(/\s+/).forEach(function (a) { BACA[a] = 1; });

  function debounce(fn, ms) {
    var t;
    return function () {
      var a = arguments, s = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(s, a); }, ms);
    };
  }

  function hashData(d) {
    var s = JSON.stringify(d || '');
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return h;
  }

  function jeda(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  function ApiError(code, message, fields) {
    this.code = code || 'SERVER';
    this.message = message || 'Terjadi kesalahan saat menghubungi server.';
    this.fields = fields || null;
  }
  ApiError.prototype = Object.create(Error.prototype);

  var Sesi = {
    uid: 'anon',
    token: '',
    me: null,
    boot: null,
    simpan: function (token, me) {
      this.token = token;
      this.me = me;
      this.uid = (me && me.username) || 'anon';
      try {
        sessionStorage.setItem('simpus_sesi', JSON.stringify({ token: token, me: me }));
      } catch (e) {}
    },
    simpanToken: function (token) {
      this.token = token;
      try {
        var cur = JSON.parse(sessionStorage.getItem('simpus_sesi') || '{}');
        cur.token = token;
        sessionStorage.setItem('simpus_sesi', JSON.stringify(cur));
      } catch (e) {}
    },
    simpanBoot: function (b) {
      this.boot = b;
      try { sessionStorage.setItem('simpus_boot_' + this.uid, JSON.stringify(b)); } catch (e) {}
    },
    muat: function () {
      try {
        var raw = sessionStorage.getItem('simpus_sesi');
        if (!raw) return false;
        var s = JSON.parse(raw);
        if (!s || !s.token || !s.me) return false;
        this.token = s.token;
        this.me = s.me;
        this.uid = s.me.username || 'anon';
        var bRaw = sessionStorage.getItem('simpus_boot_' + this.uid);
        this.boot = bRaw ? JSON.parse(bRaw) : null;
        return true;
      } catch (e) {
        return false;
      }
    },
    hapus: function () {
      var prevUid = this.uid;
      this.token = '';
      this.me = null;
      this.boot = null;
      this.uid = 'anon';
      try {
        sessionStorage.removeItem('simpus_sesi');
        sessionStorage.removeItem('simpus_boot_' + prevUid);
        sessionStorage.removeItem('simpus_swr_' + prevUid);
        sessionStorage.removeItem('simpus_swr_anon');
      } catch (e) {}
      Data.hapusSemua();
    },
    berakhir: function (pesan) {
      this.hapus();
      if (typeof window.onSimpusSessionExpired === 'function') {
        window.onSimpusSessionExpired(pesan || 'Sesi Anda telah berakhir. Silakan masuk ulang.');
      }
    }
  };

  function isDemoMode() {
    var url = String(CFG.GAS_API_URL || '');
    return !!CFG.USE_MOCK || !url || url.indexOf('TEMPEL_URL') > -1 || !/^https?:\/\//.test(url);
  }

  var API = {
    lastMs: 0,
    versiServer: '',
    isDemo: isDemoMode,
    panggil: function (action, payload, o) {
      o = o || {};
      var req = { action: action, token: Sesi.token, payload: Object.assign({}, payload || {}) };
      if (o.sesudah) req.payload._sesudah = o.sesudah;
      if (!o.diam && window.SimpusBar) window.SimpusBar.mulai();

      return this._kirim(req, o, 0).then(function (res) {
        if (!o.diam && window.SimpusBar) window.SimpusBar.selesai();
        if (res.tokenBaru) Sesi.simpanToken(res.tokenBaru);
        if (res.ms != null) API.lastMs = res.ms;
        if (res.v) API.versiServer = res.v;
        if (!res.ok) {
          var er = res.error || { code: 'SERVER', message: res.message };
          if (er.code === 'AUTH_REQUIRED' && action !== 'auth.login') Sesi.berakhir(er.message);
          throw new ApiError(er.code, er.message, er.fields);
        }
        if (!BACA[action] && action !== 'batch') {
          Data.setelahTulis(o.sesudah, res.sesudah);
        }
        return o.lengkap ? res : res.data;
      }, function (err) {
        if (!o.diam && window.SimpusBar) window.SimpusBar.selesai();
        throw err instanceof ApiError ? err : new ApiError('JARINGAN', (err && err.message) || 'Koneksi gagal.');
      });
    },
    _kirim: function (req, o, coba) {
      if (isDemoMode()) return window.DemoAdapter.panggil(req);
      var ctrl = window.AbortController ? new AbortController() : null;
      var batas = setTimeout(function () { if (ctrl) ctrl.abort(); }, o.batasMs || 45000);
      var bolehUlang = !!BACA[req.action] || req.action === 'batch';

      // Content-Type text/plain menjaga simple request tanpa CORS preflight OPTIONS.
      return fetch(CFG.GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(req),
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (r) {
        clearTimeout(batas);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      }).then(function (t) {
        try { return JSON.parse(t); }
        catch (e) { throw new Error('Respons server bukan JSON valid. Periksa URL /exec dan akses "Siapa saja".'); }
      }).then(function (res) {
        if (!res.ok && res.error && res.error.code === 'SERVER_BUSY' && coba < 2) {
          return jeda(700 * (coba + 1)).then(function () { return API._kirim(req, o, coba + 1); });
        }
        return res;
      }, function (err) {
        clearTimeout(batas);
        if (bolehUlang && coba < 2) {
          return jeda(600 * (coba + 1)).then(function () { return API._kirim(req, o, coba + 1); });
        }
        throw new ApiError('JARINGAN', err && err.name === 'AbortError'
          ? 'Server tidak merespons tepat waktu. Silakan coba lagi.'
          : 'Tidak dapat terhubung ke server Google Apps Script.');
      });
    },
    hangatkan: function (lingkup) {
      if (isDemoMode()) return;
      try {
        var k = 'simpus_warm_' + lingkup;
        var t = Number(sessionStorage.getItem(k) || '0');
        if (Date.now() - t < 240000) return;
        sessionStorage.setItem(k, String(Date.now()));
        fetch(CFG.GAS_API_URL + '?w=' + encodeURIComponent(lingkup), { mode: 'no-cors' }).catch(function () {});
      } catch (e) {}
    }
  };

  var Data = {
    c: {},
    inflight: {},
    epoch: 0,
    dipakai: {},
    antre: null,
    SEGAR: 30000,
    kunci: function (a, p) { return a + '|' + JSON.stringify(p || {}); },
    ambil: function (a, p, o) {
      o = o || {};
      var k = this.kunci(a, p);
      var e = this.c[k];
      var segar = o.ttl == null ? this.SEGAR : o.ttl;
      this.dipakai[k] = 1;
      if (e && !o.paksa && !e.tulis) {
        if (e.basi || (Date.now() - e.t > segar)) this._jaringan(a, p, k, true);
        return Promise.resolve(e.d);
      }
      var payload = o.paksa ? Object.assign({}, p || {}, { _fresh: true }) : (p || {});
      return this._jaringan(a, payload, k, false);
    },
    _jaringan: function (a, p, k, latar) {
      var self = this;
      var ep = this.epoch;
      if (this.inflight[k]) return this.inflight[k];
      var pr = this._antre(a, p, latar).then(function (d) {
        delete self.inflight[k];
        if (ep !== self.epoch && latar) return d;
        var lama = self.c[k];
        var h = hashData(d);
        self.c[k] = { d: d, t: Date.now(), h: h };
        self.simpanSesi();
        if (latar && lama && lama.h !== h && self.dipakai[k] && typeof window.onSimpusSilentUpdate === 'function') {
          window.onSimpusSilentUpdate(a, d);
        }
        return d;
      }, function (er) {
        delete self.inflight[k];
        if (latar) return null;
        throw er;
      });
      this.inflight[k] = pr;
      return pr;
    },
    _antre: function (a, p, diam) {
      var self = this;
      return new Promise(function (ok, gagal) {
        if (!self.antre) {
          self.antre = [];
          setTimeout(function () { self._kirimAntre(); }, 0);
        }
        self.antre.push({ a: a, p: p, ok: ok, gagal: gagal, diam: diam });
      });
    },
    _kirimAntre: function () {
      var q = this.antre;
      this.antre = null;
      while (q && q.length) {
        var paket = q.splice(0, 10);
        if (paket.length === 1) {
          var j = paket[0];
          API.panggil(j.a, j.p, { diam: j.diam }).then(j.ok, j.gagal);
          continue;
        }
        (function (pk) {
          API.panggil('batch', {
            calls: pk.map(function (item) { return { action: item.a, payload: item.p }; })
          }, { diam: pk.every(function (item) { return item.diam; }) }).then(function (hasil) {
            pk.forEach(function (item, idx) {
              var r = hasil[idx] || {};
              if (r.tokenBaru) Sesi.simpanToken(r.tokenBaru);
              if (r.ok) item.ok(r.data);
              else {
                if (r.error && r.error.code === 'AUTH_REQUIRED') Sesi.berakhir(r.error.message);
                item.gagal(new ApiError((r.error || {}).code, (r.error || {}).message));
              }
            });
          }, function (er) {
            pk.forEach(function (item) { item.gagal(er); });
          });
        })(paket);
      }
    },
    setelahTulis: function (minta, hasil) {
      this.epoch++;
      var self = this;
      Object.keys(this.c).forEach(function (k) { self.c[k].basi = true; self.c[k].tulis = true; });
      (hasil || []).forEach(function (r, i) {
        var q = minta && minta[i];
        if (r && r.ok && q) {
          self.c[self.kunci(q[0], q[1])] = { d: r.data, t: Date.now(), h: hashData(r.data) };
        }
      });
      this.simpanSesi();
    },
    hapusSemua: function () {
      this.c = {};
      this.inflight = {};
      this.epoch++;
    },
    prefetch: function (daftar, segera) {
      var self = this;
      var run = function () {
        (daftar || []).forEach(function (x) {
          var k = self.kunci(x[0], x[1]);
          if (!self.c[k] && !self.inflight[k]) self._jaringan(x[0], x[1] || {}, k, true);
        });
      };
      if (segera) run();
      else if (window.requestIdleCallback) requestIdleCallback(run, { timeout: 2200 });
      else setTimeout(run, 800);
    },
    simpanSesi: debounce(function () {
      try {
        var o = {};
        Object.keys(Data.c)
          .sort(function (a, b) { return Data.c[b].t - Data.c[a].t; })
          .slice(0, 20)
          .forEach(function (k) { o[k] = Data.c[k]; });
        sessionStorage.setItem('simpus_swr_' + Sesi.uid, JSON.stringify(o));
      } catch (e) {}
    }, 900),
    pulihkanSesi: function () {
      try {
        var o = JSON.parse(sessionStorage.getItem('simpus_swr_' + Sesi.uid) || '{}');
        Object.keys(o).forEach(function (k) { o[k].basi = true; Data.c[k] = o[k]; });
      } catch (e) {}
    }
  };

  window.SimpusNet = {
    Sesi: Sesi,
    API: API,
    Data: Data,
    Q: function (a, p, o) { return Data.ambil(a, p, o); },
    T: function (a, p, o) { return API.panggil(a, p, o); },
    hashData: hashData,
    debounce: debounce
  };
})();
