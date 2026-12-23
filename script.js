'use strict';
const $ = (id) => document.getElementById(id);

async function getJSON(url) {
    try { const r = await fetch(url, { cache: 'no-store' }); return await r.json(); }
    catch { return null; }
}

async function ping(url) {
    const t0 = performance.now();
    try { await fetch(`${url}?cb=${t0}`, { method: 'HEAD', cache: 'no-store' }); return performance.now() - t0; }
    catch { return Infinity; }
}

async function pickSrv(list) {
    let best = list[0], min = Infinity;
    for (const u of list) {
        const p = await ping(u);
        if (p < min) { min = p; best = u; }
    }
    return best;
}

$('start').onclick = async () => {
    $('start').style.display = 'none'; $('stages').style.display = 'flex';
    const downSrv = await pickSrv(['https://speed.cloudflare.com/__down?bytes=1', 'https://cdn.jsdelivr.net/npm/jquery@3.6.0/dist/jquery.min.js']);
    const upSrv = 'https://httpbin.org/post';
    
    // Download
    const t0 = performance.now(); let total = 0;
    while(performance.now() - t0 < 10000) {
        const r = await fetch(downSrv, { cache: 'no-store' });
        const reader = r.body.getReader();
        while(true) {
            const {done, value} = await reader.read();
            if(done) break;
            total += value.length;
            $('nDown').textContent = ((total * 8) / ((performance.now() - t0) / 1000) / 1e6).toFixed(0);
        }
    }

    // Upload
    const t1 = performance.now(); total = 0;
    const chunk = new Uint8Array(262144);
    while(performance.now() - t1 < 10000) {
        await fetch(upSrv, { method: 'POST', body: chunk });
        total += chunk.length;
        $('nUp').textContent = ((total * 8) / ((performance.now() - t1) / 1000) / 1e6).toFixed(0);
    }

    // Ping
    const t2 = performance.now(); let s = [];
    while(performance.now() - t2 < 10000) {
        s.push(await ping(downSrv));
        $('nPing').textContent = Math.round(s.reduce((a,b)=>a+b,0)/s.length);
        await new Promise(r => setTimeout(r, 200));
    }

    $('stages').style.display = 'none'; $('resFinal').style.display = 'block';
};

(async () => {
    const ua = navigator.userAgent;
    $('brw').textContent = /YaBrowser/.test(ua) ? 'Yandex' : (/Firefox/.test(ua) ? 'Firefox' : 'Chrome');
    $('scr').textContent = `${screen.width}×${screen.height}, ${screen.colorDepth} бит`;
    getJSON('https://api.ipify.org?format=json').then(d => $('ip4').textContent = d?.ip || '-');
    getJSON('https://api64.ipify.org?format=json').then(d => $('ip6').textContent = d?.ip || '-');
    getJSON('https://ipwho.is/').then(d => { $('reg').textContent = d.region; $('isp').textContent = d.connection?.isp || '-'; })
    .catch(() => getJSON('https://ipapi.co/json/').then(d => { $('reg').textContent = d.region; $('isp').textContent = d.org || '-'; }));
})();
