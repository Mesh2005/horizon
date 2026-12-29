// Survey lines that run around words. Each word is turned into a height map (the distance to its letters),
// and the lines join points of equal height, the way a survey map draws land. Flat drawing, no 3D.
export interface ContourState { word: number; pass: number; ground: number[]; ink: number[]; shown: number; time: number; x: number; y: number; lift: number }
export interface Contours { draw: (s: ContourState) => void; dispose: () => void }

const VERT = '#version 300 es\nin vec2 p; out vec2 v; void main() { v = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }';
const FRAG = `#version 300 es
precision highp float; in vec2 v; out vec4 o;
uniform sampler2D map; uniform vec4 w; uniform vec2 pass; uniform vec3 ground, ink; uniform float shown, t, ratio, lift, px; uniform vec2 mouse;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 q = vec2(v.x * ratio, v.y);
  // The old word wears down to nothing while the next one grows out of the same ground
  vec4 all = texture(map, v); float da = dot(all, w), db = dot(all.yzwx, w), m0 = pass.x;
  da += m0 * .17; db += (1. - m0) * .17; float s0 = clamp(.5 + .5 * (db - da) / .05, 0., 1.), d = m0 <= 0. ? da : m0 >= 1. ? db : mix(db, da, s0) - .05 * s0 * (1. - s0);
  float away = smoothstep(0., .22, d);
  float h = d + away * ((noise(q * 2.1 + vec2(t * .05, -t * .035)) - .5) * .30 + (noise(q * 5.2 - vec2(t * .04, t * .02) + 9.) - .5) * .07);
  vec2 m = q - vec2(mouse.x * ratio, mouse.y); h -= lift * .15 * exp(-dot(m, m) * 26.) * smoothstep(0., .1, d);
  float f = h * 34. - t * .22 * 1., a = fwidth(f), n = floor(f + .5), l = abs(f - n) / max(a, 1e-4);
  float bold = step(abs(mod(n, 5.)), .5), width = mix(.55, 1.25, bold) * px;
  float line = (1. - smoothstep(width, width + 1., l)) * (1. - smoothstep(.45, .9, a));
  float near = exp(-max(d, 0.) * 5.5), reach = 1. - smoothstep(shown - .22, shown, d);
  float calm = 1. - smoothstep(.56, .80, v.y) * .85; calm *= smoothstep(-.02, .12, v.y) * .6 + .4;                     // quieter behind the words at the bottom
  vec3 c = ground * (1. + .55 * near - .22 * v.y);
  c = mix(c, mix(ground * 2.1 + .035, ink, near * .92 + .08), line * reach * calm * mix(.55, 1., bold) * smoothstep(.004, .012, d));
  float e = fwidth(d) + 1e-5, body = 1. - smoothstep(-e, e, d);
  vec3 letter = ink * (1.04 - .16 * v.y);
  c = mix(c, letter, body * smoothstep(.0, .3, shown));
  c += (hash(gl_FragCoord.xy + t) - .5) / 160.;
  o = vec4(c, 1.);
}`;

/** Squared distance to the nearest zero, one row at a time (Felzenszwalb and Huttenlocher). */
function transform(g: Float32Array, W: number, H: number) {
  const N = Math.max(W, H), f = new Float32Array(N), v = new Int32Array(N), z = new Float32Array(N + 1);
  const pass = (at: number, step: number, n: number) => {
    for (let i = 0; i < n; i++) f[i] = g[at + i * step];
    let k = 0; v[0] = 0; z[0] = -1e12; z[1] = 1e12;
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e12; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; g[at + q * step] = f[r] + (q - r) * (q - r); }
  };
  for (let x = 0; x < W; x++) pass(x, W, H);
  for (let y = 0; y < H; y++) pass(y * W, 1, W);
}

export function contours(host: HTMLElement, words: string[], middle: () => number): Contours | null {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return null;
  const compile = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) ?? 'shader'); return o; };
  const prog = gl.createProgram()!; gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const U = Object.fromEntries(['w', 'pass', 'ground', 'ink', 'shown', 't', 'ratio', 'lift', 'mouse', 'px'].map((n) => [n, gl.getUniformLocation(prog, n)]));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const family = getComputedStyle(host).fontFamily; let w = 0, h = 0, dpr = 1;

  const survey = () => {
    const k = Math.min(1, 900 / Math.max(w, h)), W = Math.round(w * k), H = Math.round(h * k), out = new Float32Array(W * H * 4), pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    pen.canvas.width = W; pen.canvas.height = H; pen.textAlign = 'center'; pen.textBaseline = 'alphabetic'; pen.fillStyle = '#fff';
    words.forEach((word, c) => {
      pen.clearRect(0, 0, W, H); pen.font = `600 100px ${family}`; pen.letterSpacing = '-5px';
      const size = Math.min(100 * (W * 0.86) / pen.measureText(word).width, H * 0.55); pen.font = `600 ${size}px ${family}`; pen.letterSpacing = `${-0.05 * size}px`;
      const m = pen.measureText(word); pen.fillText(word, W / 2 - size * 0.025, H * middle() + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
      const a = pen.getImageData(0, 0, W, H).data, outside = new Float32Array(W * H), inside = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) { const cover = a[i * 4 + 3] / 255; outside[i] = cover === 0 ? 1e9 : cover === 1 ? 0 : Math.max(0, 0.5 - cover) ** 2; inside[i] = cover === 1 ? 1e9 : cover === 0 ? 0 : Math.max(0, cover - 0.5) ** 2; }
      transform(outside, W, H); transform(inside, W, H);
      for (let i = 0; i < W * H; i++) out[i * 4 + c] = (Math.sqrt(outside[i]) - Math.sqrt(inside[i])) / Math.min(H, W * 1.1);
      // Softens the lines a little; the letters themselves stay sharp
      const soft = out.slice(); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = (y * W + x) * 4 + c; if (out[i] > 0.012) { let sum = 0; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) sum += soft[i + (b * W + a) * 4]; out[i] = sum / 9; } }
    });
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, W, H, 0, gl.RGBA, gl.FLOAT, out);
  };
  const fit = () => {
    const nw = host.clientWidth, nh = host.clientHeight; if (!nw || (nw === w && Math.abs(nh - h) < 90 && h)) return;       // a phone's address bar must not start it again
    w = nw; h = nh; dpr = Math.min(devicePixelRatio, 2, 2560 / Math.max(w, h)); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height); survey();
  };
  host.append(canvas); canvas.addEventListener('webglcontextlost', () => canvas.remove());
  return {
    draw(s) {
      fit(); gl.uniform4f(U.w, +(s.word === 0), +(s.word === 1), +(s.word === 2), +(s.word === 3)); gl.uniform2f(U.pass, s.pass, 0); gl.uniform3f(U.ground, s.ground[0], s.ground[1], s.ground[2]); gl.uniform3f(U.ink, s.ink[0], s.ink[1], s.ink[2]);
      gl.uniform1f(U.shown, s.shown); gl.uniform1f(U.t, s.time); gl.uniform1f(U.ratio, w / h); gl.uniform1f(U.lift, s.lift); gl.uniform2f(U.mouse, s.x, s.y); gl.uniform1f(U.px, dpr); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() { canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
