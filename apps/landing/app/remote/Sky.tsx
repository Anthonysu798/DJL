"use client";

import { useEffect, useRef } from "react";

// A live sky: drifting clouds drawn by a small WebGL shader. Adapted from "Cloud Shader" by
// Aceternity UI on 21st.dev (https://21st.dev/@manuarora700/components/cloud-shader). Changes:
// it draws below screen resolution, stops while off screen, draws a single frame with reduced
// motion, and leaves the CSS gradient underneath in place when WebGL is missing.

const VERTEX = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 v_uv;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_cloud;
uniform vec3 u_top;
uniform vec3 u_bottom;
uniform vec3 u_sun;

const mat2 R = mat2(0.80, 0.60, -0.60, 0.80);

float hash(vec2 p) { return fract(sin(dot(p, vec2(41.31, 289.17))) * 26737.367); }

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { sum += amp * vnoise(p); p = R * p * 2.03 + 19.19; amp *= 0.5; }
  return sum;
}

float billow(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * (1.0 - abs(2.0 * vnoise(p) - 1.0));
    p = R * p * 2.11 + 13.37;
    amp *= 0.5;
  }
  return sum;
}

float density(vec2 p, vec2 c, vec2 r, float seed, float t) {
  vec2 q = p - c;
  float ry = q.y > 0.0 ? r.y : r.y * 0.42;
  float env = 1.0 - length(vec2(q.x / r.x, q.y / ry));
  if (env < -0.35) return 0.0;
  vec2 dp = q * (2.4 / r.x) + seed;
  dp += 0.6 * vec2(fbm(dp * 1.4 + t * 0.04), fbm(dp * 1.4 + 7.7 - t * 0.03));
  return env + (billow(dp * 1.6) - 0.62) * 0.62;
}

vec3 shade(vec3 color, vec3 sky, vec2 p, vec2 c, vec2 r, float seed, float t, float dist) {
  float d = density(p, c, r, seed, t);
  if (d < 0.02) return color;
  float up = density(p + vec2(0.0, r.y * 0.55), c, r, seed, t);
  float occl = clamp((up - d) * 1.1 + d * 0.55, 0.0, 1.0);
  vec3 cloud = mix(u_cloud * 1.04, mix(u_cloud * 0.66, sky, 0.42), occl * 0.8);
  cloud += smoothstep(0.02, 0.14, d) * (1.0 - smoothstep(0.14, 0.40, d)) * 0.08;
  cloud = mix(cloud, sky, dist * 0.35);
  return mix(color, cloud, smoothstep(0.02, 0.38, d) * mix(1.0, 0.8, dist));
}

vec3 pass(vec3 color, vec3 sky, vec2 p, float a, float t, float spd, float phase, float y, vec2 r,
          float seed, float dist) {
  float cx = mix(-r.x - 0.25, a + r.x + 0.25, fract(t * spd + phase));
  float cy = y + sin(t * 0.05 + phase * 6.2831) * 0.012;
  return shade(color, sky, p, vec2(cx, cy), r, seed, t, dist);
}

