// Yazı katmanları: oyunun kendi yazı tipi ve logosuyla saydam PNG. Büyük harfler elle yazılır, yazı tipi "i"yi noktasız basar.
const path = require('path'), { ac, CIKTI } = require('./sayfa');
const KATMAN = {
  y1: '<div class="y">ÖNDEKİNİ<br><em>KANCALA</em></div>',
  y2: '<div class="y">GEÇERKEN<br><em>HAVAYA UÇUR</em></div>',
  y3: 'LOGO<div class="a"><em>Kitewake GP</em><br>Tarayıcıda ücretsiz oyna</div><div class="u">furkiozknn.github.io/kitewake-gp</div>',
};
const CSS = `html,body{background:transparent!important}body>*:not(#kat){display:none!important}
#kat{position:fixed;inset:0;z-index:99;text-align:center;color:#ecfaff}#kat em{font-style:normal;color:#ceff40}
#kat div{position:absolute;left:0;right:0;paint-order:stroke;-webkit-text-stroke:14px #060818}
#kat .y{top:300px;font:400 118px/1.04 KWTitle;-webkit-text-stroke-width:22px}
#kat svg{position:absolute;left:110px;top:215px;width:860px;height:auto;display:block!important}
#kat .a{top:680px;font:italic 800 58px/1.2 KWBody}#kat .u{top:832px;font:italic 800 50px/1.2 KWBody;color:#ceff40}`;
(async () => {
  const { p, kapat } = await ac(1080, 1920);
  await p.evaluate(css => { KW.rn.setAnimationLoop(null); window.logo = document.getElementById('logo').outerHTML; const s = document.createElement('style'); s.textContent = css; document.head.append(s); const k = document.createElement('div'); k.id = 'kat'; document.body.append(k); }, CSS);
  for (const [ad, h] of Object.entries(KATMAN)) { await p.evaluate(async h => { document.getElementById('kat').innerHTML = h.replace('LOGO', logo); await document.fonts.ready; }, h); await p.waitForTimeout(200); await p.screenshot({ path: path.join(CIKTI, ad + '.png'), omitBackground: true }); }
  await kapat(); console.log('yazılar hazır');
})().catch(e => { console.error('HATA yazi', e.message); process.exit(1); });
