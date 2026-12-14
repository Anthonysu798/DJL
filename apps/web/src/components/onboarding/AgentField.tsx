// FILE: AgentField.tsx
// Purpose: The live "agent field" behind the DJL welcome: soft smoke (domain-warped noise) with
//          a few agent nodes drifting through it. Nearby agents are joined by thin threads and a
//          pulse travels along each one, like work being handed over. The pointer stirs the
//          smoke and draws agents toward it. One WebGL fragment shader, rendered small and
//          scaled up, 30 fps at most, still under reduced motion, paused while hidden.
//          Smoke recipe after the "Smoke Login" reference the user shared.
// Layer: Onboarding UI
// Exports: AgentField

import { useEffect, useRef } from "react";

import { cn } from "~/lib/utils";

const RENDER_SCALE = 0.5;
const AGENTS = 6;

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uDark;

float hash(vec2 p){ p = fract(p * vec2(234.34, 435.345)); p += dot(p, p + 34.23); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p){
  float v = 0., a = .5;
  mat2 r = mat2(.8, .6, -.6, .8);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = r * p * 2.02 + vec2(1.7, 9.2); a *= .5; }
  return v;
}
// Distance to a segment, and how far along it the closest point is.
vec2 seg(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.);
  return vec2(length(pa - ba * h), h);
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  float ar = uRes.x / uRes.y;
  vec2 q = vec2(uv.x * ar, uv.y);
  vec2 m = vec2(uMouse.x * ar, uMouse.y);
  float t = uTime;

  // Smoke: two rounds of domain warping, stirred around the pointer.
  vec2 p = q * 1.25;
  vec2 d = p - m * 1.25;
  p += vec2(-d.y, d.x) * exp(-dot(d, d) * 1.6) * .5;
  float s = t * .06;
  vec2 w1 = vec2(fbm(p + vec2(0., s)), fbm(p + vec2(5.2, 1.3) - s * .8));
  vec2 w2 = vec2(fbm(p + 3. * w1 + vec2(1.7, 9.2) + s * 1.2), fbm(p + 3. * w1 + vec2(8.3, 2.8) - s));
  float f = fbm(p + 2.6 * w2 + vec2(s * .4, -s * .3));
  float smoke = smoothstep(.32, .86, f);
  smoke *= smoke;
  float vein = (1. - smoothstep(.0, .035, abs(f - .58))) * smoothstep(.42, .62, w2.y);

  // Agents drift on slow orbits and lean toward the pointer.
  vec2 agents[${AGENTS}];
  for (int i = 0; i < ${AGENTS}; i++) {
    float k = float(i);
    vec2 a = vec2(
      (.5 + .36 * sin(t * (.09 + .013 * k) + k * 1.9)) * ar,
      .5 + .32 * cos(t * (.07 + .011 * k) + k * 2.7)
    );
    vec2 pull = m - a;
    a += pull * .22 * exp(-dot(pull, pull) * 5.);
    agents[i] = a;
  }

  float glow = 0.;
  float thread = 0.;
  for (int i = 0; i < ${AGENTS}; i++) {
    vec2 a = agents[i];
    vec2 da = q - a;
    float near = exp(-dot(m - a, m - a) * 9.);
    glow += exp(-dot(da, da) * 2200.) * (1. + near) + exp(-dot(da, da) * 160.) * .22 * (1. + 2. * near);
    for (int j = 0; j < ${AGENTS}; j++) {
      if (j <= i) continue;
      vec2 b = agents[j];
      float len = length(b - a);
      float link = smoothstep(.62, .28, len);
      if (link <= 0.) continue;
      vec2 sd = seg(q, a, b);
      float line = 1. - smoothstep(.0, .0035, sd.x);
      // A pulse runs along the thread: work moving from one agent to the next.
      float travel = fract(t * .18 + float(i) * .31 + float(j) * .17);
      float pulse = exp(-pow((sd.y - travel) * len * 22., 2.)) * exp(-sd.x * sd.x * 9000.);
      thread += link * (line * .45 + pulse * 1.4);
    }
  }

  vec3 accent = vec3(.2, .612, 1.);

  // Light: grey ink smoke on white paper, blue agents.
  vec3 paper = vec3(.985, .985, .982);
  vec3 lit = mix(paper, vec3(.09, .1, .11), smoke * .78);
  lit = mix(lit, accent * .85, vein * .28);
  lit = mix(lit, accent * .9, clamp(thread, 0., 1.) * .9);
  lit = mix(lit, accent, clamp(glow, 0., 1.));

  // Dark: pale smoke on near-black, agents glowing blue.
  vec3 night = mix(vec3(.03, .032, .036), vec3(.02, .022, .026), uv.y);
  vec3 drk = night + vec3(.74, .77, .8) * smoke * .5;
  drk += accent * vein * .5;
  drk += accent * thread * .9;
  drk += mix(accent, vec3(1.), .35) * glow;

  vec3 col = mix(lit, drk, uDark);
  col += (hash(gl_FragCoord.xy + fract(t)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

function documentIsDark(): boolean {
  return document.documentElement.classList.contains("dark");
}

export function AgentField(props: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false, alpha: false, depth: false });
    if (!canvas || !gl) return; // The panel's own background stands in.

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const program = gl.createProgram()!;
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uMouse = gl.getUniformLocation(program, "uMouse");
    const uDark = gl.getUniformLocation(program, "uDark");

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    const mouse = { x: 0.62, y: 0.42, tx: 0.62, ty: 0.42 };
    let shade = documentIsDark() ? 1 : 0;
    let time = 30; // start mid-drift so the first frame is already alive
    let raf = 0;
    let last = 0;

    const draw = () => {
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform1f(uDark, shade);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 1000 / 30 - 2) return;
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      time = 30 + (now - start) / 1000;
      mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 2.4);
      mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 2.4);
      shade += ((documentIsDark() ? 1 : 0) - shade) * Math.min(1, dt * 4);
      draw();
    };
    const play = () => {
      cancelAnimationFrame(raf);
      if (reduce.matches || document.hidden) {
        shade = documentIsDark() ? 1 : 0;
        draw();
      } else {
        raf = requestAnimationFrame(loop);
      }
    };
    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.tx = (event.clientX - rect.left) / rect.width;
      mouse.ty = 1 - (event.clientY - rect.top) / rect.height;
      if (reduce.matches) {
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      }
    };
    const resize = new ResizeObserver(() => {
      const scale = Math.min(window.devicePixelRatio || 1, 2) * RENDER_SCALE;
      canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
      canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    });
    // Under reduced motion there is no loop, so a theme change redraws once.
    const theme = new MutationObserver(() => reduce.matches && play());
    resize.observe(canvas);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    window.addEventListener("pointermove", onMove);
    reduce.addEventListener("change", play);
    document.addEventListener("visibilitychange", play);
    play();

    return () => {
      cancelAnimationFrame(raf);
      resize.disconnect();
      theme.disconnect();
      window.removeEventListener("pointermove", onMove);
      reduce.removeEventListener("change", play);
      document.removeEventListener("visibilitychange", play);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("absolute inset-0 size-full bg-[#fafafa] dark:bg-[#08090a]", props.className)}
    />
  );
}
