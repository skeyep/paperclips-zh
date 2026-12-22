// A bent, round tube with closed hemispherical ends. The 2D specimen remains
// available when WebGL is disabled, unsupported or the context is lost.
Paperclips.createMetal = function (wire, base) {
  'use strict';
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', {
    alpha:true, antialias:true, depth:true, stencil:false, powerPreference:'low-power'
  });
  if (!gl) return null;
  const vertex = `#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  uniform vec3 pose;
  uniform vec3 centre;
  uniform vec2 size;
  out vec3 n;
  out vec3 p;
  mat2 rotation(float a) {
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  vec3 project(vec3 v) {
    v.xz=rotation(-pose.y)*v.xz;
    v.yz=rotation(pose.x)*v.yz;
    v.xy=rotation(pose.z)*v.xy;
    return v;
  }
  void main() {
    n=project(normal);
    p=project(position);
    vec2 xy=centre.xy + centre.z*p.xy/(1.0-p.z*0.026);
    gl_Position=vec4((2.0*xy/size-1.0)*vec2(1,-1),-p.z*.18,1);
  }`;
  const fragment = `#version 300 es
  precision highp float;
  in vec3 n;
  in vec3 p;
  uniform vec4 light;
  out vec4 color;
  float strip(float x,float w) {
    float k=x/w;
    return 1.0/(1.0+k*k*k*k);
  }
  void main(){
    vec3 eye=normalize(vec3(-p.xy*.026,1.0));
    vec3 normal=normalize(n);
    vec3 ray=reflect(-eye,normal);
    float field=ray.y+.18*ray.x-.24*ray.z+.027*p.x+.07+light.y*.065;
    float soft=clamp(.5-field*1.26,0.,1.);
    float fresnel=abs(dot(normal,eye));
    float key=strip(field+.42,.2)+.94*strip(field-.77,.088);
    float silk=sin(5.*ray.x+3.*ray.z+1.06*p.x+light.x*.46+3.);
    float grey=.103+.46*soft+key*.63+.44*strip(fresnel-.27,.115)
      +silk*(.074+.122*soft)+.135*strip(ray.y-.46,.27)-.121*strip(fresnel-1.,.1);
    float sweep=strip(p.x+.24*p.y-light.z,.28);
    grey+=sweep*(.08+.54*strip(field+.14,.24));
    grey+=light.w*.13*strip(fresnel-.88,.06);
    color=vec4(clamp(vec3(.979,1.,1.021)*grey,.052,1.),1.);
  }`;
  function shader(type,source) {
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);
    if (!gl.getShaderParameter(sh,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms=Object.fromEntries(['pose','centre','size','light'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const vertices=[], indices=[];
  const sides=28, cap=7, radius=.083;
  function ring(i,elevation) {
    const prev=wire[Math.max(0,i-1)], next=wire[Math.min(wire.length-1,i+1)];
    const delta=next.map((x,j)=>x-prev[j]);
    const norm=Math.hypot(...delta);
    const t=delta.map(x=>x/norm);
    const l=Math.hypot(t[0],t[1]);
    const a=[-t[1]/l,t[0]/l,0];
    const b=[-t[2]*a[1], t[2]*a[0],l];
    const start=vertices.length/6;
    for(let j=0;j<sides;j++) {
      const angle=j*2*Math.PI/sides;
      const normal=a.map((x,k)=>Math.cos(elevation)*(Math.cos(angle)*x+Math.sin(angle)*b[k])+Math.sin(elevation)*t[k]);
      vertices.push(...wire[i].map((x,k)=>x+normal[k]*radius),...normal);
      if(start){
        const v=start+j,u=start+(j+1)%sides;
        indices.push(v-sides,u-sides,u,v-sides,u,v);
      }
    }
  }
  for(let i=-cap;i<0;i++) ring(0,i*Math.PI/(2*cap));
  for(let i=0;i<wire.length;i++) ring(i,0);
  for(let i=1;i<=cap;i++) ring(wire.length-1,i*Math.PI/(2*cap));
  function bind(target,data){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  bind(gl.ARRAY_BUFFER,new Float32Array(vertices));
  bind(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
  }
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);
  canvas.id='metal';
  base.after(canvas);
  let lost=false;
  canvas.addEventListener('webglcontextlost',()=>{
    lost=true;canvas.remove();
    base.dispatchEvent(new Event('fallback'));
  });
  return function render({w,h,cx,cy,scale,roll,pitch,cursor,pulse,time}) {
    if (lost || gl.isContextLost()) return false;
    // Draw particles on the separate, lower-resolution 2D layer.
    if(canvas.width!==base.width || canvas.height!==base.height) {
      canvas.width=base.width;canvas.height=base.height;
      gl.viewport(0,0,canvas.width,canvas.height);
    }
    const a=.51+pitch*.21+.045*Math.sin(time*.55);
    const b=-.25+cursor*.31+.038*Math.sin(time*.46);
    const angle=roll-(b+.25)*.23;
    const projection=Math.abs(Math.sin(angle)*Math.cos(b)+Math.cos(angle)*Math.sin(a)*Math.sin(b));
    const radius=projection*2.08+.89;
    const fit=Math.min(scale,(Math.min(cy,h-cy)-6)/radius);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(uniforms.pose,a,b,angle);
    gl.uniform3f(uniforms.centre,cx,cy,fit);
    gl.uniform2f(uniforms.size,w,h);
    gl.uniform4f(uniforms.light,cursor,pitch,3.55*Math.sin(time*.49)+cursor*.8-pulse*.72,pulse);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    return true;
  };
};
