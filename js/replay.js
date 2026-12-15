/* Backtest: replay del grafico candela per candela, con trade simulati */
(function () {
  'use strict';
  var FUT = { XAUUSDT: 'XAUUSD', XAGUSDT: 'XAGUSD' };   // oro e argento: futures perpetui Binance
  var FX = ['EURUSD', 'GBPUSD', 'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'EURGBP', 'EURJPY', 'GBPJPY', 'DXY', 'NAS100', 'SPX500', 'US30', 'GER40'];
  var FXMAX = { '1m': 7, '5m': 59, '15m': 59, '1h': 720, '4h': 720 };   // giorni di storico disponibili per forex e indici
  var CRYPTO = ['XAUUSDT', 'XAGUSDT', 'BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT', 'DOGEUSDT', 'ADAUSDT', 'AVAXUSDT', 'LINKUSDT', 'LTCUSDT', 'DOTUSDT', 'TONUSDT', 'TRXUSDT', 'SUIUSDT', 'PEPEUSDT', 'SHIBUSDT', 'NEARUSDT', 'APTUSDT', 'ARBUSDT', 'OPUSDT', 'INJUSDT', 'PAXGUSDT', 'ETHBTC', 'SOLBTC'];
  var TF = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '4h': 14400, '1d': 86400 };
  var HOSTS = ['https://api.binance.com', 'https://data-api.binance.vision'];
  var TZ = -new Date().getTimezoneOffset() * 60;   // il grafico mostra l'ora locale

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function fmtR(n) { return (n > 0 ? '+' : '') + (Math.round(n * 100) / 100).toString().replace('.', ',') + 'R'; }
  function dec(p) { var a = Math.abs(p); return a >= 1000 ? 2 : a >= 10 ? 3 : a >= 1 ? 5 : 6; }
  function nm(s) { return FUT[s] || s.replace(/(USDT|BTC)$/, '/$1'); }
  function fmtP(p) { return p == null ? '' : (+p).toFixed(dec(p)); }

  async function fetchFX(sym, tf, startMs, limit) {
    var C = window.JOURNAL_CONFIG || {};
    if (!C.supabaseUrl || !C.supabaseAnonKey) throw new Error('Forex, DXY e indici funzionano solo nel journal online.');
    var from = Math.floor(startMs / 1000), to = from + Math.ceil(limit * TF[tf] * (tf === '1d' ? 1.5 : 1.8)), now = Date.now() / 1000;
    if (FXMAX[tf] && now - from > FXMAX[tf] * 86400) {
      if (now - (from + limit * TF[tf]) > FXMAX[tf] * 86400) throw new Error('Per ' + sym + ' in ' + tf + ' lo storico arriva solo agli ultimi ' + FXMAX[tf] + ' giorni: scegli una data più recente oppure un timeframe più alto (1h, 4h, 1D).');
      from = Math.ceil(now - FXMAX[tf] * 86400 + 3600);
    }
    var r = await fetch(C.supabaseUrl + '/functions/v1/clever-function?symbol=' + sym + '&tf=' + tf + '&from=' + from + '&to=' + to, { headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + C.supabaseAnonKey } });
    if (r.status === 404) throw new Error('Manca la funzione dei dati su Supabase: segui le istruzioni per attivarla.');
    var j = await r.json().catch(function () { return {}; });
    if (j.error) throw new Error(/last (\d+) days/.test(j.error) ? 'Per ' + sym + ' in ' + tf + ' lo storico arriva solo agli ultimi ' + RegExp.$1 + ' giorni: scegli una data più recente o un timeframe più alto.' : 'Dati non disponibili (' + j.error + ')');
    if (!r.ok) throw new Error('Dati non disponibili (HTTP ' + r.status + ')');
    return (j.bars || []).slice(0, limit);
  }
  async function fetchBinance(sym, tf, startMs, limit) {
    if (FX.indexOf(sym) > -1) return fetchFX(sym, tf, startMs, limit);
    var last;
    for (var i = 0; i < (FUT[sym] ? 1 : HOSTS.length); i++) {
      try {
        var r = await fetch((FUT[sym] ? 'https://fapi.binance.com/fapi/v1' : HOSTS[i] + '/api/v3') + '/klines?symbol=' + sym + '&interval=' + tf + '&startTime=' + Math.floor(startMs) + '&limit=' + (limit || 1000));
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
      '<div class="rp-msg" id="rpMsg"></div>' +
      '<div class="rp-main">' +
        '<div class="rp-chartw tv">' +
          '<div class="tv-top">' +
            '<select class="tv-sym" id="rpSym" aria-label="Strumento"><optgroup label="Forex, DXY e indici">' + FX.map(function (s) { return '<option value="' + s + '">' + s + '</option>'; }).join('') + '</optgroup><optgroup label="Oro, argento e crypto">' + CRYPTO.map(function (s) { return '<option value="' + s + '"' + (s === 'XAUUSDT' ? ' selected' : '') + '>' + nm(s) + (s === 'XAUUSDT' ? ' (oro)' : s === 'XAGUSDT' ? ' (argento)' : s === 'PAXGUSDT' ? ' (token oro)' : '') + '</option>'; }).join('') + '</optgroup></select>' +
            '<div class="tv-tfs" id="rpTfs">' + Object.keys(TF).map(function (t) { return '<button type="button" data-tf="' + t + '"' + (t === '15m' ? ' class="on"' : '') + '>' + t.replace('d', 'D') + '</button>'; }).join('') + '</div><input type="hidden" id="rpTf" value="15m">' +
            '<input class="tv-in" type="datetime-local" id="rpStart" aria-label="Data di inizio">' +
            '<button class="tv-go" id="rpLoad">▶ Avvia replay</button>' +
            '<span class="tv-px" id="rpPx"></span>' +
            '<button type="button" class="tv-ic" id="rpGear" title="Impostazioni grafico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>' +
          '</div>' +
          '<div class="tv-body">' +
            '<div class="tv-tools" id="rpTools">' +
'<button type="button" data-tool="cursor" title="Cursore (Esc)" class="on"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 3l14 8-6 1.5L10 19z"/></svg></button>' +
'<button type="button" data-tool="h" title="Linea orizzontale"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 12h18"/><circle cx="12" cy="12" r="2"/></svg></button>' +
'<button type="button" data-tool="t" title="Trendline"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 19L20 5"/><circle cx="4" cy="19" r="2"/><circle cx="20" cy="5" r="2"/></svg></button>' +
'<button type="button" data-tool="ray" title="Semiretta"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 18L22 6" stroke-dasharray="0"/><circle cx="4" cy="18" r="2"/></svg></button>' +
'<button type="button" data-tool="r" title="Rettangolo / zona"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="6" width="16" height="12" rx="1"/></svg></button>' +
'<button type="button" data-tool="fib" title="Ritracciamento di Fibonacci"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 5h18M3 10h18M3 14h18M3 19h18"/></svg></button>' +
'<button type="button" data-tool="erase" title="Gomma: clicca un disegno"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M16 3l5 5-11 11H5v-5z"/><path d="M13 6l5 5"/></svg></button>' +
'<button type="button" data-tool="clear" title="Cancella tutti i disegni"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>' +
            '</div>' +
            '<div class="tv-chart"><div class="rp-chart" id="rpChart"><div class="tv-empty" id="rpTitle">Scegli strumento, timeframe e data, poi premi <b>Avvia replay</b></div></div><canvas class="tv-draw" id="rpDraw"></canvas></div>' +
          '</div>' +
          '<div class="tv-bot">' +
            '<button class="tv-b" id="rpBack" title="Candela precedente">⏮</button>' +
            '<button class="tv-b tv-play" id="rpPlay">▶ Play</button>' +
            '<button class="tv-b" id="rpNext" title="Candela successiva (tasto →)">⏭</button>' +
            '<select class="tv-in" id="rpSpeed" aria-label="Velocità"><option value="1">1x</option><option value="2" selected>2x</option><option value="5">5x</option><option value="10">10x</option><option value="25">25x</option></select>' +
            '<span class="rp-hint">Spazio: play/pausa · →: avanti · Esc: cursore · Canc: elimina ultimo disegno</span>' +
          '</div>' +
          '<div class="tv-set" id="rpSet" hidden>' +
            '<div class="tv-set-h">Impostazioni grafico</div>' +
            '<div class="tv-pre"><button type="button" data-pre="dark">TradingView scuro</button><button type="button" data-pre="light">TradingView chiaro</button><button type="button" data-pre="viola">Viola</button></div>' +
            '<label>Sfondo<input type="color" id="csBg"></label>' +
            '<label>Candela rialzista<input type="color" id="csUp"></label>' +
            '<label>Candela ribassista<input type="color" id="csDn"></label>' +
            '<label>Colore disegni<input type="color" id="csDraw"></label>' +
            '<label class="tv-chk"><input type="checkbox" id="csGrid"> Griglia</label>' +
          '</div>' +
        '</div>' +
        '<div class="rp-side">' +
          '<div class="rp-box">' +
            '<div class="sec">Apri un trade</div>' +
            '<label class="f"><span>Tipo di ordine</span><select class="in" id="rpType"><option value="market">A mercato</option><option value="buylimit">Buy limit</option><option value="selllimit">Sell limit</option><option value="buystop">Buy stop</option><option value="sellstop">Sell stop</option></select></label>' +
            '<label class="f" id="rpPxL" hidden><span>Prezzo dell\'ordine <small class="muted">(o clicca sul grafico)</small></span><input class="in" id="rpPrice" inputmode="decimal"></label>' +
            '<div class="rp-dir" id="rpMkt"><button class="btn rp-long" id="rpLong">Buy / Long</button><button class="btn rp-short" id="rpShort">Sell / Short</button></div>' +
            '<button class="btn btn-g full" id="rpPlace" hidden style="margin-bottom:14px">Piazza ordine</button>' +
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

    var chart = null, series = null, ALL = [], pos = 0, timer = null, sym = '', tf = '15m', more = true, loadingMore = false;
    var trade = null, lines = [], markers = [], done = [];

    function msg(t, k) { var m = $('#rpMsg'); m.textContent = t || ''; m.className = 'rp-msg ' + (k || ''); }

    /* ---- impostazioni grafico (stile TradingView) ---- */
    var PRE = {
      dark: { bg: '#131722', up: '#26a69a', dn: '#ef5350', text: '#d1d4dc', grid: true, draw: '#2962ff' },
      light: { bg: '#ffffff', up: '#26a69a', dn: '#ef5350', text: '#131722', grid: true, draw: '#2962ff' },
      viola: { bg: '#140a2a', up: '#3ddc97', dn: '#ff3b4a', text: '#cdbdf0', grid: true, draw: '#e879f9' }
    };
    var CS; try { CS = JSON.parse(localStorage.getItem('mcj_chart')); } catch (e) {} if (!CS || !CS.bg) CS = Object.assign({}, PRE.dark);
    function light(hex) { var n = parseInt(hex.slice(1), 16); return ((n >> 16) * .299 + ((n >> 8) & 255) * .587 + (n & 255) * .114) > 150; }
    function applyCS() {
      try { localStorage.setItem('mcj_chart', JSON.stringify(CS)); } catch (e) {}
      var L = light(CS.bg), txt = L ? '#131722' : (CS.text && !light(CS.text) ? '#d1d4dc' : (CS.text || '#d1d4dc')), gc = L ? 'rgba(42,46,57,.08)' : 'rgba(255,255,255,.06)', bc = L ? '#e0e3eb' : 'rgba(255,255,255,.12)';
      var w = root.querySelector('.tv'); w.style.setProperty('--tvbg', CS.bg); w.classList.toggle('tv-light', L);
      $('#csBg').value = CS.bg; $('#csUp').value = CS.up; $('#csDn').value = CS.dn; $('#csDraw').value = CS.draw; $('#csGrid').checked = CS.grid;
      if (!chart) return;
      chart.applyOptions({ layout: { background: { type: 'solid', color: CS.bg }, textColor: txt }, grid: { vertLines: { visible: CS.grid, color: gc }, horzLines: { visible: CS.grid, color: gc } }, rightPriceScale: { borderColor: bc }, timeScale: { borderColor: bc } });
      series.applyOptions({ upColor: CS.up, downColor: CS.dn, wickUpColor: CS.up, wickDownColor: CS.dn });
      redraw();
    }
    $('#rpGear').addEventListener('click', function (e) { e.stopPropagation(); var st = $('#rpSet'); st.style.top = (root.querySelector('.tv-top').offsetHeight + 6) + 'px'; st.hidden = !st.hidden; });
    document.addEventListener('click', function (e) { var p = $('#rpSet'); if (p && !p.hidden && !p.contains(e.target) && e.target !== $('#rpGear')) p.hidden = true; });
    root.querySelectorAll('[data-pre]').forEach(function (b) { b.addEventListener('click', function () { CS = Object.assign({}, PRE[b.dataset.pre]); applyCS(); }); });
    [['csBg', 'bg'], ['csUp', 'up'], ['csDn', 'dn'], ['csDraw', 'draw']].forEach(function (p) { $('#' + p[0]).addEventListener('input', function (e) { CS[p[1]] = e.target.value; applyCS(); }); });
    $('#csGrid').addEventListener('change', function (e) { CS.grid = e.target.checked; applyCS(); });

    function makeChart() {
      if (chart) { chart.remove(); }
      var box = $('#rpChart');
      chart = LightweightCharts.createChart(box, {
        width: box.clientWidth, height: box.clientHeight,
        layout: { background: { type: 'solid', color: CS.bg }, textColor: '#d1d4dc', fontFamily: '-apple-system, BlinkMacSystemFont, "Trebuchet MS", Roboto, Ubuntu, sans-serif', fontSize: 12 },
        timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 12, barSpacing: 8 },
        crosshair: { mode: 0, vertLine: { labelBackgroundColor: '#2962ff' }, horzLine: { labelBackgroundColor: '#2962ff' } }
      });
      series = chart.addCandlestickSeries({ upColor: CS.up, downColor: CS.dn, borderVisible: false, wickUpColor: CS.up, wickDownColor: CS.dn });
      chart.subscribeClick(function (p) {
        if (!p.point || tool !== 'cursor') return; var pr = series.coordinateToPrice(p.point.y); if (pr == null) return;
        if ($('#rpType').value !== 'market') $('#rpPrice').value = fmtP(pr); else $('#rpSL').value = fmtP(pr);
      });
      chart.timeScale().subscribeVisibleLogicalRangeChange(redraw);
      chart.subscribeCrosshairMove(function (p) { if (draft && p.point) { hover = pt(p.point.x, p.point.y); redraw(); } });
      new ResizeObserver(function () { if (chart) { chart.applyOptions({ width: box.clientWidth, height: box.clientHeight }); sizeDraw(); } }).observe(box);
      applyCS(); sizeDraw();
    }

    /* ---- disegni: linee, trendline, semirette, rettangoli, fibonacci ---- */
    var DR = [], tool = 'cursor', draft = null, hover = null, dcv = $('#rpDraw'), dctx = dcv.getContext('2d'), rq = 0;
    function sizeDraw() { var b = $('#rpChart'), d = Math.min(2, devicePixelRatio || 1); dcv.width = b.clientWidth * d; dcv.height = b.clientHeight * d; dcv.style.width = b.clientWidth + 'px'; dcv.style.height = b.clientHeight + 'px'; dctx.setTransform(d, 0, 0, d, 0, 0); redraw(); }
    function pt(x, y) { return { l: chart.timeScale().coordinateToLogical(x), p: series.coordinateToPrice(y) }; }
    function xy(q) { return [chart.timeScale().logicalToCoordinate(q.l), series.priceToCoordinate(q.p)]; }
    function redraw() { if (rq) return; rq = requestAnimationFrame(function () { rq = 0; paint(); }); }
    function paint() {
      var W = dcv.clientWidth, H = dcv.clientHeight; dctx.clearRect(0, 0, W, H);
      if (!chart) return;
      var list = DR.slice(); if (draft && hover) list.push({ type: draft.type, a: draft.a, b: hover, color: CS.draw, ghost: true });
      list.forEach(function (d) {
        var A = xy(d.a); if (A[0] == null || A[1] == null) return;
        dctx.strokeStyle = d.color; dctx.fillStyle = d.color; dctx.lineWidth = 1.6; dctx.globalAlpha = d.ghost ? .7 : 1; dctx.setLineDash([]);
        if (d.type === 'h') {
          dctx.beginPath(); dctx.moveTo(0, A[1]); dctx.lineTo(W, A[1]); dctx.stroke();
          var tx = fmtP(d.a.p); dctx.font = '11px sans-serif'; var tw = dctx.measureText(tx).width + 10; dctx.fillRect(W - tw - 62, A[1] - 9, tw, 18); dctx.fillStyle = '#fff'; dctx.fillText(tx, W - tw - 57, A[1] + 4);
          return;
        }
        var B = xy(d.b); if (B[0] == null || B[1] == null) return;
        if (d.type === 't' || d.type === 'ray') {
          var bx = B[0], by = B[1];
          if (d.type === 'ray' && bx !== A[0]) { var k = (by - A[1]) / (bx - A[0]), ex = bx > A[0] ? W : 0; by = A[1] + k * (ex - A[0]); bx = ex; }
          dctx.beginPath(); dctx.moveTo(A[0], A[1]); dctx.lineTo(bx, by); dctx.stroke();
          [A, B].forEach(function (c) { dctx.beginPath(); dctx.arc(c[0], c[1], 3, 0, 7); dctx.fill(); });
        } else if (d.type === 'r') {
          dctx.globalAlpha = d.ghost ? .15 : .18; dctx.fillRect(Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1]));
          dctx.globalAlpha = d.ghost ? .7 : 1; dctx.strokeRect(Math.min(A[0], B[0]), Math.min(A[1], B[1]), Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1]));
        } else if (d.type === 'fib') {
          var lv = [0, .236, .382, .5, .618, .786, 1], x0 = Math.min(A[0], B[0]), x1 = Math.max(A[0], B[0]) + 60;
          dctx.font = '11px sans-serif';
          lv.forEach(function (f) { var p = d.b.p + (d.a.p - d.b.p) * f, y = series.priceToCoordinate(p); if (y == null) return; dctx.globalAlpha = .9; dctx.beginPath(); dctx.moveTo(x0, y); dctx.lineTo(x1, y); dctx.stroke(); dctx.fillText(f + ' (' + fmtP(p) + ')', x0 + 4, y - 3); });
          dctx.setLineDash([4, 4]); dctx.globalAlpha = .5; dctx.beginPath(); dctx.moveTo(A[0], A[1]); dctx.lineTo(B[0], B[1]); dctx.stroke();
        }
      });
      dctx.globalAlpha = 1;
    }
    function setTool(t) {
      if (t === 'clear') { if (DR.length && confirmClear()) { DR = []; redraw(); } return; }
      tool = t; draft = null; hover = null;
      root.querySelectorAll('#rpTools button').forEach(function (b) { b.classList.toggle('on', b.dataset.tool === t); });
      dcv.style.pointerEvents = t === 'cursor' ? 'none' : 'auto'; dcv.style.cursor = t === 'erase' ? 'not-allowed' : 'crosshair'; redraw();
    }
    var clearAsk = 0; function confirmClear() { if (Date.now() - clearAsk < 2500) return true; clearAsk = Date.now(); msg('Premi di nuovo il cestino per cancellare tutti i disegni.', ''); return false; }
    root.querySelectorAll('#rpTools button').forEach(function (b) { b.addEventListener('click', function () { if (!chart && b.dataset.tool !== 'cursor') { msg('Avvia prima il replay.', 'err'); return; } setTool(b.dataset.tool); }); });
    function dist(px, py, d) {
      var A = xy(d.a); if (A[1] == null) return 1e9;
      if (d.type === 'h') return Math.abs(py - A[1]);
      var B = xy(d.b); if (B[0] == null || A[0] == null) return 1e9;
      if (d.type === 'r' || d.type === 'fib') { var inx = px >= Math.min(A[0], B[0]) - 6 && px <= Math.max(A[0], B[0]) + 6, iny = py >= Math.min(A[1], B[1]) - 6 && py <= Math.max(A[1], B[1]) + 6; return inx && iny ? 0 : 1e9; }
      var vx = B[0] - A[0], vy = B[1] - A[1], L2 = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(d.type === 'ray' ? 1e6 : 1, ((px - A[0]) * vx + (py - A[1]) * vy) / L2));
      return Math.hypot(px - (A[0] + k * vx), py - (A[1] + k * vy));
    }
    dcv.addEventListener('pointerdown', function (e) {
      if (!chart) return; var r = dcv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, q = pt(x, y);
      if (q.l == null || q.p == null) return;
      if (tool === 'erase') { var best = -1, bd = 10; DR.forEach(function (d, i) { var v = dist(x, y, d); if (v < bd) { bd = v; best = i; } }); if (best > -1) { DR.splice(best, 1); redraw(); } return; }
      if (tool === 'h') { DR.push({ type: 'h', a: q, color: CS.draw }); setTool('cursor'); return; }
      if (!draft) { draft = { type: tool, a: q }; hover = q; return; }
      DR.push({ type: draft.type, a: draft.a, b: q, color: CS.draw }); setTool('cursor');
    });
    dcv.addEventListener('pointermove', function (e) { if (!draft) return; var r = dcv.getBoundingClientRect(); hover = pt(e.clientX - r.left, e.clientY - r.top); redraw(); });
    dcv.addEventListener('wheel', function (e) { e.preventDefault(); var ts = chart.timeScale(), lr = ts.getVisibleLogicalRange(); if (!lr) return; var k = e.deltaY > 0 ? 1.1 : .9, c = (lr.from + lr.to) / 2, h = (lr.to - lr.from) / 2 * k; ts.setVisibleLogicalRange({ from: c - h, to: c + h }); }, { passive: false });

    /* ---- timeframe rapidi ---- */
    root.querySelectorAll('#rpTfs button').forEach(function (b) {
      b.addEventListener('click', function () {
        root.querySelectorAll('#rpTfs button').forEach(function (x) { x.classList.toggle('on', x === b); });
        var old = $('#rpTf').value; $('#rpTf').value = b.dataset.tf;
        if (series && ALL[pos - 1] && !trade && !pending) {
          var t = ALL[pos - 1].time + TF[old], d = new Date(t * 1000); $('#rpStart').value = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); $('#rpLoad').click();
        } else if (trade || pending) msg('Il timeframe nuovo si applica quando chiudi il trade.', '');
      });
    });
    var shift = function (b) { return { time: b.time + TZ, open: b.open, high: b.high, low: b.low, close: b.close }; };

    $('#rpLoad').addEventListener('click', async function () {
      stop(); msg('');
      tf = $('#rpTf').value;
      var startS = Math.floor(new Date($('#rpStart').value).getTime() / 1000);
      if (!isFinite(startS)) { msg('Scegli una data di inizio.', 'err'); return; }
      $('#rpLoad').disabled = true;
      try {
        {
          sym = $('#rpSym').value;
          var back = await fetchBinance(sym, tf, (startS - TF[tf] * 300) * 1000, 300);
          var fwd = await fetchBinance(sym, tf, startS * 1000, 1000);
          ALL = back.filter(function (b) { return b.time < startS; }).concat(fwd);
          pos = ALL.filter(function (b) { return b.time < startS; }).length; more = hasMore(fwd);
        }
        if (ALL.length < 10 || pos >= ALL.length) throw new Error('Nessuna candela per questa data.');
        if (pos < 1) pos = 1;
        makeChart(); resetTrade(true);
        var pd = dec(ALL[pos - 1].close); series.applyOptions({ priceFormat: { type: 'price', precision: pd, minMove: Math.pow(10, -pd) } });
        series.setData(ALL.slice(0, pos).map(shift));
        chart.timeScale().scrollToRealTime();
        $('#rpTitle').hidden = true; DR = []; setTool('cursor');
        price(); msg(ALL[0].time > startS ? 'Per ' + nm(sym) + ' i dati partono dal ' + new Date(ALL[0].time * 1000).toLocaleDateString('it-IT') + ': il replay parte da lì.' : 'Replay pronto: premi Play oppure avanza una candela alla volta.', 'ok');
      } catch (e) { msg(e.message, 'err'); }
      finally { $('#rpLoad').disabled = false; }
    });

    function hasMore(a) { return FX.indexOf(sym) > -1 ? a.length > 0 && a[a.length - 1].time < Date.now() / 1000 - 2 * TF[tf] : a.length === 1000; }
    function price() { var b = ALL[pos - 1]; if (!b) return; var d = new Date(b.time * 1000); $('#rpPx').textContent = nm(sym) + ' · ' + tf + ' · ' + d.toLocaleString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' · ' + fmtP(b.close); }

    async function step() {
      if (!series) return false;
      if (pos >= ALL.length) {
        if (more && !loadingMore) { loadingMore = true; try { var nx = await fetchBinance(sym, tf, (ALL[ALL.length - 1].time + TF[tf]) * 1000, 1000); ALL = ALL.concat(nx); more = hasMore(nx); } catch (e) { msg(e.message, 'err'); more = false; } loadingMore = false; }
        if (pos >= ALL.length) { stop(); msg('Fine dei dati disponibili.', ''); return false; }
      }
      var b = ALL[pos++]; series.update(shift(b)); check(b); price(); redraw(); return true;
    }
    function back() {
      if (!series || pos <= 2 || trade || pending) { if (trade || pending) msg('Chiudi il trade o cancella l\'ordine prima di tornare indietro.', 'err'); return; }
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
      else if (e.key === 'Escape') setTool('cursor');
      else if ((e.key === 'Delete' || e.key === 'Backspace') && DR.length) { e.preventDefault(); DR.pop(); redraw(); }
    });

    /* ---- trade simulati: a mercato e ordini pendenti ---- */
    var pending = null, pLine = null;
    var TYPES = { buylimit: { dir: 'long', name: 'Buy limit' }, selllimit: { dir: 'short', name: 'Sell limit' }, buystop: { dir: 'long', name: 'Buy stop' }, sellstop: { dir: 'short', name: 'Sell stop' } };
    function num(v) { var n = parseFloat(String(v).replace(',', '.')); return isFinite(n) ? n : null; }
    function typeUI() {
      var t = $('#rpType').value, mk = t === 'market';
      $('#rpPxL').hidden = mk; $('#rpMkt').hidden = !mk; $('#rpPlace').hidden = mk;
      if (!mk) { $('#rpPlace').textContent = 'Piazza ' + TYPES[t].name; $('#rpPlace').className = 'btn full ' + (TYPES[t].dir === 'long' ? 'rp-long' : 'rp-short'); if (!$('#rpPrice').value && ALL[pos - 1]) $('#rpPrice').value = fmtP(ALL[pos - 1].close); }
    }
    $('#rpType').addEventListener('change', typeUI);
    function autoSL(dir, entry) {
      var w = ALL.slice(Math.max(0, pos - 8), pos), sl = dir === 'long' ? Math.min.apply(0, w.map(function (x) { return x.low; })) : Math.max.apply(0, w.map(function (x) { return x.high; }));
      if ((dir === 'long' && sl >= entry) || (dir === 'short' && sl <= entry)) { var atr = w.reduce(function (a, x) { return a + (x.high - x.low); }, 0) / w.length; sl = dir === 'long' ? entry - atr * 1.5 : entry + atr * 1.5; }
      var pad = Math.abs(entry - sl) * 0.05; return dir === 'long' ? sl - pad : sl + pad;
    }
    function busy() { if (!series) { msg('Avvia prima il replay.', 'err'); return true; } if (trade || pending) { msg('Hai già un ordine o un trade aperto.', 'err'); return true; } return false; }
    function build(dir, entry, label) {
      var sl = num($('#rpSL').value); if (sl == null) sl = autoSL(dir, entry);
      if ((dir === 'long' && sl >= entry) || (dir === 'short' && sl <= entry)) { msg(dir === 'long' ? 'Per un buy lo stop deve stare sotto il prezzo di entrata.' : 'Per un sell lo stop deve stare sopra il prezzo di entrata.', 'err'); return null; }
      var rr = +$('#rpRR').value, risk = Math.abs(entry - sl);
      return { dir: dir, entry: entry, sl: sl, tp: dir === 'long' ? entry + risk * rr : entry - risk * rr, rr: rr, model: $('#rpModel').value, label: label };
    }
    function activate(t, b) {
      t.t0 = b.time; trade = t;
      lines.forEach(function (l) { series.removePriceLine(l); });
      lines = [
        series.createPriceLine({ price: t.entry, color: '#c084fc', lineWidth: 2, lineStyle: 0, title: 'Entry' }),
        series.createPriceLine({ price: t.sl, color: '#ff3b4a', lineWidth: 2, lineStyle: 2, title: 'SL' }),
        series.createPriceLine({ price: t.tp, color: '#3ddc97', lineWidth: 2, lineStyle: 2, title: 'TP 1:' + t.rr })
      ];
      markers.push({ time: b.time + TZ, position: t.dir === 'long' ? 'belowBar' : 'aboveBar', color: '#c084fc', shape: t.dir === 'long' ? 'arrowUp' : 'arrowDown', text: t.label });
      series.setMarkers(markers);
    }
    function open(dir) {
      if (busy()) return;
      var b = ALL[pos - 1], t = build(dir, b.close, dir === 'long' ? 'BUY' : 'SELL'); if (!t) return;
      activate(t, b); $('#rpSL').value = ''; showOpen(); msg('');
    }
    function place() {
      if (busy()) return;
      var type = $('#rpType').value, ty = TYPES[type], px = num($('#rpPrice').value), cur = ALL[pos - 1].close;
      if (px == null) { msg('Scrivi il prezzo dell\'ordine o clicca sul grafico.', 'err'); return; }
      var ok = type === 'buylimit' ? px < cur : type === 'selllimit' ? px > cur : type === 'buystop' ? px > cur : px < cur;
      if (!ok) { msg({ buylimit: 'Il buy limit va sotto il prezzo attuale.', selllimit: 'Il sell limit va sopra il prezzo attuale.', buystop: 'Il buy stop va sopra il prezzo attuale.', sellstop: 'Il sell stop va sotto il prezzo attuale.' }[type], 'err'); return; }
      var t = build(ty.dir, px, ty.name.toUpperCase()); if (!t) return;
      t.type = type; pending = t;
      pLine = [series.createPriceLine({ price: px, color: '#f0abfc', lineWidth: 2, lineStyle: 1, title: ty.name }),
        series.createPriceLine({ price: t.sl, color: 'rgba(255,59,74,.6)', lineWidth: 1, lineStyle: 2, title: 'SL' }),
        series.createPriceLine({ price: t.tp, color: 'rgba(61,220,151,.6)', lineWidth: 1, lineStyle: 2, title: 'TP' })];
      $('#rpSL').value = ''; $('#rpPrice').value = ''; showOpen(); msg(ty.name + ' piazzato: si attiva quando il prezzo arriva a ' + fmtP(px) + '.', 'ok');
    }
    function dropPending() { if (pLine) pLine.forEach(function (l) { series.removePriceLine(l); }); pLine = null; pending = null; }
    function showOpen() {
      var o = $('#rpOpen');
      if (pending) {
        o.innerHTML = '<div class="rp-open"><b>' + TYPES[pending.type].name + '</b> in attesa a ' + fmtP(pending.entry) + '<br><small>SL ' + fmtP(pending.sl) + ' · TP ' + fmtP(pending.tp) + ' · 1:' + pending.rr + '</small><button class="btn btn-o btn-s" id="rpCancel">Cancella ordine</button></div>';
        $('#rpCancel').addEventListener('click', function () { dropPending(); showOpen(); msg('Ordine cancellato.', ''); });
        return;
      }
      if (!trade) { o.innerHTML = ''; return; }
      o.innerHTML = '<div class="rp-open"><b class="dir ' + trade.dir + '">' + trade.label + '</b> da ' + fmtP(trade.entry) + '<br><small>SL ' + fmtP(trade.sl) + ' · TP ' + fmtP(trade.tp) + ' · 1:' + trade.rr + '</small><button class="btn btn-o btn-s" id="rpClose">Chiudi ora</button></div>';
      $('#rpClose').addEventListener('click', function () { var b = ALL[pos - 1]; close(b, b.close, 'manual'); });
    }
    function check(b) {
      if (pending) {
        var p = pending, hit = p.type === 'buylimit' ? b.low <= p.entry : p.type === 'selllimit' ? b.high >= p.entry : p.type === 'buystop' ? b.high >= p.entry : b.low <= p.entry;
        if (!hit) return;
        dropPending(); activate(p, b); showOpen(); msg(TYPES[p.type].name + ' eseguito a ' + fmtP(p.entry) + '.', 'ok');
        var L0 = p.dir === 'long';
        if (L0 ? b.low <= p.sl : b.high >= p.sl) { close(b, p.sl, 'sl'); return; }   // stessa candela: prima lo stop (prudente)
        return;
      }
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
      var rec = { sym: FUT[sym] || sym, tf: tf, dir: t.dir, label: t.label, entry: t.entry, sl: t.sl, tp: t.tp, rr: t.rr, r: r, res: res, t0: t.t0, t1: b.time, model: t.model, saved: false };
      done.unshift(rec); trade = null; showOpen(); stats();
      if (opt.onResult) opt.onResult(rec);
      if ($('#rpAuto').checked && opt.onSave) { opt.onSave(rec).then(function () { rec.saved = true; stats(); }).catch(function (e) { msg('Trade non salvato nel journal: ' + (e.message || e), 'err'); }); }
    }
    function resetTrade(all) { trade = null; pending = null; pLine = null; lines = []; markers = []; showOpen(); typeUI(); if (all) stats(); }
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
    $('#rpPlace').addEventListener('click', place);
    stats();
    return { stop: stop };
  }
  window.Replay = { init: init, parseCSV: parseCSV };
})();
