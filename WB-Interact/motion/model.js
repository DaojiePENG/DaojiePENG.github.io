/* Original procedural shells around measured G1 joint centres.
   No third-party CAD, downloaded textures, or external runtime. */
'use strict';
const buildBody=decorate=>{
  const {sub,vadd,prod,unit,dot,cross}=MotionLab;
  const vertices=[],indices=[];
  function vertex(p,n,b,material){
    const k=vertices.length/8;vertices.push(...p,...n,b,material);return k;
  }
  function surface(b,mat,rows,cols,point){
    const offset=vertices.length/8;
    for(let j=0;j<=rows;j++){
      for(let i=0;i<cols;i++){
        const u=i*Math.PI*2/cols,p=point(j,u);
        const a=sub(point(j,u+.001),point(j,u-.001));
        const v=sub(point(Math.min(rows,j+1),u),point(Math.max(0,j-1),u));
        const n=unit(cross(a,v));
        vertex(p,n,b,mat);
      }
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const a=offset+j*cols+i,c=offset+j*cols+(i+1)%cols;
      indices.push(a,c,a+cols,c,c+cols,a+cols);
    }
  }
  function shell(b,mat,a,z,rings,sides=24,reference){
    const d=unit(sub(z,a)),guide=reference|| (Math.abs(d[0])<.92?[1,0,0]:[0,1,0]);
    const u=unit(sub(guide,prod(d,dot(d,guide)))),v=cross(d,u);
    surface(b,mat,rings.length-1,sides,(i,angle)=>{
      const [t,w,h=w,s=0]=rings[i];
      const c=vadd(a,prod(sub(z,a),t));
      return vadd(vadd(c,prod(u,s+Math.cos(angle)*w)),prod(v,h*Math.sin(angle)));
    });
  }
  function pod(b,mat,a,z,r,r2=r,h=1){
    shell(b,mat,a,z,[[0,.0004],[.018,.76*r,.76*r*h],[.06,.94*r,.94*r*h],[.13,r,r*h],[.32,r,r*h],[.72,r2,r2*h],[.92,.96*r2,.96*r2*h],[.98,.8*r2,.8*r2*h],[1,.0004]]);
  }
  function ball(b,mat,p,r,h=r,d=r,n=24){
    const rows=14;
    surface(b,mat,rows,n,(i,a)=>{
      const v=(i/rows-.5)*(Math.PI-.001);
      return vadd(p,[r*Math.cos(v)*Math.cos(a),h*Math.cos(v)*Math.sin(a),d*Math.sin(v)]);
    });
  }
  const white=0,ink=1,silver=2,black=3,left=4,right=5,waist=6,blue=7,gold=8,lamp=9;
  function axle(b,x,y,z,r,half,sign,m){
    pod(b,ink,[x,y-sign*half,z],[x,y+sign*half,z],r);
    const pt=step=>[x,y+sign*(half+step),z];
    pod(b,silver,pt(-.008),pt(.006),r*.81);
    pod(b,m,pt(.003),pt(.009),r*.67);
    pod(b,ink,pt(.0078),pt(.010),r*.45);
    pod(b,silver,pt(.009),pt(.011),r*.2);
  }
  // Pelvis, nested waist bearings, and an articulated rib cage.
  ball(1,ink,[.002,0,-.064],.081,.118,.082);
  shell(1,white,[0,0,-.12],[0,0,.001],[[0,.018,.068],[.18,.071,.104],[.40,.086,.119],[.6,.088,.121],[.93,.074,.096],[1,.062,.086]]);
  pod(14,black,[0,0,-.018],[0,0,.053],.073,.061,1.17);
  pod(14,waist,[0,0,.001],[0,0,.022],.077,.073,1.15);
  pod(14,silver,[0,0,.025],[0,0,.037],.069,.066,1.12);
  ball(15,ink,[0,0,0],.06,.074,.052);
  shell(16,waist,[0,0,.003],[0,0,.176],[[0,.055,.068],[.12,.061,.075],[.4,.067,.082],[.72,.08,.104],[1,.078,.107]]);
  shell(16,white,[0,0,.079],[0,0,.308],[
    [0,.066,.082],[.06,.071,.088],[.29,.082,.103,.007],[.5,.09,.113,.009],
    [.7,.087,.116,.008],[.79,.081,.112,.007],[.9,.069,.098],[.99,.046,.058],[1,.012,.015]],36);
  pod(16,black,[.094,-.046,.204],[.094,.046,.204],.0105);
  pod(16,lamp,[.103,-.031,.204],[.103,.031,.204],.0032);
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      pod(16,ink,[-.077,s*.013,.17+i*.014],[-.073,s*.043,.17+i*.014],.0036);
    }
  }
  // Integrated head, visor rim and optical details follow the torso.
  pod(16,ink,[.007,0,.276],[.007,0,.38],.045);
  pod(16,silver,[.006,0,.307],[.006,0,.328],.051);
  ball(16,white,[0,0,.397],.081,.083,.097,36);
  ball(16,ink,[.022,0,.398],.08,.087,.081,36);
  ball(16,black,[.039,0,.406],.068,.081,.065,36);
  for(const s of [-1,1]){
    pod(16,silver,[0,s*.08,.392],[0,s*.091,.392],.03);
    pod(16,ink,[0,s*.089,.392],[0,s*.094,.392],.024);
    pod(16,lamp,[.107,s*.010,.411],[.101,s*.036,.412],.0038,.0029);
  }
  for(const s of [1,-1]){
    const l=s===1?2:8,a=s===1?17:24,c=s===1?left:right,k=s===1?blue:gold;
    const child=t=>WB_MOTION.rig[t].pos;
    // Leg links. Side color and small motor caps follow the joint tree.
    ball(l,ink,[0,s*.021,-.016],.056,.052,.066);
    axle(l+1,0,0,0,.052,.044,s,k);
    pod(l+1,white,[0,0,-.007],child(l+2),.055,.047,.94);
    const d=child(l+3);
    pod(l+2,ink,[.001,0,.015],d,.045,.042);
    pod(l+2,k,[0,0,.009],d.map(v=>.84*v),.055,.048,.94);
    axle(l+3,0,0,0,.048,.04,s,k);
    pod(l+3,ink,[0,0,0],child(l+4),.034,.025);
    shell(l+3,k,[0,0,-.019],[0,0,-.274],[
      [0,.04,.041],[.08,.046,.043],[.29,.048,.042,-.001],[.67,.038,.034,-.006],[.95,.029,.029],[1,.024,.026]]);
    pod(l+3,silver,[-.035,0,-.104],[-.026,0,-.27],.015,.009);
    axle(l+4,0,0,0,.025,.03,s,silver);
    ball(l+5,ink,[.015,0,-.004],.06,.036,.029);
    shell(l+5,white,[-.064,0,-.011],[.142,0,-.019],[
      [0,.008,.007],[.03,.032,.014],[.3,.036,.018],[.65,.038,.014],[.95,.033,.009],[1,.006,.005]]);
    shell(l+5,ink,[-.066,0,-.029],[.143,0,-.029],[
      [0,.006,.002],[.035,.032,.006],[.45,.037,.006],[.78,.038,.006],[.98,.034,.005],[1,.009,.002]]);
    // Arm chains, wrist bearings, palm, hinged fingers and opposed thumb.
    axle(a,.003,s*.015,-.004,.047,.046,s,c);
    ball(a+1,ink,[0,0,-.012],.046,.042,.05);
    pod(a+1,c,[0,0,-.014],child(a+2),.045,.034);
    pod(a+2,ink,[0,0,.007],child(a+3),.032,.033);
    pod(a+2,c,[0,0,-.002],[.012,0,-.056],.036,.032);
    axle(a+3,0,0,0,.032,.029,s,silver);
    pod(a+3,ink,[0,0,0],child(a+4),.026,.031);
    pod(a+3,c,[.017,0,-.003],[.112,0,-.01],.032,.035);
    pod(a+4,c,[-.003,0,0],child(a+5),.035,.029);
    pod(a+5,silver,[-.004,0,0],child(a+6),.028,.024);
    pod(a+6,ink,[-.009,0,0],[.047,0,0],.024,.022);
    ball(a+6,c,[.065,0,0],.044,.02,.039);
    ball(a+6,ink,[.065,-s*.006,0],.045,.018,.037);
    for(let j=0;j<4;j++){
      const p=[.089,0,(1.5-j)*.0175];
      const e=[.126-.004*Math.abs(j-1),-s*.004,(1.5-j)*.019];
      const tip=[.162-.008*Math.abs(j-1),-s*.02,(1.5-j)*.02];
      pod(a+6,ink,p,e,.0083,.008);pod(a+6,silver,e,tip,.0078,.006);
    }
    pod(a+6,ink,[.052,0,.021],[.084,-s*.014,.049],.013,.011);
    pod(a+6,silver,[.084,-s*.014,.049],[.105,-s*.039,.05],.011,.008);
  }
  if(decorate)decorate({indices,vertex,ball,pod,shell,surface});
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices)};
};
