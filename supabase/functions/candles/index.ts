// Edge Function "candles": candele storiche di forex, DXY e indici per il backtest del journal.
// Prende i dati dal grafico pubblico di Yahoo Finance e li restituisce al journal.
const MAP: Record<string, string> = {
  EURUSD: 'EURUSD=X', GBPUSD: 'GBPUSD=X', USDJPY: 'JPY=X', AUDUSD: 'AUDUSD=X', USDCAD: 'CAD=X',
  USDCHF: 'CHF=X', NZDUSD: 'NZDUSD=X', EURGBP: 'EURGBP=X', EURJPY: 'EURJPY=X', GBPJPY: 'GBPJPY=X',
  DXY: 'DX-Y.NYB', NAS100: '^NDX', SPX500: '^GSPC', US30: '^DJI', GER40: '^GDAXI',
};
const IV: Record<string, string> = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '60m', '4h': '60m', '1d': '1d' };
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const q = new URL(req.url).searchParams;
  const sym = q.get('symbol') || '', tf = q.get('tf') || '15m';
  const from = Math.floor(Number(q.get('from'))), to = Math.floor(Number(q.get('to')));
  const y = MAP[sym];
  if (!y || !IV[tf] || !(from > 0) || !(to > from)) return json({ error: 'Parametri non validi' }, 400);
  const url = 'https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(y) +
    '?interval=' + IV[tf] + '&period1=' + from + '&period2=' + Math.min(to, Math.floor(Date.now() / 1000)) + '&includePrePost=false';
  let j: any;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; journal-backtest)' } });
    j = await r.json();
  } catch (e) { return json({ error: 'Fonte dati non raggiungibile' }, 502); }
  const res = j?.chart?.result?.[0];
  if (!res) return json({ error: j?.chart?.error?.description || 'Nessun dato', bars: [] });
  const ts: number[] = res.timestamp || [], qt = res.indicators?.quote?.[0] || {};
  let bars: { time: number; open: number; high: number; low: number; close: number }[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = qt.open?.[i], h = qt.high?.[i], l = qt.low?.[i], c = qt.close?.[i];
    if (o == null || h == null || l == null || c == null) continue;
    bars.push({ time: ts[i], open: o, high: h, low: l, close: c });
  }
  if (tf === '4h') {
    const out: typeof bars = [];
    for (const b of bars) {
      const t = Math.floor(b.time / 14400) * 14400, last = out[out.length - 1];
      if (last && last.time === t) { last.high = Math.max(last.high, b.high); last.low = Math.min(last.low, b.low); last.close = b.close; }
      else out.push({ ...b, time: t });
    }
    bars = out;
  }
  return json({ bars });
});
