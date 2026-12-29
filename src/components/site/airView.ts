// Moves one rendered picture as if a drone were flying: near things shift more than far ones, using the depth of the scene.
// Three pictures share the same camera: the empty plot, the plot with a home, and the evening.
export interface AirState { home: number; dusk: number; push: number; x: number; y: number }
export interface AirView { draw: (s: AirState) => void; place: (corner: number[]) => [number, number]; dispose: () => void }

const VERT = 'attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; v.y = 1. - v.y; gl_Position = vec4(p, 0., 1.); }';
const FRAG = `precision highp float; varying vec2 v;
uniform sampler2D plot, home, dusk, depth; uniform vec2 crop, off, move, spot; uniform float push, kHome, kDusk, ratio;
const vec2 c = vec2(VX, .36);
float d(vec2 p) { return texture2D(depth, p).r; }
void main() {
  vec2 uv = off + v * crop, p = uv;
  for (int i = 0; i < 9; i++) { float z = d(p); p = mix(p, c + (uv - move * z - c) / (1. + push * (.25 + z * 2.2)), .8); }
  p = clamp(p, vec2(.001), vec2(.999));
  vec3 a = texture2D(plot, p).rgb;
  if (kHome > 0.) {
    float r = length((p - spot) * vec2(ratio, 1.)), e = kHome * 1.5, m = smoothstep(e, e - .16, r);
    a = mix(a, texture2D(home, p).rgb, m); a += vec3(.42, .75, .12) * smoothstep(.08, 0., abs(r - e + .06)) * (1. - kHome) * .6 * smoothstep(.03, .12, d(p));
  }
  if (kDusk > 0.) a = mix(a, texture2D(dusk, p).rgb, kDusk);
  gl_FragColor = vec4(a, 1.);
}`;

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => i.decode().then(() => ok(i), () => ok(i)); i.onerror = no; i.src = src; });

export async function airView(host: HTMLElement, kind: 'd' | 'm'): Promise<AirView | null> {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const cx = kind === 'd' ? 0.6 : 0.5, url = (n: string) => `/land/${kind}-${n}.webp`;
  const [first, deep] = await Promise.all([load(url('plot')), load(url('depth'))]);
  const compile = (t: number, s: string) => { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o) ?? 'shader'); return o; };
  const prog = gl.createProgram()!; gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG.replace('VX', cx.toFixed(3)))); gl.linkProgram(prog); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = (n: string) => gl.getUniformLocation(prog, n), U = Object.fromEntries(['crop', 'off', 'move', 'spot', 'push', 'kHome', 'kDusk', 'ratio'].map((n) => [n, u(n)]));
  const texture = (unit: number, name: string, img: HTMLImageElement) => {
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.uniform1i(u(name), unit);
  };
  texture(0, 'plot', first); texture(3, 'depth', deep);
  let ready = 0;
  // The later pictures wait until the first one is showing
  setTimeout(async () => { try { texture(1, 'home', await load(url('home'))); ready = 1; texture(2, 'dusk', await load(url('dusk'))); ready = 2; } catch { /* the first picture stays */ } }, 300);

  const iw = first.naturalWidth, ih = first.naturalHeight; let w = 0, h = 0, crop = [1, 1], off = [0, 0], s: AirState = { home: 0, dusk: 0, push: 0, x: 0, y: 0 };
  const EDGE = 0.965;      // a little is kept back at the edges, so the movement never shows the border
  const fit = () => {
    const nw = host.clientWidth, nh = host.clientHeight; if (nw === w && nh === h) return; w = nw; h = nh;
    const dpr = Math.min(devicePixelRatio, 2, 2560 / Math.max(w, h)); canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    const k = Math.min(iw / w, ih / h) * EDGE; crop = [w * k / iw, h * k / ih]; off = [(1 - crop[0]) * (kind === 'd' ? 0.72 : 0.5), (1 - crop[1]) * 0.6];
  };
  host.append(canvas); canvas.addEventListener('webglcontextlost', () => canvas.remove());
  return {
    draw(n) {
      fit(); s = { ...n, home: ready > 0 ? n.home : 0, dusk: ready > 1 ? n.dusk : 0 };
      gl.uniform2f(U.crop, crop[0], crop[1]); gl.uniform2f(U.off, off[0], off[1]); gl.uniform2f(U.move, s.x, s.y); gl.uniform2f(U.spot, kind === 'd' ? 0.6 : 0.42, kind === 'd' ? 0.76 : 0.68);
      gl.uniform1f(U.push, s.push); gl.uniform1f(U.kHome, s.home); gl.uniform1f(U.kDusk, s.dusk); gl.uniform1f(U.ratio, iw / ih); gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    /** Where a point of the ground, given as [x, y, depth] in the picture, stands on the screen now. */
    place([x, y, z]) {
      const g = 1 + s.push * (0.25 + z * 2.2), X = cx + (x - cx) * g + s.x * z, Y = 0.36 + (y - 0.36) * g + s.y * z;
      return [(X - off[0]) / crop[0] * w, (Y - off[1]) / crop[1] * h];
    },
    dispose() { canvas.remove(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
