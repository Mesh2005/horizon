// The moving picture behind the login screen: evening falls over the land and the houses switch their lights on, one by one.
// It draws three 3D renders of our own scene that share one camera (day, evening, and how near everything is), so near
// things can move more than far ones. Without WebGL the still evening picture stays.
const VERT = 'attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `precision highp float; varying vec2 v;
uniform sampler2D day, dusk, depth; uniform vec2 crop, off, move, door; uniform vec3 cuts; uniform vec4 lights; uniform float push, night;
void main() {
  vec2 uv = off + v * crop, p = uv;
  for (int i = 0; i < 8; i++) { float z = texture2D(depth, p).r; p = mix(p, door + (uv - move * z - door) / (1. + push * (.25 + z * 2.2)), .8); }
  p = clamp(p, vec2(.001), vec2(.999));
  vec3 a = texture2D(day, p).rgb, b = texture2D(dusk, p).rgb;
  // The evening before anyone is home: nothing on the ground is brighter than the last daylight allows
  vec3 dark = mix(b, min(b, dot(a, vec3(.3, .6, .1)) * vec3(.27, .33, .46) + .015), smoothstep(.44, .52, p.y));
  float on = p.x < cuts.x ? lights.x : p.x < cuts.y ? lights.y : p.x < cuts.z ? lights.z : lights.w;
  gl_FragColor = vec4(mix(a, mix(dark, b, on), night), 1.);
}`;

type Kind = 'd' | 'm';
/** Where the houses stand in each picture, which one lights up when, and the door the camera flies to. */
const VIEW = {
  d: { cuts: [0.21, 0.462, 0.74], order: [0.35, 0, 1.15, 0.7], door: [0.575, 0.8], zoom: 0.86, at: [1, 0.72] },
  m: { cuts: [0.17, 0.6, 0.79], order: [0.35, 1.15, 0.7, 0.7], door: [0.385, 0.675], zoom: 0.96, at: [0.35, 0.63] },
};

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = no; i.src = src; });
const ease = (t: number) => { const v = Math.min(1, Math.max(0, t)); return v * v * (3 - 2 * v); };

export interface LoginScene { enter: (on: boolean) => void; dispose: () => void }

export async function loginScene(host: HTMLElement, still: () => boolean): Promise<LoginScene | null> {
  const kind: Kind = matchMedia('(max-width: 860px)').matches ? 'm' : 'd', V = VIEW[kind];
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return null;
  const pics = await Promise.all(['home', 'dusk', 'depth'].map((n) => load(`/land/${kind}-${n}.webp`)));
  const compile = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); return s; };
  const prog = gl.createProgram()!; gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n), U = { crop: u('crop'), off: u('off'), move: u('move'), push: u('push'), night: u('night'), lights: u('lights') };
  ['day', 'dusk', 'depth'].forEach((name, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, pics[unit]); gl.uniform1i(u(name), unit);
  });
  gl.uniform3f(u('cuts'), V.cuts[0], V.cuts[1], V.cuts[2]); gl.uniform2f(u('door'), V.door[0], V.door[1]);

  const iw = pics[0].naturalWidth, ih = pics[0].naturalHeight; let w = 0, h = 0;
  const fit = () => {
    const nw = host.clientWidth, nh = host.clientHeight; if (!nw || !nh || (nw === w && nh === h)) return; w = nw; h = nh;
    const dpr = Math.min(devicePixelRatio, 2, 2560 / Math.max(w, h)); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    const k = Math.min(iw / w, ih / h) * V.zoom, cw = w * k / iw, ch = h * k / ih, pad = 0.012;  // the pad hides the edge of the picture while it moves
    gl.uniform2f(U.crop, cw, ch); gl.uniform2f(U.off, pad + (1 - cw - 2 * pad) * V.at[0], pad + (1 - ch - 2 * pad) * V.at[1]);
  };

  let raf = 0, start = 0, before = 0, going = 0, fly = 0, px = 0, py = 0, x = 0, y = 0;
  const frame = (now: number) => {
    raf = 0; start ||= now; const t = (now - start) / 1000, dt = Math.min(0.1, (now - before) / 1000 || 0.016); before = now;
    const calm = still(), move = calm ? 0 : 1, night = ease((t - 0.7) / 2.6);
    fly += ((calm ? 0 : going) - fly) * (1 - Math.exp(-dt * (going ? 1.5 : 4)));
    x += (px - x) * (1 - Math.exp(-dt * 3)); y += (py - y) * (1 - Math.exp(-dt * 3));
    const light = (i: number) => ease((t - 2.3 - V.order[i]) / 0.4);
    fit();
    gl.uniform1f(U.night, night); gl.uniform4f(U.lights, light(0), light(1), light(2), light(3));
    gl.uniform1f(U.push, fly * 0.55 + move * 0.05 * ease(t / 6)); gl.uniform2f(U.move, move * (x * 0.024 + 0.008 * Math.sin(t * 0.17)), move * (y * 0.01 + 0.003 * Math.sin(t * 0.23)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!document.hidden && (!calm || t < 4.2)) raf = requestAnimationFrame(frame);
  };
  const wake = () => { raf ||= requestAnimationFrame(frame); };
  const point = (e: PointerEvent) => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth - 0.5; py = e.clientY / innerHeight - 0.5; } };
  host.append(canvas); canvas.addEventListener('webglcontextlost', () => canvas.remove());
  addEventListener('resize', wake); addEventListener('hz-motion', wake); addEventListener('pointermove', point); document.addEventListener('visibilitychange', wake);
  wake();
  return {
    enter(on) { going = on ? 1 : 0; wake(); },
    dispose() {
      cancelAnimationFrame(raf); canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext();
      removeEventListener('resize', wake); removeEventListener('hz-motion', wake); removeEventListener('pointermove', point); document.removeEventListener('visibilitychange', wake);
    },
  };
}
