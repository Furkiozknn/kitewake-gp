// node cek.js <plan|muzik> <kare|ses> [en çok kare]
// Görüntü ve ses ayrı geçişlerde alınır ama aynı yarışı oynar; ikisinin yazdığı "iz" aynı olmalı.
const fs = require('fs'), path = require('path'), { ac, CIKTI } = require('./sayfa'), { FPS, SR, SIRA, TOPLAM } = require('./zaman');
const [ad, tur, sinir] = process.argv.slice(2), kare = tur === 'kare', plan = ad === 'muzik' ? { bas: 0, n: TOPLAM } : SIRA.find(x => x.ad === ad);
if (!plan || !['kare', 'ses'].includes(tur) || ad === 'muzik' && kare) { console.error('kullanım: node cek.js <' + SIRA.map(x => x.ad).join('|') + '> <kare|ses>  ya da  node cek.js muzik ses'); process.exit(1); }

// Ses geçişi: oyunun AudioContext'i yerine çevrimdışı olanı koyar; plan başlamadan çalınan tek vuruşluk sesler atlanır.
const sesHazirla = ({ sure, SR }) => {
  window.sessiz = true; const O = OfflineAudioContext;
  window.AudioContext = window.webkitAudioContext = function () { const c = new O(2, Math.ceil(sure * SR), SR); Object.defineProperty(c, 'state', { get: () => 'running' }); c.devam = c.resume.bind(c); c.resume = () => Promise.resolve(); return window.ctx = c; };
  const s = AudioBufferSourceNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { if (window.sessiz && !this.loop) return; return s.apply(this, a); };
};

(async () => {
  const { n, bas } = plan, { p, kapat } = await (kare ? ac(1080, 1920) : ac(360, 640, sesHazirla, { sure: n / FPS + .6, SR }));
  await p.addScriptTag({ path: path.join(__dirname, 'planlar.js') });
  if (!kare) { await p.mouse.click(5, 5); await p.waitForFunction(() => window.ctx && KW.audioReady(), null, { timeout: 60000 }); }
  await p.evaluate(({ ad, n, kare }) => {
    const ciz = KW.rn.render.bind(KW.rn); KW.rn.render = () => {}; KW.save.mute = false;
    if (ad === 'muzik') { KW.garage(); KW.music(1); window.adim = () => KW.step(1); window.iz = () => '-'; return; }
    tohum(7); KW.race(); KW.G.auto = true; const S = KUR()[ad], G = KW.G; KW.pr = 1; KW.step(Math.round(S.t0 * 60)); KW.music(0);
    // oyunun, kamerayı kapatan motorları saydamlaştırması bu kameralarda istenmiyor
    G.bikes.forEach(q => Object.defineProperty(KW.views[q.type].M.u.uGhost, 'value', { get: () => 0, set() {} }));
    let i = 0; KW.free(c => S.kam(i / n, G.player)(c)); if (kare) KW.rn.render = ciz;
    window.adim = () => { KW.step(1, S.hiz / 60); i++; }; window.iz = () => G.bikes.map(b => b.d.toFixed(2)).join();
  }, { ad, n, kare });
  if (kare) {
    const d = path.join(CIKTI, 'kare'); fs.mkdirSync(d, { recursive: true });
    for (let i = 0; i < Math.min(n, +sinir || n); i++) { const u = await p.evaluate(() => { adim(); return document.getElementById('gl').toDataURL('image/jpeg', .96).split(',')[1]; }); fs.writeFileSync(path.join(d, String(bas + i).padStart(4, '0') + '.jpg'), Buffer.from(u, 'base64')); }
  } else {
    const u = await p.evaluate(async ({ n, FPS }) => {
      for (let i = 0; i < n; i++) ctx.suspend(i / FPS).then(() => { sessiz = false; adim(); ctx.devam(); });
      const r = await ctx.startRendering(), l = r.getChannelData(0), s = r.getChannelData(1), o = new Float32Array(l.length * 2); for (let i = 0; i < l.length; i++) { o[2 * i] = l[i]; o[2 * i + 1] = s[i]; }
      const b = new Uint8Array(o.buffer); let t = ''; for (let i = 0; i < b.length; i += 32768) t += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(t);
    }, { n, FPS });
    const d = path.join(CIKTI, 'ses'); fs.mkdirSync(d, { recursive: true }); fs.writeFileSync(path.join(d, ad + '.f32'), Buffer.from(u, 'base64'));
  }
  console.log(ad, tur, n + ' kare', 'iz', await p.evaluate(() => iz())); await kapat();
})().catch(e => { console.error('HATA', ad, tur, e.message); process.exit(1); });
