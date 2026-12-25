// Kamera planları; oyun sayfasının içinde çalışır (window.KW, #test kancası).
// t0: planın başladığı yarış saniyesi, hiz: ağır çekim çarpanı, kam(u, P): u plan içinde 0..1, P oyuncunun motoru.
window.KUR = () => {
const { G, frame, mkFrame } = KW, A = mkFrame(), C = mkFrame(), L = (a, b, u) => a + (b - a) * u, E = u => u * u * (3 - 2 * u);
// Kamera yol uzayında durur: ds ileri/geri, dx yana, h yukarı; bakış noktası bs, bx, bh; f görüş açısı, rol yatırma.
const yol = (P, o) => c => { frame(P.d + o.ds, P.x + o.dx, P.h + o.h, A); frame(P.d + (o.bs || 0), P.x + (o.bx || 0), P.h + o.bh, C); c.position.copy(A.p); c.up.copy(A.u).lerp(C.u, .5).normalize(); c.lookAt(C.p); if (o.rol) c.rotateZ(o.rol); return o.f; };
return {
 // zincirle çekilme, alçak arka takip
 zincir:{t0:5.25,hiz:.72,kam:(u,P)=>yol(P,{ds:L(-5.2,-6.4,E(u)),dx:L(-2.6,-1.5,E(u)),h:L(1.1,1.9,E(u)),bs:9,bx:.6,bh:1.3,f:L(66,78,E(u))})},
 // atlayış: önden, alttan; kamera yolun altına inmez
 atlayis:{t0:12.1,hiz:.8,kam:(u,P)=>yol(P,{ds:L(8.5,6.6,u),dx:L(-3.4,2.8,E(u)),h:Math.max(L(.6,-.2,u),.8-P.h),bh:1.2,bs:-1,f:62,rol:L(-.08,.1,u)})},
 // dik duvar: kamera ufka bağlı kalır, yol yana yatar
 duvar:{t0:14.7,hiz:1,kam:(u,P)=>c=>{frame(P.d-L(9,7.5,u),P.x+L(1,-1,u),L(3.4,2.6,u),A);frame(P.d+7,P.x,1.2,C);c.position.copy(A.p);c.up.set(0,1,0).lerp(A.u,.12).normalize();c.lookAt(C.p);return L(78,70,u)}},
 // tünel: arkadan, dönerek
 boru:{t0:21.2,hiz:1.05,kam:(u,P)=>yol(P,{ds:-7,dx:0,h:2.4,bs:10,bh:1.4,f:L(84,98,u),rol:L(-.5,.35,E(u))})},
 // takla halkası: geniş arka takip
 takla:{t0:26.95,hiz:1,kam:(u,P)=>yol(P,{ds:L(-10,-6,u),dx:L(4,1.2,u),h:L(3.8,2,u),bs:8,bh:1,f:L(94,80,u)})},
 // rakibin havaya uçması, ağır çekim
 patlama:{t0:41.75,hiz:.6,kam:(u,P)=>yol(P,{ds:L(-6.6,-6,u),dx:L(-1.9,-.9,u),h:L(2,2.3,u),bs:12,bh:L(1.2,2,u),bx:L(1.6,.7,u),f:L(74,62,u)})},
 // bitiş: logonun arkasında motorun çevresinde dönüş
 bitis:{t0:43.5,hiz:.8,kam:(u,P)=>{const a=L(-2.5,-.9,E(u)),r=L(6.4,8.2,u);return yol(P,{ds:Math.cos(a)*r,dx:Math.sin(a)*r,h:L(1.3,2.2,u),bh:L(2.2,3.4,u),f:62})}},
};
};
