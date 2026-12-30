// The renderer owns no story state. Geometry and text share the DOM's
// coordinate system, so a seam always lands on the editor's line.
const vs=`#version 300 es
layout(location=0) in vec3 point;
layout(location=1) in vec2 ink;
layout(location=2) in float ridge;
uniform vec2 viewport, page;
uniform float eye;
out vec3 world;
out vec2 uv;
out float crest;
void main(){
  world=point;
  uv=ink/page;
  crest=ridge;
  float w=1.0-point.z/1400.0;
  vec2 pos=point.xy;
  pos.x+=point.z*(eye*.056+(point.x/viewport.x-.5)*.15);
  vec2 ndc=(pos/viewport*2.-1.)*vec2(1.,-1.);
  gl_Position=vec4(ndc*w,-point.z*.003*w,w);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 world;
in vec2 uv;
in float crest;
uniform sampler2D sheet;
uniform float eye;
out vec4 frag;
float grain(vec2 p){
  vec3 v=fract(vec3(p.xyx)*.1031);
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
void main(){
  vec3 normal=normalize(cross(dFdy(world),dFdx(world)));
  vec3 sun=normalize(vec3(eye*.5-.32,-.72,.84));
  float lambert=dot(normal,sun);
  float tone=0.72+0.38*lambert;
  float amount=length(normal.xy);
  tone+=amount*(.15*crest-.12*(1.-crest));
  tone+=pow(max(0.,dot(normal,normalize(sun+vec3(0.,0.,1.)))),26.)*.13;
  vec3 paper=texture(sheet,uv).rgb;
  float fibre=(grain(floor(world.xy*2.))-.5)*.035;
  frag=vec4(paper*vec3(tone,mix(tone,tone*tone,.08),mix(tone,tone*tone,.19))+fibre,1.);
}`;

export function geometry(){
  const bytes=Uint8Array.from(atob(WASM64),x=>x.charCodeAt(0));
  return new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports;
}

function uploadText(source,lines,lit,links,width,H,pad,max){
  const atlas=document.createElement('canvas');
  const dpi=Math.min(max/width,max/H,Math.max(2,devicePixelRatio));
  atlas.width=Math.ceil(width*dpi);atlas.height=Math.ceil(H*dpi);
  const ctx=atlas.getContext('2d');
  ctx.scale(atlas.width/width,atlas.height/H);
  const wash=ctx.createLinearGradient(0,0,width,0);
  wash.addColorStop(0,'#e9d7b5');wash.addColorStop(.04,'#fff8e9');
  wash.addColorStop(.78,'#fcf4df');wash.addColorStop(1,'#eadabe');
  ctx.fillStyle=wash;ctx.fillRect(0,0,width,H);
  const css=getComputedStyle(source),font=parseFloat(css.fontSize);
  const base=source.getBoundingClientRect(),range=document.createRange();
  ctx.font=font+'px '+css.fontFamily;
  const metrics=ctx.measureText('Mg');
  const offset=(metrics.actualBoundingBoxAscent-metrics.actualBoundingBoxDescent)/2;
  const authors={Mara:'#99412c',Eli:'#39706a',Noor:'#685085',You:'#38648d'};
  const anchors=new Set(links.map(l=>l.id));
  for(let i=0;i<lines.length;i++){
    const line=lines[i],elem=source.children[i],text=elem.firstChild;
    if(!text) continue;
    const rect=elem.getBoundingClientRect();
    ctx.fillStyle=authors[line.author]||'#98442e';
    ctx.fillRect(pad-10,rect.top-base.top+font*.32,2,font*.86);
    // Split at visual line boundaries without reshaping each letter.
    let run='',box,at=0;
    const paint=()=>{
      if(!run||!box)return;
      const x=box.left-base.left+pad,y=box.top-base.top+box.height/2;
      if(anchors.has(line.id)||lit.has(line.id)){
        ctx.fillStyle=lit.has(line.id)?'#f8d989':'#f9d6bc';
        ctx.fillRect(x,y-font*.54,ctx.measureText(run.trimEnd()).width,font*1.15);
      }
      ctx.fillStyle='#302018';ctx.fillText(run,x,y+offset);
    };
    for(const ch of line.text){
      range.setStart(text,at);at+=ch.length;range.setEnd(text,at);
      const r=range.getBoundingClientRect();
      if(!box||Math.abs(r.top-box.top)>font*.6){paint();run='';box=r}
      run+=ch;
    }
    paint();
  }
  return atlas;
}

