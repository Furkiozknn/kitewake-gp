import { save } from './core.js';
const T = {
  goal: ['3 LAPS. FINISH FIRST.', '3 TUR. İLK SEN BİTİR.'], race: ['START RACE', 'YARIŞA BAŞLA'], hint: ['Hook a rival, get pulled up, let go on green.', 'Rakibi kancala, yanına çekil, yeşilde bırak.'],
  d0: ['EASY', 'KOLAY'], d1: ['MEDIUM', 'ORTA'], d2: ['HARD', 'ZOR'], b0: ['SPEED', 'HIZ'], b1: ['TURNING', 'DÖNÜŞ'], b2: ['SHIELD', 'KALKAN'],
  redsnap: ['CHOPPER', 'CHOPPER'], mako: ['DRIFTER', 'KAYICI'], bolt: ['SCRAMBLER', 'ARAZİ'], howler: ['DRAGSTER', 'DRAGSTER'], needle: ['SPEEDER', 'SÜRATLİ'], brutus: ['BRUISER', 'ZIRHLI'],
  pistols: ['TWIN PISTOLS', 'ÇİFT TABANCA'], scrap: ['SCRAP BUCKSHOT', 'HURDA SAÇMA'], burst: ['BURST RIFLE', 'ÜÇLÜ TÜFEK'], minigun: ['MINIGUN', 'DÖNER MAKİNELİ'], rail: ['RAIL SPIKES', 'RAY ÇİVİSİ'], cannons: ['TWIN CANNONS', 'ÇİFT TOP'],
  fire: ['FIRE', 'ATEŞ'], boost: ['BOOST', 'TURBO'], hook: ['HOOK', 'KANCA'], rel: ['LET GO', 'BIRAK'], saw: ['SAWS', 'TESTERE'], cut: ['CUT', 'KES'],
  go: ['GO!', 'BAS!'], relnow: ['RELEASE NOW', 'ŞİMDİ BIRAK'], cutnow: ['CUT NOW', 'ŞİMDİ KES'], hooked: ['HOOKED! CUT IT', 'KANCALANDIN! KES'], hot: ['OVERHEATED', 'MOTOR ISINDI'], perfect: ['PERFECT!', 'MÜKEMMEL!'], lap: ['LAP {0}', 'TUR {0}'], last: ['LAST LAP!', 'SON TUR!'], sprint: ['FINAL SPRINT', 'SON DÜZLÜK'], wreck: ['WIPEOUT', 'DEVRİLDİN'], splash: ['TOO SLOW!', 'YAVAŞ KALDIN!'], ko: ['{0} IS OUT', '{0} DEVRİLDİ'],
  cargo: ['CARGO', 'YÜK'], chain: ['CHAIN', 'ZİNCİR'], magnet: ['MAGNET', 'MIKNATIS'], gap: ['GAP', 'BOŞLUK'], cMag: ['BOOST', 'TURBO BAS'], cCargo: ['DODGE OR SHOOT THE LOCK', 'KAÇ YA DA KİLİDİ VUR'], cChain: ['GO AROUND OR CUT', 'YANDAN GEÇ YA DA KES'], cGap: ['KEEP YOUR SPEED', 'HIZINI KORU'],
  hSteer: ['SLIDE TO STEER', 'KAYDIR, YÖN VER'], hSteerK: ['A  D   STEER', 'A  D   YÖN VER'], hBoost: ['HOLD BOOST', 'TURBOYA BASILI TUT'], hBoostK: ['HOLD SHIFT   BOOST', 'SHIFT BASILI TUT   TURBO'], hHook: ['TAP HOOK', 'KANCAYA BAS'], hHookK: ['X   HOOK', 'X   KANCA'], hRel: ['GREEN? TAP AGAIN', 'YEŞİLDE YİNE BAS'], hRelK: ['GREEN?  X AGAIN', 'YEŞİLDE YİNE X'],
  win: ['YOU WIN!', 'KAZANDIN!'], place: ['{0} PLACE', '{0} OLDUN'], best: ['NEW BEST', 'YENİ REKOR'], again: ['RACE AGAIN', 'YİNE YARIŞ'], garage: ['GARAGE', 'GARAJ'], you: ['YOU', 'SEN'], bl: ['BEST LAP', 'EN İYİ TUR'], hooks: ['HOOKS', 'KANCA'], kos: ['KNOCKOUTS', 'DEVİRME'], perf: ['PERFECT', 'TAM ZAMANINDA'],
  paused: ['PAUSED', 'DURAKLADI'], resume: ['RESUME', 'DEVAM'], restart: ['RESTART', 'BAŞTAN'], no: ['NOT RACED YET', 'HENÜZ YARIŞMADI'], test: ['TRY', 'DENE'], reload: ['RELOAD', 'DOLUYOR'],
  noGl: ['This game needs WebGL 2. Please update your browser or turn on hardware acceleration.', 'Bu oyun WebGL 2 ister. Tarayıcını güncelle ya da donanım hızlandırmayı aç.'],
};
export const tr = () => save.lang === 'tr';
export const t = (k, a) => { const q = T[k]; return q ? q[tr() ? 1 : 0].replace('{0}', a) : k; };
export const ord = n => (tr() ? n + '.' : n + (['ST', 'ND', 'RD'][n - 1] || 'TH'));
export const clock = s => { const m = Math.floor(s / 60), r = s - m * 60; return m + ':' + (r < 10 ? '0' : '') + r.toFixed(2).replace('.', tr() ? ',' : '.'); };
export const WORDS = { hit: ['KLANG!', 'KLANK!'], wreck: ['KABOOM!', 'GÜÜM!'], saw: ['SKREEE!', 'VIRRR!'], cut: ['SNAP!', 'ÇAT!'], latch: ['CLUNK!', 'KLAK!'], bump: ['THUD!', 'DAN!'], perfect: ['WHAAM!', 'VINNN!'], slam: ['CRUNCH!', 'ÇATIR!'], land: ['WHUMP!', 'PAT!'], zap: ['ZAAP!', 'CIZZT!'] };
export const word = k => WORDS[k][tr() ? 1 : 0];
