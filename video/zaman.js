// Kurgunun tek kaynağı: planların sırası ve müzik vuruşu cinsinden süresi. Oyunun yarış müziği 138 BPM.
const FPS = 60, SR = 48000, VURUS = 60 / 138;
const PLANLAR = [['zincir', 4], ['atlayis', 4], ['duvar', 4], ['boru', 4], ['takla', 6], ['patlama', 5], ['bitis', 7.5]];
const kare = v => Math.round(v * VURUS * FPS);
let v = 0; const SIRA = PLANLAR.map(([ad, n]) => { const bas = kare(v); v += n; return { ad, bas, n: kare(v) - bas }; });
module.exports = { FPS, SR, SIRA, TOPLAM: kare(v) };
