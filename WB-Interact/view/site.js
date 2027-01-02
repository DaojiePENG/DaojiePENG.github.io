'use strict';
const UI = (() => {
  const $ = id => document.getElementById(id);
  const list = selector => [...document.querySelectorAll(selector)];
  const pressed = (b, yes) => b.setAttribute('aria-pressed', String(yes));
  const choose = (key, value) => list('[data-'+key+']').forEach(b => pressed(b, b.dataset[key] === value));
  const on = (key, act) => list('button[data-'+key+']').forEach(b => b.onclick = () => act(b.dataset[key],b));
  const playIcon = (id, running, label) => {
    $(id).setAttribute('aria-label', (running ? 'Pause ' : 'Play ') + label);
    $(id).querySelector('use').setAttribute('href', running ? '#pause' : '#play');
  };
  function watch(el, callback, margin = 0) {
    const observer = new IntersectionObserver(entries => callback(entries.at(-1).isIntersecting), {rootMargin: margin+'px'});
    observer.observe(el);
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const stopAll = () => document.dispatchEvent(new Event('pauseDemos'));
  document.addEventListener('visibilitychange', () => {if (document.hidden) stopAll()});
  function menu(open) {
    $('menu').setAttribute('aria-expanded', String(open));
    $('nav').classList.toggle('open',open);
  }
  $('menu').onclick = () => menu(!$('nav').classList.contains('open'));
  document.addEventListener('click',e => {if(e.target !== $('menu') && !$('menu').contains(e.target)) menu(false)});
  document.addEventListener('keydown',e => {if(e.key === 'Escape' && $('nav').classList.contains('open')) {menu(false); $('menu').focus()}});
  const links = list('nav a[href^="#"]');
  function nav() {
    $('mast').classList.toggle('solid',scrollY>30);
    for (const a of links) {
      const rect = document.querySelector(a.hash).getBoundingClientRect();
      const active = rect.top<=112 && rect.bottom>112;
      a.classList.toggle('current',active);
      if (active) a.setAttribute('aria-current','location'); else a.removeAttribute('aria-current');
    }
  }
  window.addEventListener('scroll',nav,{passive:true}); nav();
  return {$,list,pressed,choose,on,playIcon,watch,reduce,stopAll};
})();

(() => {
  const {$,list,on,pressed,playIcon,watch,stopAll,reduce}=UI;
  const video=$('ambient'), modal=$('player'), film=$('film');
  const looks = list('.clip');
  let current='orbit', running=!reduce.matches && !navigator.connection?.saveData, visible=false;
  function syncHero() {
    if(!visible || document.hidden || modal.open || !running) {video.pause();return}
    if(!video.getAttribute('src')) video.src='films/'+current+'.mp4';
    video.play().catch(e=>{if(e.name!=='AbortError'){running=false;playIcon('ambientPlay',false,'background video')}});
  }
  function look(key, play) {
    current=key;
    video.parentElement.dataset.look=key;
    for(const b of looks) {
      pressed(b,b.dataset.look === key);
      b.style.setProperty('--progress',b.dataset.look === key && !play ? 1 : 0);
    }
    video.poster='view/'+key+'.webp';
    video.removeAttribute('src');
    video.load();
    running=play;
    syncHero();
  }
  on('look',key => look(key,true));
  video.onended=()=>look(looks[(looks.findIndex(b=>b.dataset.look===current)+1)%looks.length].dataset.look,true);
  video.ontimeupdate=()=>looks.find(b=>b.dataset.look===current).style.setProperty('--progress',video.duration ? video.currentTime/video.duration : 0);
  for(const event of ['playing','pause']) video.addEventListener(event,()=>playIcon('ambientPlay',!video.paused,'background video'));
  $('ambientPlay').onclick=()=>{running=video.paused;syncHero()};
  reduce.addEventListener('change',()=>{running=!reduce.matches;syncHero()});
  // Stop when the remaining strip of the hero is hidden by the fixed header.
  watch($('top'),v=>{visible=v;syncHero()},-80);
  document.addEventListener('visibilitychange',syncHero);
  look('orbit',running);

  const films={
    vertical:['One more request','Portrait cut with English cues and Chinese titles.',
      'A G1 keeps walking through three spoken cues. Footage from EmoPose introduces a comparison of eight combinations on one gait. A tiled view shows references, selected offline predictions and X2 tracking. Two virtual scenes exchange a teal and an orange cup. A revised cue redirects the wrist.'],
    motion:['WB-Interact · In Motion','English narration with English and Chinese captions.',
      'A G1 steps forward. The left arm reaches up as the waist turns. A second request adds a right-arm swing. The camera rises above 42 reference motions. Real G1 recordings from EmoPose introduce a wall of 48 WB-Interact sequences. Timelines follow the overlap between gestures and the steps underneath. Four models follow the same three requests. A chart compares six systems across 42,109 evaluation episodes. Removing and restoring a gesture tests what the motion preserves. A waist turn redirects both wrists even when the arm angles stay fixed. Four robots replay a sequence. A comparison in simulation shows how the elbow offset changes forearm direction on X2 Ultra. A person asks for a teal cup and changes to orange. Paired simulations swap the cup locations and trace the new pointing direction. The closing screen shows two cues being entered in the motion studio.',
      [[0,'Opening'],[14.4,'Hardware'],[21.6,'Dataset'],[36,'Layers'],[60,'Models'],[74.4,'Omissions'],[81.6,'Prediction'],[96,'Waist'],[103.2,'Transfer'],[117.6,'Simulation'],[127.2,'Targets'],[153.6,'Closing']]],
    atlas:['WB-Interact · Motion Atlas','A continuous gallery with an original instrumental score.',
      'A moving camera introduces 42 G1 references. Two grids show 28 real G1 gestures from EmoPose. A wall of motion references follows. The colored tracks mark requests for the left arm, waist and right arm. Eight variants share the same gait. A second grid shows twelve selected offline predictions. A comparison puts G1, X2 Ultra, PM01 and an illustrative Oli mapping in adjacent columns. Three X2 Ultra simulations share a virtual stage. Four screens show twelve different tracking runs each. Pairs of scenes switch the target from teal to orange. All 48 tracking runs play together before the ending.',
      [[0,'Opening'],[4.8,'Hardware'],[19.2,'G1 references'],[48,'Layers'],[55.2,'Prediction'],[62.4,'Four robots'],[76.8,'X2 tracking'],[124.8,'Targets'],[139.2,'48 replays']]],
    feature:['WB-Interact','One more request, mid-motion.','A G1 humanoid walks through a rendered home. Its left arm rises and its waist turns. The right arm swings back before the first gesture ends. Four bodies replay the motion. A pair of cups trade places. A pointing plan follows one cup, then switches to the other. The simulated X2 often turns toward the new target briefly and then drifts away.',
      [[0,'At home'],[4.8,'Body layers'],[14.4,'Four bodies'],[19.2,'Pointing'],[32.2,'Simulation'],[43.6,'New target'],[52,'Persistence']]],
    home:['In the living room','A G1 reference sequence in a rendered home.','The robot walks forward, lifts its left arm, rotates its torso and sweeps its right arm back. Close views show the shared motion of the shoulder and waist, followed by a leftward step.'],
    goal:['Keep pointing','A geometric test on G1 with two cup layouts.','The same instruction refers to a teal cup in two different positions. Holding the arm angles fixed lets the pointing direction drift during a sidestep. Adjusting the arm and waist together brings the direction back toward the target.'],
    tracking:['Across bodies','Simulated X2 tracking with two elbow mappings. Silent film.','The left panel shows G1. The other panels compare two X2 mappings. A sign flip sends the forearm downward. A fixed offset brings its direction closer to G1. The plots track direction error as the arms move.'],
    benchmark:['Three kinds of request','G1 reference motion with overhead paths.','A sidestep continues through an added gesture. A stationary robot starts circling. In the mixed example, an arm moves during the circle. The paths on the right show root translation.',
      [[0,'Portrait'],[4.8,'Overlay'],[12,'Replace'],[16.8,'Mixed']]]
  };
  const language=$('captionLanguage');
  const links={'#in-motion':'motion','#motion-atlas':'atlas','#vertical':'vertical'};
  let lastTrigger,captionChoice='';
  const line=$('captionLine');
  const nativeCC=()=>Boolean(document.fullscreenElement===film || document.webkitFullscreenElement===film ||
    film.webkitDisplayingFullscreen || document.pictureInPictureElement===film);
  function drawCaption(){
    const track=Array.from(film.textTracks).find(t=>t.language===captionChoice);
    line.hidden=!track || nativeCC() || modal.dataset.cut!=='motion';
    line.textContent=line.hidden?'':Array.from(track.activeCues||[],c=>c.text).join(' ');
    line.lang=captionChoice || 'en';
  }
  function captions() {
    for(const track of film.textTracks)
      track.mode=track.language===captionChoice ? (nativeCC()?'showing':'hidden') : 'disabled';
    language.value=captionChoice;
    drawCaption();
  }
  for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,captions);
  for(const event of ['webkitbeginfullscreen','webkitendfullscreen','enterpictureinpicture','leavepictureinpicture'])
    film.addEventListener(event,captions);
  language.onchange=()=>{captionChoice=language.value;captions()};
  film.textTracks.onchange=()=>{
    if(!modal.open || $('captionControl').hidden || !film.textTracks.length)return;
    const selected=Array.from(film.textTracks).find(t=>t.mode==='showing');
    const next=selected?.language || Array.from(film.textTracks).find(t=>t.mode==='hidden')?.language || '';
    if(next!==captionChoice || (selected && !nativeCC())){
      captionChoice=next;captions();
    }
  };
  $('repeat').onclick=()=>{film.loop=!film.loop;pressed($('repeat'),film.loop)};
  function openFilm(key,button,autoplay=true) {
    lastTrigger=button;
    modal.dataset.cut=key;
    const [name,desc,transcript,chapters=[]]=films[key];
    $('filmName').textContent=name;$('filmDesc').textContent=desc;$('transcript').textContent=transcript;
    modal.querySelector('details').open=false;
    $('chapters').replaceChildren(...chapters.map(([start,title])=>{
      const b=document.createElement('button');b.textContent=title;
      b.onclick=()=>{film.currentTime=start;film.play().catch(()=>{})};return b;
    }));
    film.ontimeupdate=()=>{
      const n=chapters.filter(([start])=>film.currentTime>=start).length-1;
      list('#chapters button').forEach((b,i)=>pressed(b,n===i));
    };
    film.setAttribute('aria-label',name);
    film.replaceChildren();
    $('captionControl').hidden=key!=='motion';
    if(key==='motion'){
      for(const [code,text] of [['en','English'],['zh','简体中文']]){
        const track=document.createElement('track');
        track.kind='captions';track.label=text;track.srclang=code;
        track.src='films/motion.'+code+'.vtt';
        track.oncuechange=drawCaption;
        film.append(track);
      }
    }
    $('repeat').hidden=key!=='atlas';
    $('caseViewer').hidden=key!=='atlas';
    film.loop=key==='atlas';pressed($('repeat'),film.loop);
    film.poster='view/'+key+'.webp';film.src='films/'+key+'.mp4';
    $('download').href=film.src;
    stopAll();if(!modal.open)modal.showModal();
    modal.scrollTop=0;syncHero();captions();
    film.ontimeupdate();
    film.onloadedmetadata=()=>{captions();film.ontimeupdate()};
    if(autoplay)film.play().catch(()=>{});
  }
  on('film',openFilm);
  modal.onclose=()=>{
    // A close event can arrive after a new deep link has opened the player.
    if(modal.open)return;
    film.pause();film.onloadedmetadata=null;film.ontimeupdate=null;
    film.replaceChildren();film.removeAttribute('src');film.load();
    if(links[location.hash]===modal.dataset.cut)history.replaceState(null,'',location.pathname+location.search);
    lastTrigger?.focus({preventScroll:true});syncHero();
  };
  modal.onclick=e=>{
    if(e.target!==modal)return;
    const box=modal.getBoundingClientRect();
    if(e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom)modal.close();
  };
  $('close').onclick=()=>modal.close();
  function fromLink(){
    const key=links[location.hash];
    if(key)openFilm(key,document.querySelector('[data-film="'+key+'"]'),false);
  }
  window.addEventListener('hashchange',fromLink);
  fromLink();
})();

