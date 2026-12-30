/* WB-Interact. Re-derive only the three one-shot gestures in the example.
   Use the blend conventions of wbdata.compose.splice for repeat=1, no hold.
   Matrices are row-major and map a body's local points to the world. */
'use strict';
const MotionLab=(()=>{
  const clip=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
  const vadd=(a,b)=>a.map((u,i)=>u+b[i]), sub=(a,b)=>a.map((u,i)=>u-b[i]);
  const prod=(a,t)=>a.map(u=>u*t);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const unit=a=>prod(a,1/(Math.hypot(...a)||1));
  const times=(a,b)=>[0,3,6].flatMap(i=>[0,1,2].map(j=>a[i]*b[j]+a[i+1]*b[j+3]+a[i+2]*b[j+6]));
  const mul=(a,b)=>[0,3,6].map(k=>a[k]*b[0]+a[k+1]*b[1]+a[k+2]*b[2]);
  const quat=q=>{
    const [w,x,y,z]=unit(q);
    return [
      1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),
      2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),
      2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)
    ];
  };
  const base=f=>WB_MOTION.base[f-WB_MOTION.first];
  // The reference implementation uses NumPy float32 reductions on the host,
  // float64 segment means, and Python's ties-to-even rounding.
  const roundEven=v=>v%1===.5?Math.floor(v)+(Math.floor(v)%2):Math.round(v);
  const mean=arr=>arr[0].map((_,j)=>arr.reduce((s,r)=>s+r[j],0)/arr.length);
  const width=(frame,pose)=>Math.max(...frame.map((v,j)=>Math.abs(v-pose[j])));
  function splice(key,start){
    const def=WB_MOTION.controls[key],n=def.frames;
    if(!Number.isInteger(start)||start<WB_MOTION.initial||start+n>WB_MOTION.last+1)
      throw new RangeError('Cue lies outside the visible motion');
    const count=def.seg[0].length;
    const host=f=>base(f).slice(def.joint,def.joint+count);
    const neutral=mean(def.seg.slice(0,8));
    const off=neutral.map((value,j)=>{
      let s=0;
      for(let f=start-8;f<start;f++)s=Math.fround(s+host(f)[j]);
      return clip(s/8-value,-.35,.35);
    });
    const part=def.seg.map(row=>vadd(row,off));
    const enter=clip(roundEven(12*width(part[0],host(start))),8,24);
    const idle=mean(part.slice(0,8));
    const dev=part.slice(8).map(row=>sub(row,idle).reduce((s,x)=>s+Math.abs(x),0)/count);
    const maxReturn=n-8-dev.indexOf(Math.max(...dev));
    const target=host(start+n-1);
    const exit=clip(roundEven(width(part[n-12],target)/.05),Math.min(12,maxReturn),maxReturn);
    const prev=part[n-exit].slice();
    for(let i=0;i<exit;i++){
      const w=.5-.5*Math.cos(Math.PI*(i+1)/exit);
      part[n-exit+i]=vadd(prod(prev,1-w),prod(target,w));
    }
    return part.map((row,i)=>{
      const w=Math.min(1,(i+1)/enter);
      return row.map((x,j)=>Math.fround(Math.fround((1-w)*host(start+i)[j])+w*x));
    });
  }
  function event(k,t){
    const layer=WB_MOTION.controls[k];
    return {key:k,start:t,end:t+layer.frames,first:layer.joint,values:splice(k,t)};
  }
  function pose(f,events,omitWaist=false){
    const q=base(f).slice();
    for(const e of events){
      if(e.start<=f&&f<e.end&&!(omitWaist&&e.key==='W'))
        e.values[f-e.start].forEach((x,j)=>q[j+e.first]=x);
    }
    return q;
  }
  const tree=WB_MOTION.rig.slice(2).map(l=>({...l,rot:quat(l.quat)}));
  function fk(q){
    const nodes=[null,{p:q.slice(0,3),r:quat(q.slice(3,7))}];
    for(const link of tree){
      const parent=nodes[link.parent],angle=q[link.col]*.5;
      const r=times(times(parent.r,link.rot),quat([Math.cos(angle),...prod(link.axis,Math.sin(angle))]));
      nodes.push({p:vadd(parent.p,mul(parent.r,link.pos)),r});
    }
    return nodes;
  }
  // Gesture channels never modify the base or the legs. Derive cues from
  // the unedited ankle-roll origins in world coordinates. A crossing says
  // nothing about contact forces or which foot supports the robot.
  const gap=.05;
  let ankles;
  function stepProfile(){
    if(ankles)return ankles;
    const {initial,last}=WB_MOTION, z=[[],[]],starts=[[],[]];
    for(let f=initial-1;f<=last;f++){
      const nodes=fk(base(f));
      for(const i of [0,1])z[i].push(nodes[i?13:7].p[2]);
      if(f<initial)continue;
      const t=f-initial;
      for(const i of [0,1]){
        const diff=j=>z[i][j]-z[1-i][j];
        if(diff(t)<=gap&&diff(t+1)>gap)starts[i].push(f);
      }
    }
    ankles={gap,z:z.map(row=>row.slice(1)),starts};
    return ankles;
  }
  const nextStep=(leg,at,end=WB_MOTION.last+1)=>stepProfile().starts[leg].find(i=>i>=at&&i<end);
  return {event,pose,splice,fk,base,sub,vadd,mul,prod,dot,cross,unit,times,clip,quat,stepProfile,nextStep};
})();
