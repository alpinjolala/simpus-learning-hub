// Grafik SVG murni tanpa pustaka eksternal (memenuhi anggaran aset gas-scale-turbo2 dan kontras 3:1).
window.SimpusCharts = (function () {
  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function barKetuntasan(items) {
    if (!items || !items.length) {
      return '<div class="empty-inline">Belum ada data ketuntasan peserta untuk ditampilkan.</div>';
    }
    var labels = { BAB1: 'Bab 1: SIMPUS', BAB2: 'Bab 2: D&M 2003', BAB3: 'Bab 3: Komparasi', MATERI: 'Materi Dosen' };
    var warna = ['var(--primary)', '#C2410C', '#BE185D', '#047857'];
    return '<div class="chart-bars" role="img" aria-label="Grafik persentase ketuntasan belajar kelas per bab dan materi">' +
      items.map(function (it, idx) {
        var pct = Math.max(0, Math.min(100, Number(it.persen) || 0));
        return '<div class="chart-bar-row">' +
          '<div class="chart-bar-meta"><span>' + esc(labels[it.kode] || it.kode) + '</span><strong>' + pct + '% (' + (it.jumlah || 0) + ')</strong></div>' +
          '<div class="chart-bar-track"><div class="chart-bar-fill" style="width:' + pct + '%;background:' + warna[idx % warna.length] + '"></div></div>' +
          '</div>';
      }).join('') + '</div>';
  }

  function radarDM(dimensi) {
    if (!dimensi || !dimensi.length || dimensi.every(function (d) { return !d.skor; })) {
      return '<div class="empty-inline">Belum ada evaluasi DeLone dan McLean yang masuk dari kelas.</div>';
    }
    var cx = 130, cy = 112, R = 76;
    var n = dimensi.length;
    var sudut = function (i) { return (Math.PI * 2 * i / n) - Math.PI / 2; };
    var titik = function (i, r) {
      var a = sudut(i);
      return (cx + Math.cos(a) * r).toFixed(1) + ',' + (cy + Math.sin(a) * r).toFixed(1);
    };

    var rings = [0.25, 0.5, 0.75, 1].map(function (f) {
      var pts = dimensi.map(function (_, i) { return titik(i, R * f); }).join(' ');
      return '<polygon points="' + pts + '" fill="none" stroke="var(--border-strong)" stroke-width="0.9" stroke-dasharray="2 2"/>';
    }).join('');

    var axes = dimensi.map(function (d, i) {
      var a = sudut(i);
      var x2 = (cx + Math.cos(a) * R).toFixed(1);
      var y2 = (cy + Math.sin(a) * R).toFixed(1);
      var lx = (cx + Math.cos(a) * (R + 18)).toFixed(1);
      var ly = (cy + Math.sin(a) * (R + 14)).toFixed(1);
      return '<line x1="' + cx + '" y1="' + cy + '" x2="' + x2 + '" y2="' + y2 + '" stroke="var(--border-strong)" stroke-width="0.8"/>' +
        '<text x="' + lx + '" y="' + ly + '" text-anchor="middle" dominant-baseline="middle" font-size="10.5" font-weight="700" fill="var(--text-heading)">' + esc(d.kode) + '</text>';
    }).join('');

    var polyPts = dimensi.map(function (d, i) {
      return titik(i, (Math.max(0, Math.min(5, Number(d.skor) || 0)) / 5) * R);
    }).join(' ');

    var dots = dimensi.map(function (d, i) {
      var a = sudut(i);
      var rr = (Math.max(0, Math.min(5, Number(d.skor) || 0)) / 5) * R;
      return '<circle cx="' + (cx + Math.cos(a) * rr).toFixed(1) + '" cy="' + (cy + Math.sin(a) * rr).toFixed(1) + '" r="3.5" fill="var(--primary)" stroke="#FFFFFF" stroke-width="1.5"/>';
    }).join('');

    var legend = '<div class="chart-legend-grid">' + dimensi.map(function (d) {
      return '<div class="legend-chip"><span>' + esc(d.kode) + '</span><strong>' + Number(d.skor || 0).toFixed(2) + '</strong></div>';
    }).join('') + '</div>';

    return '<div class="radar-wrap">' +
      '<svg width="260" height="224" viewBox="0 0 260 224" role="img" aria-label="Grafik radar rata-rata 6 dimensi DeLone dan McLean kelas">' +
      rings + axes +
      '<polygon points="' + polyPts + '" fill="var(--primary-alpha)" stroke="var(--primary)" stroke-width="2.2"/>' +
      dots + '</svg>' + legend + '</div>';
  }

  function donutModel(list) {
    var total = (list || []).reduce(function (s, x) { return s + (Number(x.jumlah) || 0); }, 0);
    if (!total) {
      return '<div class="empty-inline">Belum ada keputusan pemilihan model evaluasi yang tersimpan.</div>';
    }
    var warna = ['var(--primary)', '#0E7490', '#BE185D', '#047857'];
    var r = 46, c = 2 * Math.PI * r, offset = 0;
    var segs = list.map(function (item, idx) {
      var val = Number(item.jumlah) || 0;
      var len = (val / total) * c;
      var s = '<circle cx="64" cy="64" r="' + r + '" fill="none" stroke="' + warna[idx % warna.length] + '" stroke-width="18" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) + '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 64 64)"/>';
      offset += len;
      return s;
    }).join('');

    var leg = list.map(function (item, idx) {
      var pct = Math.round(((Number(item.jumlah) || 0) / total) * 100);
      return '<div class="donut-leg-item"><span class="donut-dot" style="background:' + warna[idx % warna.length] + '"></span>' +
        '<span class="donut-name">' + esc(item.nama) + '</span><strong>' + item.jumlah + ' (' + pct + '%)</strong></div>';
    }).join('');

    return '<div class="donut-wrap">' +
      '<svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Grafik donat distribusi pilihan model evaluasi kelas">' +
      segs +
      '<text x="64" y="61" text-anchor="middle" font-size="18" font-weight="800" fill="var(--text-heading)">' + total + '</text>' +
      '<text x="64" y="76" text-anchor="middle" font-size="10" font-weight="600" fill="var(--text-muted)">keputusan</text>' +
      '</svg><div class="donut-legend">' + leg + '</div></div>';
  }

  return { barKetuntasan: barKetuntasan, radarDM: radarDM, donutModel: donutModel };
})();