(() => {
  const {$,list,pressed,choose,on,watch,playIcon}=UI;
  const cards=list('[data-bot]'), clock=$('castTime'), first=cast.first, last=+clock.max;
  const robots={
    g1:['Unitree G1 · 29 joints','G1 provides the scored reference. All three gestures in this example have testable names in the public bank of 124 names.'],
    x2:['AgiBot X2 Ultra · 31 joints','G1 and X2 have different neutral elbow angles. Across 1,850 references, a fixed elbow offset reduces the median forearm direction error from 48.9° to 10.8° on X2.'],
    pm:['EngineAI PM01 · 24 joints','PM01 follows the same cue times with fewer joints. Across 1,850 references, the elbow offset reduces its median forearm direction error from 55.4° to 16.8°.'],
    oli:['LimX Oli · Visual example','Use this illustrative mapping to compare torso proportions and wrist height at the same instant in the gait.']
  };
  let frame=242, mask=7, ticket=0, playing=false, handle=0, started=false;
  const cache=new Map();
  for(const b of cards)b.querySelector('canvas').style.setProperty('--poster','url('+new URL('view/'+b.dataset.bot+'.webp', document.baseURI).href+')');
  function sheet(bot,n) {
    const key='motion/'+bot+'/'+Math.floor(n/cast.cells)+'.webp';
    if(!cache.has(key)){
      const a=new Image();a.src=key;
      cache.set(key,a.decode().then(()=>a).catch(e=>{cache.delete(key);throw e}));
      if(cache.size>16)cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  function audit(){
    const s=cast.scores[mask];
    for(const [id,ok] of [['row',s.row124],['every',s.every124]]) {
      $(id).textContent=ok?'Pass':'Miss';$(id).classList.toggle('good',!!ok);
    }
    $('why').textContent=mask===7 ? 'Try removing the right arm. Can the episode still pass?' :
      s.row124 ? 'Two gestures meet the episode rule. The per-layer check catches the omitted gesture.' :
      'Fewer than half of the three gestures remain. The gait still passes.';
    list('[data-bit]').forEach(b=>pressed(b,Boolean(mask&+b.dataset.bit)));
  }
  function stop() {playing=false;cancelAnimationFrame(handle);playIcon('castPlay',false,'robot comparison')}
  async function draw(t){
    const token=++ticket;
    const index=cast.index[mask][t-first], slot=index%cast.cells;
    try {
      const images=await Promise.all(cards.map(b=>sheet(b.dataset.bot,index)));
      if(token!==ticket)return;
      const {width:w,height:h,cols}=cast;
      cards.forEach((b,i)=>b.querySelector('canvas').getContext('2d').drawImage(images[i],slot%cols*w,Math.floor(slot/cols)*h,w,h,0,0,w,h));
      frame=t;clock.value=t;
      $('castClock').textContent=(t/25).toFixed(2)+' s';clock.setAttribute('aria-valuetext',$('castClock').textContent);
      $('cast').dataset.frame=t;
      if(playing && t+10<last)cards.forEach(b=>sheet(b.dataset.bot,cast.index[mask][t+10-first]).catch(()=>{}));
    }catch(e){if(token===ticket){stop();$('why').textContent='Could not load the replay. Select Reset to try again.'}}
  }
  function seek(t){stop();frame=t;draw(t)}
  function play(){
    if(playing){stop();return}
    playing=true;playIcon('castPlay',true,'robot comparison');
    const basis=frame>=last?first:frame, start=performance.now();
    async function tick(now){
      if(!playing)return;
      const t=Math.min(last,basis+Math.floor((now-start)/60));
      if(frame!==t)await draw(t);
      if(!playing)return;
      if(t>=last)stop();else handle=requestAnimationFrame(tick);
    }
    handle=requestAnimationFrame(tick);
  }
  $('castPlay').onclick=play;
  clock.oninput=()=>seek(+clock.value);
  on('bit',val=>{mask^=+val;audit();seek(frame)});
  on('bot',bot=>{choose('bot',bot);[$('robotTitle').textContent,$('robotText').textContent]=robots[bot]});
  $('castReset').onclick=()=>{mask=7;audit();seek(242);cards[0].click()};
  document.addEventListener('pauseDemos',stop);
  watch($('cast'),v=>{if(!v)stop();else if(!started){started=true;draw(frame)}},100);
  audit();
})();

(() => {
  const {$,list,pressed,choose,on,watch,playIcon}=UI;
  const movie=$('study'),range=$('studyTime');
  let key='switch', index=29, loaded=false;
  const isCup=()=>key==='switch';
  const isMatch=()=>key==='matched';
  const isWaist=()=>key==='waist';
  const matchText={
    out:'“Swing the left arm out to the side at chest level.”',
    in:'“Extend your left arm inward high, holding it there.”'
  };
  // These two released episodes share one gait and one 44-frame slot.
  // Scores use the complete original references with the 124-name bank.
  function setTarget(target){
    if(!isMatch())return;
    choose('match',target);
    $('ask').textContent=matchText[target];
    for (const [j,lock] of ['out','in'].entries()){
      const hit=lock===target, reading=$('reading'+j);
      reading.parentElement.classList.toggle('matches',hit);
      reading.textContent=hit?'Pass · Name matches':'Miss · Different gesture';
    }
    $('obsValue').textContent=target==='out'?'Motion A':'Motion B';
    $('obsLabel').textContent='matches the selected request';
    $('obsText').textContent='Both motions use the same left arm for 1.76 seconds. Both pass presence and timing for either request. Switch the request above. The identity test changes which motion passes.';
  }
  const markers={
    switch:[[0,'Before'],[19,'4.00 s · Switch'],[29,'4.40 s · Turn'],[84,'6.60 s · Drift']],
    waist:[[20,'19.00 s · Arms'],[35,'19.60 s · Waist'],[59,'20.56 s · Compare'],[80,'21.40 s · Return']],
    matched:[[0,'History'],[20,'16.64 s · Request'],[42,'17.52 s · Compare'],[64,'18.40 s · Return']],
    predictions:[[0,'History'],[35,'9.00 s · Request'],[52,'9.68 s · Overlap'],[79,'10.76 s · After']]
  };
  function render(i) {
    index=i;range.value=i;
    const time=isCup()?switches[i].time:((isMatch()?396:isWaist()?455:predictions.start)+i)/25;
    $('studyClock').textContent=time.toFixed(2)+' s';
    range.setAttribute('aria-valuetext',$('studyClock').textContent);
    list('#moment button').forEach((b,n)=>pressed(b,markers[key][n][0]===i));
    if(isMatch())return;
    if(isWaist()){
      const [left,right,yaw]=window.WB_WAIST[i];
      const frame=455+i;
      $('ask').textContent=frame<475?'“Keep sidestepping.”':frame<490?'“Left arm across, right arm back.”':frame<535?'“Twist your torso to the right.”':frame<550?'“Keep moving your arms.”':'“Keep sidestepping.”';
      $('reading0').textContent='Arm gesture · '+(frame>=475 && frame<550?'Active':'Idle');
      $('reading1').textContent='Waist yaw change · '+(Math.abs(yaw)<.05?'0.0':yaw.toFixed(1))+'°';
      $('obsValue').textContent=right.toFixed(1)+' cm';
      $('obsLabel').textContent='right wrist shift · left wrist '+left.toFixed(1)+' cm';
      $('obsText').textContent=frame<490?'At 19 seconds both robots start the same two-arm gesture. The robot on the right will receive a second cue during the gesture.':frame<535?'The arms follow identical joint trajectories for the entire 1.80-second overlap. Turning the torso moves the shoulders and shifts both wrists in space.':'The waist turn has ended. Across 876 updates, restoring one predicted gesture set in this offline compositor raises joint passes from 10 to 164. The earlier joint angles stay fixed during overlap.';
      return;
    }
    if(isCup()) {
      const f=switches[i];
      $('ask').textContent=i<19?'“Point to the teal cup.”':'“Now point to the orange cup.”';
      for(const [j,angles] of f.poses.entries()){
        $('reading'+j).textContent=angles[f.goal].toFixed(2)+'° to '+f.goal+' · closer to '+(angles.teal<angles.orange?'teal':'orange');
      }
      $('obsValue').textContent=f.paths+' / 151';
      $('obsLabel').textContent='paths closer to '+f.goal+' in both layouts at this instant';
      $('obsText').textContent=i===19?'The instruction switches now. This is the last pose before the controller responds, so both errors still refer to teal.':
      'We swap the cups, then change the target at 4 seconds. Of 151 paths, 91 favor orange in both layouts for at least 0.20 seconds. Six sustain it over the final 0.20 seconds.';
    }else{
      const frame=i+predictions.start;
      $('ask').textContent=frame<209?'“Walk forward.”':frame<225?'“Raise the left arm and turn the waist.”':frame<317?'“Sweep the right arm back.”':'“Walk forward.”';
      $('obsValue').textContent=frame<209?'History':frame<225?'First cue':frame<228?'New cue':frame<253?'Overlap':frame<317?'Right arm':'Gait';
      $('obsLabel').textContent='Frame '+frame+' · 25 Hz';
      $('obsText').textContent=frame<228?'The new instruction arrives at 9.00 seconds. TextOp first samples it at 9.12 seconds. The three predictions share the same motion history before their inputs diverge.':'Watch the legs as the right arm moves. Across 870 episodes, restoring the sentence changes new-gesture passes from 24 to 29 and gait passes from 467 to 403. Putting the new sentence first gives 32 and 391.';
    }
  }
  function init(){
    if(loaded)return;
    loaded=true;movie.src='films/'+key+'.mp4';movie.load();
  }
  function seek(i) {
    movie.pause();init();
    render(Math.max(0,Math.min(+range.max,i)));
    if(movie.readyState)movie.currentTime=(index+.15)/25;
  }
  function select(which){
    key=which;movie.pause();loaded=false;movie.removeAttribute('src');movie.load();
    choose('study',key);
    const cup=isCup(), match=isMatch(), waist=isWaist();
    $('experiment').dataset.view=key;
    $('matchCue').hidden=!match;
    if(match)$('sides').setAttribute('aria-live','polite');else $('sides').removeAttribute('aria-live');
    movie.poster='view/'+key+'.webp';
    movie.style.aspectRatio=cup?'1440/510':(match||waist)?'1696/624':'1600/420';
    movie.setAttribute('aria-label',cup?'Two swapped cup layouts with X2':waist?'G1 sidestepping with the same two-arm motion. Only the right panel adds the waist turn.':match?'G1 on a shared sidestep. Motion A swings outward. Motion B reaches up and inward.':'G1 reference, omission, old-first and new-first TextOp predictions');
    $('kind').textContent=cup?'X2 Ultra · Simulation':waist?'G1 · Offline composition':match?'G1 · Reference pair':'TextOp · Offline prediction';
    const names=cup?['Layout A','Layout B']:waist?['Arms only','Arms + waist']:match?['Motion A','Motion B']:['Reference','No update','Old first','New first'];
    $('movieFrame').style.setProperty('--step',100/names.length+'%');
    $('sides').style.setProperty('--n',names.length);
    $('sides').replaceChildren(...names.map((name,i)=>{
      const el=document.createElement('div');el.textContent=name;
      const info=document.createElement('small');info.id='reading'+i;
      if(!cup && !match)info.textContent=['G1','Omitted','Appended','Prepended'][i];
      el.append(info);return el;
    }));
    $('moment').replaceChildren(...markers[key].map(([t,title])=>{
      const b=document.createElement('button');b.textContent=title;b.onclick=()=>seek(t);return b;
    }));
    $('studyNote').textContent=cup?'The dashed line follows the wrist axis. The angles measure its 3D error to the current target. This simulated test uses calibrated cameras, known depth and a scripted plan switch. Replay samples every other 50 Hz control step.':'A separate single-sentence intervention with frozen TextOp and 124 candidate names. We remove or reorder the first mid-gesture request in each of 870 episodes. The reference requirements stay fixed. These predictions differ from the full-timeline ARDY experiment below.';
    if(waist){
      $('studyNote').textContent='Example si-436-013. A classifier selects gesture prototypes from training and applies them to a fixed TextOp rollout at the supplied cue times. Labels shorten the original cues. Across 78 waist additions, the median peak shift of an active wrist is 23.9 cm.';
    }
    if(match){
      setTarget('out');
      $('studyNote').textContent='G1 references si-424-021 and si-424-025 share every pose before frame 416. We score each full episode against both requests with 124 candidate names. Across 57 pairs matched on prefix and joints, 109 of 114 original gestures pass. Swapping the gestures gives 13 passes.';
    }
    range.max=cup?switches.length-1:waist?window.WB_WAIST.length-1:match?79:predictions.stop-predictions.start-1;
    render(cup?29:waist?59:match?42:79);
  }
  on('match',setTarget);
  on('study',v=>{select(v);init()});
  movie.onloadedmetadata=()=>{movie.currentTime=(index+.15)/25;movie.playbackRate=.65};
  movie.onplay=()=>playIcon('studyPlay',true,'experiment');
  movie.onpause=()=>playIcon('studyPlay',false,'experiment');
  movie.onerror=()=>{if(movie.getAttribute('src')){$('obsText').textContent='This replay needs MP4 playback. Try another browser.'}};
  function mediaFrame(t){const i=Math.min(+range.max,Math.floor(t*25+.001));if(i!==index)render(i)}
  if(movie.requestVideoFrameCallback){
    const step=(_,m)=>{if(!movie.paused)mediaFrame(m.mediaTime);movie.requestVideoFrameCallback(step)};
    movie.requestVideoFrameCallback(step);
  }else movie.ontimeupdate=()=>{if(!movie.paused)mediaFrame(movie.currentTime)};
  movie.onended=()=>render(+range.max);
  $('studyPlay').onclick=()=>{
    init();
    if(!movie.paused){movie.pause();return}
    if(index>=+range.max)seek(0);
    movie.play().catch(()=>{});
  };
  $('minus').onclick=()=>seek(index-1);$('plus').onclick=()=>seek(index+1);
  range.oninput=()=>seek(+range.value);
  document.addEventListener('pauseDemos',()=>movie.pause());
  select('switch');
  watch($('experiment'),v=>{if(v)init();else movie.pause()},100);
})();

(() => {
  const {$,choose,on}=UI;
  const tasks={
    overlay:['Overlay adherence','The base gait must survive. At least half the layers must pass each gesture test, with identity checked only for eligible names. Different layers can satisfy different tests.'],
    mixed:['Mixed adherence','The gesture tests still apply. Every eligible locomotion block must follow the requested state.'],
    replace:['Replace adherence','The score checks the requested root path. In a post hoc test, a rigid pose following a path chosen by prefix length passes 5,318 of 5,318 episodes. The test isolates path geometry. Foot motion and language use require separate checks.']
  };
  function chart(task) {
    choose('task',task);[$('metric').textContent,$('desc').textContent]=tasks[task];
    $('ranking').replaceChildren(...[...scores].sort((a,b)=>b[task]-a[task]).map(r=>{
      const div=document.createElement('div');div.setAttribute('role','listitem');
      div.textContent=r.model;div.style.setProperty('--score',r[task]*100+'%');
      const value=document.createElement('b');value.textContent=r[task].toFixed(3);
      div.append(document.createElement('i'),value);return div;
    }));
  }
  const comparisons={
    independent:[
      ['New gesture · C01 → C11','11 → 10 of 387','−0.26 pp [−1.88, +1.09]'],
      ['All requirements','0 → 0 of 387','0.00 pp [0.00, 0.00]'],
      ['Earlier joints · Mean absolute error','0.4203 → 0.4118 rad','−0.0086 rad [−0.0164, −0.0007]'],
      '129 updates on 113 host clips. Intervals for gains in new and joint success include zero or lie below it. At least 98 updates share base footage with training. On the 590 public episodes, joining text on the regular grid reduces locomotion success by 1.81 pp.'],
    core:[
      ['New gesture · C01 → C11','229 → 452 of 2,628','+8.49 pp [+6.73, +10.28]'],
      ['All requirements','44 → 110 of 2,628','+2.51 pp [+1.59, +3.52]'],
      ['Earlier joints · Mean absolute error','0.3263 → 0.3328 rad','+0.0065 rad [+0.0025, +0.0105]'],
      '876 updates on 687 base motions. All share gesture sources with model selection. Aligning windows to requests improves new and joint success here. Adding the same number of random starts gives 234 new and 45 joint passes.']
  };
  function contrast(split){
    choose('split',split);
    const data=comparisons[split], note=document.createElement('p');note.textContent=data[3];
    $('contrast').replaceChildren(...data.slice(0,3).map(row=>{
      const div=document.createElement('div');
      for(const [i,tag] of ['small','strong','span'].entries()){
        const el=document.createElement(tag);el.textContent=row[i];div.append(el);
      }return div;
    }),note);
  }
  on('task',chart);chart('overlay');on('split',contrast);contrast('independent');
})();
