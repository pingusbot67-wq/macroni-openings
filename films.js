/* Five calm openings for Macroni. No photos, no libraries: each one is drawn by a WebGL2 shader.
   Every film is a pure function of time, so any moment can be frozen: F.hold(2, 4.5) is film 2 at second 4.5. */
window.F = (() => {
  const $ = q => document.querySelector(q), film = $('#film'), W = () => film.offsetWidth, H = () => film.offsetHeight;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), S = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, x) => a + (b - a) * x;
  const io = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }, hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const dice = s => () => { s = (s + 0x6D2B79F5) >>> 0; let z = Math.imul(s ^ (s >>> 15), 1 | s); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };

  // ---- film grain over everything, new eight times a second ----
  const grain = $('#grain'), gc = grain.getContext('2d'), tile = document.createElement('canvas'); tile.width = tile.height = 256;
  { const c = tile.getContext('2d'), d = c.createImageData(256, 256), r = dice(3); for (let i = 0; i < d.data.length; i += 4) { const v = r() + r() + r(); d.data[i] = d.data[i + 1] = d.data[i + 2] = v > 1.5 ? 255 : 0; d.data[i + 3] = Math.min(255, Math.abs(v - 1.5) * 260); } c.putImageData(d, 0, 0); gc.fillStyle = gc.createPattern(tile, 'repeat'); gc.fillRect(0, 0, 670, 1124); }
  grain.style.cssText = 'width:670px;height:1124px;inset:-140px auto auto -140px';
  function shake(t) { const s = Math.floor(t * 8), a = Math.sin(s * 12.9898) * 43758.5453, b = Math.sin(s * 78.233) * 12543.123; grain.style.transform = `translate(${Math.round((a - Math.floor(a) - .5) * 240)}px,${Math.round((b - Math.floor(b) - .5) * 240)}px)`; }

  // ---- WebGL ----
  const HEAD = `#version 300 es
precision highp float; uniform vec2 R; uniform float T; out vec4 o;
#define ss(a,b,x) smoothstep(a,b,x)
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; mat2 m = mat2(.8,.6,-.6,.8); for (int i = 0; i < 5; i++){ s += a * vn(p); p = m * p * 2.03 + 17.; a *= .5; } return s; }
vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
vec3 out3(vec3 c){ c = pow(max(c, 0.), vec3(1./2.2)); return c + (h1(gl_FragCoord.xy + fract(T) * 61.) - .5) / 160.; }
`;
  const VS = `#version 300 es
void main(){ gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }`;
  function GL(scale) {
    const cv = document.createElement('canvas'); $('#cv').append(cv); const g = cv.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' }); if (!g) return null;
    const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); return x; };
    const G = { cv, g, k: scale, size() { const q = clamp((devicePixelRatio || 1) * (+getComputedStyle(document.documentElement).getPropertyValue('--k') || 1), 1.25, 1.7) * G.k, w = Math.round(W() * q), h = Math.round(H() * q); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } g.viewport(0, 0, w, h); },
      prog(fs, vs = VS) { const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p)); const u = {}; return { p, u: n => u[n] ??= g.getUniformLocation(p, n) }; },
      quad(P, t, set) { G.size(); g.useProgram(P.p); g.uniform2f(P.u('R'), cv.width, cv.height); g.uniform1f(P.u('T'), t); set?.(P.u); g.drawArrays(g.TRIANGLES, 0, 3); },
      end() { g.getExtension('WEBGL_lose_context')?.loseContext(); } };
    return G;
  }

  // ---- words ----
  const words = $('#words'), name = $('#name');
  function say(list, color, glow) { // [text, in, out, height]
    const e = list.map(([s, , , y]) => { const d = document.createElement('div'); d.className = 'wd'; d.textContent = s; d.style.cssText = `top:${y * 100}%;color:${color};${glow ? `text-shadow:0 0 22px ${glow},0 0 6px ${glow}` : ''}`; words.append(d); return d; });
    return t => e.forEach((d, i) => { const [, a, b] = list[i]; d.style.opacity = S(a, a + .7, t) * (1 - S(b - .6, b, t)); d.style.filter = `blur(${(1 - S(a, a + .8, t)) * 6 + S(b - .6, b, t) * 6}px)`; });
  }
  function title(lines, css) { const d = document.createElement('div'); d.className = 'nm'; d.innerHTML = lines.map(l => [...l].map(c => `<i>${c}</i>`).join('')).join('<br>'); d.style.cssText = css; name.append(d); return d; }
  function fitTo(d, w) { d.style.fontSize = '100px'; const r = document.createRange(); r.selectNodeContents(d); const k = film.getBoundingClientRect().width / W(); let m = 0; for (const c of r.getClientRects()) m = Math.max(m, c.right / k); let l = 1e9; for (const c of r.getClientRects()) l = Math.min(l, c.left / k); d.style.fontSize = 100 * w / (m - l) + 'px'; }
  // the name drawn on a canvas, for the films that build it out of something
  function ink(lines, w, h, size, gap) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const font = p => { x.font = `900 ${p}px Archivo, "Arial Black", sans-serif`; if ('fontStretch' in x) x.fontStretch = 'expanded'; if ('letterSpacing' in x) x.letterSpacing = -.05 * p + 'px'; };
    font(100); const p = 100 * w * size / Math.max(...lines.map(l => x.measureText(l).width)); font(p); lines.forEach((l, i) => x.fillText(l, w / 2 - .025 * p, h / 2 + p * .26 + (i - (lines.length - 1) / 2) * p * gap)); return x.getImageData(0, 0, w, h);
  }

  // sharp, soft and very soft copies of the name in one texture
  function letters(G, lines = ['mac', 'roni'], size = .86) {
    const g = G.g, tw = 512, th = 512, im = ink(lines, tw, th, size, .78), a = new Float32Array(tw * th); for (let i = 0; i < a.length; i++) a[i] = im.data[i * 4 + 3] / 255;
    const blur = (src, r) => { let s = src; for (let pass = 0; pass < 3; pass++) for (const [n, m, sx, sy] of [[th, tw, 1, tw], [tw, th, tw, 1]]) { const d = new Float32Array(s.length); for (let j = 0; j < n; j++) { let acc = 0; const at = i => s[clamp(i, 0, m - 1) * sx + j * sy]; for (let i = -r; i <= r; i++) acc += at(i); for (let i = 0; i < m; i++) { d[i * sx + j * sy] = acc / (2 * r + 1); acc += at(i + r + 1) - at(i - r); } } s = d; } return s; };
    const b1 = blur(a, 3), b2 = blur(a, 16), px = new Uint8Array(tw * th * 4); for (let i = 0; i < a.length; i++) { px[i * 4] = a[i] * 255; px[i * 4 + 1] = b1[i] * 255; px[i * 4 + 2] = Math.min(255, b2[i] * 255); px[i * 4 + 3] = 255; }
    g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, tw, th, 0, g.RGBA, g.UNSIGNED_BYTE, px); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v);
  }

  /* 1. STEAM. Something is on the stove. The steam thinks for a while, then remembers the name. */
  function steam() {
    const G = GL(.8); letters(G);
    const P = G.prog(HEAD + `uniform sampler2D N;
vec4 nm(vec2 p){ vec2 u = vec2(p.x + .5, .5 - p.y); float e = min(min(u.x, u.y), min(1. - u.x, 1. - u.y)); return texture(N, clamp(u, 0., 1.)) * ss(0., .07, e); }
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.x; float t = T * .55, top = R.y / R.x * .5, up = (p.y + top) / (2. * top);
  // slow curls: noise bent by noise, always rising
  vec2 q = vec2(p.x * 1.5, p.y * .95 - t * .42), w1 = vec2(fbm(q * 1.7 + 3.), fbm(q * 1.7 + vec2(9., 41.))) - .5, w2 = vec2(fbm(q * 2.4 + w1 * 2.6 + t * .1), fbm(q * 2.4 + w1 * 2.6 + 23.)) - .5;
  float f = fbm(q * 1.5 + w2 * 2.2), veil = ss(.32, .78, f), wisp = pow(1. - abs(f * 2. - 1.), 3.6) * .62 + pow(1. - abs(fbm(q * 2.2 + w2 * 2. + 5.) * 2. - 1.), 4.6) * .34;
  float wide = mix(.13, .55, pow(up, .8)), sway = p.x + w1.x * .42 * up + .05 * sin(up * 5. - t * 1.6) * up, col = exp(-pow((sway - .02) / (.05 + .15 * up), 2.)) + .75 * exp(-pow((sway + .20 + .12 * up) / (.04 + .13 * up), 2.)) + .7 * exp(-pow((sway - .22 - .14 * up) / (.04 + .12 * up), 2.)), rise = ss(-.1, .55, T * .22 - up + .35);
  float k = ss(3.6, 7.4, T), loose = 1. - k, body = col * rise * mix(1., .34, k) * (1.05 - up * .62);
  float thick = ss(.42, .80, fbm(q * .8 + w1 * 1.6 + 60.)); float s = (veil * veil * .10 + wisp * wisp * 1.15 + wisp * .16) * body * mix(.45, 1.3, thick);
  // the name: the same steam, sampled through a bend that slowly straightens
  vec2 np = p - vec2(0., .06), bend = w2 * (.62 * loose * loose + .024) + w1 * .42 * loose * loose; bend.y -= loose * .10; vec4 n = nm(np + bend), g = nm(np + w2 * .05 + vec2(0., -.018));
  float seen = ss(3.9, 6.4, T), body2 = mix(n.b * 1.1, mix(n.g, mix(n.g, n.r, .72), ss(6.2, 8., T)), k) * mix(.35 + wisp * 1.2, .9 + (f - .5) * .5, k) * seen, lift = 0.;
  for (int i = 1; i < 6; i++) { float z = float(i); lift += nm(np + vec2(w2.x * .10 * z, -.026 * z) + w1 * .04 * z).g * (1. - z / 6.); }      // it keeps steaming off the tops of the letters
  float halo = nm(np).b, ember = exp(-(p.y + top) * 1.7) * (.8 + .2 * sin(T * 1.3));
  vec3 EM = vec3(1., .16, .02), PE = vec3(1., .46, .22), CR = vec3(1., .94, .86), c = mix(vec3(.030, .010, .012), vec3(.004, .004, .010), up);
  c += EM * ember * exp(-p.x * p.x * 5.) * .55 * ss(0., 1.6, T);
  c += mix(CR * .8, mix(PE, EM, .45), exp(-up * 2.4)) * s * (.34 + ember * 1.5);
  c += mix(EM, PE, .5) * halo * seen * k * .20;
  c += mix(PE, CR, k) * lift * .13 * seen * (.25 + wisp * 2.4);
  c += mix(PE, CR, .30 + .70 * k * ss(-.32, .30, np.y + (f - .5) * .5)) * body2 * mix(.5, 1.05, k) * (.72 + .5 * f);
  c *= ss(0., 1.2, T); c *= 1. - .45 * up * up * (1. - .5 * k); o = vec4(out3(1. - exp(-c * c * 1.1 - c * .75)), 1.);
}`);
    const w = say([['wait', .5, 2.7, .3], ['is that garlic?', 2.7, 5.2, .3]], '#ffe9cf', '#ff7a2ecc');
    return { grain: .2, len: 10, draw(t) { G.quad(P, t); w(t); }, G };
  }

  /* 2. SOUP WEATHER. A dark wet street. Then somebody turns the lights on. */
  function stand() {
    const G = GL(.95); letters(G, ['macroni'], .93); const P = G.prog(HEAD + `uniform sampler2D N; uniform float on, sg, Z;
float px; float H(float a, float b){ return h1(vec2(a, b) + 9.1); }
float box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; } float el(vec2 p, vec2 r){ return (length(p / r) - 1.) * min(r.x, r.y); }
float gr(float v){ vec2 c = floor(gl_FragCoord.xy / (R.x / 430.)); return ss(-.24, .24, v - .5 + (h1(c + floor(T * 6.) * 13.) - .5) * .8) * .55 + clamp(v, 0., 1.) * .45; }
vec3 nm(vec2 p){ vec2 u = vec2(p.x + .5, .5 - p.y); float e = min(min(u.x, u.y), min(1. - u.x, 1. - u.y)); return texture(N, clamp(u, 0., 1.)).rgb * ss(0., .02, e); }
const vec3 BUT = vec3(1., .800, .420), PEA = vec3(1., .600, .360), CRM = vec3(1., .940, .800), RED = vec3(.800, .215, .150); const float G0 = -.66;
#define DR(d, col) c = mix(c, col, ss(px, -px, d))
float sitter(vec2 q){ return min(el(q - vec2(0., .305), vec2(.066, .076)), max(el(q - vec2(0., .020), vec2(.128, .230)), -q.y - .02)); }
vec3 street(vec2 p){
  vec3 dk = lin(vec3(.022, .052, .075)); vec3 c = mix(lin(vec3(.026, .062, .100)), lin(vec3(.120, .250, .290)), gr(clamp(.66 - (p.y + .6) * .30, 0., 1.)));
  for (int i = 0; i < 2; i++) { float fi = float(i), k = 2.7 - fi * .9, cx = floor(p.x * k + .5 + fi * .5), lx = fract(p.x * k + .5 + fi * .5), hh = .55 + .42 * abs(cx - fi * .5) + .5 * H(cx, fi) - .25 * fi, d = p.y - hh; vec3 b = mix(lin(vec3(.085, .180, .215)), lin(vec3(.045, .105, .140)), fi) * (.72 + .5 * gr(clamp(.9 - (p.y + .4) * .45, 0., 1.)));
    vec2 wq = vec2(lx * 4., (p.y - hh) * 7.5), wc = floor(wq), wf = fract(wq) - .5; float w = step(abs(wf.x), .20) * step(abs(wf.y), .27) * step(.5, wc.x) * step(wc.x, 2.5) * step(wc.y, -1.5), hs = h1(wc + cx * 7. + fi * 31.); b = mix(b, mix(b * .72, lin(BUT) * .42, step(.86, hs)), w); DR(d, b); }
  for (int i = 0; i < 2; i++) { float yy = 1.50 + .16 * float(i) + .10 * p.x * p.x + .05 * p.x * (float(i) - .5); c = mix(c, dk, ss(px * 1.6, .0, abs(p.y - yy) - .002) * .8); }
  c += lin(BUT) * exp(-length((p - vec2(0., .10)) * vec2(.75, 1.05)) * 2.1) * .30 * on; c += lin(PEA) * exp(-length((p - vec2(0., .90)) * vec2(.7, 1.6)) * 2.6) * .20 * sg;
  // the back wall, warm
  vec3 wal = mix(lin(PEA) * .72, lin(CRM) * 1.05, gr(clamp(.50 + (p.y - .10) * 1.5 - abs(p.x) * .25, 0., 1.))), off = mix(dk, lin(vec3(.05, .11, .14)), gr(.4)); float inn = box(p - vec2(0., .10), vec2(.70, .38), .0); vec3 w = wal;
  { float sh = abs(p.y - .075) - .008; w = mix(w, lin(vec3(.70, .36, .18)), ss(px, -px, max(sh, abs(p.x - .47) - .17))); for (int i = 0; i < 4; i++) { vec2 q = p - vec2(.350 + .082 * float(i), .084); w = mix(w, lin(i == 2 ? RED : vec3(.42, .52, .50)) * .85, ss(px, -px, max(length(q - vec2(0., .038)) - .037, q.y - .038))); } }      // bowls on a shelf
  { vec2 q = p - vec2(.13, -.265); float ck = min(box(q - vec2(0., .275), vec2(.034, .05), .01), min(el(q - vec2(0., .345), vec2(.062, .072)), min(max(el(q - vec2(0., .06), vec2(.140, .215)), -q.y), box(q - vec2(0., .400), vec2(.066, .017), .006)))); vec3 cc = mix(lin(vec3(.30, .13, .11)), lin(vec3(.62, .27, .16)), gr(clamp(.5 - q.x * 4., 0., 1.))); cc = mix(cc, lin(CRM) * .9, step(abs(q.y - .400), .017) * step(q.y, .42)); w = mix(w, cc, ss(px, -px, ck)); }      // the cook, with a headband
  { vec2 q = p - vec2(-.30, -.22); float pt = box(q - vec2(0., .085), vec2(.150, .090), .015); w = mix(w, mix(lin(vec3(.22, .20, .24)), lin(vec3(.66, .55, .50)), gr(clamp(.55 - q.x * 3.2, 0., 1.))), ss(px, -px, min(pt, box(q - vec2(0., .175), vec2(.165, .012), .005)))); float u = q.y - .18, sw = q.x + (fbm(vec2(q.x * 3., q.y * 3. - T * .5)) - .5) * .30 * clamp(u * 3., 0., 1.); w += vec3(.55, .50, .42) * exp(-pow(sw / (.07 + u * .30), 2.)) * ss(.0, .06, u) * ss(.42, .05, u) * ss(.30, .75, fbm(vec2(q.x * 6., q.y * 5. - T * .8))); }      // the pot
  w = mix(off, w, on); DR(inn, w);
  { float a = abs(fract((p.x + .70) / .28) - .5), wv = .018 * sin(p.x * 9. + T * .8); float cl = max(max(abs(p.x) - .70, a - .475), max(p.y - .48, .245 + wv - p.y)); vec3 k = lin(RED) * mix(.10, 1., on) * (.62 + .65 * gr(clamp(.25 + (.47 - p.y) * 2.6, 0., 1.))); k = mix(k, lin(CRM) * mix(.10, .95, on), ss(px, -px, length(vec2((fract((p.x + .70) / .28) - .5) * .28, p.y - .355)) - .046) * step(abs(p.x), .43) * step(.14, abs(p.x))); DR(cl, k); }      // short curtains
  { float yy = (p.y - .46) / .22, wd = mix(.86, .74, yy), sc = .022 * abs(sin(p.x * 3.1416 * 5.5)); float aw = max(abs(p.x) - wd, max(p.y - .68, .455 - sc - p.y + .02)); float st = step(.5, fract(p.x / wd * 4.5 + .25)); vec3 k = mix(lin(RED) * .55, lin(CRM) * .62, st) * (.42 + .55 * gr(clamp(.95 - yy * .9, 0., 1.))) * mix(.42, 1., max(on, sg * .5)); DR(aw, k); }
  { float ct = box(p - vec2(0., -.265), vec2(.79, .052), .008), fr = box(p - vec2(0., -.49), vec2(.735, .20), .0); vec3 k = mix(lin(vec3(.075, .050, .062)), lin(vec3(.300, .130, .095)), gr(clamp(.62 + (p.y + .45) * 1.6, 0., 1.))) * mix(.35, 1., on); k *= 1. - .25 * ss(.006, .0, abs(fract(p.x * 5.2) - .5) * .19); DR(fr, k); k = mix(lin(vec3(.36, .17, .10)), lin(vec3(.86, .48, .24)), gr(clamp(.5 + (p.y + .265) * 9., 0., 1.))) * mix(.16, 1., on); DR(ct, k); }
  for (int i = 0; i < 2; i++) DR(box(p - vec2(i == 0 ? -.725 : .725, .0), vec2(.020, .66), .0), mix(dk, lin(vec3(.34, .17, .11)), on * .8));
  // three stools. two are taken
  for (int i = 0; i < 3; i++) { float x = (float(i) - 1.) * .44; vec2 q = p - vec2(x, G0); DR(min(box(q - vec2(0., .105), vec2(.011, .105), .0), el(q - vec2(0., .006), vec2(.060, .012))), dk); DR(box(q - vec2(0., .220), vec2(.082, .020), .012), mix(dk, lin(RED) * .85, on * (i == 1 ? 1. : .5)));
    if (i != 1) { vec2 m = q - vec2(i == 0 ? .008 : -.012, .235); if (i == 2) m.y *= 1.08; float b = sitter(m), rim = sitter(m * vec2(.86, .93) - vec2(0., .010)); vec3 k = mix(dk * .9, i == 0 ? lin(vec3(.07, .15, .20)) : lin(vec3(.17, .09, .12)), .7); k = mix(k, lin(BUT) * .85, ss(-.022, .004, b) * ss(.05, .32, m.y) * gr(.55) * on * .9); DR(b, k); } }
  // lanterns
  for (int i = 0; i < 2; i++) { vec2 q = p - vec2(i == 0 ? -.86 : .86, .215 + .006 * sin(T * .9 + float(i) * 2.)); c += lin(vec3(1., .34, .18)) * exp(-length(q) * 7.) * .45 * on; DR(box(q - vec2(0., .20), vec2(.004, .09), .0), dk); float l = el(q, vec2(.086, .110)); vec3 k = mix(lin(RED) * .8, lin(vec3(1., .62, .32)), gr(clamp(.95 - length(q * vec2(1., .8)) * 9., 0., 1.))) * mix(.12, 1.15, on); k *= 1. - .22 * ss(.35, .5, abs(fract(q.y * 26.) - .5)); DR(l, k); DR(box(abs(q) - vec2(0., .108), vec2(.040, .011), .003), dk); }
  // the sign
  { vec2 q = p - vec2(0., .905); DR(box(vec2(abs(q.x) - .48, q.y + .20), vec2(.016, .06), .0), dk); float b = box(q, vec2(.800, .190), .035); vec3 k = mix(lin(vec3(.030, .070, .095)), lin(vec3(.075, .150, .180)), gr(clamp(.6 + q.y * 1.6 - q.x * .2, 0., 1.))); vec3 n = nm(q / 1.56), h = nm(q / 1.56 + vec2(0., .010)); float lit = ss(.0, .10, sg * 1.2 - (q.x / 1.56 + .5)); k = mix(k, lin(vec3(.12, .21, .235)), n.r * (1. - lit)); k += lin(vec3(1., .42, .20)) * h.b * .55 * lit; k = mix(k, lin(CRM) * 1.15, n.r * lit); DR(b, k); DR(abs(b + .012) - .004, mix(lin(vec3(.16, .27, .30)), lin(PEA), sg * .7)); }
  return c;
}
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.x * 2.; p = (p - vec2(0., .10)) / Z + vec2(0., .10); px = 1.6 / R.x / Z; vec3 c; float d = G0 - p.y;
  if (d < 0.) c = street(p); else {
    float wob = (vn(vec2(p.x * 4., p.y * 24. + T * .5)) - .5) * (.05 + .16 * d) + (vn(vec2(p.x * 11., p.y * 60. - T * .4)) - .5) * .03; px *= 5.; vec3 m = street(vec2(p.x + wob, G0 + d * 1.02)); px /= 5.;
    float pud = ss(.36, .62, fbm(vec2(p.x * 1.3 + 4., p.y * 3.4))); c = mix(lin(vec3(.020, .046, .064)), lin(vec3(.050, .105, .130)), gr(clamp(.8 - d * .55, 0., 1.))); c = mix(c * (1. - .5 * ss(.06, .0, d)), m * lin(vec3(.86, .93, .97)), mix(.34, .80, pud) * (1. - .28 * d) * mix(.7, 1., gr(.6)));
    vec2 rp = vec2(p.x * 4.2, log(d + .16) * 5.2), ri = floor(rp), rf = fract(rp) - .5; float h = h1(ri + 4.), ph = fract(T * .55 + h), rd = length(rf - (vec2(h1(ri), h1(ri + 8.)) - .5) * .4); c += lin(vec3(.62, .80, .82)) * ss(.05, .0, abs(rd - ph * .34)) * (1. - ph) * (1. - ph) * step(.45, h1(ri + 17.)) * .20 * (1. + 2. * on * exp(-abs(p.x)));
  }
  float warm = exp(-length((p - vec2(0., .2)) * vec2(.8, .7)) * 1.6) * on;      // rain, three depths, brighter where it crosses the light
  for (int i = 0; i < 3; i++) { float k = 1. + float(i) * .75; vec2 u = vec2((p.x + p.y * .10) * 13. * k, p.y * 1.15 * k + T * (3.4 - .5 * float(i))), id = floor(vec2(u.x, 0.)); u.y += h1(id + float(i) * 9.) * 7.; vec2 c2 = floor(u), f = fract(u) - .5; float a = step(.66, h1(c2 + float(i) * 23.)) * ss(.09 * k, .0, abs(f.x)) * ss(.5, .1, abs(f.y)); c += mix(lin(vec3(.45, .66, .72)), lin(BUT), clamp(warm * 1.6, 0., 1.)) * a * (.10 + .34 * warm) / k; }
  vec2 v = gl_FragCoord.xy / R - .5; c *= (1. - dot(v, v) * .55) * ss(0., 1.4, T); o = vec4(out3(c), 1.);
}`);
    const w = say([['it’s raining', .6, 3, .14], ['soup weather', 3.8, 6.4, .14]], '#fff0cf', '#06202a99');
    return { grain: .2, len: 11, draw(t) { const u = { on: S(3.1, 3.5, t) * .55 + S(3.6, 4.6, t) * .45, sg: S(6.6, 9, t), Z: mix(.84, 1.09, S(1.5, 9.6, t)) }; G.quad(P, t, l => { for (const k in u) G.g.uniform1f(l(k), u[k]); }); w(t); }, G };
  }

  /* 3. LOW HEAT. A pat of butter takes its time. In the end everything is butter. */
  function butter() {
    const G = GL(1), P = G.prog(HEAD + `
float gr(float v){ vec2 c = floor(gl_FragCoord.xy / (R.x / 430.)); return ss(-.24, .24, v - .5 + (h1(c + floor(T * 6.) * 13.) - .5) * .8) * .6 + clamp(v, 0., 1.) * .4; }
float box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
const vec2 O = vec2(0., -.02);
float puddle(vec2 p, float rad, float se){ vec2 q = p - O; float a = atan(q.y, q.x), l = length(q); return l - rad * (1. + .10 * sin(a * 2. + .7 + se) + .085 * sin(a * 3. - 1.1 + T * .12 + se) + .05 * sin(a * 5. + 2. - T * .1)); }
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.x; float asp = R.y / R.x, px = 1.4 / R.x, go = ss(1.6, 6.6, T), all = ss(5.6, 9.2, T), rad = .02 + .27 * ss(1.4, 5.8, T) + .66 * all; vec2 L = normalize(vec2(-.6, .8));
  // the pan, from above: two rings and a pool of light
  float d = length(p - O), li = clamp(.62 + dot(p - O, L) * .75 - d * .35, 0., 1.); vec3 c = mix(lin(vec3(.040, .055, .165)), lin(vec3(.135, .185, .440)), gr(li));
  c = mix(c, c * 1.7, ss(.004, .0, abs(d - .400)) * .55); float rim = d - .420; c = mix(c, mix(lin(vec3(.075, .095, .245)), lin(vec3(.300, .360, .640)), gr(clamp(.5 + dot(normalize(p - O), L) * .55, 0., 1.))), ss(px, -px, abs(rim - .018) - .020)); vec3 stove = mix(lin(vec3(.560, .200, .130)), lin(vec3(.880, .400, .230)), gr(clamp(.62 + p.y * .40 - p.x * .15 - .62 * ss(.13, .0, length(p - O - vec2(.055, -.085)) - .445), 0., 1.))); c = mix(c, stove, ss(-px, px, rim - .038));
  vec2 hq = p - O; hq = vec2(hq.x * .819 - hq.y * -.574, hq.x * -.574 * -1. * -1. + hq.y * .819); float hd = box(hq - vec2(0., -.76), vec2(.052, .34), .05); { float hs = box(hq - vec2(-.035, -.81), vec2(.056, .34), .05); c = mix(c, c * .45, ss(.03, -.03, hs) * ss(-px, px, rim - .038)); c = mix(c, mix(lin(vec3(.060, .075, .200)), lin(vec3(.270, .320, .590)), gr(clamp(.5 - hq.x * 7., 0., 1.))), ss(px, -px, hd) * ss(-px, px, rim - .034)); }
  vec3 pan = c; float f = puddle(p, rad, 0.), f2 = puddle(p + vec2(-.016, .024), rad, 0.), out_ = ss(.40, .9, all); c = mix(c, c * .32, ss(.012, -.012, f2) * (1. - out_));
  float dp = -f / max(rad, .02); vec3 b = mix(lin(vec3(.925, .520, .095)), lin(vec3(1., .760, .250)), gr(clamp(mix(.18, .42, all) + dp * 1.9 + dot(p - O, L) * .8, 0., 1.))); b = mix(b, lin(vec3(1., .905, .610)), gr(clamp(dp * 1.15 - .28 + dot(p - O, L) * 1.1, 0., 1.)) * .75);
  b = mix(pan * .55 + lin(vec3(.60, .33, .06)) * .62, b, max(ss(-.02, .34, dp + .10 * dot(normalize(p - O + 1e-4), -L)), ss(.0, .5, all)));      // thin at the edge, so the pan shows through
  { vec2 bc = p * 26., bi = floor(bc), bf = fract(bc) - .5; float bh = h1(bi + 2.), bl = length(bf - (vec2(h1(bi + 5.), h1(bi + 9.)) - .5) * .4) / (.12 + .26 * bh * bh), on = step(.62, h1(bi + 11.)) * ss(-.125, -.055, f) * ss(-.012, -.03, f) * ss(2.4, 3.6, T) * (1. - ss(.02, .3, all)); b = mix(b, lin(vec3(1., .93, .70)), on * (ss(.20, .04, abs(bl - .88)) * .75 + ss(.9, .7, bl) * .10)); }
  float arc = abs(f + .040 + .02 * all) - .0075, an = atan(p.y - O.y, p.x - O.x); b = mix(b, lin(vec3(1., .975, .850)), ss(px, -px, arc) * ss(1.55, 1.75, an) * ss(2.95, 2.70, an) * (1. - all) * ss(2.6, 3.6, T));
  b = mix(b, mix(lin(vec3(.990, .700, .180)), lin(vec3(1., .840, .400)), gr(clamp(.55 + p.y * .40 - p.x * .25, 0., 1.))), ss(.25, 1., all)); c = mix(c, b, ss(px, -px, f) * ss(1.4, 1.7, T));
  // the pat
  if (go < 1.) { float r1 = .40 - go * .55, ca = cos(r1), sa = sin(r1); vec2 q = p - O - vec2(-.085, .060) * go; q = vec2(ca * q.x + sa * q.y, -sa * q.x + ca * q.y); vec2 up = vec2(sa, ca), hs = vec2(.155, .125) * (1. - go * go) + .002; float rr = mix(.014, .040, ss(.0, .55, go)) * min(1., hs.y / .115), ht = .060 * (1. - go), side = 1e3; for (int i = 0; i < 10; i++) side = min(side, box(q + up * ht * float(i) / 9., hs, min(rr, hs.y)));
    float top = box(q, hs, min(rr, hs.y)), sh = 1e3; for (int i = 0; i < 6; i++) sh = min(sh, box(q + up * ht - vec2(.075, -.045) * (1. - go) * float(i) / 5., hs, min(rr, hs.y))); c = mix(c, c * mix(.30, .72, ss(1.6, 3., T)), ss(px * 2., -px * 2., sh));
    c = mix(c, mix(lin(vec3(.800, .470, .130)), lin(vec3(.965, .690, .250)), gr(clamp(.55 - q.x * 2.6, 0., 1.))), ss(px, -px, side)); c = mix(c, mix(lin(vec3(1., .815, .400)), lin(vec3(1., .950, .740)), gr(clamp(.62 - q.x * 1.5 + q.y * 2.4, 0., 1.))), ss(px, -px, top)); }
  vec2 v = gl_FragCoord.xy / R - .5; c *= (1. - dot(v, v) * mix(.5, .22, all)) * ss(0., 1.4, T); o = vec4(out3(c), 1.);
}`);
    const n = title(['mac', 'roni'], 'color:#14204f;top:37%'); fitTo(n, W() - 52); const L = [...n.querySelectorAll('i')], w = say([['low heat', .7, 3.1, .14], ['no rush', 3.1, 5.6, .14]], '#fff0cf', '#3a0d0855');
    return { grain: .16, len: 11, draw(t) { G.quad(P, t); w(t); L.forEach((e, i) => { const p = S(8.6 + i * .08, 9.8 + i * .08, t); e.style.opacity = p; e.style.translate = `0 ${(1 - p) * 14}px`; }); }, G };
  }

  /* 4. SUNNY SIDE. A sunrise. Then the camera leans over. */
  function sunny() {
    const G = GL(.85), P = G.prog(HEAD + `uniform vec3 E, X; uniform float up, tilt;
float foot(vec2 p){ float a = atan(p.y, p.x); return length(p) - (1.30 + .10 * sin(a * 2. + .6) + .075 * sin(a * 3. + 2.4) + .05 * sin(a * 5. + .4) + .016 * sin(a * 8.) + .012 * sin(a * 17. + 1.) + .008 * sin(a * 31. + 4.)); }
float white(vec2 p){ float d = foot(p), e = ss(0., -.17, d); return .045 * sqrt(e) + .060 * ss(-.02, -.62, d) + .055 * ss(.95, .30, length(p - X.xz)) + .012 * sin(p.x * 5. + 1.) * sin(p.y * 4.) * e; }
#define YR vec3(.45, mix(.43, .30, tilt), .45)
float yolk(vec3 p){ vec3 q = (p - X) / YR; float l = length(q); return l * (l - 1.) / length(q / YR); }
float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float map(vec3 p){ float w = foot(p.xz) < .02 ? (p.y - white(p.xz)) * .62 : max(p.y - .0, foot(p.xz) * .7); return min(w, yolk(p)); }
vec3 nrm(vec3 p){ vec2 e = vec2(.004, -.004); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
vec3 heaven(vec3 rd){ float y = rd.y + (fbm(rd.xz / (abs(rd.y) + .35) * 1.4 + T * .02) - .5) * .07; vec3 a = mix(lin(vec3(.98, .60, .44)), lin(vec3(1., .84, .68)), up), b = mix(lin(vec3(.36, .30, .46)), lin(vec3(.60, .82, .92)), up), c = mix(lin(vec3(.07, .10, .22)), lin(vec3(.36, .64, .84)), up); return mix(mix(a, b, ss(.0, .26, y)), c, ss(.18, .72, y)); }
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.x * 2.; vec3 f = normalize(vec3(0., mix(.34, .1, tilt), 0.) - E), r = normalize(cross(f, vec3(0., tilt > .995 ? 0. : 1., tilt > .995 ? -1. : 0.))); r = vec3(1, 0, 0); vec3 u = cross(r, f), rd = normalize(f * 2.1 + r * p.x + u * (p.y - tilt * .42)), ro = E;
  vec3 c, S1 = normalize(vec3(-.55, .8, -.35)); float t = max(0., (ro.y - .75) / max(-rd.y, 1e-3)); if (rd.y >= 0.) t = 0.; bool hit = false; float d = 1.; for (int i = 0; i < 110; i++){ vec3 x = ro + rd * t; d = map(x); if (d < .0012 * (1. + t * .3)) { hit = true; break; } t += max(d, .002); if (t > 14. || (x.y < 0. && rd.y < 0.) || (x.y > .8 && rd.y >= 0.)) break; }
  if (!hit && d < .03 && d > 0. && t < 14.) hit = true;
  float gt = rd.y < 0. ? -ro.y / rd.y : 1e5; bool gap = !hit && gt < 1e4 && foot((ro + rd * gt).xz) < .06 && tilt < .3; vec3 sun = X, tosun = normalize(sun - ro); float near = acos(clamp(dot(rd, tosun), -1., 1.));
  vec3 sea = mix(lin(vec3(.80, .22, .15)), lin(vec3(.93, .29, .19)), tilt);
  c = heaven(rd); c += lin(vec3(1., .60, .30)) * exp(-near * near * 5.) * .85 * (1. - tilt) * up;
  if (!hit && gt < 1e4) { vec3 x = ro + rd * gt; float d = foot(x.xz - vec2(.06, .045)), d2 = foot(x.xz); vec3 g = sea * (1. - .55 * ss(.2, -.08, d) * tilt) * (1. - .25 * ss(.12, 0., d2)); g += lin(vec3(1., .66, .40)) * exp(-pow(x.x * 1.6, 2.)) * exp(-gt * .12) * .25 * (1. - tilt) * up; c = mix(g, c, max(1. - ss(.04, .42, tilt), ss(3., 13., gt) * (1. - tilt))); }
  if (gap) c = mix(lin(vec3(.62, .58, .74)), lin(vec3(1., .80, .66)), up) * (.32 + .95 * up);
  if (hit) {
    vec3 x = ro + rd * t, n = nrm(x); bool Y = yolk(x) < .006; float nv = clamp(dot(n, -rd), 0., 1.), nl = clamp(dot(n, S1), 0., 1.); vec3 h = normalize(S1 - rd), amb = mix(lin(vec3(.42, .44, .62)), lin(vec3(.86, .93, 1.)), up);
    if (Y) { vec3 deep = lin(vec3(1., .47, .05)), lite = lin(vec3(1., .74, .16)); c = mix(deep, lite, ss(.0, .95, n.y * .6 + nl * .5)) * (.55 + .75 * nl + .3 * up); float gn = (h1(floor(gl_FragCoord.xy / (R.x / 430.)) + floor(T * 6.) * 13.) - .5) * .55, sy = clamp(ss(-.04, .46, x.y + (fbm(x.xy * 5.) - .5) * .10) + gn * .5, 0., 1.); vec3 sn = mix(lin(vec3(1., .40, .16)), lin(vec3(1., .74, .26)), ss(0., .55, sy)); sn = mix(sn, lin(vec3(1., .93, .66)), ss(.55, 1.05, sy + .25 * (nv - .6))); c = mix(c, sn * 1.25, 1. - ss(.0, .7, tilt)); c += pow(1. - nv, 3.) * lin(vec3(1., .72, .36)) * .5;
      vec3 rf = reflect(rd, n); float win = ss(.10, .06, abs(rf.x + .36)) * ss(.16, .11, abs(rf.z + .20)); c += (win * .85 + pow(clamp(dot(n, h), 0., 1.), 160.) * .8) * tilt * vec3(1., .97, .9); }
    else { vec3 to = X + vec3(0, .05, 0) - x; float ds = length(to.xz), glow = exp(-max(ds - .4, 0.) * 3.2); float sh = 1. - .30 * ss(.30, .0, ds - .40) * ss(-.3, .5, dot(normalize(to.xz + 1e-4), S1.xz));
      c = lin(vec3(1., .985, .95)) * (amb * .62 + vec3(1., .95, .86) * nl * .62 * sh); { float far = ss(.6, -1.15, x.z); vec3 dawn = mix(lin(vec3(.62, .58, .74)), lin(vec3(1., .80, .66)), far * up); c = mix(c * mix(vec3(.35, .36, .5), vec3(1.), up), dawn * (.30 + .75 * up) * (.8 + .35 * nl), .72 * (1. - ss(0., .75, tilt))); } c = mix(c, c * lin(vec3(1., .88, .66)), glow * .6); c += lin(vec3(1., .58, .24)) * glow * (.55 * (1. - tilt) * up + .06); float ed = foot(x.xz); float on = ss(.12, .6, tilt), nz = fbm(x.xz * 6.5), n2 = vn(x.xz * 34.);
      c = mix(c, c * mix(vec3(1.), sea * 1.9, .55), ss(-.30, .0, ed + (nz - .5) * .2) * .22 * on);                                     // the pan shows through where it is thin
      float lace = ss(-.13, .01, ed + (nz - .5) * .24 + (n2 - .5) * .05) * on; c = mix(c, lin(vec3(.86, .55, .25)) * (.5 + .6 * nl), lace * .75); c = mix(c, lin(vec3(.60, .30, .11)) * (.6 + .6 * n2), ss(-.050, .020, ed + (nz - .5) * .14 + (n2 - .5) * .05) * on * .72);
      vec2 bc = x.xz * 9., bi = floor(bc), bf = fract(bc) - .5; float bh = h1(bi + 3.), bd = length(bf - (vec2(h1(bi), h1(bi + 7.)) - .5) * .5) / (.10 + .22 * bh); float bu = step(.55, h1(bi + 11.)) * ss(-.50, -.16, ed) * on; c *= 1. - .16 * bu * ss(.25, .0, abs(bd - .85)); c += .10 * bu * ss(1., .3, length((bf - vec2(-.06, .06)) * 6.));
      c += pow(clamp(dot(n, h), 0., 1.), 60.) * .10 * tilt; vec3 toy = normalize(X - ro); c += lin(vec3(1., .66, .34)) * pow(clamp(dot(reflect(rd, n), normalize(X + vec3(0, .1, 0) - x)), 0., 1.), 7.) * .55 * (1. - tilt) * up; }
  }
  vec2 v = gl_FragCoord.xy / R - .5; c *= (1. - dot(v, v) * .42) * ss(0., 1.3, T); o = vec4(out3(c / (1. + c * .10)), 1.);
}`);
    const n = title(['macroni'], 'color:#fff3df;top:70%'); fitTo(n, W() - 44); const L = [...n.querySelectorAll('i')], w = say([['good morning', 1, 3.6, .2], ['it’s 2 pm', 6.1, 8.5, .82]], '#fff6e6', '#0002');
    return { grain: .15, len: 11.4, draw(t) {
      const up = S(.4, 3.8, t), q = S(3.4, 6.7, t), el = mix(.20, Math.PI / 2 - .002, q), d = mix(1.5, 4.7, q);
      G.quad(P, t, u => { const g = G.g; g.uniform3f(u('E'), 0, .1 + Math.sin(el) * d, Math.cos(el) * d); g.uniform3f(u('X'), .06, mix(-.34, .14, up), -.04); g.uniform1f(u('up'), up); g.uniform1f(u('tilt'), q); });
      w(t); L.forEach((e, i) => { const p = S(8.5 + i * .07, 9.5 + i * .07, t); e.style.opacity = p; e.style.translate = `0 ${(1 - p) * 14}px`; });
    }, G };
  }

  /* 5. 1 AM. One window comes on. Inside, a fridge opens. Outside, you were never the only one. */
  function late() {
    const G = GL(1), P = G.prog(HEAD + `uniform float zi, dv, dr, oth;
float px; float H(float a, float b){ return h1(vec2(a, b) + 3.7); }
float box(vec2 p, vec2 b, float r){ vec2 d = abs(p) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float gr(float v){ vec2 c = floor(gl_FragCoord.xy / (R.x / 430.)); return ss(-.24, .24, v - .5 + (h1(c + floor(T * 6.) * 13.) - .5) * .8) * .55 + clamp(v, 0., 1.) * .45; }      // shading laid down in grains, like a print
const vec3 NAVY = vec3(.045, .070, .175), INDI = vec3(.135, .150, .360), PLUM = vec3(.440, .270, .440), BUT = vec3(1., .800, .420), PEA = vec3(1., .640, .400), CRM = vec3(1., .940, .800);
const vec2 WC = vec2(.13, -.49), CELL = vec2(.26, .36);
vec3 town(vec2 p){
  float y = ss(-.2, 2.1, p.y); vec3 c = mix(mix(lin(PLUM), lin(INDI), gr(ss(.0, .42, y))), lin(NAVY), gr(ss(.32, .95, y)));
  vec2 sc = floor(p * 17.), sf = fract(p * 17.) - .5; float st = step(.972, h1(sc)); c += lin(CRM) * st * ss(.10, .0, length(sf - (vec2(h1(sc + 3.), h1(sc + 5.)) - .5) * .6)) * (.35 + .35 * sin(T * 1.2 + h1(sc) * 90.)) * ss(.4, 1., p.y);
  vec2 mo = p - vec2(.50, 1.42); float md = length(mo); c += lin(vec3(.55, .60, .95)) * exp(-md * 2.6) * .30; vec3 mc = mix(lin(vec3(.80, .70, .72)), lin(CRM), gr(clamp(.62 - dot(mo, vec2(1.1, -1.4)), 0., 1.))); mc *= 1. - .10 * ss(.5, .7, vn(mo * 9. + 4.)); c = mix(c, mc, ss(px, -px, md - .235));
  for (int i = 0; i < 2; i++) { float fi = float(i), k = 3.2 - fi * .9, cx = floor(p.x * k + fi * .37), hh = mix(.20, .62, H(cx, fi + 1.)) - fi * .16, lx = fract(p.x * k + fi * .37); float d = p.y - hh; vec3 b = mix(lin(vec3(.200, .175, .370)), lin(vec3(.120, .115, .270)), fi) * (.85 + .3 * gr(ss(-.6, .7, p.y - hh + .5)));
    vec2 wc = floor(vec2(lx * 5., (p.y - hh) * 13.)), wf = fract(vec2(lx * 5., (p.y - hh) * 13.)) - .5; float w = step(abs(wf.x), .22) * step(abs(wf.y), .27) * step(.5, wc.x) * step(wc.x, 3.5) * step(wc.y, -1.5), hs = h1(wc + cx * 7. + fi * 31.), lit = ss(0., .08, oth - .25 - .7 * h1(wc + cx * 3. + 9.)) * step(.55, hs); b = mix(b, mix(b * .8, lin(mix(PEA, BUT, hs)) * .85, lit), w); c = mix(c, b, ss(px, -px, d)); }
  // the building across the street
  vec2 q = p - vec2(.02, .05); float wall = max(q.y, abs(q.x) - .80); vec3 b = mix(lin(vec3(.040, .042, .120)), lin(vec3(.105, .095, .235)), gr(clamp(.75 + q.y * .35 - q.x * .25, 0., 1.)));
  vec2 g = (p - vec2(-.78, .05)) / CELL, id = vec2(floor(g.x), floor(-g.y)), f = vec2(fract(g.x) - .5, .5 - fract(-g.y)) * CELL; float in_ = step(0., id.x) * step(id.x, 5.) * step(0., id.y), h = h1(id + 21.), me = step(abs(id.x - 3.) + abs(id.y - 1.), .1);
  float lit = max(me * ss(1.2, 1.5, T), (1. - me) * ss(0., .05, oth - .92 * h1(id + 5.)) * step(.30, h)); vec3 glow = lin(h > .62 ? PEA : BUT); if (me > .5) glow = lin(BUT);
  float wd = box(f, vec2(.074, .118), .006); b += glow * pow(ss(.056, .0, max(wd, 0.)), 1.6) * .17 * lit * in_; b = mix(b, lin(vec3(.060, .058, .150)), ss(px, -px, box(f - vec2(0., -.004), vec2(.086, .130), .008)) * in_ * .9);
  vec3 dark = mix(lin(vec3(.075, .095, .220)), lin(vec3(.170, .200, .390)), gr(clamp(.35 + (f.x + f.y) * 3.2, 0., 1.))), hot = glow * mix(.62, 1.12, gr(clamp(.55 + f.y * 3.5, 0., 1.))); float cur = step(.45, h1(id + 8.)) * (1. - me), dr2 = ss(.0, .012, abs(f.x) - .036 - .012 * sin(f.y * 26. + h * 9.)); hot = mix(hot, hot * .55, cur * dr2); float pl = step(h1(id + 14.), .4) * (1. - me); hot = mix(hot, lin(vec3(.12, .06, .10)), pl * ss(.003, -.003, min(min(length((f - vec2((h1(id + 2.) - .5) * .06, -.034)) * vec2(1.08, .92)) - .0225, max(length((f - vec2((h1(id + 2.) - .5) * .06, -.128)) * vec2(.80, 1.)) - .058, -.2 - f.y)), step(.5, h1(id + 6.)) > .5 ? max(length(f - vec2((h1(id + 2.) - .5) * .06 + .040, -.058)) - .024, f.y + .058) : 1.)));
  vec3 w = mix(dark, hot, lit); float bar = min(abs(f.x), abs(f.y - .035)); w = mix(w, lin(vec3(.055, .050, .125)), ss(.0045, .0025, bar) * (1. - zi * me)); b = mix(b, w, ss(px, -px, wd) * in_);
  b = mix(b, lin(vec3(.165, .150, .330)), ss(px, -px, box(q - vec2(0., -.012), vec2(.83, .022), .004))); c = mix(c, b, ss(px, -px, min(wall, box(q - vec2(0., -.012), vec2(.83, .022), .004)))); return c;
}
float el(vec2 p, vec2 r){ float k = length(p / r); return (k - 1.) * min(r.x, r.y); } float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float cat(vec2 p){ float tw = sin(T * 1.1) * .04; float d = smin(el(p - vec2(0., -.02), vec2(.150, .205)), el(p - vec2(.040, .135), vec2(.088, .150)), .08); vec2 h = p - vec2(.070, .290); d = smin(d, el(h, vec2(.098, .084)), .03); for (int i = 0; i < 2; i++) { vec2 e = h - vec2(i == 0 ? -.056 : .056, .078); e.x = abs(e.x + (i == 0 ? -.006 : .006)); d = min(d, max(dot(e, normalize(vec2(2.1, 1.))) - .030, -e.y - .05)); } vec2 t = p - vec2(-.215, -.135 + tw * .4); float a = clamp(atan(t.y, t.x), -2.2, .4), ring = length(t - vec2(cos(a), sin(a)) * .105) - .022; return min(d, ring); }
vec3 room(vec2 p){
  const float FL = -.80; float xl = -.06, xr = .72, xf = mix(xl, xr - .13, dr), open = ss(.0, .25, dr); vec3 c = mix(lin(vec3(.035, .060, .115)), lin(vec3(.085, .140, .230)), gr(clamp(.42 + p.y * .16 - p.x * .12, 0., 1.)));
  float near = length((p - vec2(xl, -.05)) * vec2(1., .6)); c += lin(BUT) * exp(-near * 2.3) * .26 * open * step(FL, p.y) * (.6 + .4 * gr(.5));
  float d = FL - p.y; vec3 fl = mix(lin(vec3(.030, .040, .085)), lin(vec3(.060, .075, .150)), gr(clamp(.7 - d * .6, 0., 1.))); fl *= 1. - .22 * ss(.012, .0, abs(fract((p.x + .1) / (1. + d * 1.7) * 2.2) - .5) * .4) * ss(.0, .1, d);
  float a = xl - .02 - d * 1.25, b = mix(xl, xf, 1.) + d * .16, wd = ss(-.02 - d * .10, .02 + d * .10, p.x - a) * ss(-.02 - d * .06, .02 + d * .06, b - p.x); fl += lin(BUT) * gr(wd * mix(1., .30, ss(0., 1.35, d))) * wd * .85 * open; if (d > 0.) c = fl;
  // the fridge
  vec2 q = p - vec2((xl + xr) * .5, .14); float body = box(q, vec2((xr - xl) * .5, .94), .06); c *= 1. - .35 * ss(.10, -.02, body) * step(body, .10) * step(0., body); vec3 sh = mix(lin(vec3(.115, .185, .270)), lin(vec3(.260, .370, .450)), gr(clamp(.55 + q.y * .22 - q.x * .5, 0., 1.))); c = mix(c, sh, ss(px, -px, body));
  float ins = box(p - vec2((xl + xr) * .5, .14), vec2((xr - xl) * .5 - .045, .885), .035); vec3 li = mix(lin(PEA) * .92, lin(CRM) * 1.18, gr(clamp(.62 + (p.y - .1) * .55, 0., 1.)));
  for (int i = 0; i < 3; i++) li = mix(li, lin(vec3(.93, .60, .30)), ss(px, -px, abs(p.y - .56 + .46 * float(i)) - .011));
#define IT(d, col, cx) li = mix(li, lin(col) * (.70 + .55 * gr(clamp(.55 - (p.x - (cx)) * 7., 0., 1.))), ss(px, -px, d))
  vec2 a0 = p - vec2(.095, .571);  IT(box(a0 - vec2(0., .105), vec2(.058, .105), .004), vec3(.93, .90, .86), .095); IT(max(abs(a0.x) - .058 + (a0.y - .21) * .62, abs(a0.y - .245) - .036), vec3(.86, .82, .80), .095); IT(box(a0 - vec2(0., .295), vec2(.024, .016), .003), vec3(.86, .82, .80), .095); IT(box(a0 - vec2(0., .085), vec2(.058, .034), .0), vec3(.27, .42, .66), .095);      // milk
  vec2 a1 = p - vec2(.290, .571); IT(box(a1 - vec2(0., .080), vec2(.066, .080), .022), vec3(.80, .46, .20), .29); IT(box(a1 - vec2(0., .172), vec2(.056, .017), .005), vec3(.36, .27, .33), .29); IT(box(a1 - vec2(0., .078), vec2(.066, .030), .0), vec3(.96, .86, .70), .29);      // a jar
  vec2 a2 = p - vec2(.480, .571); IT(box(a2 - vec2(0., .052), vec2(.088, .052), .012), vec3(.72, .34, .26), .48); IT(box(a2 - vec2(0., .112), vec2(.096, .012), .006), vec3(.35, .56, .62), .48); IT(box(a2 - vec2(-.010, .160), vec2(.070, .035), .010), vec3(.88, .66, .36), .48); IT(box(a2 - vec2(-.010, .203), vec2(.077, .010), .005), vec3(.35, .56, .62), .48);      // leftovers on leftovers
  vec2 b0 = p - vec2(.085, .111); IT(box(b0 - vec2(0., .090), vec2(.046, .090), .024), vec3(.77, .20, .14), .085); IT(max(abs(b0.x) - .030 + (b0.y - .175) * .35, abs(b0.y - .205) - .034), vec3(.77, .20, .14), .085); IT(box(b0 - vec2(0., .252), vec2(.018, .018), .004), vec3(.93, .88, .80), .085); IT(box(b0 - vec2(0., .085), vec2(.046, .034), .0), vec3(.95, .86, .72), .085);      // ketchup
  vec2 b1 = p - vec2(.300, .111); IT(max(length((b1 - vec2(0., .115)) * vec2(1., 1.05)) - .118, b1.y - .115), vec3(.36, .52, .66), .30); IT(max(length((b1 - vec2(0., .112)) * vec2(1., 1.9)) - .104, .112 - b1.y), vec3(.98, .78, .34), .30);      // a bowl of last night
  vec2 b2 = p - vec2(.505, .111); IT(box(b2 - vec2(0., .072), vec2(.040, .072), .010), vec3(.40, .58, .44), .505); IT(box(b2 - vec2(.0, .150), vec2(.032, .007), .003), vec3(.75, .73, .72), .505);
  vec2 c0 = p - vec2(.270, -.300); IT(min(length(c0 * vec2(.82, 1.12)) - .052, length((c0 - vec2(.064, .006)) * vec2(.8, 1.6)) - .018), vec3(.97, .80, .22), .27);      // one lemon, alone
  vec2 d0 = p - vec2(.230, -.745); IT(box(d0 - vec2(0., .105), vec2(.150, .105), .020), vec3(.42, .36, .46), .23); IT(box(d0 - vec2(0., .220), vec2(.160, .014), .006), vec3(.56, .50, .58), .23); IT(length(d0 - vec2(0., .252)) - .020, vec3(.56, .50, .58), .23); vec2 d1 = p - vec2(.490, -.745); IT(box(d1 - vec2(0., .030), vec2(.080, .028), .004), vec3(.80, .56, .36), .49); IT(box(d1 - vec2(0., .092), vec2(.080, .028), .004), vec3(.86, .64, .44), .49);
  c = mix(c, li, ss(px, -px, max(ins, p.x - xf)) * open);
  float u = clamp((xr - p.x) / max(xr - xf, .02), 0., 1.), sk = .10 * dr * u, door = max(abs(p.y - .14) - .94 - sk, max(xf - p.x, p.x - xr)); vec3 dc = mix(lin(vec3(.150, .230, .320)), lin(vec3(.360, .480, .550)), gr(clamp(.62 + q.y * .22 - u * .5 * dr, 0., 1.))); dc = mix(dc, lin(BUT), ss(.030, .0, p.x - xf) * open * .85); dc = mix(dc, dc * .72, ss(px, -px, abs(p.y - .50) - .006)); float hx = xf + .05 * mix(1., .3, dr); dc = mix(dc, lin(vec3(.55, .66, .70)), ss(px, -px, box(p - vec2(hx, .22), vec2(mix(.012, .006, dr), .17), .008)));
  c = mix(c, dc, ss(px, -px, max(door, dr < .02 ? body : -1.)));
  // someone else heard it too
  vec2 k = p - vec2(-.50, -1.16); vec2 s = vec2(k.x + .10 + (k.y + .20) * .0, k.y); float shw = el(k - vec2(-.42, -.205), vec2(.46, .050)); c = mix(c, c * .30, ss(.03, -.03, shw) * open * .9); float ct = cat(k); vec3 cc = lin(vec3(.022, .024, .055)); cc = mix(cc, lin(BUT) * .95, gr(ss(-.026, .006, cat(k + vec2(.024, .008)))) * open * .75 * step(-.04, k.x) * mix(1., .25, ss(.30, .36, k.y))); c = mix(c, cc, ss(px, -px, ct)); return c;
}
void main(){
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.x * 2.; float Z = exp(zi * 3.05); px = 1.6 / R.x; vec3 c = vec3(0);
  if (dv < 1.) { px = 1.6 / R.x / Z; c = town(WC + (p - WC * (1. - zi)) / Z); px = 1.6 / R.x; }
  if (dv > 0.) c = mix(c, room(p * mix(1.14, 1., ss(4.4, 7.2, T))), dv);
  vec2 v = gl_FragCoord.xy / R - .5; c *= (1. - dot(v, v) * .5) * ss(0., 1.4, T); o = vec4(out3(c), 1.);
}`);
    const n = title(['macroni'], 'color:#fff0cf;top:26.5%'); fitTo(n, W() - 44); const L = [...n.querySelectorAll('i')], w = say([['it’s 1 am', .6, 3.2, .33], ['you’re hungry', 5, 8, .15], ['so is everyone else', 9.9, 12.4, .33]], '#fff0cf', '#0b0e2a99');
    return { grain: .22, len: 14.3, draw(t) {
      const u = { zi: S(2.6, 4.5, t) * (1 - S(8.3, 10.2, t)), dv: S(4.25, 4.9, t) * (1 - S(7.9, 8.5, t)), dr: S(4.7, 6.2, t), oth: clamp((t - 9.7) / 2.8) * 1.05 };
      G.quad(P, t, l => { for (const k in u) G.g.uniform1f(l(k), u[k]); }); w(t); L.forEach((e, i) => { const p = S(12.3 + i * .07, 13.3 + i * .07, t); e.style.opacity = p; e.style.translate = `0 ${(1 - p) * 14}px`; });
    }, G };
  }

  // ---- the player ----
  const LIST = [[late, '1 am', 'One window lights up. Then the others.'], [sunny, 'Sunny side', 'A sunrise, until the camera leans over.'], [stand, 'Soup weather', 'A dark wet street. Then the lights come on.'], [butter, 'Low heat', 'Butter melts until there is nothing else.'], [steam, 'Steam', 'Something is on the stove.']];
  let now = null, raf = 0, id = 0; const fonts = Promise.race([Promise.all(['900 100px Archivo', '900 expanded 100px Archivo', '600 25px Figtree', '800 25px Archivo'].map(f => document.fonts.load(f).catch(() => 0))), new Promise(r => setTimeout(r, 2500))]);
  function clear() { cancelAnimationFrame(raf); now?.G?.end(); now = null; $('#cv').innerHTML = words.innerHTML = name.innerHTML = ''; }
  async function make(n) { const me = ++id; await fonts; if (me !== id) return null; clear(); try { now = LIST[n - 1][0](); } catch (e) { console.error(e); return null; } film.style.setProperty('--g', now.grain); return now; }
  async function play(n) {
    cur = n; [...$('#nav').children].forEach((b, i) => b.setAttribute('aria-pressed', i === n - 1)); const f = await make(n); if (!f) return; const me = id;
    if (still) { f.draw(f.len); return; }
    f.draw(0); let t0 = performance.now(), last = t0, slow = 0, seen = 0; (function fr(t) { if (me !== id) return; const s = (t - t0) / 1000; seen++; if (seen > 8 && f.G) { slow = t - last > 30 && t - last < 90 ? slow + 1 : Math.max(0, slow - 1); if (slow > 9 && f.G.k > .45) { f.G.k *= .78; slow = 0; } } last = t; f.draw(Math.max(0, s)); shake(s); if (s < f.len + 8) raf = requestAnimationFrame(fr); })(t0);      // the last picture breathes for a while, then rests
  }
  let cur = 1; $('#nav').innerHTML = LIST.map(([, a, b], i) => `<button><b data-n="${i + 1}">${a}</b><span>${b}</span></button>`).join('');
  [...$('#nav').children].forEach((b, i) => { b.onclick = () => { location.hash = LIST[i][1].toLowerCase().replace(/ /g, '-'); play(i + 1); }; }); $('#again').onclick = film.onclick = () => play(cur);
  const fit = () => document.documentElement.style.setProperty('--k', innerWidth <= 760 ? 1 : Math.min(1, (innerHeight - 32) / 844)); addEventListener('resize', fit); fit();
  const want = LIST.findIndex(l => l[1].toLowerCase().replace(/ /g, '-') === location.hash.slice(1)); if (location.hash !== '#still') play(want < 0 ? 1 : want + 1);
  return { play, async hold(n, t) { const f = await make(n); if (!f) return 'failed'; f.draw(t); shake(t); f.G?.g.finish(); return f.G ? f.G.g.getError() : 0; }, at(t) { now.draw(t); shake(t); return 1; }, LIST };
})();
