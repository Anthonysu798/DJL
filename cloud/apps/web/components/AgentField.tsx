"use client";
import { useEffect, useRef, useState } from "react";

/**
 * The auth pages' "agent field": domain-warped smoke on paper with a few agent
 * nodes drifting through it. Nearby agents are joined by threads that light up
 * and carry a pulse, like work being handed over. One fragment shader draws it
 * all. Decorative only. If WebGL is missing the panel keeps its paper colour.
 */

const NODES = 7;
const LINKS = 9;
/** Render below CSS resolution: smoke is soft, and this caps the per-frame pixel budget. */
const PIXEL_BUDGET = 260_000;
const FRAME_MS = 1000 / 30;
const STILL_TIME = 24;

const VERTEX = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAGMENT = `
precision highp float;
uniform vec2 u_res;
uniform float u_unit;
uniform float u_time;
uniform vec3 u_pointer;
uniform float u_dark;
uniform vec3 u_nodes[${NODES}];
uniform vec4 u_links[${LINKS}];
uniform vec2 u_meta[${LINKS}];

float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p);vec2 f=fract(p);vec2 u=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
}
float fbm(vec2 p){
  float v=0.;float a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);
  for(int i=0;i<5;i++){v+=a*noise(p);p=m*p;a*=.5;}
  return v;
}

void main(){
  vec2 p0=(gl_FragCoord.xy-.5*u_res)/u_unit;
  float t=u_time;

  vec2 d=p0-u_pointer.xy;
  float stir=exp(-dot(d,d)*14.)*u_pointer.z;
  float ang=stir*2.4;
  vec2 p=u_pointer.xy+mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*d;

  vec2 s=p*1.7+vec2(0.,-t*.035);
  vec2 q=vec2(fbm(s+vec2(0.,t*.04)),fbm(s+vec2(5.2,1.3)-t*.03));
  vec2 r=vec2(fbm(s+3.6*q+vec2(1.7,9.2)+t*.07),fbm(s+3.6*q+vec2(8.3,2.8)-t*.05));
  float f=fbm(s+3.2*r);

  float rise=smoothstep(.62,-.5,p0.y);
  float smoke=smoothstep(.3,.88,f)*mix(.6,1.,rise);
  float wisp=smoothstep(.5,.75,length(r));
  float edge=1.-smoothstep(0.,.04,abs(f-.6));
  edge*=smoothstep(.4,.68,fbm(s*.8+vec2(7.,3.)+t*.02));

  vec3 paper=mix(vec3(.957,.953,.937),vec3(.055,.055,.063),u_dark);
  vec3 ink=mix(vec3(.12,.13,.15),vec3(.88,.89,.91),u_dark);
  vec3 accent=vec3(.2,.612,1.);
  vec3 col=mix(paper,ink,clamp(smoke*mix(.72,.5,u_dark)+wisp*smoke*.2,0.,1.));
  col=mix(col,mix(vec3(.12,.5,.95),accent,u_dark),edge*mix(.8,.75,u_dark));

  float line=0.;float glow=0.;float pulse=0.;
  for(int i=0;i<${LINKS};i++){
    vec2 m=u_meta[i];
    if(m.x>0.){
      vec2 a=u_links[i].xy;vec2 ba=u_links[i].zw-a;vec2 pa=p0-a;
      float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);
      float dl=length(pa-ba*h);
      float fade=smoothstep(0.,.12,h)*smoothstep(1.,.88,h);
      line+=m.x*fade*smoothstep(.0028,.0006,dl);
      glow+=m.x*fade*exp(-dl*dl*5200.);
      float dp=h-m.y;
      pulse+=m.x*exp(-dl*dl*9000.)*exp(-dp*dp*500.);
    }
  }

  float core=0.;float ring=0.;float halo=0.;
  for(int i=0;i<${NODES};i++){
    vec3 n=u_nodes[i];
    float dn=length(p0-n.xy);
    core+=smoothstep(.0085,.005,dn);
    ring+=smoothstep(.0022,.0,abs(dn-.017-.004*n.z))*(.35+.4*n.z);
    halo+=n.z*exp(-dn*dn*240.);
  }

  vec3 deep=mix(vec3(.08,.42,.82),accent,u_dark);
  vec3 bright=mix(vec3(.1,.48,.9),vec3(.82,.92,1.),u_dark);
  col=mix(col,deep,clamp(line*.7+glow*.22,0.,1.));
  col=mix(col,accent,clamp(halo*mix(.18,.35,u_dark),0.,1.));
  col+=accent*glow*.1*u_dark;
  col=mix(col,bright,clamp(pulse*1.2,0.,1.));
  col=mix(col,deep,clamp(ring,0.,1.));
  col=mix(col,bright,clamp(core,0.,1.));

  vec2 uv=gl_FragCoord.xy/u_res;
  col*=mix(1.,.94,smoothstep(.5,1.2,length(uv-.5)*1.4)*(1.-u_dark*.4));
  gl_FragColor=vec4(col,1.);
}`;

