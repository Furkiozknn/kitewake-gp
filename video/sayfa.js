// Oyunu test kipinde, sabit tohumla açar. Aynı tohum ve aynı adımlar her seferinde aynı yarışı verir.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const CIKTI = path.join(__dirname, 'cikti');

// Ses motorunun rastgele sayıları yarışın akışını kaydırır; oyunun kopyasında sabitlenir, index.html değişmez.
function kopya() {
  let h = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  for (const [ne, yerine] of [[/Math\.random\(\)\*\.08/g, '.04'], [/Math\.random\(\)(\*[\w$]+\.duration)/g, '.37$1']]) {
    if ((h.match(ne) || []).length !== 1) throw new Error('index.html değişmiş, ses yaması uymuyor: ' + ne);
    h = h.replace(ne, yerine);
  }
  fs.mkdirSync(CIKTI, { recursive: true });
  const y = path.join(CIKTI, `oyun-${process.pid}.html`); fs.writeFileSync(y, h); return y;
}

async function ac(w, h, hazirla, arg) {
  const dosya = kopya();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => console.error('sayfa hatası:', e.message));
  await p.addInitScript(() => {
    const mk = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.tohum = x => { Math.random = mk(x); }; tohum(7);
  });
  if (hazirla) await p.addInitScript(hazirla, arg);
  await p.goto('file://' + dosya + '#test');
  await p.waitForFunction(() => window.KW, null, { timeout: 40000 }); await p.waitForTimeout(500);
  return { p, kapat: async () => { await b.close(); fs.unlinkSync(dosya); } };
}
module.exports = { ac, CIKTI };
