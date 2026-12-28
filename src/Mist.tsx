import { useEffect, useRef } from "react";
import { useApp } from "./core";
// Slow volumetric fog. It is drawn small and stretched, fog has no sharp edges.
const vertex = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const fragment = `
precision mediump float;
uniform vec2 size;
uniform float time;
uniform float front;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fbm(vec2 p){
  float v=0.,a=.5;
  for(int i=0;i<5;i++){v+=a*noise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}
  return v;
}
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  vec2 p=vec2(uv.x*size.x/size.y,uv.y)*mix(2.3,1.7,front);
  float t=time*.035;
  vec2 q=vec2(fbm(p+vec2(t,-t*.4)),fbm(p+vec2(5.2-t*.7,1.3+t*.3)));
  vec2 r=vec2(fbm(p+3.*q+vec2(1.7,9.2)+t*.9),fbm(p+3.*q+vec2(8.3,2.8)-t*.6));
  float f=mix(fbm(p+1.9*r),fbm(p*.55+r*.8-t*.5),.42);
  float body=smoothstep(.22,.86,f);
  if(front>.5){
    float low=smoothstep(.62,.0,uv.y);
    float a=clamp(body*1.25-.18,0.,1.)*low*.72;
    gl_FragColor=vec4(vec3(.72,.76,.77)*a,a);
    return;
  }
  vec3 color=mix(vec3(.055,.07,.08),vec3(.40,.45,.465),body);
  color=mix(color,vec3(.70,.745,.75),smoothstep(.5,.9,f)*.7);
  float glow=exp(-pow(distance(uv,vec2(.5,.74))*2.3,2.));
  color+=vec3(.17,.18,.175)*glow*(.55+.45*f);
  color+=vec3(.055,.006,.006)*pow(noise(p*1.2+r+t),4.);
  color*=.72+.42*smoothstep(1.15,.2,distance(uv,vec2(.5,.52)));
  gl_FragColor=vec4(color,1.);
}`;
export function Mist({ front = false }: { front?: boolean }) {
  const { u } = useApp();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    if (u.motion === "lite") return;
    const gl = el.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: true,
    });
    // Without WebGL the painted fog of the page stays visible.
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(
      gl.getAttribLocation(program, "p"),
      2,
      gl.FLOAT,
      false,
      0,
      0,
    );
    const size = gl.getUniformLocation(program, "size"),
      time = gl.getUniformLocation(program, "time");
    gl.uniform1f(gl.getUniformLocation(program, "front"), front ? 1 : 0);
    const still =
      u.motion !== "full" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0,
      last = 0;
    const draw = (now: number) => {
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(size, el.width, el.height);
      gl.uniform1f(time, 40 + now / 1000);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || now - last < 40) return;
      last = now;
      draw(now);
    };
    const observer = new ResizeObserver(() => {
      const k = Math.min(0.34, 460 / Math.max(el.clientWidth, 1));
      el.width = Math.max(2, Math.round(el.clientWidth * k));
      el.height = Math.max(2, Math.round(el.clientHeight * k));
      draw(performance.now());
      el.dataset.ready = "true";
    });
    observer.observe(el);
    if (!still) frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [u.motion, front]);
  return (
    <canvas
      ref={canvas}
      className={"mist" + (front ? " front" : "")}
      aria-hidden
    />
  );
}
