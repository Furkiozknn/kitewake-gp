# Tanıtım videosu

15 saniyelik dikey (1080x1920, 60 fps) tanıtımı oyunun kendisinden üretir. Görüntü, müzik ve ses `index.html` içinden,
`#test` kancasıyla kare kare alınır; oyunun dosyaları değişmez.

Gerekenler: Node, `playwright` (Chromium ile) ve `ffmpeg`.

```
cd video
node yazi.js
node cek.js muzik ses
for p in zincir atlayis duvar boru takla patlama bitis; do node cek.js $p ses; node cek.js $p kare; done
node birlestir.js
```

Sonuç `video/cikti/kitewake-tanitim.mp4`. Ekran kartı kullanılmaz; 900 karenin çekimi 4 çekirdekte 15 dakika kadar sürer.
Planlar birbirinden bağımsızdır, ikisi üçü aynı anda çekilebilir.

- `zaman.js`: planların sırası ve müzik vuruşu cinsinden süreleri
- `planlar.js`: kamera açıları, başlangıç anları, ağır çekim
- `yazi.js`: ekrandaki yazılar
- `cek.js`: bir planın karelerini ya da sesini alır. İkisinin sonunda yazılan "iz" aynı değilse ses görüntüye uymaz.
- `birlestir.js`: hepsini tek videoda toplar

Rakiplerin ya da yarışın kodu değişirse aynı saniyelerde başka şeyler olur; `planlar.js` içindeki `t0` değerlerini yeniden seçmek gerekir.
