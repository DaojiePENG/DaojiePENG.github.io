/* Two comparisons at a fixed frame. The dots and distances are on joint pivots
   from the FK tree. Perspective is orthographic, lengths are evaluated in 3D. */
'use strict';
const WBMeasure=(()=>{
  const {sub,vadd,prod}=MotionLab;
  const norm=a=>Math.hypot(...a);
  const span=arm=>WB_MOTION.rig.slice(arm+1,arm+7).reduce((s,b)=>s+norm(b.pos),0);
  function samples(before,after){
    return [17,24].map(s=>{
      const h=s+6,start=after[s].p,goal=before[h].p,wrist=after[h].p;
      const reach=span(s),ray=sub(goal,start),distance=norm(ray);
      const gap=distance-reach,edge=vadd(start,prod(ray,reach/Math.max(distance,1e-12)));
      return {s,h,reach,start,goal,wrist,distance,gap,edge,delta:norm(sub(wrist,goal))};
    });
  }
  function plot(data,project,mode,active){
    const target=document.getElementById('marks');
    target.replaceChildren();
    if(!mode||!active.includes('W'))return;
    const svg=(kind,props)=>{
      const el=document.createElementNS('http://www.w3.org/2000/svg',kind);
      for(const [k,v] of Object.entries(props))el.setAttribute(k,v);
      target.appendChild(el);
    };
    function line(a,b,c,w,dashed=false){
      const [x1,y1]=project(a),[x2,y2]=project(b);
      svg('line',{x1,y1,x2,y2,stroke:c,'stroke-width':w,'stroke-dasharray':dashed?'4 4':'none','stroke-linecap':'round'});
    }
    function dot(p,r,fill,stroke,w=1.8){
      const [cx,cy]=project(p);svg('circle',{cx,cy,r,fill,stroke,'stroke-width':w});
    }
    for(const [i,{start,goal,wrist,edge,gap,delta}] of data.entries()){
      const color=i?'#ae3c0c':'#006c7a';
      if(mode==='delta'){
        if(delta<.001)continue;
        line(goal,wrist,'#ffffffc9',4.8);
        line(goal,wrist,color,2.2,true);dot(wrist,4.9,color,'white');
      }else{
        if(!active.includes(i?'R':'L'))continue;
        line(start,goal,'#fffd',4.8);
        line(start,gap>0?edge:goal,'#442b83',2.1,true);
        dot(start,4.8,'#4c2f91','white');
        if(gap>0){
          line(edge,goal,'#bc2450',4.3);
          dot(edge,2.7,'white','#bc2450',1.25);
        }
      }
      dot(goal,5.3,'#ffffffef',color,2.35);
    }
  }
  return {samples,plot};
})();