type Node = { bx: number; by: number; ax: number; ay: number; wx: number; wy: number; ph: number };

/** Fixed layout so every visit starts from the same calm composition. */
const AGENTS: Node[] = [
  { bx: -0.3, by: 0.2, ax: 0.07, ay: 0.05, wx: 0.11, wy: 0.09, ph: 0.4 },
  { bx: -0.05, by: 0.28, ax: 0.06, ay: 0.04, wx: 0.09, wy: 0.13, ph: 2.1 },
  { bx: 0.24, by: 0.16, ax: 0.08, ay: 0.06, wx: 0.07, wy: 0.1, ph: 4.0 },
  { bx: -0.18, by: -0.02, ax: 0.07, ay: 0.06, wx: 0.12, wy: 0.08, ph: 1.3 },
  { bx: 0.1, by: 0.02, ax: 0.06, ay: 0.07, wx: 0.1, wy: 0.12, ph: 5.2 },
  { bx: 0.32, by: -0.1, ax: 0.05, ay: 0.06, wx: 0.08, wy: 0.07, ph: 3.3 },
  { bx: -0.02, by: -0.17, ax: 0.08, ay: 0.04, wx: 0.09, wy: 0.11, ph: 0.9 },
];

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function AgentField({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      setFailed(true);
      return;
    }
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    const program = gl.createProgram();
    if (!vs || !fs || !program) {
      setFailed(true);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, "a");
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uRes = u("u_res");
    const uUnit = u("u_unit");
    const uTime = u("u_time");
    const uPointer = u("u_pointer");
    const uDark = u("u_dark");
    const uNodes = u("u_nodes");
    const uLinks = u("u_links");
    const uMeta = u("u_meta");

    const nodes = new Float32Array(NODES * 3);
    const links = new Float32Array(LINKS * 4);
    const meta = new Float32Array(LINKS * 2);
    const pairs: { i: number; j: number; s: number; seed: number }[] = [];
    for (let i = 0; i < NODES; i++)
      for (let j = i + 1; j < NODES; j++) pairs.push({ i, j, s: 0, seed: i * 7.31 + j * 3.17 });

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const root = document.documentElement;
    let dark = root.classList.contains("dark");
    let width = 1;
    let height = 1;
    // One scene unit in CSS pixels. A short mobile band keeps nodes and smoke at a readable size.
    let unit = 1;
    // Pointer in scene space (height = 1, origin at centre), eased.
    const pointer = { x: 0, y: 0, tx: 0, ty: 0, power: 0, target: 0, seen: false };
    let time = STILL_TIME;
    let last = 0;
    let frame = 0;
    let shown = false;

    const draw = () => {
      const spreadX = Math.min(1, width / unit / 0.84);
      const spreadY = Math.min(1, height / unit / 0.9);
      for (let k = 0; k < NODES; k++) {
        const a = AGENTS[k]!;
        let x =
          (a.bx + Math.sin(time * a.wx + a.ph) * a.ax + Math.sin(time * 0.05 + k) * 0.02) * spreadX;
        let y = (a.by + Math.cos(time * a.wy + a.ph * 1.3) * a.ay) * spreadY;
        let near = 0;
        if (pointer.power > 0.001 || pointer.seen) {
          const dx = pointer.x - x;
          const dy = pointer.y - y;
          near = Math.exp(-(dx * dx + dy * dy) * 22);
          x += dx * near * 0.12;
          y += dy * near * 0.12;
        }
        nodes[k * 3] = x;
        nodes[k * 3 + 1] = y;
        nodes[k * 3 + 2] = 0.45 + 0.25 * Math.sin(time * 0.6 + a.ph * 2) + near * 0.9;
      }
      for (const pair of pairs) {
        const dx = nodes[pair.i * 3]! - nodes[pair.j * 3]!;
        const dy = nodes[pair.i * 3 + 1]! - nodes[pair.j * 3 + 1]!;
        const reach = 1 - Math.min(1, Math.max(0, (Math.hypot(dx, dy) - 0.2) / 0.2));
        const busy = Math.max(0, Math.sin(time * 0.32 + pair.seed)) ** 1.5;
        pair.s = reach * busy;
      }
      const active = pairs.toSorted((a, b) => b.s - a.s).slice(0, LINKS);
      meta.fill(0);
      active.forEach((pair, n) => {
        if (pair.s < 0.02) return;
        links.set(
          [nodes[pair.i * 3]!, nodes[pair.i * 3 + 1]!, nodes[pair.j * 3]!, nodes[pair.j * 3 + 1]!],
          n * 4,
        );
        meta[n * 2] = pair.s;
        meta[n * 2 + 1] = (time * 0.18 + pair.seed) % 1;
      });
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uUnit, unit * (canvas.height / height));
      gl.uniform1f(uTime, time);
      gl.uniform3f(uPointer, pointer.x, pointer.y, pointer.power);
      gl.uniform1f(uDark, dark ? 1 : 0);
      gl.uniform3fv(uNodes, nodes);
      gl.uniform4fv(uLinks, links);
      gl.uniform2fv(uMeta, meta);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown) {
        shown = true;
        setReady(true);
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 1) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      time += dt;
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;
      pointer.target *= 0.93;
      pointer.power += (pointer.target - pointer.power) * 0.08;
      draw();
    };

    const start = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (reduce.matches) {
        time = STILL_TIME;
        pointer.power = 0;
        draw();
      } else frame = requestAnimationFrame(tick);
    };

    const resize = () => {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      unit = Math.max(height, width * 0.75);
      const scale = Math.min(1, Math.sqrt(PIXEL_BUDGET / (width * height)));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (reduce.matches) draw();
    };

    const move = (event: PointerEvent) => {
      if (reduce.matches) return;
      const rect = host.getBoundingClientRect();
      const tx = (event.clientX - rect.left - rect.width / 2) / unit;
      const ty = (rect.height / 2 - (event.clientY - rect.top)) / unit;
      if (!pointer.seen) {
        pointer.x = tx;
        pointer.y = ty;
        pointer.seen = true;
      }
      pointer.target = Math.min(
        1,
        pointer.target + Math.hypot(tx - pointer.tx, ty - pointer.ty) * 6,
      );
      pointer.tx = tx;
      pointer.ty = ty;
    };
    const leave = () => {
      pointer.seen = false;
      pointer.target = 0;
    };

    const themeObserver = new MutationObserver(() => {
      dark = root.classList.contains("dark");
      if (reduce.matches) draw();
    });
    themeObserver.observe(root, { attributes: true, attributeFilter: ["class"] });
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    const lost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      setFailed(true);
    };
    canvas.addEventListener("webglcontextlost", lost);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerleave", leave);
    reduce.addEventListener("change", start);
    resize();
    start();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerleave", leave);
      reduce.removeEventListener("change", start);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      // A remount (Strict Mode, fast refresh) reuses this canvas and its context; only free a detached one.
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  if (failed) return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`agent-field ${className}`}
      data-ready={ready || undefined}
    />
  );
}