export function renderer(canvas){
  const wasm=geometry();
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
  if(!gl)throw Error('WebGL2 unavailable');
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const vbo=gl.createBuffer(),tex=gl.createTexture();
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  for(const [idx,n,offset] of [[0,3,0],[1,2,12],[2,1,20]]){
    gl.enableVertexAttribArray(idx);gl.vertexAttribPointer(idx,n,gl.FLOAT,false,24,offset);
  }
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const uniform=name=>gl.getUniformLocation(program,name);
  const viewport=uniform('viewport'),page=uniform('page'),eye=uniform('eye');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame,intervals=[],last=[],now=[],W,H,light=0,hand=0,lift=0,started=0;
  function draw(){
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform1f(eye,light);
    const f=reduced?1:Math.min(1,(performance.now()-started)/420);
    const t=f*f*(3-2*f);
    now=intervals.map((b,i)=>{
      const from=last[i]||b;
      const y=from.y+(b.y-from.y)*t,h=from.h+(b.h-from.h)*t;
      const count=wasm.fold(W,b.src,y,b.size,h,b.strength,(hand-y)/Math.max(h,1),lift);
      if(count){
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(wasm.memory.buffer,wasm.vertices(),count),gl.DYNAMIC_DRAW);
        gl.drawArrays(gl.TRIANGLES,0,count/6);
      }
      return {...b,y,h};
    });
    if(f<1)frame=requestAnimationFrame(draw);
  }
  function request(){cancelAnimationFrame(frame);frame=requestAnimationFrame(draw)}
  let inkKey;
  return {
    update(source,lines,lit,links,view){
      const box=canvas.getBoundingClientRect(),base=view.base;
      W=box.width;H=box.height;
      if(!W||!H||!base.at(-1))return;
      const ratio=Math.min(devicePixelRatio,3);
      const w=Math.round(W*ratio),h=Math.round(H*ratio);
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      gl.viewport(0,0,w,h);gl.uniform2f(viewport,W,H);gl.uniform2f(page,W,base.at(-1));
      const signature=JSON.stringify([lines,[...lit],links.map(l=>l.id),W,base,devicePixelRatio]);
      if(inkKey!==signature){
        const pad=(W-source.getBoundingClientRect().width)/2;
        const atlas=uploadText(source,lines,lit,links,W,base.at(-1),pad,gl.getParameter(gl.MAX_TEXTURE_SIZE));
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas);
        gl.generateMipmap(gl.TEXTURE_2D);
        inkKey=signature;
      }
      // During a change of seams, interpolate a shared material coordinate
      // system so adjacent panels keep touching throughout the transition.
      const next=view.blocks.map(b=>({src:base[b.i],size:b.size,y:b.y,h:b.height,strength:b.seam?0:1}));
      if(JSON.stringify(next)!==JSON.stringify(intervals)){
        const project=s=>{
          const a=now.find(v=>s>=v.src&&s<=v.src+v.size);
          return a?a.y+(s-a.src)*a.h/a.size:s*H/base.at(-1);
        };
        last=next.map(b=>({y:project(b.src),h:project(b.src+b.size)-project(b.src)}));
        intervals=next;started=performance.now();
      }
      cancelAnimationFrame(frame);draw();
    },
    point(x,y,amount){if(!reduced){light=x;hand=y;lift=amount;request()}},
    dispose(){cancelAnimationFrame(frame);gl.deleteTexture(tex);gl.deleteBuffer(vbo);gl.deleteProgram(program)}
  };
}
