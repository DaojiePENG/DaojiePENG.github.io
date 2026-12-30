'use strict';
(() => {
  const {$,on,choose,list,pressed,playIcon,watch}=UI;
  const M=MotionLab, {initial:first,last,turn,fps,controls}=WB_MOTION;
  let canvas=$('body');const range=$('time'), names={L:'left arm',W:'waist',R:'right arm'};
  const seconds=x=>(x/fps).toFixed(2), position=x=>100*(x-first)/(last+1-first)+'%';
  const profile=M.stepProfile(), lf=M.nextStep(0,first),rf=M.nextStep(1,first);
  const presets={
    source:[242,{L:209,W:209,R:225},'The right arm joins at 9.00 s. Try removing it or moving the waist cue.'],
    side:[445,{L:412,W:412,R:428},'The same three gestures now overlap during a sidestep.'],
    feet:[first,{L:lf,W:rf,R:rf},'The left foot cues the left arm. The right foot cues the waist and right arm.'],
    clear:[first,{},'Only the base gait remains. Add a cue now or press play and add one in motion.']
  };
  const camera=()=>({yaw:-1.024,pitch:.139,span:1.74,focus:.68,ink:true,active:[1,1,1]});
  let view=camera(), scene, fallback=false, f=242, layers=[], history=[], mode='source', raf, running=false, initialized=false;
  const say=s=>$('reply').textContent=s;
  const starts=()=>Object.fromEntries(layers.map(e=>[e.key,e.start]));
  const stamp=()=>({f,mode,times:starts()});
  const save=()=>{history.push(stamp());if(history.length>60)history.shift();$('undo').disabled=false};
  function playState(state){
    running=state;
    for(const id of ['run','stageRun'])playIcon(id,state,'motion');
  }
  function stop(){cancelAnimationFrame(raf);playState(false)}
  function play(){
    stop();if(f===last)f=first;
    const start=performance.now(),initial=f,rate=+$('speed').value;
    playState(true);
    const tick=now=>{
      const target=Math.min(last,initial+Math.floor((now-start)*fps*rate/1000));
      if(target!==f){f=target;draw()}
      if(f>=last)stop();else raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
  }
  function seek(t){stop();f=M.clip(t,first,last);draw()}

  // The CPU fallback projects the same 3D joint tree when WebGL is unavailable.
  function simpleRig(rig){
    const c=canvas.getContext('2d'), {width:w,height:h}=canvas.getBoundingClientRect();
    const r=Math.min(2,devicePixelRatio),s=Math.min(w,h)/view.span;
    canvas.width=Math.round(w*r);canvas.height=Math.round(h*r);c.scale(r,r);
    const dir=[Math.cos(view.yaw),Math.sin(view.yaw),0],side=[-dir[1],dir[0],0];
    const project=p=>{
      const d=M.sub(typeof p==='number'?rig[p].p:p,[...rig[1].p.slice(0,2),view.focus]);
      return [w*.5+s*M.dot(side,d),h*.5-s*(d[2]*Math.cos(view.pitch)-M.dot(dir,d)*Math.sin(view.pitch))];
    };
    const tone=i=>i<8?'#407ac4':i<14?'#df933c':i<17?'#9666c2':i<24?'#128997':'#d35a1c';
    c.lineCap='round';
    for(const i of [2,8,3,9,4,10,5,11,6,12,7,13,14,15,16,17,24,18,25,19,26,20,27,21,28,22,29,23,30]){
      const a=project(WB_MOTION.rig[i].parent),b=project(i);
      c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineWidth=(i<14?.055:i<17?.1:.038)*s;c.strokeStyle=tone(i);c.stroke();
      c.beginPath();c.arc(...b,s*.019,0,Math.PI*2);c.fillStyle='#1a3444';c.fill();
    }
    const head=project(M.vadd(rig[16].p,M.mul(rig[16].r,[0,0,.37])));
    c.beginPath();c.arc(...head,.083*s,0,Math.PI*2);c.fill();
    return project;
  }
  function useFallback(){
    if(fallback)return;
    fallback=true;scene=null;
    if(!canvas.getContext('2d')){
      const replacement=canvas.cloneNode(false);canvas.replaceWith(replacement);canvas=replacement;
      setOrbit();
    }
    $('orbitHint').textContent='3D joint view · drag to orbit';
  }
  function draw(){
    if(!initialized)return;
    const q=M.pose(f,layers),rig=M.fk(q);
    const active=layers.filter(e=>e.start<=f && e.end>f).map(e=>e.key);
    view.active=['L','R','W'].map(k=>+active.includes(k));
    let project;
    if(scene){try{project=scene.paint(rig,view)}catch(e){useFallback()}}
    if(!scene)project=simpleRig(rig);
    const show=$('wrists').checked && active.includes('W');
    const marks=show?WBMeasure.samples(M.fk(M.pose(f,layers,true)),rig):[];
    WBMeasure.plot(marks,project,show?'delta':'',active);
    $('distances').textContent=show?'L '+(100*marks[0].delta).toFixed(1)+' cm · R '+(100*marks[1].delta).toFixed(1)+' cm':'';
    $('motionType').textContent='G1 · '+(mode==='source'?'Reference':'Edited')+' · '+(f>=turn?'Sidestep':'Walk')+(fallback?' · Joints':'');
    $('frame').textContent='F'+f;
    $('stage').dataset.frame=f;$('stage').dataset.active=active.sort().join('');
    $('lh').textContent=(rig[7].p[2]*100).toFixed(1)+' cm';$('rh').textContent=(rig[13].p[2]*100).toFixed(1)+' cm';
    $('seconds').textContent=seconds(f)+' s';range.value=f;
    range.setAttribute('aria-valuetext',seconds(f)+' seconds');
    $('cursor').style.left=position(f);
    for(const b of list('[data-part]'))b.dataset.active=String(active.includes(b.dataset.part));
  }
  function change(timing,kind='edit'){
    layers=Object.entries(timing).map(([k,t])=>M.event(k,t));
    $('cueStatus').textContent='';$('cueLink').hidden=true;
    mode=kind;choose('example',kind);
    for(const b of list('[data-part]')){
      const key=b.dataset.part, layer=layers.find(e=>e.key===key);
      pressed(b,!!layer);
      b.querySelector('small').textContent=layer?seconds(layer.start)+' – '+seconds(layer.end)+' s':'Add at current time';
      b.querySelector('b').textContent=layer?'−':'+';
      const bar=$('cue'+key);bar.hidden=!layer;
      if(layer){
        bar.style.left=position(layer.start);bar.style.width=100*(layer.end-layer.start)/(last+1-first)+'%';
        bar.title='Move '+names[key]+' · '+seconds(layer.start)+' s';
        bar.setAttribute('aria-label',bar.title);
      }
    }
    draw();
  }
  function preset(key,record=true){
    if(record)save();stop();
    const [t,timing,message]=presets[key];f=t;change(timing,key);say(message);
    if(key==='feet' && !UI.reduce.matches)play();
  }
  on('example',presetKey=>preset(presetKey));
  $('undo').onclick=()=>{
    if(!history.length)return;
    stop();const state=history.pop();f=state.f;change(state.times,state.mode);
    $('undo').disabled=!history.length;say('Previous cue timing restored.');
  };
  const fits=(k,t)=>t>=first && t+controls[k].frames<=last+1;
  function toggle(key){
    const timing=starts();
    if(key in timing){save();delete timing[key];change(timing);say('Removed the '+names[key]+' cue. Other layers keep their timing.')}
    else if(fits(key,f)){
      save();timing[key]=f;change(timing);say('Added the '+names[key]+' at '+seconds(f)+' s. Press play to follow the motion.');
    }else say('The full gesture will not fit here. Move the playhead earlier.');
  }
  on('part',toggle);
  function submit(raw){
    const text=raw.toLowerCase().replace(/[-‐‑]/g,' ').replace(/\s+/g,' ').trim();
    if(/^(just walk|walk only|gait only|clear|reset)[.!]?$/.test(text)){preset('clear');return true}
    if(/^(walk forward|keep walking)[.!]?$/.test(text)){
      if(f>=turn)seek(first);
      say('The walk continues to 13.60 s. Gesture timing stays unchanged.');
      if(!running && !UI.reduce.matches)play();
      return true;
    }
    if(/^(side ?step|step (to the )?left)[.!]?$/.test(text)){seek(turn);say('At 13.60 s the gait changes to a left sidestep.');return true}
    let timing=starts(),at=f;
    const actions=[];
    const problem=()=>{say('Try raising the left arm, turning the waist right or sweeping the right arm back.');return false};
    const cues=[
      ['L',/^(?:(?:raise|lift|reach up with|add) )?(?:the |your )?left (?:hand|arm)(?: up)?$/],
      ['R',/^(?:(?:swing|sweep|move|add) )?(?:the |your )?right (?:hand|arm)(?: back| backwards| backward| behind you| down and back)?$/],
      ['W',/^(?:(?:twist|turn|rotate|add) )?(?:the |your )?(?:waist|torso|trunk)(?: turn| twist)?(?: (?:to (?:the )?)?right)?$/],
      ['LR',/^(?:add )?both arms$/]
    ];
    const used=new Set();
    for(let phrase of text.replace(/\band then\b/g,'then').split(/\bthen\b/)){
      phrase=phrase.replace(/[.,!]/g,' ').replace(/\s+/g,' ').trim().replace(/^(?:please |now )/,'');
      const foot=phrase.match(/\b(?:when|as|on) (?:the |your )?(left|right) (?:foot|ankle) (?:lifts|rises|lift)\b/);
      if(foot){at=M.nextStep(foot[1]==='left'?0:1,at);phrase=phrase.replace(foot[0],'').trim()}
      const remove=/^(remove|drop|without|cancel|stop) /.test(phrase);
      if(remove)phrase=phrase.slice(phrase.indexOf(' ')+1);
      const keys=[];
      if(remove && (foot || /\band\b/.test(phrase))){
        say('Use “then” between a removal and a new cue.');return false;
      }
      for(const word of phrase.replace(/down and back/g,'back').split(/\band\b/)){
        const cue=cues.find(([,pattern])=>pattern.test(word.trim()));
        if(!cue)return problem();
        keys.push(...cue[0]);
      }
      if(keys.some(k=>used.has(k))){
        say('Each gesture has one slot. Edit its timing on the timeline.');return false;
      }
      keys.forEach(k=>used.add(k));
      if(!remove && !keys.every(k=>fits(k,at))){say('No room for this cue or foot lift here. Move the playhead earlier.');return false}
      for(const k of new Set(keys)){
        if(remove){delete timing[k];actions.push('Removed '+names[k])}
        else {timing[k]=at;actions.push(names[k]+' at '+seconds(at)+' s')}
      }
      if(!remove)at+=Math.max(...keys.map(k=>controls[k].frames));
    }
    save();change(timing);say(actions.join(' · ')+'.');
    if(!running && !UI.reduce.matches && actions.some(s=>s.includes(' at ')))play();
    return true;
  }
  $('prompt').onsubmit=e=>{e.preventDefault();if(submit($('sentence').value))$('sentence').value=''};
  list('.sample').forEach(b=>b.onclick=()=>submit(b.textContent));
  for(const lane of list('[data-lane]')){
    const key=lane.dataset.lane,b=document.createElement('button');lane.append(b);b.id='cue'+key;
    let drag;
    const move=t=>{
      const timing=starts();
      timing[key]=M.clip(t,first,last+1-controls[key].frames);
      change(timing);
      say('The '+names[key]+' starts at '+seconds(timing[key])+' s.');
    };
    b.onpointerdown=e=>{stop();b.setPointerCapture(e.pointerId);drag={x:e.clientX,t:starts()[key],moved:false}};
    b.onpointermove=e=>{
      if(!drag)return;
      const d=Math.round((e.clientX-drag.x)*(last+1-first)/lane.clientWidth);
      if(!drag.moved && d===0)return;
      if(!drag.moved){save();drag.moved=true}
      move(drag.t+d);
    };
    b.onpointerup=()=>{if(drag && !drag.moved)seek(drag.t);drag=null};
    b.onlostpointercapture=()=>{drag=null};
    b.onkeydown=e=>{
      if(['ArrowLeft','ArrowRight'].includes(e.key)){
        e.preventDefault();stop();save();move(starts()[key]+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?5:1));
      }else if(e.key==='Enter'||e.key===' '){e.preventDefault();seek(starts()[key])}
    };
  }
  for(let i=0;i<=5;i++){
    const tick=document.createElement('span');tick.textContent=(first/fps+i*(last+1-first)/fps/5).toFixed(2);
    $('ticks').append(tick);
  }
  const maxZ=Math.max(...profile.z.flat());
  for(const [i,id] of ['leftFoot','rightFoot'].entries()){
    const svg=$(id),p=document.createElementNS('http://www.w3.org/2000/svg','polyline');
    p.setAttribute('points',profile.z[i].map((z,j)=>[600*j/(last-first),29-z/maxZ*27].join(',')).join(' '));
    p.setAttribute('fill','none');p.setAttribute('stroke',i?'#a96713':'#3b659f');p.setAttribute('stroke-width',2);
    svg.append(p);svg.style.cursor='pointer';
    svg.onclick=e=>{const box=svg.getBoundingClientRect();seek(first+Math.round((e.clientX-box.left)/box.width*(last-first)))};
  }
  range.oninput=()=>seek(+range.value);
  $('stageRun').onclick=$('run').onclick=()=>running?stop():play();
  $('restart').onclick=()=>{seek(first);play()};
  $('speed').onchange=()=>{if(running)play()};
  $('nextFrame').onclick=()=>seek(f+1);$('prevFrame').onclick=()=>seek(f-1);
  $('walk').onclick=()=>seek(first);$('goSide').onclick=$('step').onclick=()=>seek(turn);
  $('wrists').onchange=draw;
  $('save').onclick=()=>{
    const a=document.createElement('a');
    const data={source:WB_MOTION.id,robot:'G1',fps,frame:f,cues:layers.map(({key,start,end})=>({action:names[key],key,start,endExclusive:end}))};
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    a.download='WB-Interact-cues.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  const slots=['L','W','R'];
  function restore(frame,timing){
    if(!Number.isInteger(frame) || frame<first || frame>last)return false;
    for(const [key,t] of Object.entries(timing)){
      if(!slots.includes(key)||!Number.isInteger(t)||!fits(key,t))return false;
    }
    save();stop();f=frame;change(timing);
    say('Restored '+layers.length+' cues at '+seconds(f)+' s. Press play to follow the motion.');
    return true;
  }
  $('openCues').onclick=()=>$('cueFile').click();
  $('cueFile').onchange=async e=>{
    const file=e.target.files[0];if(!file)return;
    e.target.value='';
    try{
      if(file.size>16384)throw Error();
      const packet=JSON.parse(await file.text()), timing={};
      if(packet.source!==WB_MOTION.id||packet.robot!=='G1'||packet.fps!==fps||
        !Array.isArray(packet.cues)||packet.cues.length>slots.length)throw Error();
      for(const {key,start,endExclusive} of packet.cues){
        if(!slots.includes(key)||key in timing||endExclusive!==start+controls[key].frames)throw Error();
        timing[key]=start;
      }
      if(!restore(packet.frame,timing))throw Error();
      $('cueStatus').textContent='Saved cues restored.';
    }catch{$('cueStatus').textContent='Choose a cue sheet saved from this G1 example. Your edits are unchanged.'}
  };
  $('share').onclick=async()=>{
    stop();
    const times=starts(),link=new URL(location.pathname,location.href);
    link.searchParams.set('cues',[f,...slots.map(k=>times[k]??0)].join('.'));link.hash='studio';
    const input=$('cueLink');input.hidden=true;
    try{
      await navigator.clipboard.writeText(link.href);
      $('cueStatus').textContent=location.protocol==='file:'?'Local link copied. It opens on this device.':'Link copied with this frame and cue timing.';
    }catch{
      input.hidden=false;input.value=link.href;input.select();
      $('cueStatus').textContent='Copy this link to reopen the same frame and cues.';
    }
  };
  function setOrbit(){
    let pointer;
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointer=[e.clientX,e.clientY,view.yaw,view.pitch]};
    canvas.onpointermove=e=>{
      if(!pointer)return;view.yaw=pointer[2]-.009*(e.clientX-pointer[0]);
      view.pitch=M.clip(pointer[3]+.006*(e.clientY-pointer[1]),-.14,1.2);draw();
    };
    canvas.onlostpointercapture=()=>{pointer=null};
    canvas.onkeydown=e=>{
      if(!e.key.startsWith('Arrow'))return;
      e.preventDefault();
      view.yaw+=(e.key==='ArrowLeft'?.14:e.key==='ArrowRight'?-.14:0);
      view.pitch=M.clip(view.pitch+(e.key==='ArrowUp'?.07:e.key==='ArrowDown'?-.07:0),-.14,1.2);draw();
    };
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();useFallback();draw()});
  }
  on('cam',key=>{view=camera();if(key==='front')view.yaw=0;if(key==='side')view.yaw=-Math.PI/2;draw()});
  setOrbit();
  function start(){
    if(initialized)return;
    initialized=true;
    try{scene=studioScene(canvas)}catch(e){useFallback()}
    draw();new ResizeObserver(()=>draw()).observe($('stage'));
  }
  preset('source',false);
  const query=new URLSearchParams(location.search).get('cues');
  if(query!==null){
    const [frame,...parts]=query.split('.').map(Number);
    const timing=Object.fromEntries(slots.map((k,i)=>[k,parts[i]]).filter(d=>d[1]!==0));
    if(!/^\d{3}(?:\.(?:0|\d{3})){3}$/.test(query)||!restore(frame,timing))
      say('This link has invalid timing. Showing the original cues.');
  }
  watch($('stage'),v=>{if(v)start()},350);
  watch($('studio'),v=>{if(!v)stop()});
  document.addEventListener('pauseDemos',stop);
})();
