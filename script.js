'use strict';
const $ = (id) => document.getElementById(id);
const DOWN_URL = 'https://speed.cloudflare.com/__down?bytes=25000000';
const UP_URL = 'https://speed.cloudflare.com/__up';
const STAGE_MS = 10000;

async function tFetch(url, opts = {}, ms = 2000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal, cache: 'no-store' }); }
  finally { clearTimeout(t); }
}

async function pickServer(urls) {
  let best = null, min = Infinity;
  for (const u of urls) {
    try { const t0 = performance.now(); await tFetch(u, { method: 'HEAD' }); const d = performance.now() - t0; if (d < min) { min = d; best = u; } } catch {}
  }
  return best || urls[0];
}

async function stageDownload(url) {
  const c = new AbortController();
  setTimeout(() => c.abort(), STAGE_MS);
  const start = performance.now();
  let total = 0;
  const task = async () => {
    try {
      while (performance.now() - start < STAGE_MS) {
        const r = await fetch(url, { cache: 'no-store', signal: c.signal });
        const reader = r.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.length;
          $('nDown').textContent = ((total * 8) / ((performance.now() - start) / 1000) / 1e6).toFixed(1);
        }
      }
    } catch {}
  };
  await Promise.all([task(), task(), task()]);
  return (total * 8) / (((performance.now() - start) / 1000) * 1e6);
}

async function stageUpload(url) {
  const c = new AbortController();
  setTimeout(() => c.abort(), STAGE_MS);
  const start = performance.now();
  let total = 0;
  const chunk = new Uint8Array(524288);
  crypto.getRandomValues(chunk);
  while (performance.now() - start < STAGE_MS) {
    try {
      await fetch(url, { method: 'POST', body: chunk, cache: 'no-store', signal: c.signal });
      total += chunk.length;
      $('nUp').textContent = ((total * 8) / ((performance.now() - start) / 1000) / 1e6).toFixed(1);
    } catch { break; }
  }
  return (total * 8) / (((performance.now() - start) / 1000) * 1e6);
}

async function stagePing(url) {
  const start = performance.now();
  let samples = [];
  while (performance.now() - start < STAGE_MS) {
    const s0 = performance.now();
    try { await tFetch(url, { method: 'HEAD' }, 1000); samples.push(performance.now() - s0); } catch {}
    if (samples.length) $('nPing').textContent = Math.round(samples.reduce((a,b)=>a+b,0)/samples.length);
    await new Promise(r => setTimeout(r, 50));
  }
  return samples.length ? samples.reduce((a,b)=>a+b,0)/samples.length : 0;
}

$('start').onclick = async () => {
  $('start').style.display = 'none'; $('stages').style.display = 'flex';
  const urls = ['https://speed.cloudflare.com', 'https://speedtest.yandex.net'];
  const pingSrv = await pickServer(urls.map(u => u + '/__down?bytes=1'));
  
  const down = await stageDownload(DOWN_URL);
  const up = await stageUpload(UP_URL);
  const ping = await stagePing(pingSrv);

  $('stages').style.display = 'none'; $('results').style.display = 'block';
};

(async () => {
  $('brw').textContent = navigator.userAgent.split(' ')[0];
  try { $('ip4').textContent = (await (await fetch('https://api.ipify.org?format=json')).json()).ip; } catch {}
})();
