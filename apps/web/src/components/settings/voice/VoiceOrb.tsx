// FILE: VoiceOrb.tsx
// Purpose: The voice agent's face: a glass ball of moving colour that shows whether it is ready,
// thinking, speaking or asleep, and moves with the sound while it talks. WebGL2, drawn only
// while it is on screen; a still gradient stands in when WebGL2 is missing or motion is reduced.

import { useEffect, useRef } from "react";

import { cn } from "~/lib/utils";

export type VoiceOrbState = "ready" | "listening" | "thinking" | "speaking" | "needs" | "asleep";

const STATES: Record<
  VoiceOrbState,
  { flow: number; swirl: number; rip: number; sat: number; pal: readonly string[] }
> = {
  ready: {
    flow: 0.42,
    swirl: 0.5,
    rip: 0.45,
    sat: 1,
    pal: ["#0b3f63", "#ff7a59", "#ffe3c2", "#5fd6c9"],
  },
  listening: {
    flow: 0.8,
    swirl: 0.25,
    rip: 1.35,
    sat: 1,
    pal: ["#02465a", "#12b5a3", "#d9fff0", "#6fe3ff"],
  },
  thinking: {
    flow: 1.9,
    swirl: 3.4,
    rip: 0.2,
    sat: 1,
    pal: ["#3a1247", "#ff6a2b", "#ffc46b", "#2fa6b8"],
  },
  speaking: {
    flow: 1.3,
    swirl: 0.8,
    rip: 1,
    sat: 1,
    pal: ["#b3123f", "#ff7a1a", "#ffd98a", "#17b8a6"],
  },
  needs: {
    flow: 0.7,
    swirl: 0.4,
    rip: 0.5,
    sat: 1,
    pal: ["#b32d00", "#ff8a12", "#ffe09a", "#ffc233"],
  },
  asleep: {
    flow: 0.12,
    swirl: 0.2,
    rip: 0.12,
    sat: 0,
    pal: ["#7d8486", "#b9bebf", "#eceeed", "#ffffff"],
  },
};

const hex = (value: string) =>
  [1, 3, 5].map((index) => Number.parseInt(value.slice(index, index + 2), 16) / 255);

