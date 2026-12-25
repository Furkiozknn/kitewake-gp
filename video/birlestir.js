// Kareleri, yazıları ve sesleri cikti/kitewake-tanitim.mp4 dosyasında birleştirir (ffmpeg gerekir).
const { spawnSync } = require('child_process'), fs = require('fs'), path = require('path'), { CIKTI } = require('./sayfa'), { FPS, SR, SIRA, TOPLAM } = require('./zaman');
const var_ = fs.readdirSync(path.join(CIKTI, 'kare')).filter(f => /^\d{4}\.jpg$/.test(f)).length; if (var_ !== TOPLAM) { console.error(`HATA: ${TOPLAM} kare gerekli, ${var_} var`); process.exit(1); }
const sure = TOPLAM / FPS, YAZI = [['y1', .2, 1.72], ['y2', 9.95, 11.7], ['y3', 12.17, null]]; // giriş ve çıkış saniyesi
const g = ['[0]scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p[v0]'], arg = ['-y', '-v', 'error', '-framerate', FPS, '-i', 'kare/%04d.jpg'];
YAZI.forEach(([ad, a, b], i) => { arg.push('-loop', 1, '-framerate', FPS, '-t', sure, '-i', ad + '.png'); g.push(`[${i + 1}]format=rgba,fade=in:st=${a}:d=0.12:alpha=1${b ? `,fade=out:st=${(b - .12).toFixed(2)}:d=0.12:alpha=1` : ''}[t${i}]`, `[v${i}][t${i}]overlay=enable='between(t,${a},${b || sure})'[v${i + 1}]`); });
for (const ad of ['muzik', ...SIRA.map(x => x.ad)]) arg.push('-f', 'f32le', '-ar', SR, '-ac', 2, '-i', `ses/${ad}.f32`);
const ilk = YAZI.length + 1; g.push(`[v${YAZI.length}]format=yuv420p[v]`, `[${ilk}]atrim=start=0.03,asetpts=PTS-STARTPTS,volume=2.6[m]`);
SIRA.forEach((x, i) => { const d = x.n / FPS + .04; g.push(`[${ilk + 1 + i}]atrim=end=${d.toFixed(4)},afade=in:d=0.006,afade=out:st=${(d - .05).toFixed(4)}:d=0.05,volume=0.62,adelay=${x.bas * SR / FPS}S:all=1[a${i}]`); });
g.push(`[m]${SIRA.map((_, i) => `[a${i}]`).join('')}amix=inputs=${SIRA.length + 1}:normalize=0:duration=longest,atrim=end=${sure},loudnorm=I=-14:TP=-2.5:LRA=9,aresample=${SR},afade=out:st=${sure - .4}:d=0.4[a]`);
arg.push('-filter_complex', g.join(';'), '-map', '[v]', '-map', '[a]', '-t', sure, '-r', FPS, '-c:v', 'libx264', '-preset', 'fast', '-crf', 22, '-maxrate', '20M', '-bufsize', '30M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'kitewake-tanitim.mp4');
const r = spawnSync('ffmpeg', arg.map(String), { cwd: CIKTI, stdio: 'inherit' }); if (r.status) { console.error('HATA: ffmpeg', r.error ? r.error.message : r.status); process.exit(1); }
console.log('hazır:', path.join(CIKTI, 'kitewake-tanitim.mp4'));
