"use client";

import { useEffect, useRef } from "react";

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";

// Slow drifting noise, lit from the bottom centre and reduced to two colours with an 8x8 ordered
// dither, in 3 px cells.
const FRAGMENT = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_ink;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<4;i++){v+=a*noise(p);p=p*2.03+17.;a*=.5;}return v;}
float bayer2(vec2 a){a=floor(a);return fract(a.x/2.+a.y*a.y*.75);}
float bayer4(vec2 a){return bayer2(.5*a)*.25+bayer2(a);}
float bayer8(vec2 a){return bayer4(.5*a)*.25+bayer2(a);}
void main(){
  vec2 cell=floor(gl_FragCoord.xy/3.);
  vec2 uv=cell*3./u_res.y;
  float t=u_time*.045;
  vec2 warp=vec2(fbm(uv*1.5+t),fbm(uv*1.5-t+4.));
  float n=fbm(uv*1.2+warp*1.5+vec2(0.,t));
  vec2 c=gl_FragCoord.xy/u_res;
  float glow=smoothstep(1.,0.,distance(c*vec2(1.,1.2),vec2(.5,.3))*1.05);
  float v=n*glow*1.7+glow*.16;
  float on=step(bayer8(cell)+.04,v);
  gl_FragColor=vec4(u_ink*on,on);
}`;

// The hero's background. After "Dithering" by Paper on 21st.dev, written as one small WebGL program
// so the page needs no shader library. It draws only while it is on screen, and a single still
// frame under reduced motion.
export function Dither({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas?.getContext("webgl", { premultipliedAlpha: false, antialias: false });
    if (!canvas || !gl) return;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, "p");
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const res = gl.getUniformLocation(program, "u_res");
    const time = gl.getUniformLocation(program, "u_time");
    gl.uniform3f(gl.getUniformLocation(program, "u_ink"), 0.95, 0.42, 0.23);

    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let visible = false;
    let last = 0;
    let clock = 0;
    // The drift never runs unattended: a few seconds after it comes into view, and while the
    // reader scrolls or moves the pointer.
    let until = 0;

    const draw = (now: number) => {
      frame = 0;
      // 30 frames a second is plenty for a slow drift.
      if (now - last >= 33) {
        clock += Math.min(now - last, 100);
        last = now;
        gl.uniform1f(time, still ? 12 : 12 + clock / 1000);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      if (visible && !still && now < until) frame = requestAnimationFrame(draw);
    };
    const wake = (ms: number) => {
      until = Math.max(until, performance.now() + ms);
      if (visible && !still && !frame) frame = requestAnimationFrame(draw);
    };
    const onInput = () => wake(2000);
    const size = () => {
      canvas.width = canvas.clientWidth;
      canvas.height = canvas.clientHeight;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(res, canvas.width, canvas.height);
      last = 0;
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const resize = new ResizeObserver(size);
    resize.observe(canvas);
    const seen = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting;
      if (visible) wake(5000);
    });
    seen.observe(canvas);
    window.addEventListener("scroll", onInput, { passive: true });
    window.addEventListener("pointermove", onInput, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      window.removeEventListener("scroll", onInput);
      window.removeEventListener("pointermove", onInput);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
