// Tek dosyalık index.html üretir.
// Kullanım: node build.mjs <node_modules klasörü> [--dev] [--out <dosya>] [--giris <js>]
//   Gerekenler: three 0.188 ve esbuild. Yazı tipleri (Bangers, Barlow Condensed) bu klasördedir.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
const here = dirname(fileURLToPath(import.meta.url)), nm = resolve(process.argv[2] || join(here, 'node_modules')), dev = process.argv.includes('--dev'), arg = n => { const i = process.argv.indexOf(n); return i > 0 ? resolve(process.argv[i + 1]) : null; };
const hedef = arg('--out') || join(here, '..', 'index.html'), esbuild = createRequire(pathToFileURL(join(nm, 'x.js')))('esbuild'), r = f => readFileSync(join(here, f), 'utf8'), b64 = f => readFileSync(join(here, f)).toString('base64');
const out = await esbuild.build({ entryPoints: [arg('--giris') || join(here, 'main.js')], bundle: true, format: 'iife', minify: !dev, write: false, target: 'es2020', legalComments: 'none', alias: { K: here, three: join(nm, 'three/build/three.module.js') }, logLevel: 'warning', charset: 'utf8' });
const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--'), css = (await esbuild.transform(r('style.css'), { loader: 'css', minify: !dev })).code;
const fonts = [['KWTitle', 'bangers.woff2', 'normal', 400], ['KWTitle', 'bangers-tr.woff2', 'normal', 400, 1], ['KWBody', 'barlow-700i.woff2', 'italic', 700], ['KWBody', 'barlow-700i-tr.woff2', 'italic', 700, 1], ['KWBody', 'barlow-800i.woff2', 'italic', 800], ['KWBody', 'barlow-800i-tr.woff2', 'italic', 800, 1]].map(([n, f, st, w, ext]) => `@font-face{font-family:${n};font-style:${st};font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64(f)}) format('woff2')${ext ? ';unicode-range:U+0100-02FF,U+1E00-1EFF' : ''}}`).join('\n');
const lic = `Kitewake GP - Chainbreakers\nCode, models, shaders and sounds were made for this game.\n\n=== three.js (MIT) ===\n${readFileSync(join(nm, 'three/LICENSE'), 'utf8')}\n=== Bangers (SIL OFL 1.1) ===\n${r('OFL-bangers.txt')}\n=== Barlow Condensed (SIL OFL 1.1) ===\n${r('OFL-barlow.txt')}`.replace(/--+/g, m => '='.repeat(m.length));
const html = `<!doctype html>
<html lang="en" translate="no"><head><meta charset="utf-8"><meta name="google" content="notranslate"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>Kitewake GP — Chainbreakers</title><meta name="description" content="Rocket bikes, harpoons and saws. Three laps. Finish first."><meta property="og:type" content="website"><meta property="og:title" content="Kitewake GP — Chainbreakers"><meta property="og:description" content="Rocket bikes, harpoons and saws. Three laps. Finish first."><meta property="og:url" content="https://furkiozknn.github.io/kitewake-gp/"><meta property="og:image" content="https://furkiozknn.github.io/kitewake-gp/yayin/gamejolt-kapak.jpg"><meta property="og:image:width" content="1920"><meta property="og:image:height" content="1080"><meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0b1130"><link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%230b1130'/%3E%3Crect x='3' y='11' width='14' height='10' rx='5' fill='none' stroke='%23ecfaff' stroke-width='3'/%3E%3Crect x='17' y='11' width='12' height='10' rx='5' fill='none' stroke='%23ff286e' stroke-width='3'/%3E%3C/svg%3E">
<!--
${lic}
-->
<style>${fonts}
${css}</style></head>
<body><canvas id="gl"></canvas><div id="boot"><b>CHAINBREAKERS</b><i><u></u></i></div><noscript>This game needs JavaScript.</noscript><script>${js}</script></body></html>
`;
writeFileSync(hedef, html); console.log(hedef, (html.length / 1024).toFixed(0) + ' KB', /https?:\/\/(?!www\.w3\.org|scripts\.sil\.org|openfontlicense|github\.com)[^"'\s)]+/.exec(html.replace(/<!--[\s\S]*?-->/, ''))?.[0] || 'dış adres yok');
