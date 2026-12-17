// Pengurai CSV, TSV tempel Excel, dan berkas Excel (.xlsx) murni di browser tanpa CDN eksternal.
window.SimpusImporter = (function () {
  function splitDelimited(text) {
    var clean = String(text || '').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
    if (!clean) return [];
    var firstLine = clean.split('\n')[0];
    var sep = '\t';
    if (firstLine.indexOf('\t') === -1) {
      sep = (firstLine.split(';').length > firstLine.split(',').length) ? ';' : ',';
    }
    var rows = [];
    var row = [];
    var cell = '';
    var inQuote = false;
    for (var i = 0; i < clean.length; i++) {
      var ch = clean[i];
      if (inQuote) {
        if (ch === '"' && clean[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuote = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuote = true;
        else if (ch === sep) { row.push(cell.trim()); cell = ''; }
        else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
    }
    row.push(cell.trim());
    if (row.some(function (c) { return c !== ''; })) rows.push(row);
    return rows;
  }

  function mapRows(matrix) {
    if (!matrix || matrix.length < 2) return [];
    var headers = matrix[0].map(function (h) {
      return String(h || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_');
    });

    function pick(obj, keys) {
      for (var i = 0; i < keys.length; i++) {
        if (obj[keys[i]] !== undefined && obj[keys[i]] !== '') return obj[keys[i]];
      }
      return '';
    }

    return matrix.slice(1)
      .filter(function (r) { return r.some(function (c) { return String(c || '').trim() !== ''; }); })
      .map(function (r) {
        var o = {};
        headers.forEach(function (h, i) { if (h) o[h] = String(r[i] || '').trim(); });
        var uname = pick(o, ['username', 'nim', 'id_mahasiswa', 'npm', 'email', 'akun', 'user']);
        var nama = pick(o, ['nama_lengkap', 'nama', 'nama_mahasiswa', 'mahasiswa', 'full_name', 'name']);
        var pass = pick(o, ['password', 'sandi', 'kata_sandi', 'pass', 'pin']);
        var inst = pick(o, ['instansi_prodi', 'prodi', 'instansi', 'kelas', 'jurusan', 'fakultas']);
        var role = pick(o, ['role', 'peran', 'hak_akses']) || 'peserta';
        return {
          username: uname,
          nama_lengkap: nama,
          password: pass,
          instansi_prodi: inst,
          role: role.toLowerCase() === 'admin' ? 'admin' : 'peserta',
          valid: uname.length >= 3 && nama.length > 0
        };
      });
  }

  // Dekompresi ZIP + pembaca XML minimalis untuk file Excel .xlsx (OOXML).
  function readUint16(dv, o) { return dv.getUint16(o, true); }
  function readUint32(dv, o) { return dv.getUint32(o, true); }

  function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      return Promise.reject(new Error('Browser ini tidak mendukung baca .xlsx langsung. Simpan Excel sebagai CSV lalu unggah kembali.'));
    }
    var ds = new DecompressionStream('deflate-raw');
    var writer = ds.writable.getWriter();
    writer.write(bytes);
    writer.close();
    return new Response(ds.readable).text();
  }

  function unzipEntries(buf) {
    var dv = new DataView(buf);
    var u8 = new Uint8Array(buf);
    var dec = new TextDecoder('utf-8');
    // Cari End of Central Directory (signature 0x06054b50).
    var eocd = -1;
    for (var i = u8.length - 22; i >= Math.max(0, u8.length - 65558); i--) {
      if (readUint32(dv, i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd === -1) return Promise.reject(new Error('Berkas .xlsx tidak valid atau rusak.'));

    var cdOffset = readUint32(dv, eocd + 16);
    var cdCount = readUint16(dv, eocd + 10);
    var pos = cdOffset;
    var entries = {};
    var tasks = [];

    for (var n = 0; n < cdCount; n++) {
      if (readUint32(dv, pos) !== 0x02014b50) break;
      var method = readUint16(dv, pos + 10);
      var compSize = readUint32(dv, pos + 20);
      var nameLen = readUint16(dv, pos + 28);
      var extraLen = readUint16(dv, pos + 30);
      var cmtLen = readUint16(dv, pos + 32);
      var localOff = readUint32(dv, pos + 42);
      var name = dec.decode(u8.subarray(pos + 46, pos + 46 + nameLen));
      pos += 46 + nameLen + extraLen + cmtLen;

      if (name === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet1\.xml$/i.test(name)) {
        var lNameLen = readUint16(dv, localOff + 26);
        var lExtraLen = readUint16(dv, localOff + 28);
        var dataStart = localOff + 30 + lNameLen + lExtraLen;
        var raw = u8.subarray(dataStart, dataStart + compSize);
        (function (entryName, compMethod, slice) {
          if (compMethod === 0) {
            entries[entryName] = dec.decode(slice);
          } else if (compMethod === 8) {
            tasks.push(inflateRaw(slice).then(function (txt) { entries[entryName] = txt; }));
          }
        })(name, method, raw);
      }
    }
    return Promise.all(tasks).then(function () { return entries; });
  }

  function colIndex(ref) {
    var letters = String(ref || '').replace(/[0-9]+/g, '').toUpperCase();
    var idx = 0;
    for (var i = 0; i < letters.length; i++) idx = idx * 26 + (letters.charCodeAt(i) - 64);
    return Math.max(0, idx - 1);
  }

  function parseXlsxBuffer(buf) {
    return unzipEntries(buf).then(function (entries) {
      var sheetKey = Object.keys(entries).find(function (k) { return /sheet1\.xml$/i.test(k); });
      if (!sheetKey) throw new Error('Worksheet pertama (sheet1.xml) tidak ditemukan di berkas .xlsx.');
      var parser = new DOMParser();

      var shared = [];
      if (entries['xl/sharedStrings.xml']) {
        var sDoc = parser.parseFromString(entries['xl/sharedStrings.xml'], 'application/xml');
        Array.prototype.slice.call(sDoc.getElementsByTagName('si')).forEach(function (si) {
          var ts = si.getElementsByTagName('t');
          var txt = '';
          for (var j = 0; j < ts.length; j++) txt += ts[j].textContent || '';
          shared.push(txt);
        });
      }

      var wDoc = parser.parseFromString(entries[sheetKey], 'application/xml');
      var matrix = [];
      Array.prototype.slice.call(wDoc.getElementsByTagName('row')).forEach(function (rowEl) {
        var arr = [];
        Array.prototype.slice.call(rowEl.getElementsByTagName('c')).forEach(function (cEl) {
          var idx = colIndex(cEl.getAttribute('r'));
          var t = cEl.getAttribute('t');
          var val = '';
          if (t === 's') {
            var vEl = cEl.getElementsByTagName('v')[0];
            val = vEl ? (shared[Number(vEl.textContent)] || '') : '';
          } else if (t === 'inlineStr') {
            var tEl = cEl.getElementsByTagName('t')[0];
            val = tEl ? tEl.textContent : '';
          } else {
            var vNode = cEl.getElementsByTagName('v')[0];
            val = vNode ? vNode.textContent : '';
          }
          arr[idx] = String(val || '').trim();
        });
        if (arr.some(function (x) { return x; })) matrix.push(arr);
      });
      return mapRows(matrix);
    });
  }

  function parseFile(file) {
    if (!file) return Promise.reject(new Error('Pilih berkas CSV atau Excel terlebih dahulu.'));
    var lower = String(file.name || '').toLowerCase();
    if (lower.endsWith('.xlsx')) {
      return file.arrayBuffer().then(parseXlsxBuffer);
    }
    return file.text().then(function (txt) { return mapRows(splitDelimited(txt)); });
  }

  function parseText(text) {
    return mapRows(splitDelimited(text));
  }

  function downloadTemplate() {
    var csv = '\uFEFFusername,nama_lengkap,password,instansi_prodi,role\r\n' +
      '22010401001,Aulia Rahma,MhsSimpus01,Prodi IPII,peserta\r\n' +
      '22010401002,Rizky Pratama,,Prodi IPII,peserta\r\n';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'template-impor-mahasiswa-simpus.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return { parseFile: parseFile, parseText: parseText, downloadTemplate: downloadTemplate };
})();