const VERTEX = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const FRAGMENT = `#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uC; uniform float uR,uFlow,uSwirl,uRip,uBass,uMid,uTreb,uSat,uDark,uTime,uPulse;
uniform vec4 uB[12]; uniform vec3 uBc[12]; uniform int uN; uniform vec3 uP[4];
vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return -1.+2.*fract(sin(p)*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(mix(dot(h3(i),f),dot(h3(i+vec3(1,0,0)),f-vec3(1,0,0)),u.x),mix(dot(h3(i+vec3(0,1,0)),f-vec3(0,1,0)),dot(h3(i+vec3(1,1,0)),f-vec3(1,1,0)),u.x),u.y),
 mix(mix(dot(h3(i+vec3(0,0,1)),f-vec3(0,0,1)),dot(h3(i+vec3(1,0,1)),f-vec3(1,0,1)),u.x),mix(dot(h3(i+vec3(0,1,1)),f-vec3(0,1,1)),dot(h3(i+vec3(1,1,1)),f-vec3(1,1,1)),u.x),u.y),u.z);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*h*k/6.;}
float map(vec3 p){
 float d=length(p-uB[0].xyz)-uB[0].w*(1.+uBass*.07);
 if(d<.16) d-=uRip*(.05*n3(p*1.7+vec3(0,uTime*.8,uTime*.35))+.022*uMid*n3(p*4.2-vec3(uTime*1.7,0,0)));
 for(int i=1;i<uN;i++){float r=uB[i].w;if(r<.004)continue;d=smin(d,length(p-uB[i].xyz)-r,.95*r+.12);}
 return d;}
vec3 nrm(vec3 p){vec2 e=vec2(.004,-.004);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
vec4 fluid(vec3 q){
 float L=length(q); q.xy*=rot(uSwirl*(1.2-L)*.9+uFlow*.13); q.xz*=rot(uFlow*.21+q.y*.5);
 vec3 w=vec3(n3(q*.8+uFlow*.17),n3(q*.8+7.3-uFlow*.13),n3(q*.8+13.7+uFlow*.11));
 float f=n3(q*.72+w*2.1+uFlow*.06), g=n3(q*.95-w*1.9+4.-uFlow*.05);
 float fold=pow(1.-min(abs(f-g*.6)*3.2,1.),3.);
 float a=smoothstep(-.10,.10,f), b=smoothstep(.06,.20,g);
 vec3 c=mix(uP[0],uP[1],a); c=mix(c,uP[2],b*(.35+.65*a));
 c=mix(c,uP[3],fold*.5);
 c+=uP[1]*a*(1.-b)*.22+c*fold*.55;
 return vec4(c,1.25+fold*2.2+2.2*abs(a-.5)+b*1.1);}
float box(vec2 p,vec2 b,float r,float s){vec2 d=abs(p)-b+r;return 1.-smoothstep(-s,s,length(max(d,0.))+min(max(d.x,d.y),0.)-r);}
vec3 room(vec3 r){vec3 c=mix(vec3(.14,.15,.16),vec3(.74,.76,.76),smoothstep(-.4,.9,r.y))*mix(1.,.40,uDark);
 return c+vec3(.42,.30,.18)*smoothstep(.0,-.9,r.y)*mix(1.,.55,uDark);}
float lamp(vec2 m){ // a soft window, bent by the curve of the glass
 vec2 a=rot(-.62)*(m-vec2(-.40,.53)); a.y+=a.x*a.x*.55; float k=box(a,vec2(.235,.105),.085,.030);
 return k*mix(.35,1.,smoothstep(-.12,.11,a.y));}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec2 p=(gl_FragCoord.xy-uC)/uR; float px=1./uR; vec3 ro=vec3(p,3.),rd=vec3(0,0,-1);
 float t=0.,d=1.,md=1e3; bool hit=false;
 for(int i=0;i<56;i++){d=map(ro+rd*t);md=min(md,d);if(d<.0012){hit=true;break;}t+=d*.88;if(t>6.2)break;}
 // tinted shadow and the light that passes through the glass
 float sh=0.; vec3 sc=vec3(0); float ca=0.;
 for(int i=0;i<uN;i++){float r=uB[i].w;if(r<.004)continue;vec2 c=uB[i].xy;vec2 q=(p-c-vec2(.10,-.30)*r)/r;
  float s=exp(-dot(q,q)*1.15); sh=max(sh,s); sc+=s*(i==0?mix(uP[0],uP[1],.45):uBc[i]);
  vec2 k=(p-c-vec2(.20,-.98)*r)/r; k.y*=1.7; ca+=exp(-dot(k,k)*5.2)*(i==0?1.:.6);}
 sc=mix(vec3(.10,.09,.08),clamp(sc,0.,1.),.42);
 float sa=sh*mix(.40,.62,uDark); vec3 sCol=mix(sc*.55,vec3(0),uDark*.7)*sa;
 vec3 cCol=mix(uP[1],uP[2],.5)*ca*mix(.34,.30,uDark)*uSat; 
 vec4 bg=vec4(sCol*(1.-ca*.5)+cCol,clamp(sa*(1.-ca*.45)+ca*.18,0.,1.));
 float cov=hit?1.:1.-smoothstep(0.,px*1.6,md);
 if(cov<=0.){o=bg;return;}
 vec3 pos=ro+rd*min(t,6.2), n=nrm(pos); float nv=clamp(n.z,0.,1.), fr=pow(1.-nv,4.);
 // which drop are we in
 float w0=exp(-9.*max(length(pos-uB[0].xyz)-uB[0].w,0.)),ws=0.; vec3 bc=vec3(0);
 for(int i=1;i<uN;i++){float r=uB[i].w;if(r<.004)continue;float w=exp(-9.*max(length(pos-uB[i].xyz)-r,0.)/max(r*2.,.15));ws+=w;bc+=uBc[i]*w;}
 float sat=ws/(ws+w0*w0*1.4+1e-4); bc/=max(ws,1e-4);
 vec3 ri=refract(rd,n,1./1.32); vec3 L=normalize(vec3(-.5,.75,.6));
 float st=.098; vec3 q=pos+ri*st*(.35+.3*ign(gl_FragCoord.xy)); vec3 acc=vec3(0);float A=0.;
 for(int i=0;i<20;i++){ if(A>.97)break; if(map(q)>.01&&i>0)break;
  vec4 f=fluid(q); vec3 ln=normalize(q+1e-4); float lit=.40+.72*max(dot(ln,L),0.)+.30*smoothstep(.75,.0,length(q))+.55*pow(max(dot(ln,normalize(vec3(.45,-.8,.25))),0.),2.);
  float a=1.-exp(-f.a*st*1.75); acc+=(1.-A)*a*f.rgb*lit*1.12; A+=(1.-A)*a; q+=ri*st; }
 vec3 back=mix(mix(uP[2],vec3(.95),.35),uP[0]*.32,uDark);
 vec3 c=acc+(1.-A)*back*.9;
 vec3 bead=bc*(.50+.75*max(dot(n,L),0.))+pow(max(dot(n,normalize(vec3(.35,-.75,.35))),0.),2.5)*bc*.75+.10;
 c=mix(c,bead,sat);
 // depth: darker shoulder, a lit far edge where light gathers
 c*=mix(1.,.50,smoothstep(.62,.08,nv)*.85);
 c+=mix(uP[1],uP[3],.5)*pow(max(dot(n,normalize(vec3(.42,-.80,.12))),0.),3.2)*.62*(1.-sat)*mix(.45,1.,uSat);
 vec3 e=room(reflect(rd,n));
 c=c*(1.-fr*.65)+e*(.035+.72*fr);
 float lm=lamp(n.xy); c=mix(c,vec3(1.,.995,.98),lm*.88);
 c+=vec3(1.,.97,.9)*exp(-dot(n.xy-vec2(-.36,.48),n.xy-vec2(-.36,.48))*5.)*.17;
 c+=vec3(1.,.95,.86)*smoothstep(.035,.0,abs(length(n.xy)-.90))*smoothstep(.55,.95,dot(normalize(n.xy+1e-4),normalize(vec2(.62,-.78))))*.55;
 c+=smoothstep(.06,.0,length(n.xy-vec2(-.67,.20)))*.55;
 // a thin oil-like edge
 float b=smoothstep(.50,.28,nv)*smoothstep(.04,.2,nv); c+=b*.17*uSat*(.5+.5*cos(6.283*(nv*2.6+vec3(0,.33,.67))));
 float sp=pow(max(n3(pos*13.+uTime*1.2),0.),5.)*uTreb*9.; c+=sp*vec3(1.,.95,.85)*(1.-fr);
 c+=uPulse*vec3(1.,.62,.25)*.20*(1.-nv);
 float g=dot(c,vec3(.3,.59,.11)); c=mix(vec3(g)*mix(1.06,.9,uDark),c,uSat);
 c=c/(1.+max(c-.82,0.)*.55); c=clamp(c+(ign(gl_FragCoord.xy+7.)-.5)/200.,0.,1.);
 o=mix(bg,vec4(c,1.),cov);
}`;

