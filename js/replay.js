/* Backtest: replay del grafico candela per candela, con trade simulati */
(function () {
  'use strict';
  var CRYPTO = ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'LTCUSDT', 'DOTUSDT', 'TONUSDT', 'PAXGUSDT'];
  var TF = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  var HOSTS = ['https://api.binance.com', 'https://data-api.binance.vision'];
  var TZ = -new Date().getTimezoneOffset() * 60;   // il grafico mostra l'ora locale

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fmtR(n) { return (n > 0 ? '+' : '') + (Math.round(n * 100) / 100).toString().replace('.', ',') + 'R'; }
  function dec(p) { var a = Math.abs(p); return a >= 1000 ? 2 : a >= 10 ? 3 : a >= 1 ? 5 : 6; }
  function fmtP(p) { return p == null ? '' : (+p).toFixed(dec(p)); }

  async function fetchBinance(sym, tf, startMs, limit) {
    var last;
    for (var i = 0; i < HOSTS.length; i++) {
      try {
        var r = await fetch(HOSTS[i] + '/api/v3/klines?symbol=' + sym + '&interval=' + tf + '&startTime=' + Math.floor(startMs) + '&limit=' + (limit || 1000));
        if (!r.ok) throw new Error('HTTP ' + r.status);
        var j = await r.json();
        return j.map(function (k) { return { time: Math.floor(k[0] / 1000), open: +k[1], high: +k[2], low: +k[3], close: +k[4] }; });
      } catch (e) { last = e; }
    }
    throw new Error('Impossibile scaricare le candele (' + (last && last.message) + ')');
  }

  /* CSV da TradingView, MT4/MT5 o simili */
  function parseCSV(txt) {
    var lines = txt.replace(/\r/g, '').split('\n').filter(function (l) { return l.trim(); });
    if (lines.length < 3) throw new Error('Il file è vuoto o troppo corto.');
    var d = (lines[0].match(/\t/g) || []).length ? '\t' : (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ';' : ',';
    var head = lines[0].split(d).map(function (h) { return h.trim().replace(/[<>"]/g, '').toLowerCase(); });
    var has = isNaN(parseFloat(head[head.length - 1])) || /time|date|open/.test(head.join(' '));
    var ix = function (re, fb) { for (var i = 0; i < head.length; i++) if (re.test(head[i])) return i; return fb; };
    var iD = has ? ix(/^date|^data|^day/, -1) : -1, iT = has ? ix(/^time|^ora|timestamp/, 0) : 0;
    var iO = has ? ix(/^open|^apertura/, 1) : 1, iH = has ? ix(/^high|^massimo/, 2) : 2, iL = has ? ix(/^low|^minimo/, 3) : 3, iC = has ? ix(/^close|^chiusura/, 4) : 4;
    if (iD > -1 && iT === iD) iT = -1;
    if (has && iD > -1 && iT > -1 && iO <= Math.max(iD, iT) && !/^open/.test(head[iO])) { iO = Math.max(iD, iT) + 1; iH = iO + 1; iL = iO + 2; iC = iO + 3; }
    function toTime(ds, ts) {
      var s = (ds ? ds + ' ' : '') + (ts || '');
      s = s.trim();
      if (/^\d{9,13}(\.\d+)?$/.test(s)) { var n = +s; return Math.floor(n > 1e11 ? n / 1000 : n); }
      var m = s.match(/^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})[ T]*(\d{1,2})?:?(\d{2})?:?(\d{2})?/);
      if (!m) { m = s.match(/^(\d{1,2})[.\-\/](\d{1,2})[.\-\/](\d{4})[ T]*(\d{1,2})?:?(\d{2})?:?(\d{2})?/); if (m) m = [m[0], m[3], m[2], m[1], m[4], m[5], m[6]]; }
      if (!m) { var p = Date.parse(s); return isNaN(p) ? null : Math.floor(p / 1000); }
      return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)) / 1000);
    }
    var out = [], start = has ? 1 : 0;
    for (var i = start; i < lines.length; i++) {
      var c = lines[i].split(d);
      var t = iD > -1 ? toTime(c[iD], iT > -1 ? c[iT] : '') : toTime('', c[iT]);
      var o = parseFloat(String(c[iO]).replace(',', '.')), h = parseFloat(String(c[iH]).replace(',', '.')), l = parseFloat(String(c[iL]).replace(',', '.')), cl = parseFloat(String(c[iC]).replace(',', '.'));
      if (t == null || !isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(cl)) continue;
      out.push({ time: t, open: o, high: h, low: l, close: cl });
    }
    if (out.length < 20) throw new Error('Non ho trovato abbastanza candele nel file. Servono le colonne data/ora, open, high, low, close.');
    out.sort(function (a, b) { return a.time - b.time; });
    var u = [out[0]]; for (i = 1; i < out.length; i++) if (out[i].time > u[u.length - 1].time) u.push(out[i]);
    return u;
  }

  function init(root, opt) {
    opt = opt || {};
    root.innerHTML =
      '<div class="rp-set">' +
        '<div class="seg rp-src"><input type="radio" name="rpsrc" id="rps1" value="bn" checked><label for="rps1">Crypto</label><input type="radio" name="rpsrc" id="rps2" value="csv"><label for="rps2">Importa CSV</label></div>' +
        '<select class="in" id="rpSym">' + CRYPTO.map(function (s) { return '<option value="' + s + '">' + s.replace('USDT', '/USDT') + '</option>'; }).join('') + '</select>' +
        '<label class="drop rp-file" id="rpFileL" hidden><input type="file" id="rpFile" accept=".csv,.txt,text/csv" hidden><b>Scegli file CSV</b> <span id="rpFileN">(TradingView, MT4, MT5)</span></label>' +
        '<select class="in" id="rpTf">' + Object.keys(TF).map(function (t) { return '<option' + (t === '15m' ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
        '<input class="in" type="datetime-local" id="rpStart" aria-label="Data di inizio">' +
        '<button class="btn btn-g" id="rpLoad">Avvia replay</button>' +
      '</div>' +
      '<div class="rp-msg" id="rpMsg"></div>' +
      '<div class="rp-main">' +
        '<div class="rp-chartw"><div class="rp-head"><b id="rpTitle">Scegli uno strumento e premi “Avvia replay”</b><span id="rpPx"></span></div><div class="rp-chart" id="rpChart"></div>' +
          '<div class="rp-ctrl">' +
            '<button class="btn btn-o btn-s" id="rpBack" title="Candela precedente">◀ 1</button>' +
            '<button class="btn btn-g btn-s" id="rpPlay">▶ Play</button>' +
            '<button class="btn btn-o btn-s" id="rpNext" title="Candela successiva (tasto →)">1 ▶</button>' +
            '<select class="in" id="rpSpeed" aria-label="Velocità"><option value="1">1 candela/s</option><option value="2" selected>2 candele/s</option><option value="5">5 candele/s</option><option value="10">10 candele/s</option><option value="25">25 candele/s</option></select>' +
            '<span class="rp-hint">Tasti: spazio play/pausa, → avanti</span>' +
          '</div>' +
        '</div>' +
        '<div class="rp-side">' +
          '<div class="rp-box">' +
            '<div class="sec">Apri un trade</div>' +
            '<div class="rp-dir"><button class="btn rp-long" id="rpLong">Long</button><button class="btn rp-short" id="rpShort">Short</button></div>' +
            '<label class="f"><span>Stop loss</span><input class="in" id="rpSL" inputmode="decimal" placeholder="auto: ultimo swing"></label>' +
            '<label class="f"><span>Rischio/rendimento</span><select class="in" id="rpRR"><option>1</option><option>2</option><option selected>3</option><option>4</option><option>5</option><option>6</option><option>8</option><option>10</option></select></label>' +
            '<label class="f"><span>Modello</span><select class="in" id="rpModel"></select></label>' +
            '<div id="rpOpen"></div>' +
          '</div>' +
          '<div class="rp-box"><div class="sec">Sessione di backtest</div>' +
            '<div class="rp-stats"><div><small>Trade</small><b id="rpN">0</b></div><div><small>Win rate</small><b id="rpW">–</b></div><div><small>R totali</small><b id="rpR">0R</b></div></div>' +
            '<label class="rp-auto"><input type="checkbox" id="rpAuto" checked> Salva ogni trade nel journal come backtest</label>' +
            '<div class="rp-list" id="rpList"></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    var $ = function (s) { return root.querySelector(s); };
    (opt.models || []).forEach(function (m) { var o = document.createElement('option'); o.textContent = m; $('#rpModel').appendChild(o); });
    var d0 = new Date(Date.now() - 30 * 864e5); d0.setMinutes(0, 0, 0);
    $('#rpStart').value = new Date(d0 - d0.getTimezoneOffset() * 6e4).toISOString().slice(0, 16);

    var chart = null, series = null, ALL = [], pos = 0, timer = null, sym = '', tf = '15m', csvData = null, more = true, loadingMore = false;
    var trade = null, lines = [], markers = [], done = [];

    root.querySelectorAll('input[name=rpsrc]').forEach(function (r) {
      r.addEventListener('change', function () { var csv = r.value === 'csv' && r.checked; $('#rpSym').hidden = csv; $('#rpFileL').hidden = !csv; });
    });
    $('#rpFile').addEventListener('change', function (e) {
      var f = e.target.files[0]; if (!f) return; $('#rpFileN').textContent = f.name;
      var fr = new FileReader(); fr.onload = function () { try { csvData = parseCSV(fr.result); msg(csvData.length + ' candele trovate nel file.', 'ok'); } catch (err) { csvData = null; msg(err.message, 'err'); } }; fr.readAsText(f);
    });
    function msg(t, k) { var m = $('#rpMsg'); m.textContent = t || ''; m.className = 'rp-msg ' + (k || ''); }

    function makeChart() {
      if (chart) { chart.remove(); }
      var box = $('#rpChart');
      chart = LightweightCharts.createChart(box, {
        width: box.clientWidth, height: box.clientHeight,
        layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#cdbdf0', fontFamily: 'Inter, system-ui, sans-serif' },
        grid: { vertLines: { color: 'rgba(196,160,255,.07)' }, horzLines: { color: 'rgba(196,160,255,.07)' } },
        rightPriceScale: { borderColor: 'rgba(196,160,255,.2)' },
        timeScale: { borderColor: 'rgba(196,160,255,.2)', timeVisible: true, secondsVisible: false, rightOffset: 12 },
        crosshair: { mode: 0 }
      });
      series = chart.addCandlestickSeries({ upColor: '#3ddc97', downColor: '#ff3b4a', borderVisible: false, wickUpColor: '#3ddc97', wickDownColor: '#ff3b4a' });
      new ResizeObserver(function () { if (chart) chart.applyOptions({ width: box.clientWidth, height: box.clientHeight }); }).observe(box);
    }
    var shift = function (b) { return { time: b.time + TZ, open: b.open, high: b.high, low: b.low, close: b.close }; };

    $('#rpLoad').addEventListener('click', async function () {
      stop(); msg('');
      var src = root.querySelector('input[name=rpsrc]:checked').value;
      tf = $('#rpTf').value;
      var startS = Math.floor(new Date($('#rpStart').value).getTime() / 1000);
      if (!isFinite(startS)) { msg('Scegli una data di inizio.', 'err'); return; }
      $('#rpLoad').disabled = true;
      try {
        if (src === 'bn') {
          sym = $('#rpSym').value;
          var back = await fetchBinance(sym, tf, (startS - TF[tf] * 300) * 1000, 300);
          var fwd = await fetchBinance(sym, tf, startS * 1000, 1000);
          ALL = back.filter(function (b) { return b.time < startS; }).concat(fwd);
          pos = ALL.filter(function (b) { return b.time < startS; }).length; more = fwd.length === 1000;
        } else {
          if (!csvData) throw new Error('Scegli prima un file CSV.');
          sym = ($('#rpFileN').textContent || 'CSV').replace(/\.(csv|txt)$/i, '');
          ALL = csvData; more = false;
          pos = ALL.findIndex(function (b) { return b.time >= startS; });
          if (pos < 0) throw new Error('La data scelta è dopo la fine del file.');
          if (pos < 30) pos = Math.min(ALL.length - 1, 100);
        }
        if (ALL.length < 10 || pos >= ALL.length) throw new Error('Nessuna candela per questa data.');
        if (pos < 1) pos = 1;
        makeChart(); resetTrade(true);
        var pd = dec(ALL[pos - 1].close); series.applyOptions({ priceFormat: { type: 'price', precision: pd, minMove: Math.pow(10, -pd) } });
        series.setData(ALL.slice(0, pos).map(shift));
        chart.timeScale().scrollToRealTime();
        $('#rpTitle').textContent = sym + ' · ' + tf + ' · replay';
        price(); msg('Replay pronto: premi Play oppure avanza una candela alla volta.', 'ok');
      } catch (e) { msg(e.message, 'err'); }
      finally { $('#rpLoad').disabled = false; }
    });

    function price() { var b = ALL[pos - 1]; if (!b) return; var d = new Date(b.time * 1000); $('#rpPx').textContent = d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · ' + fmtP(b.close); }

    async function step() {
      if (!series) return false;
      if (pos >= ALL.length) {
        if (more && !loadingMore) { loadingMore = true; try { var nx = await fetchBinance(sym, tf, (ALL[ALL.length - 1].time + TF[tf]) * 1000, 1000); ALL = ALL.concat(nx); more = nx.length === 1000; } catch (e) { msg(e.message, 'err'); more = false; } loadingMore = false; }
        if (pos >= ALL.length) { stop(); msg('Fine dei dati disponibili.', ''); return false; }
      }
      var b = ALL[pos++]; series.update(shift(b)); check(b); price(); return true;
    }
    function back() {
      if (!series || pos <= 2 || trade) { if (trade) msg('Chiudi il trade aperto prima di tornare indietro.', 'err'); return; }
      pos--; series.setData(ALL.slice(0, pos).map(shift)); price();
    }
    function play() {
      if (!series) return; if (timer) { stop(); return; }
      $('#rpPlay').textContent = '⏸ Pausa'; tick();
    }
    function tick() { timer = setTimeout(async function () { if (!timer) return; var ok = await step(); if (ok && timer) tick(); }, 1000 / +$('#rpSpeed').value); }
    function stop() { clearTimeout(timer); timer = null; var p = $('#rpPlay'); if (p) p.textContent = '▶ Play'; }
    $('#rpPlay').addEventListener('click', play);
    $('#rpNext').addEventListener('click', function () { stop(); step(); });
    $('#rpBack').addEventListener('click', function () { stop(); back(); });
    document.addEventListener('keydown', function (e) {
      if (root.offsetParent === null || /input|select|textarea/i.test(e.target.tagName)) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); stop(); step(); }
      else if (e.key === ' ') { e.preventDefault(); play(); }
    });

    /* ---- trade simulati ---- */
    function open(dir) {
      if (!series) { msg('Avvia prima il replay.', 'err'); return; }
      if (trade) { msg('Hai già un trade aperto.', 'err'); return; }
      var b = ALL[pos - 1], entry = b.close, sl = parseFloat(String($('#rpSL').value).replace(',', '.'));
      if (!isFinite(sl)) {
        var w = ALL.slice(Math.max(0, pos - 6), pos);
        sl = dir === 'long' ? Math.min.apply(0, w.map(function (x) { return x.low; })) : Math.max.apply(0, w.map(function (x) { return x.high; }));
        var pad = Math.abs(entry - sl) * 0.05; sl = dir === 'long' ? sl - pad : sl + pad;
      }
      if ((dir === 'long' && sl >= entry) || (dir === 'short' && sl <= entry)) { msg(dir === 'long' ? 'Per un long lo stop deve stare sotto il prezzo.' : 'Per uno short lo stop deve stare sopra il prezzo.', 'err'); return; }
      var rr = +$('#rpRR').value, risk = Math.abs(entry - sl), tp = dir === 'long' ? entry + risk * rr : entry - risk * rr;
      trade = { dir: dir, entry: entry, sl: sl, tp: tp, rr: rr, t0: b.time, model: $('#rpModel').value };
      lines = [
        series.createPriceLine({ price: entry, color: '#c084fc', lineWidth: 2, lineStyle: 0, title: 'Entry' }),
        series.createPriceLine({ price: sl, color: '#ff3b4a', lineWidth: 2, lineStyle: 2, title: 'SL' }),
        series.createPriceLine({ price: tp, color: '#3ddc97', lineWidth: 2, lineStyle: 2, title: 'TP 1:' + rr })
      ];
      markers.push({ time: b.time + TZ, position: dir === 'long' ? 'belowBar' : 'aboveBar', color: '#c084fc', shape: dir === 'long' ? 'arrowUp' : 'arrowDown', text: dir.toUpperCase() });
      series.setMarkers(markers);
      $('#rpSL').value = '';
      showOpen(); msg('');
    }
    function showOpen() {
      var o = $('#rpOpen');
      if (!trade) { o.innerHTML = ''; return; }
      o.innerHTML = '<div class="rp-open"><b class="dir ' + trade.dir + '">' + trade.dir.toUpperCase() + '</b> da ' + fmtP(trade.entry) + '<br><small>SL ' + fmtP(trade.sl) + ' · TP ' + fmtP(trade.tp) + ' · 1:' + trade.rr + '</small><button class="btn btn-o btn-s" id="rpClose">Chiudi ora</button></div>';
      $('#rpClose').addEventListener('click', function () { var b = ALL[pos - 1]; close(b, b.close, 'manual'); });
    }
    function check(b) {
      if (!trade) return;
      var L = trade.dir === 'long';
      var hitSL = L ? b.low <= trade.sl : b.high >= trade.sl, hitTP = L ? b.high >= trade.tp : b.low <= trade.tp;
      if (hitSL) close(b, trade.sl, 'sl');          // se nella stessa candela tocca entrambi, conta lo stop (scelta prudente)
      else if (hitTP) close(b, trade.tp, 'tp');
    }
    function close(b, px, why) {
      var t = trade; if (!t) return;
      var risk = Math.abs(t.entry - t.sl), r = (t.dir === 'long' ? px - t.entry : t.entry - px) / risk; r = Math.round(r * 100) / 100;
      var res = why === 'tp' ? 'win' : why === 'sl' ? 'loss' : (Math.abs(r) < 0.05 ? 'be' : r > 0 ? 'win' : 'loss');
      markers.push({ time: b.time + TZ, position: 'inBar', color: res === 'win' ? '#3ddc97' : res === 'loss' ? '#ff3b4a' : '#cfcfcf', shape: 'circle', text: fmtR(r) });
      series.setMarkers(markers);
      lines.forEach(function (l) { series.removePriceLine(l); }); lines = [];
      var rec = { sym: sym, tf: tf, dir: t.dir, entry: t.entry, sl: t.sl, tp: t.tp, rr: t.rr, r: r, res: res, t0: t.t0, t1: b.time, model: t.model, saved: false };
      done.unshift(rec); trade = null; showOpen(); stats();
      if (opt.onResult) opt.onResult(rec);
      if ($('#rpAuto').checked && opt.onSave) { opt.onSave(rec).then(function () { rec.saved = true; stats(); }).catch(function (e) { msg('Trade non salvato nel journal: ' + (e.message || e), 'err'); }); }
    }
    function resetTrade(all) { trade = null; lines = []; markers = []; showOpen(); if (all) stats(); }
    function stats() {
      var n = done.length, w = done.filter(function (d) { return d.res === 'win'; }).length, R = done.reduce(function (s, d) { return s + d.r; }, 0);
      $('#rpN').textContent = n; $('#rpW').textContent = n ? Math.round(w / n * 100) + '%' : '–';
      $('#rpR').textContent = fmtR(R); $('#rpR').className = R > 0 ? 'pos' : R < 0 ? 'neg' : '';
      $('#rpList').innerHTML = done.slice(0, 30).map(function (d) {
        return '<div class="rp-it"><span class="dir ' + d.dir + '">' + d.dir.toUpperCase() + '</span><span>' + d.sym + ' ' + d.tf + '</span><b class="' + (d.r > 0 ? 'pos' : d.r < 0 ? 'neg' : 'muted') + '">' + fmtR(d.r) + '</b>' + (d.saved ? '<small title="Salvato nel journal">✓</small>' : '') + '</div>';
      }).join('') || '<div class="muted" style="font-size:13px">Nessun trade in questa sessione.</div>';
    }
    $('#rpLong').addEventListener('click', function () { open('long'); });
    $('#rpShort').addEventListener('click', function () { open('short'); });
    stats();
    return { stop: stop };
  }
  window.Replay = { init: init, parseCSV: parseCSV };
})();
