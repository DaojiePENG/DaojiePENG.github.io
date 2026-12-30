/* Self-contained WebGL 2 scene. Articulated model, directional depth map and
   floor shadows. The camera follows XY only. Motion coordinates remain in m. */
'use strict';
function studioScene(canvas,decorate=null){
  const {prod,sub,vadd,cross,unit,dot,clip}=MotionLab;
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true});
  if(!gl)throw new Error('This browser has no WebGL 2 support.');
  const body=buildBody(decorate);
  const vertex=`#version 300 es
  precision highp float;
  layout(location=0)in vec3 p;
  layout(location=1)in vec3 norm;
  layout(location=2)in float bone;
  layout(location=3)in float mat;
  uniform mat4 rig[31];
  uniform mat4 view;
  out vec3 pos;
  out vec3 N;
  flat out int id;
  void main(){
    mat4 t=rig[int(bone)];
    pos=(t*vec4(p,1.)).xyz;
    N=mat3(t)*norm;
    id=int(mat);
    gl_Position=view*vec4(pos,1.);
  }`;
  const fragment=`#version 300 es
  precision highp float;
  precision highp sampler2DShadow;
  in vec3 pos;
  in vec3 N;
  flat in int id;
  uniform vec3 eye;
  uniform mat4 lightMatrix;
  uniform sampler2DShadow shadowMap;
  uniform vec4 feet;
  uniform vec2 offset;
  uniform vec2 heel;
  uniform vec3 layerState;
  uniform float ink;
  uniform float sceneSet;
  out vec4 frag;
  const vec3 col[16]=vec3[16](
    vec3(.85,.875,.88),vec3(.028,.043,.062),vec3(.325,.39,.48),vec3(.004,.012,.018),
    vec3(.007,.442,.489),vec3(.95,.199,.038),vec3(.41,.158,.69),vec3(.045,.20,.59),vec3(.826,.412,.049),vec3(.24,1.0,.94),
    vec3(.5),vec3(.004,.431,.48),vec3(1.0,.168,.02),vec3(.64,.351,.166),vec3(.46,.285,.144),vec3(.153,.287,.13)
  );
  float shade(vec3 p,float bias,float r){
    vec3 coord=.5*(lightMatrix*vec4(p,1.)).xyz+.5;
    if(min(coord.x,coord.y)<.004||max(coord.x,coord.y)>.996)return 1.;
    float v=0.;
    for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){
      v+=texture(shadowMap,vec3(coord.xy+vec2(float(i),float(j))*r,coord.z-bias));
    }
    return v/25.;
  }
  float line(vec2 st){
    vec2 wd=fwidth(st);
    vec2 h=abs(fract(st-.5)-.5)/max(wd,vec2(.00001));
    return 1.-min(min(h.x,h.y),1.);
  }
  void main(){
    vec3 n=normalize(N),V=normalize(eye-pos),light=normalize(vec3(.56,-.62,1.42));
    vec3 color=vec3(0.);
    if(id==10){
      vec2 uv=pos.xy;
      float d=length(uv);
      float fog=smoothstep(1.,3.8,d);
      vec3 base=mix(vec3(.86,.912,.932),vec3(.695,.786,.841),smoothstep(.3,3.0,d));
      vec2 absxy=uv+offset;
      if(sceneSet>-.5){
        base=mix(vec3(.91,.894,.85),vec3(.71,.794,.836),smoothstep(1.,3.5,d));
        vec2 shelf=vec2(max(0.,abs(absxy.x-2.5)-.21),max(0.,abs(absxy.y)-.86));
        base*=1.-.11*exp(-6.*dot(shelf,shelf));
      }
      base-=.077*line(absxy*2.)*(1.-fog);
      base-=.034*line(absxy*8.)*(1.-fog);
      vec2 uva=uv-feet.xy,uvb=uv-feet.zw;
      float ao=.43*(heel.x*exp(-dot(uva,uva)*99.)+heel.y*exp(-dot(uvb,uvb)*99.));
      ao+=.137*exp(-d*d*4.);
      float contact=1.-shade(pos,.0011,.0034);
      color=base*max(.16,1.-ao-contact*.23);
    }else{
      vec3 base=col[id];
      if((id==11||id==12)&&sceneSet>.5)base=col[23-id];
      if(id==13||id==14){
        vec2 st=pos.xy+offset;
        float u=sin(st.y*11.+pos.z*2.9)*.02+pos.z+st.x*.093;
        base*=1.+.085*sin(u*210.)+.036*sin(u*611.);
      }
      if(id>=4&&id<=8){
        float visible=id==4?layerState.x:(id==5?layerState.y:(id==6?layerState.z:.75));
        base=mix(mix(vec3(.53,.595,.63),base,.15),base,ink*(.21+.79*visible));
      }
      vec3 R=reflect(-V,n);
      float spec=id==3?.76:(id==2||id==1?.44:.16);
      float diff=max(0.,dot(n,light));
      float sun=shade(pos+n*.0013,.001,.00085);
      float fres=pow(1.-abs(dot(n,V)),3.3);
      vec3 top=mix(vec3(.36,.385,.42),vec3(.875,.945,1.035),n.z*.5+.5);
      color=base*(top*.87+.20*dot(n,vec3(0.,.8,.1))+.73*diff*sun*vec3(1.06,1.,.93));
      vec3 rim=normalize(vec3(-.6,1.,.72));
      color+=max(dot(n,rim),0.)*vec3(.08,.094,.126)*fres;
      float strip=smoothstep(.865,.955,dot(R,normalize(vec3(.1,-.95,.76))));
      strip+=.95*smoothstep(.922,.974,dot(R,normalize(vec3(.32,.6,.76))));
      float soft=pow(max(0.,dot(n,normalize(V+light))),42.);
      color+=spec*(.33*strip+sun*soft+fres*.31)*vec3(1.0,1.02,1.04);
      color+=.035*pow(max(0.,dot(n,normalize(vec3(-.25,.38,1.)))),1.7);
      if(id==9)color=vec3(.04,1.,.91);
      color=clamp(color,vec3(0.),vec3(3.));
      color=color/(.90+color*.415);
      color*=mix(.65,1.,smoothstep(-.04,.15,pos.z));
    }
    frag=vec4(pow(max(vec3(.00001),color),vec3(1./2.2)),1.);
  }`;
  function shader(kind,code){
    const s=gl.createShader(kind);
    gl.shaderSource(s,code);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s;
  }
  const vs=shader(gl.VERTEX_SHADER,vertex);
  function program(frag){
    const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const set=name=>gl.getUniformLocation(p,name);
    return {p,view:set('view'),model:set('rig[0]'),light:set('lightMatrix'),eye:set('eye'),shadow:set('shadowMap'),feet:set('feet'),heel:set('heel'),off:set('offset'),active:set('layerState'),ink:set('ink'),which:set('sceneSet')};
  }
  const depth=program('#version 300 es\nprecision highp float;void main(){}');
  const draw=program(fragment);
  const mapSize=1024;
  const target=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,target);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,mapSize,mapSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const [key,v] of [
    [gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
    [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]]){
    gl.texParameteri(gl.TEXTURE_2D,key,v);
  }
  const framebuffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,target,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable');
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const floor=new Float32Array([-14,-14,-.015,0,0,1,0,10,14,-14,-.015,0,0,1,0,10,14,14,-.015,0,0,1,0,10,-14,14,-.015,0,0,1,0,10]);
  const vertices=new Float32Array(body.vertices.length+floor.length),n=body.vertices.length/8;
  vertices.set(body.vertices);vertices.set(floor,body.vertices.length);
  const idx=new Uint32Array(body.indices.length+6);idx.set(body.indices);idx.set([n,n+1,n+2,n,n+2,n+3],body.indices.length);
  const vao=gl.createVertexArray();gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
  for(const [i,w,a] of [[0,3,0],[1,3,3],[2,1,6],[3,1,7]]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,w,gl.FLOAT,false,32,a*4);
  }
  gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
  const matrices=new Float32Array(31*16);
  matrices[0]=matrices[5]=matrices[10]=matrices[15]=1;
  function look(ad,at,rw,rh,depth){
    const w=unit(ad),u=unit(cross([0,0,1],w)),v=unit(cross(w,u));
    const X=prod(u,2/rw),Y=prod(v,2/rh),Z=prod(w,-2/depth);
    return new Float32Array([X[0],Y[0],Z[0],0,X[1],Y[1],Z[1],0,X[2],Y[2],Z[2],0,-dot(X,at),-dot(Y,at),-dot(Z,at),1]);
  }
  const keyView=look([.56,-.62,1.42],[0,0,.58],2.7,2.7,6);
  function paint(rig,settings){
    const sz=canvas.getBoundingClientRect();
    const ratio=Math.min(2,devicePixelRatio,1350/sz.width,1120/sz.height);
    const width=Math.round(sz.width*ratio),height=Math.round(sz.height*ratio);
    if(width!==canvas.width||height!==canvas.height){canvas.width=width;canvas.height=height}
    const origin=[rig[1].p[0],rig[1].p[1],0];
    const pos=i=>sub(rig[i].p,origin);
    if(decorate){matrices[12]=-origin[0];matrices[13]=-origin[1]}
    const pL=pos(7),pR=pos(13);
    for(let i=1;i<rig.length;i++){
      const {r}=rig[i],t=pos(i);
      matrices.set([r[0],r[3],r[6],0,r[1],r[4],r[7],0,r[2],r[5],r[8],0,...t,1],i*16);
    }
    const yaw=settings.yaw,pitch=settings.pitch;
    const front=[Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)];
    const span=Math.max(settings.span,settings.span*.99*height/width);
    const focus=settings.target?sub(settings.target,origin):[0,0,settings.focus];
    const view=look(front,focus,span*width/height,span,8);
    const eye=vadd(focus,prod(front,6));
    gl.clearColor(.862,.909,.937,1);
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,mapSize,mapSize);
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(depth.p);
    gl.uniformMatrix4fv(depth.view,false,keyView);gl.uniformMatrix4fv(depth.model,false,matrices);
    gl.drawElements(gl.TRIANGLES,body.indices.length,gl.UNSIGNED_INT,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,width,height);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(draw.p);
    gl.uniformMatrix4fv(draw.view,false,view);gl.uniformMatrix4fv(draw.model,false,matrices);
    gl.uniformMatrix4fv(draw.light,false,keyView);gl.uniform3fv(draw.eye,eye);gl.uniform1i(draw.shadow,0);
    gl.uniform2f(draw.heel,Math.exp(-16*Math.max(0,pL[2]-.036)),Math.exp(-16*Math.max(0,pR[2]-.036)));
    gl.uniform4fv(draw.feet,[pL[0],pL[1],pR[0],pR[1]]);gl.uniform2fv(draw.off,origin.slice(0,2));
    gl.uniform1f(draw.which,decorate?settings.scene:-1);
    gl.uniform3fv(draw.active,settings.active);gl.uniform1f(draw.ink,settings.ink?1:0);
    gl.drawElements(gl.TRIANGLES,idx.length,gl.UNSIGNED_INT,0);
    const err=gl.getError();if(err!==gl.NO_ERROR)throw new Error('WebGL '+err);
    return i=>{
      const p=typeof i==='number'?pos(i):sub(i,origin);
      const a=[0,1].map(k=>view[k]*p[0]+view[k+4]*p[1]+view[k+8]*p[2]+view[k+12]);
      return [(1+a[0])*.5*sz.width,(1-a[1])*.5*sz.height];
    };
  }
  return {paint,triangles:body.indices.length/3};
}