const UNIFORMS = [
  "uC",
  "uR",
  "uFlow",
  "uSwirl",
  "uRip",
  "uBass",
  "uMid",
  "uTreb",
  "uSat",
  "uDark",
  "uTime",
  "uPulse",
  "uB",
  "uBc",
  "uN",
  "uP",
] as const;

function createProgram(gl: WebGL2RenderingContext) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
  };
  const vertex = compile(gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  return program;
}

export function VoiceOrb(props: {
  state: VoiceOrbState;
  dark: boolean;
  /** Loudness of what it is saying right now, 0 to 1. */
  getLevel?: () => number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = useRef(props);
  live.current = props;

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    const program = gl ? createProgram(gl) : null;
    if (!canvas || !gl || !program) {
      canvas?.setAttribute("data-fallback", "true");
      return;
    }
    gl.useProgram(program);
    const u = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = STATES[live.current.state];
    const p = {
      flow: start.flow,
      swirl: start.swirl,
      rip: start.rip,
      sat: start.sat,
      pal: start.pal.map(hex),
    };
    const audio = { b: 0, m: 0, t: 0 };
    const balls = new Float32Array(48);
    balls.set([0, 0, 0, 1]);
    const ballColours = new Float32Array(36);
    const palette = new Float32Array(12);
    let flow = 0;
    let dark = live.current.dark ? 1 : 0;
    let last = performance.now();
    let frame = 0;
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    observer.observe(canvas);

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      if (!visible || document.hidden) return;
      const dt = Math.min((now - last) / 1000, 0.034);
      last = now;
      const target = STATES[live.current.state];
      const k = 1 - Math.exp(-dt * 5);
      p.flow += (target.flow - p.flow) * k;
      p.swirl += (target.swirl - p.swirl) * k;
      p.rip += (target.rip - p.rip) * k;
      p.sat += (target.sat - p.sat) * k;
      target.pal.forEach((value, index) => {
        const colour = hex(value);
        for (let channel = 0; channel < 3; channel += 1)
          p.pal[index]![channel]! += (colour[channel]! - p.pal[index]![channel]!) * k;
      });
      dark += ((live.current.dark ? 1 : 0) - dark) * k;
      const level = Math.min(Math.max(live.current.getLevel?.() ?? 0, 0), 1);
      audio.b += (level - audio.b) * (1 - Math.exp(-dt * (level > audio.b ? 26 : 8)));
      audio.m += (level * (0.6 + 0.4 * Math.sin(now * 0.031)) - audio.m) * (1 - Math.exp(-dt * 18));
      audio.t += (level * 0.6 - audio.t) * (1 - Math.exp(-dt * 22));
      flow += dt * (still ? 0.25 : p.flow) * (1 + audio.b * 1.8);

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      p.pal.forEach((colour, index) => palette.set(colour, index * 3));
      gl.viewport(0, 0, width, height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.uC, width / 2, height / 2);
      gl.uniform1f(u.uR, Math.min(width, height) * 0.34);
      gl.uniform1f(u.uFlow, flow);
      gl.uniform1f(u.uSwirl, p.swirl);
      gl.uniform1f(u.uRip, p.rip * (0.55 + audio.m * 1.3));
      gl.uniform1f(u.uBass, audio.b);
      gl.uniform1f(u.uMid, audio.m);
      gl.uniform1f(u.uTreb, audio.t);
      gl.uniform1f(u.uSat, p.sat);
      gl.uniform1f(u.uDark, dark);
      gl.uniform1f(u.uTime, still ? 0 : now * 0.001);
      gl.uniform1f(u.uPulse, 0);
      gl.uniform4fv(u.uB, balls);
      gl.uniform3fv(u.uBc, ballColours);
      gl.uniform1i(u.uN, 1);
      gl.uniform3fv(u.uP, palette);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      data-state={props.state}
      className={cn(
        "block size-44 [mask-image:radial-gradient(closest-side,#000_72%,transparent)] data-[fallback=true]:rounded-full data-[fallback=true]:bg-[radial-gradient(circle_at_35%_30%,#ffe3c2,#ff7a59_45%,#0b3f63)]",
        props.className,
      )}
    />
  );
}