void main() {
  float a = u_res.x / u_res.y;
  vec2 p = vec2(v_uv.x * a, v_uv.y);
  float t = u_time;
  vec3 sky = mix(u_bottom, u_top, smoothstep(0.0, 1.0, v_uv.y));
  vec3 color = sky;
  float sun = length(p - vec2(a * 0.8, 0.16));
  color += u_sun * exp(-sun * sun * 5.0) * 0.4;
  color = pass(color, sky, p, a, t, 0.006, 0.10, 0.90, vec2(0.20, 0.08), 43.7, 1.0);
  color = pass(color, sky, p, a, t, 0.008, 0.66, 0.80, vec2(0.26, 0.10), 71.3, 0.9);
  color = pass(color, sky, p, a, t, 0.011, 0.30, 0.52, vec2(0.34, 0.15), 17.3, 0.5);
  color = pass(color, sky, p, a, t, 0.013, 0.86, 0.44, vec2(0.36, 0.16), 29.9, 0.4);
  color = pass(color, sky, p, a, t, 0.016, 0.05, 0.24, vec2(0.46, 0.20), 91.1, 0.15);
  color = pass(color, sky, p, a, t, 0.020, 0.52, 0.12, vec2(0.56, 0.24), 57.2, 0.0);
  gl_FragColor = vec4(color, 1.0);
}`;

type Rgb = readonly [number, number, number];
const TONES: Record<"day" | "dusk", { cloud: Rgb; top: Rgb; bottom: Rgb; sun: Rgb }> = {
  day: {
    cloud: [1, 0.995, 0.98],
    top: [0.42, 0.69, 0.93],
    bottom: [0.8, 0.915, 0.985],
    sun: [0.4, 0.36, 0.28],
  },
  dusk: {
    cloud: [0.95, 0.62, 0.52],
    top: [0.035, 0.06, 0.15],
    bottom: [0.86, 0.42, 0.3],
    sun: [0.9, 0.5, 0.2],
  },
};

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

export function Sky({ tone }: { tone: "day" | "dusk" }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let frame = 0;
    let idle = 0;
    let stop = () => {};
    const start = () => {
      const gl = canvas.getContext("webgl", { alpha: false, antialias: false });
      if (!gl) return;
      const program = gl.createProgram();
      const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
      const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
      if (!program || !vertex || !fragment) return;
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "a_pos");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
      const at = (name: string) => gl.getUniformLocation(program, name);
      const colors = TONES[tone];
      gl.uniform3fv(at("u_cloud"), colors.cloud);
      gl.uniform3fv(at("u_top"), colors.top);
      gl.uniform3fv(at("u_bottom"), colors.bottom);
      gl.uniform3fv(at("u_sun"), colors.sun);
      const time = at("u_time");
      const size = at("u_res");

      // Clouds are soft, so half the CSS resolution looks the same and costs a quarter of a frame.
      const resize = () => {
        const scale = canvas.clientWidth < 700 ? 0.6 : 0.5;
        canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale));
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(size, canvas.width, canvas.height);
      };
      const draw = (now: number) => {
        gl.uniform1f(time, 12 + now / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };

      let last = -100;
      const loop = (now: number) => {
        frame = requestAnimationFrame(loop);
        if (now - last < 32) return;
        last = now;
        draw(now);
      };
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const sizes = new ResizeObserver(() => {
        resize();
        draw(still ? 0 : performance.now());
      });
      sizes.observe(canvas);
      canvas.dataset.ready = "";
      // A phone may take the context back in the background: the CSS gradient shows through instead.
      const lost = () => {
        cancelAnimationFrame(frame);
        delete canvas.dataset.ready;
      };
      canvas.addEventListener("webglcontextlost", lost);
      const onScreen = new IntersectionObserver((entries) => {
        cancelAnimationFrame(frame);
        if (entries[entries.length - 1].isIntersecting && !still)
          frame = requestAnimationFrame(loop);
      });
      onScreen.observe(canvas);
      stop = () => {
        sizes.disconnect();
        onScreen.disconnect();
        canvas.removeEventListener("webglcontextlost", lost);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      };
    };

    // The second sky sits at the bottom of the page: it is set up only when the visitor gets near.
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        // Compiling the shader takes a moment: not in the middle of a scroll, where it can wait.
        if ("requestIdleCallback" in window)
          idle = window.requestIdleCallback(start, { timeout: 800 });
        else start();
      },
      { rootMargin: "600px" },
    );
    near.observe(canvas);
    return () => {
      near.disconnect();
      if (idle) window.cancelIdleCallback(idle);
      cancelAnimationFrame(frame);
      stop();
    };
  }, [tone]);

  return (
    <div className={`rm-sky rm-sky--${tone}`} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
