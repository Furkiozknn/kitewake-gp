import * as THREE from 'three';
import { V, rng, clamp } from './core.js';

// Comic look shared by everything: plain sRGB colours, two hard light bands, halftone dots between them, ink lines, indigo haze.
export const rgb = hex => { const c = new THREE.Color(); c.r = ((hex >> 16) & 255) / 255; c.g = ((hex >> 8) & 255) / 255; c.b = (hex & 255) / 255; return c; };
function noiseTex(n = 256) {
  const r = rng(77), out = new Uint8Array(n * n * 4), layer = q => { const g = new Float32Array(q * q); for (let i = 0; i < g.length; i++) g[i] = r(); return (x, y) => { const fx = x * q / n, fy = y * q / n, a = fx | 0, b = fy | 0; let u = fx - a, v = fy - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const A = g[(b % q) * q + a % q], B = g[(b % q) * q + (a + 1) % q], C = g[((b + 1) % q) * q + a % q], D = g[((b + 1) % q) * q + (a + 1) % q]; return (A + (B - A) * u) * (1 - v) + (C + (D - C) * u) * v; }; };
  const ch = [0, 1, 2, 3].map(() => [layer(8), layer(16), layer(32), layer(64)]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let c = 0; c < 4; c++) { const l = ch[c]; out[(y * n + x) * 4 + c] = 255 * clamp((l[0](x, y) * .5 + l[1](x, y) * .27 + l[2](x, y) * .15 + l[3](x, y) * .08 - .5) * 1.5 + .5); }
  const t = new THREE.DataTexture(out, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
export const MOON = V(.42, .3, -1).normalize();       // where the moon hangs
export const U = {
  uTime: { value: 0 }, uMoon: { value: MOON }, uSun: { value: V(.45, .82, -.5).normalize() }, uRes: { value: new THREE.Vector2(1, 1) }, uDot: { value: 5 }, uPx: { value: 1 }, uNoise: { value: noiseTex() },
  uLit: { value: rgb(0xE6F2FF) }, uShd: { value: rgb(0x464FA8) }, uFogC: { value: rgb(0x2B2F7E) }, uFog: { value: .00072 }, uSpeed: { value: 0 }, uFlash: { value: 0 },
};
// Horizon colour in a direction; the haze fades into exactly this, so far things never pop.
export const SKY = `
uniform vec3 uMoon,uFogC; uniform float uTime;
vec3 skyBase(vec3 d){ float h=max(d.y,0.); vec3 c=mix(uFogC*1.12+vec3(.05,.01,.05),vec3(.115,.12,.36),smoothstep(0.,.22,h)); c=mix(c,vec3(.043,.067,.19),smoothstep(.18,.7,h)); float m=max(dot(d,uMoon),0.); float m2=m*m,m4=m2*m2,m8=m4*m4,m16=m8*m8; return c+vec3(.16,.2,.34)*(m8*m4*m2)+vec3(.1,.14,.2)*(m16*m16*m16*m8*m4); }`;
const HAZE = `vec3 haze(vec3 c,vec3 toP,float dist,float k){ float f=1.-exp(-dist*uFog*k); vec3 d=toP/dist; return mix(c,skyBase(normalize(vec3(d.x,max(d.y,0.)+.02,d.z))),f); }`;
const LIGHT = `
uniform vec3 uLit,uShd,uSun; uniform float uDot;
float dots(vec2 fc){ vec2 q=mat2(.707,-.707,.707,.707)*fc/uDot; return length(fract(q)-.5); }
vec3 band(vec3 N,float dd){ float d=dot(N,uSun); float a=smoothstep(-.02,.02,d-.04),b=smoothstep(-.02,.02,d-.6);
  float ht=(1.-a)*step(dd,.52*smoothstep(-.62,.06,d))*.34, ht2=a*(1.-b)*step(dd,.45*smoothstep(.18,.62,d))*.18;
  return mix(uShd,uLit,clamp(a*.72+ht+ht2+b*.28,0.,1.)); }`;

// ---------- harbour: aE carries the distance to the face edges, aK the surface kind ----------
const WV = `
attribute vec4 aCol,aE; attribute float aK; varying vec3 vN,vW; varying vec4 vC,vE; flat varying int vK;
#ifdef USE_INSTANCING_COLOR
varying vec3 vI;
#endif
void main(){ vec4 p=vec4(position,1.); vec3 n=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p; n=mat3(instanceMatrix)*n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    vI=instanceColor;
  #endif
  vec4 w=modelMatrix*p; vW=w.xyz; vN=mat3(modelMatrix)*n; vC=aCol; vE=aE; vK=int(aK+.5); gl_Position=projectionMatrix*viewMatrix*w; }`;
const WF = `
varying vec3 vN,vW; varying vec4 vC,vE; flat varying int vK; uniform float uFog,uFlash; uniform vec3 cameraPosition2; uniform sampler2D uNoise;
#ifdef CHAIN
varying vec3 vI;
#endif
${SKY}${HAZE}${LIGHT}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N; vec3 E=vW-cameraPosition; float dist=length(E); vec3 c=vC.rgb; float em=vC.a;
  #ifdef CHAIN
    c*=vI;
  #endif
  vec2 e=vE.xy, s=vE.zw; vec2 q=min(e,s-e); float px=max(length(vec2(dFdx(e.x),dFdy(e.x))),length(vec2(dFdx(e.y),dFdy(e.y)))); float ed=min(q.x,q.y); float fade=1.-smoothstep(.35,1.6,px);
  #ifdef LAT
  if(vK==4){ vec2 g=e/min(s.x,s.y); float t=min(s.x,s.y); vec2 k=abs(fract(g)-.5); float br=min(abs(k.x-k.y),abs(1.-k.x-k.y))*t; float w=max(.16*min(t,2.),px*.7); if(ed>w*1.3&&br>w*.8&&px<1.4) discard; if(br<=w*.8&&ed>w*1.3) c*=.72; }
  #endif
  float ink=0.;
  if(em<.5){
    if(vK==1){ float r=sin(e.x*(s.x>4.?7.2:9.)); c*=mix(1.,.82+.22*smoothstep(-.15,.15,r),fade); float rust=texture2D(uNoise,e*.11+vC.rg).r; c=mix(c,vec3(.36,.18,.2),smoothstep(.7,.72,rust)*.5*fade); }
    else if(vK==2){ vec2 w=vec2(e.x/2.4,e.y/2.6); vec2 f=fract(w); float on=step(.42,fract(sin(dot(floor(w)+floor(s*3.),vec2(12.9898,78.233)))*43758.5453)); float in_=step(.2,f.x)*step(f.x,.8)*step(.28,f.y)*step(f.y,.74)*step(.6,ed); vec3 wc=mix(vec3(1.,.83,.45),vec3(.45,.95,1.),step(.72,fract(sin(dot(floor(w),vec2(39.3,11.1)))*2333.7))); c=mix(c,mix(c*.45,wc,on),in_); em=max(em,in_*on*.92); }
    else if(vK==3){ float st=step(.5,fract((e.x+e.y)/2.2)); c=mix(vec3(.05,.06,.14),vec3(1.,.8,.12),st); }
    ink=(1.-smoothstep(px*.9+.02,px*1.9+.05,ed))*fade;
  }
  if(vK==5) em*=.25+.75*step(.5,fract(uTime*.8+vW.x*.013));
  vec3 L=band(N,dots(gl_FragCoord.xy)); vec3 col=c*L; col*=1.-ink*.78;
  float gl=smoothstep(26.,0.,vW.y)*.5; col+=vec3(.05,.13,.2)*gl*(1.-em); 
  #ifdef CHAIN
    em=.62; float sh=.34+.66*step(.25,N.y*.6+N.x*.5+.2),ln=(1.-smoothstep(.014+px*.4,.022+px,ed))*step(px,.05); c*=mix(sh,1.,.35)*(1.-ln*.92); col=c;
  #endif
  col=mix(col,c*(1.05+.35*em),em); col+=uFlash*vec3(.12,.12,.16);
  col=haze(col,E,dist,1.-em*.6); gl_FragColor=vec4(col,1.);
}`;
export function worldMat(o = {}) { return new THREE.ShaderMaterial({ vertexShader: WV, fragmentShader: WF.replace('uniform vec3 cameraPosition2;', ''), side: o.double ? THREE.DoubleSide : THREE.FrontSide, defines: o.chain ? { CHAIN: 1 } : o.lat ? { LAT: 1 } : {}, uniforms: { ...U } }); }

// ---------- bikes: one draw call per bike, moved by up to 18 bone matrices ----------
export const NB = 18;
const BV = `
attribute vec4 aCol; attribute float aB; uniform mat4 uB[${NB}]; varying vec3 vN,vW; varying vec4 vC; varying float vY;
void main(){ mat4 b=uB[int(aB+.5)]; vec4 w=b*vec4(position,1.); vW=w.xyz; vN=mat3(b)*normal; vC=aCol; vY=position.y; gl_Position=projectionMatrix*viewMatrix*w; }`;
const BF = `
varying vec3 vN,vW; varying vec4 vC; varying float vY; uniform float uFog,uHit,uGhost,uHeat,uShield,uFill; uniform vec3 uSideL,uSideR,uAcc; ${SKY}${HAZE}${LIGHT}
void main(){
  float dd=dots(gl_FragCoord.xy); if(uGhost>0.&&dd<.5*uGhost) discard;
  vec3 N=normalize(vN),E=vW-cameraPosition; float dist=length(E); vec3 D=E/dist; float em=vC.a; vec3 L=band(N,dd); vec3 c=vC.rgb*L; float fr=1.-max(dot(N,-D),0.);
  float l=max(dot(N,uSideL),0.),r=max(dot(N,uSideR),0.); c+=vec3(.16,.92,.98)*smoothstep(.5,.54,l*.55+fr*.42)*.42*step(.12,l); c+=vec3(1.,.16,.43)*smoothstep(.5,.54,r*.55+fr*.42)*.42*step(.12,r);
  c+=vC.rgb*uFill*(.45+.55*step(.62+(dd-.3)*.25,1.-fr));                 // soft light from the camera, so the back of a bike stays readable
  c+=step(.965,dot(reflect(-uSun,N),-D))*.55*(1.-em); vec3 g=vC.rgb; if(vC.a>.02&&vC.a<.3){ g=mix(vC.rgb,vec3(1.,.35,.1),uHeat); em=uHeat*.9; }
  c=mix(c,g*1.18,em); c=mix(c,vec3(1.,.97,.86),uHit); c=mix(c,vec3(.2,1.,.98),uShield*step(.52,fr));
  gl_FragColor=vec4(haze(c,E,dist,.8*(1.-em*.5)),1.);
}`;
const IV = `
attribute vec3 aS; attribute float aB; uniform mat4 uB[${NB}]; uniform vec2 uRes; uniform float uPx,uW; varying vec3 vW;
void main(){ mat4 b=uB[int(aB+.5)]; vec4 w=b*vec4(position,1.); vW=w.xyz; vec3 n=normalize(mat3(b)*aS); float dist=length(w.xyz-cameraPosition); vec4 c=projectionMatrix*viewMatrix*w; vec2 e=(projectionMatrix*viewMatrix*vec4(n,0.)).xy; c.xy+=normalize(e+1e-5)*uW*uPx*clamp(16./dist,.3,1.15)*2./uRes*c.w; c.z+=.0006*c.w; gl_Position=c; }`;
const IF = `varying vec3 vW; uniform float uFog,uGhost; uniform vec3 uInk; ${SKY}${HAZE} uniform float uDot; void main(){ if(uGhost>0.){ vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/uDot; if(length(fract(q)-.5)<.5*uGhost) discard; } vec3 E=vW-cameraPosition; gl_FragColor=vec4(haze(uInk,E,length(E),.8),1.); }`;
export function bikeMats() {
  const B = { value: Array.from({ length: NB }, () => new THREE.Matrix4()) }, own = { uB: B, uHit: { value: 0 }, uGhost: { value: 0 }, uHeat: { value: 0 }, uShield: { value: 0 }, uFill: { value: .16 }, uSideL: { value: V(-1, .2, 0) }, uSideR: { value: V(1, .2, 0) }, uAcc: { value: rgb(0xffffff) } };
  return { bones: B.value, u: own, body: new THREE.ShaderMaterial({ vertexShader: BV, fragmentShader: BF, uniforms: { ...U, ...own }, side: THREE.DoubleSide }), ink: new THREE.ShaderMaterial({ vertexShader: IV, fragmentShader: IF, uniforms: { ...U, ...own, uW: { value: 3.1 }, uInk: { value: rgb(0x060818) } }, side: THREE.BackSide }) };
}

// ---------- wet road. aR: metres along, metres across, half width, curvature ----------
const RV = `attribute vec4 aR; attribute float aT; varying vec4 vR; varying vec3 vN,vW; varying float vT; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normal; vR=aR; vT=aT; gl_Position=projectionMatrix*viewMatrix*w; }`;
const RF = `
varying vec4 vR; varying vec3 vN,vW; varying float vT; uniform float uFog,uSpeed; uniform sampler2D uNoise; ${SKY}${HAZE}
uniform float uDot;
float line(float d,float w,float a){ return 1.-smoothstep(w-a,w+a,abs(d)); }
void main(){
  float s=vR.x,x=vR.y,hw=vR.z,k=vR.w; vec3 E=vW-cameraPosition; float dist=length(E); vec3 D=E/dist,N=normalize(vN); bool under=dot(N,D)>0.; float ax=fwidth(x)*1.2+.012, as_=fwidth(s)*1.1+.02;
  if(under&&vT<.5){ float rib=step(.86,fract(s/8.)); gl_FragColor=vec4(haze(mix(vec3(.075,.09,.24),vec3(.13,.16,.38),rib),E,dist,1.),1.); return; }
  if(under){ float rib=smoothstep(.8,.82,fract(s/14.)); vec3 c=mix(vec3(.12,.15,.38),vec3(.2,.26,.56),rib)*(.6+.4*step(0.,-N.y)); c=mix(c,vec3(.16,.92,.98),step(.93,fract(s/14.))*.9); gl_FragColor=vec4(haze(c,E,dist,1.),1.); return; }
  float n1=texture2D(uNoise,vec2(x*.05,s*.013)).r,n2=texture2D(uNoise,vec2(x*.21,s*.06)).g; float wet=smoothstep(.42,.45,n1);
  vec3 c=mix(vec3(.07,.085,.225),vec3(.095,.115,.3),smoothstep(.5,.52,n2)); c=mix(c,vec3(.05,.066,.185),wet);
  vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/uDot; float dd=length(fract(q)-.5);
  float gz=pow(1.-abs(dot(N,D)),3.);                                   // grazing angle: far road mirrors more
  // neon mirrored in the wet surface: cyan from the left, pink from the right, cut into hard steps
  float lamp=.55+.45*cos(s*.2618); float jag=(n2-.5)*3.6*(.35+wet);
  float l=exp(-(x+hw+jag)/(3.2+wet*3.4))*(.55+.6*lamp),r=exp(-(hw-x+jag)/(3.2+wet*3.4))*(.55+.6*lamp);
  l=floor(l*4.+.35+step(dd,.3)*.35)/4.; r=floor(r*4.+.35+step(dd,.3)*.35)/4.; c+=vec3(.05,.62,.74)*l*(.5+.5*gz)+vec3(.8,.07,.3)*r*(.5+.5*gz);
  vec3 rf=reflect(D,N); rf.xz+=(n2-.5)*.22; float m=max(dot(normalize(rf),uMoon),0.); c+=vec3(.75,.86,1.)*(smoothstep(.93,.94,m)*.38+smoothstep(.975,.98,m)*.4)*(.35+.65*wet)*step(vT,.5);
  // painted lines
  float tube=vT; float dash=smoothstep(.0,as_/9.,fract(s/18.))*(1.-smoothstep(.42,.42+as_/18.,fract(s/18.))); vec3 ice=vec3(.92,.98,1.);
  if(tube<.5){ c=mix(c,ice,(line(x-hw*.34,.11,ax)+line(x+hw*.34,.11,ax))*dash*.9); c=mix(c,vec3(.16,.92,.98)*1.1,line(x+hw-.55,.2,ax)); c=mix(c,vec3(1.,.16,.43)*1.1,line(x-hw+.55,.2,ax));
    // big chevrons on the outside half of a bend
    float kk=abs(k); if(kk>.0016){ float sd=-sign(k); float cx=x*sd; float u=fract((s-abs(cx-hw*.62)*1.1)/22.); float on=step(hw*.36,cx)*step(cx,hw*.88)*step(u,.3); float run=.55+.45*step(.5,fract(s/66.-uTime*2.2)); c=mix(c,vec3(.81,1.,.25),on*smoothstep(.0016,.0026,kk)*run*.85); }
  } else { float a=x/hw*3.14159; float seg=fract(s/20.); float ring=step(.9,seg); vec3 rc=mix(vec3(.16,.92,.98),vec3(1.,.16,.43),.5-.5*cos(a)); c=mix(c,rc*1.1,ring*(.75+.25*sin(s*.05-uTime*6.))); c=mix(c,ice*.8,line(abs(a)-.52,.012,ax*.12)*dash); c=mix(c,vec3(.81,1.,.25)*.9,step(2.9,abs(a))*step(fract((s-abs(3.14159-abs(a))*16.)/26.),.22)*.8); c+=rc*.07; }
  // start line
  float st=min(s,6100.-s); if(st<3.2){ float ck=mod(floor(x/1.6)+floor((s+10.)/1.6),2.); c=mix(vec3(.03,.04,.12),ice,ck); }
  float joint=line(fract(s/24.)-.5,.0035+as_/48.,as_/40.)*.4; c*=1.-joint*(1.-tube);
  gl_FragColor=vec4(haze(c,E,dist,.9),1.);
}`;
export const roadMat = () => new THREE.ShaderMaterial({ vertexShader: RV, fragmentShader: RF, side: THREE.DoubleSide, uniforms: { ...U } });

// ---------- light strips, pads, magnet strips, stripes: flat glowing paint. aP: u, v, kind, phase ----------
const PV = `attribute vec4 aP; varying vec4 vP; varying vec3 vW; void main(){ vP=aP; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const PF = `
varying vec4 vP; varying vec3 vW; uniform float uFog; uniform sampler2D uNoise; ${SKY}${HAZE}
void main(){ float u=vP.x,v=vP.y; int k=int(vP.z+.5); vec3 c; float a=1.; vec3 cy=vec3(.16,.92,.98),pk=vec3(1.,.16,.43),li=vec3(.81,1.,.25);
  if(k==0){ c=mix(cy,vec3(.85,1.,1.),step(abs(v-.5),.2)); }
  else if(k==1){ c=mix(pk,vec3(1.,.82,.9),step(abs(v-.5),.2)); }
  else if(k==2){ float e=min(min(u,1.-u)*5.4,min(v,1.-v)*15.); float ch=fract(v*3.-abs(u-.5)*1.3-uTime*2.6); c=mix(vec3(.02,.3,.38),mix(cy,vec3(.9,1.,1.),step(.62,ch)),step(.45,ch)); c=mix(c,vec3(.9,1.,1.),step(e,.22)); }
  else if(k==3){ float z=texture2D(uNoise,vec2(u*1.5,v*3.-uTime*.7)).r; float b=step(abs(fract(v*14.+uTime*1.4)-.5),.16); c=mix(vec3(.2,.05,.36),vec3(.62,.2,1.),b); c=mix(c,vec3(1.,.75,1.),step(abs(z-.5),.018)); c=mix(c,pk,step(min(u,1.-u),.035)); }
  else if(k==4){ float st=step(.5,fract((u*vP.w+v*3.)*.5)); c=mix(vec3(.05,.06,.15),vec3(1.,.78,.12),st); a=1.; float e=min(v,1.-v); c=mix(c,vec3(1.,.9,.5),step(e,.06)); }
  else if(k==5){ float ch=fract(u*2.-abs(v-.5)*1.1-uTime*1.8); c=mix(vec3(.07,.09,.24),li,step(.5,ch)); c=mix(c,vec3(.02,.03,.09),step(min(min(u,1.-u)*4.,min(v,1.-v)),.07)); }
  else { c=li; }
  vec3 E=vW-cameraPosition; gl_FragColor=vec4(haze(c,E,length(E),.45),a); }`;
export const paintMat = () => new THREE.ShaderMaterial({ vertexShader: PV, fragmentShader: PF, side: THREE.DoubleSide, uniforms: { ...U }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

// ---------- sea ----------
const SV = `varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SF = `
varying vec3 vW; uniform float uFog; uniform sampler2D uNoise; ${SKY}${HAZE}
void main(){ vec3 E=vW-cameraPosition; float dist=length(E); vec3 D=E/dist; float f=1.-smoothstep(200.,1500.,dist); vec2 p=vW.xz;
  float a=texture2D(uNoise,p*.0042+vec2(uTime*.006,uTime*.004)).r,b=texture2D(uNoise,p*.013-vec2(uTime*.013,-uTime*.009)).g,d=texture2D(uNoise,p*.05+vec2(uTime*.03,0.)).b; float h=a*.5+b*.35+d*.15*f;
  vec3 c=mix(vec3(.035,.06,.19),vec3(.055,.1,.28),smoothstep(.47,.49,h)); c=mix(c,vec3(.09,.17,.42),smoothstep(.57,.585,h)); c=mix(c,vec3(.55,.75,.95),smoothstep(.668,.675,h)*f*.8);
  vec3 N=normalize(vec3((b-.5)*.5+(d-.5)*.3*f,1.,(a-.5)*.5+(d-.5)*.3*f)); vec3 r=reflect(D,N); r.y=abs(r.y); vec2 mr=normalize(uMoon.xz),dr=normalize(D.xz); float az=dot(mr,dr); float path=smoothstep(.978+.016*(1.-smoothstep(0.,900.,dist)),1.,az); float gl=step(.62-path*.26,b*.55+d*.45); c=mix(c,vec3(.82,.92,1.),gl*path*.9*step(.12,path));
  float str=texture2D(uNoise,vec2(p.x*.02,p.y*.0035)).a; c+=vec3(.05,.55,.66)*step(.66,str)*step(.5,b)*.5; float st2=texture2D(uNoise,vec2(p.x*.0035+.4,p.y*.021)).b; c+=vec3(.75,.06,.3)*step(.68,st2)*step(.52,d)*.5;
  gl_FragColor=vec4(haze(c,E,dist,.8),1.); }`;
export const seaMat = () => new THREE.ShaderMaterial({ vertexShader: SV, fragmentShader: SF, uniforms: { ...U } });

// ---------- sky dome: huge pale moon, stars, layered indigo clouds, two rows of city ----------
const KV = `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`;
const KF = `
varying vec3 vD; uniform sampler2D uNoise; uniform float uDot; ${SKY}
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){ vec3 d=normalize(vD); vec3 c=skyBase(d); float az=atan(d.x,-d.z),el=asin(clamp(d.y,-1.,1.)); vec2 q=mat2(.707,-.707,.707,.707)*gl_FragCoord.xy/uDot; float dd=length(fract(q)-.5);
  // stars
  vec2 g=vec2(az*46.,el*46.),id=floor(g); float r=h1(id.x*3.1+id.y*57.7); vec2 o=vec2(h1(r*91.),h1(r*17.))*.7+.15; float st=step(.8,r)*step(length(fract(g)-o),.035+.06*h1(r*7.)); c+=st*smoothstep(.1,.35,el)*vec3(.8,.9,1.)*(.6+.4*sin(uTime*2.+r*90.));
  // moon
  vec3 mu=normalize(cross(uMoon,vec3(0.,1.,0.))),mv=cross(mu,uMoon); vec2 m=vec2(dot(d,mu),dot(d,mv))/.235; float ml=length(m); if(dot(d,uMoon)>0.){ float cr=texture2D(uNoise,m*.23+.31).r,cq=texture2D(uNoise,m*.5+.1).g; vec3 mc=mix(vec3(.94,.98,1.),vec3(.76,.85,.98),smoothstep(.53,.55,cr)); mc=mix(mc,vec3(.66,.77,.95),smoothstep(.61,.62,cq)*.8); float sh=dot(m,vec2(.6,-.5)); mc=mix(mc,vec3(.62,.72,.95),step(.42,sh)*.45+step(.1,sh)*step(dd,.32)*.25); float in_=1.-smoothstep(.992,1.,ml); c+=vec3(.3,.38,.6)*(1.-smoothstep(1.,1.34,ml))*.5; c+=vec3(.2,.26,.5)*(1.-step(1.17,ml))*.35; c=mix(c,mc,in_); }
  // clouds: three hard-edged layers, each darker and closer
  for(int i=0;i<3;i++){ float fi=float(i); float n=texture2D(uNoise,vec2(az*(.3+fi*.09)+uTime*(.0012+.0008*fi)+fi*.37,el*(1.25+fi*.3)+fi*.21)).r*.65+texture2D(uNoise,vec2(az*(1.1+fi*.3)+fi*.7,el*3.4)).g*.35; float bnd=smoothstep(.03,.1+fi*.02,el)*(1.-smoothstep(.2-fi*.035,.5-fi*.09,el)); float v=n*bnd+(.1-abs(el-(.2-fi*.055)))*.55; float e=smoothstep(.44,.45,v); vec3 cc=mix(vec3(.27,.27,.62),vec3(.13,.14,.4),fi*.5); cc=mix(cc,cc*1.55+vec3(.08,.1,.16),smoothstep(.44,.45,v)*(1.-smoothstep(.47,.485,v))); c=mix(c,cc,e*.92); }
  // skyline
  for(int i=0;i<2;i++){ float fi=float(i); float w=fi<.5?34.:21.; float a=az*w+fi*9.,ci=floor(a),fx=fract(a); float hh=h1(ci+fi*31.); float ht=(.018+.075*hh*hh+.02*h1(ci*1.7))*(1.+.5*sin(az*3.+fi*2.))*(fi<.5?1.15:.8)+.012; float inb=step(el,ht)*step(-.05,el); if(h1(ci*2.3)>.72){ inb=max(inb,step(abs(fx-.5),.03)*step(el,ht+.03)); } vec3 bc=mix(vec3(.15,.17,.46),vec3(.085,.1,.31),fi); vec2 wn=vec2(fx*7.,el*230.); float lit=step(.72,h1(floor(wn.x)+floor(wn.y)*13.+ci*7.7))*step(.25,fract(wn.x))*step(.35,fract(wn.y))*step(el,ht-.004); vec3 lc=mix(vec3(1.,.8,.45),mix(vec3(.2,.95,1.),vec3(1.,.3,.55),step(.5,h1(ci*9.1))),step(.6,h1(ci*4.7))); bc=mix(bc,lc,lit*(.4+.4*fi)); bc=mix(bc,bc+vec3(.12,.1,.2),smoothstep(.05,0.,el)*.6); c=mix(c,bc,inb); }
  gl_FragColor=vec4(c,1.); }`;
// The same sky painted once into a wide picture, for tablets and phones: row v holds the height .55v+.45v*v, so the skyline gets most of the rows.
const SKT = new THREE.WebGLRenderTarget(4096, 1024, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
export function bakeSky(rn) {
  const big = Math.min(4096, rn.capabilities.maxTextureSize); SKT.setSize(big, 1024); const m = new THREE.ShaderMaterial({ uniforms: { ...U, uDot: { value: 5 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader: KF.replace('varying vec3 vD;', 'varying vec2 vU;').replace('vec3 d=normalize(vD);', 'float A=(vU.x-.5)*6.2831853,B=-.06+1.6308*(.55*vU.y+.45*vU.y*vU.y); vec3 d=vec3(sin(A)*cos(B),sin(B),-cos(A)*cos(B));') });
  const g = new THREE.PlaneGeometry(2, 2), q = new THREE.Mesh(g, m), sc = new THREE.Scene(), old = rn.getRenderTarget(); q.frustumCulled = false; sc.add(q); rn.setRenderTarget(SKT); rn.render(sc, new THREE.Camera()); rn.setRenderTarget(old); g.dispose(); m.dispose();
}
export const skyMatLite = () => new THREE.ShaderMaterial({ vertexShader: KV, side: THREE.BackSide, depthWrite: false, uniforms: { uSkyT: { value: SKT.texture } }, fragmentShader: `varying vec3 vD; uniform sampler2D uSkyT; void main(){ vec3 d=normalize(vD); float t=clamp((asin(clamp(d.y,-1.,1.))+.06)/1.6308,0.,1.); gl_FragColor=vec4(texture2D(uSkyT,vec2(atan(d.x,-d.z)/6.2831853+.5,(-.55+sqrt(.3025+1.8*t))/.9)).rgb,1.); }` });
export const skyMat = () => new THREE.ShaderMaterial({ vertexShader: KV, fragmentShader: KF, uniforms: { ...U }, side: THREE.BackSide, depthWrite: false });
