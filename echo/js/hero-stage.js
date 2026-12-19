'use strict';
/* Nine heroes share one stage for character selection and model viewing. */
(function(){
 const el=id=>document.getElementById(id),items=EchoCodex.characters,list=el('hs-list'),canvas=el('hs-model'),context=canvas.getContext('2d');
 const state={id:'01',mode:'art',yaw:0,pitch:0,zoom:1,pan:0,ready:false,portrait:false,handFocus:0,handPose:'rest'};let pending=0,stageStart=0,lastFrame=0,stageVisited=false,run=0,runTarget=0,actionAt=-10,paintedAt=0;const pointers=new Map();let pinch=0;
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const handButton=document.createElement('button'),hands=document.createElement('div');
 handButton.id='hs-hand';handButton.type='button';handButton.hidden=true;
 handButton.setAttribute('aria-controls','hs-hand-options');
 el('hs-face').after(handButton);
 hands.id='hs-hand-options';hands.hidden=true;
 hands.innerHTML='<div role="group" aria-label="切换手部"><button type="button" id="hs-hand-left">左手</button><button type="button" id="hs-hand-right">右手</button></div>'+
   '<div role="group" aria-label="手势"><button type="button" data-hand-pose="rest">自然</button><button type="button" data-hand-pose="offer">舒展</button><button type="button" data-hand-pose="clasp">收拢</button></div>';
 el('hs-3d-controls').before(hands);
 const poses={rest:[0,0],offer:[1,0],clasp:[0,1]};
 let transition=null;
 function handWeights(now){
   const target=poses[state.handPose];
   if(!transition||settings.reduce||now-transition.start>=360){transition=null;return target}
   const t=clamp((now-transition.start)/360,0,1),s=t*t*(3-2*t);
   return transition.from.map((v,i)=>v+(target[i]-v)*s)
 }
 function handLabels(){
   const active=!!state.handFocus;
   el('hero-stage').classList.toggle('hs-hand-focus',active);
   handButton.textContent=active?'全身':'手部';
   handButton.setAttribute('aria-pressed',String(active));
   handButton.title=active?'返回全身':'手部特写';
   hands.hidden=!active;
   el('hs-audition').hidden=active||state.mode!=='3d'||settings.reduce;
   el('hs-hand-left').setAttribute('aria-pressed',String(state.handFocus===1));
   el('hs-hand-right').setAttribute('aria-pressed',String(state.handFocus===-1));
   for(const b of hands.querySelectorAll('[data-hand-pose]'))b.setAttribute('aria-pressed',String(b.dataset.handPose===state.handPose));
   canvas.setAttribute('aria-label',active?'手部特写，拖动旋转，双击复位':'拖动旋转角色 3D 模型');
   if(state.mode==='3d')el('hs-mode-note').textContent=active?'拖动旋转 · 双指缩放 · 双击复位':'拖动旋转 · 放大后上下拖动查看';
 }
 function frameHand(side){
   state.handFocus=side;
   state.zoom=1.25;state.pitch=0;state.pan=0;state.yaw=-.26;
   portraitLabel(false);handLabels();
 }
 function leaveHand(){
   if(!state.handFocus)return;
   state.handFocus=0;state.handPose='rest';transition=null;
   handLabels();
 }
 handButton.onclick=()=>{
   if(!state.ready)return;
   finishEntrance();
   if(state.handFocus)framePortrait(false);
   else{run=runTarget=0;actionAt=-10;strideLabel();frameHand(1)}
   paint();
 };
 for(const side of [1,-1])el(side===1?'hs-hand-left':'hs-hand-right').onclick=()=>{
   if(!state.ready||!state.handFocus||state.handFocus===side)return;
   state.handFocus=side;handLabels();paint();
 };
 for(const b of hands.querySelectorAll('[data-hand-pose]'))b.onclick=()=>{
   if(!state.ready||!state.handFocus||b.dataset.handPose===state.handPose)return;
   const start=performance.now();
   transition={start,from:handWeights(start)};
   state.handPose=b.dataset.handPose;handLabels();paint();
 };
 handLabels();
 function portraitLabel(active){
   state.portrait=active;
   const key=el('hs-face');
   key.setAttribute('aria-pressed',String(active));key.classList.toggle('is-selected',active);
   key.textContent=active?'全身':'面部';
   key.title=active?'返回全身':'面部特写';
 }
 function framePortrait(active){
   leaveHand();
   const robot=state.id==='03';
   portraitLabel(active);
   state.pitch=active?-.061:0;
   state.pan=active?(robot?.583:state.id==='01'?1.003:['05','09'].includes(state.id)?.952:.994):0;
   state.zoom=active?(robot?1.72:state.id==='01'?3.67:3.73):1;
   state.yaw=active?(robot?-.14:state.id==='01'?.659:.426):(state.id==='03'?-.13:state.id==='01'?.295:.34);
 }
 el('hs-face').onclick=()=>{
   if(!state.ready)return;
   finishEntrance();
   framePortrait(!state.portrait);
   paint();
 };
 function adjustZoom(next){
   if(state.handFocus){
     state.zoom=clamp(next,1,2.9);
     if(state.zoom<=1.65)state.pan=0;
     return
   }
   const was=state.zoom;
   state.zoom=clamp(next,1,state.portrait?4.2:3.25);
   if(state.portrait&&state.zoom===1)portraitLabel(false);
   const target=state.id==='03'?.84:1.414;
   state.pan=state.zoom===1?0:clamp(state.pan+target*(1/was-1/state.zoom),-1.12,1.12);
 }
 function resolution(){
   const pixels=Math.round(innerHeight*(devicePixelRatio||1));
   const dim=innerHeight<=520?clamp(pixels,480,704):clamp(pixels,768,1080);
   if(canvas.width!==dim)canvas.width=canvas.height=dim
 }
 window.addEventListener('resize',()=>{if(state.mode==='3d'&&state.ready&&screen==='hero-stage'){resolution();paint()}});
 function finishEntrance(){const now=performance.now();if(now-stageStart<1800)stageStart=now-1800}
 function url(id){const name='hero-'+id+'.webp';return typeof ECHO_EMBEDDED!=='undefined'&&ECHO_EMBEDDED[name]||'assets/images/'+name}
 function distance(){let a=[...pointers.values()];return a.length<2?0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}
 function showArtFallback(){state.ready=false;el('hs-model-state').dataset.state='unavailable';el('hs-model-state').textContent='模型暂不可用，请查看原画。';mode('art');el('hs-mode-note').textContent='当前设备暂无法显示 3D，已切换至原画。'}
 function paint(){if(state.mode==='3d'&&state.ready){const stageTime=Math.max(0,(performance.now()-stageStart)/1000);const dt=Math.max(0,Math.min(.12,stageTime-paintedAt));paintedAt=stageTime;run+=(runTarget-run)*(1-Math.exp(-dt*11));if(!EchoModels.drawCodex(canvas,'codex-'+state.id,state.yaw,state.pitch,state.zoom,state.pan,{
   stageTime,reduced:settings.reduce,run,actionAt,
   handFocus:state.handFocus,handPose:state.handPose,
   handWeights:state.handFocus&&transition?handWeights(performance.now()):undefined
 }))showArtFallback()}}
 function animateStage(now){if(screen==='hero-stage'&&state.mode==='3d'&&state.ready&&!settings.reduce&&!document.hidden&&now-lastFrame>=33){lastFrame=now;paint()}requestAnimationFrame(animateStage)}requestAnimationFrame(animateStage);
 async function load(){const serial=++pending,id=state.id;run=runTarget=paintedAt=0;actionAt=-10;strideLabel();state.ready=false;if(!state.handFocus)framePortrait(state.portrait);context.clearRect(0,0,canvas.width,canvas.height);el('hs-model-state').dataset.state='loading';el('hs-model-state').textContent='正在加载 3D 模型…';const ok=await EchoModels.load('codex-'+id);if(serial!==pending||state.id!==id||state.mode!=='3d'||screen!=='hero-stage')return;state.ready=!!ok&&EchoModels.available();if(!state.ready){showArtFallback();return}resolution();stageStart=performance.now()-(state.portrait||state.handFocus?1800:0);lastFrame=0;el('hs-model-state').dataset.state='ready';el('hs-model-state').textContent='';paint()}
 function select(id){const c=EchoCodex.find(id);if(!c)return;const hero=EchoCharacters.get('codex-'+c.id);state.id=c.id;el('hero-stage').style.setProperty('--hs-accent',c.color);el('hs-name').textContent=c.name;el('hs-role').textContent=c.role;el('hs-short').textContent=c.short;el('hs-description').textContent=c.description;el('hs-skill-name').textContent=hero.skill;el('hs-skill-desc').textContent=hero.description;el('hs-skill-cooldown').textContent='冷却 '+hero.cooldown+' 秒';el('hs-number').textContent=c.id+' / 09';el('hs-index').textContent=c.id;const portrait=el('hs-portrait');portrait.src=url(c.id);portrait.alt=c.name+'角色立绘';document.querySelectorAll('.hs-card').forEach(b=>{const active=b.dataset.heroId===c.id;b.classList.toggle('is-selected',active);b.setAttribute('aria-pressed',String(active));if(active)b.scrollIntoView({block:'nearest',inline:'nearest'})});if(state.mode==='3d')load()}
 for(const c of items){const b=document.createElement('button'),img=document.createElement('img'),label=document.createElement('span');b.type='button';b.className='hs-card';b.dataset.heroId=c.id;b.setAttribute('aria-label','查看'+c.name);img.src=url(c.id);img.alt='';img.loading='lazy';label.textContent=c.name;b.append(img,label);b.onclick=()=>select(c.id);list.append(b)}
 function strideLabel(){el('hs-stride').textContent=runTarget?'停下':state.id==='03'?'飞行':'试跑';el('hs-stride').setAttribute('aria-pressed',String(!!runTarget))}
 el('hs-stride').onclick=()=>{if(!state.ready)return;finishEntrance();runTarget=1-runTarget;strideLabel();paint()};
 el('hs-cast').onclick=async()=>{
   if(!state.ready)return;
   finishEntrance();actionAt=(performance.now()-stageStart)/1000;paint();
   if(settings.muted)return;
   const key=state.id,serial=pending,started=actionAt;
   if(await audio.init()&&await audio.loadSamples()&&serial===pending&&started===actionAt&&screen==='hero-stage'&&state.mode==='3d'&&!settings.muted){
     audio.playNote((Number(key)-1)%3,.39)
   }
 };
 function mode(m){leaveHand();handButton.hidden=el('hs-face').hidden=m!=='3d';el('hs-audition').hidden=m!=='3d'||settings.reduce;state.mode=m;++pending;el('hs-art-mode').classList.toggle('is-selected',m==='art');el('hs-3d-mode').classList.toggle('is-selected',m==='3d');el('hs-art-mode').setAttribute('aria-pressed',String(m==='art'));el('hs-3d-mode').setAttribute('aria-pressed',String(m==='3d'));el('hs-portrait-wrap').hidden=m!=='art';el('hs-model-wrap').hidden=m!=='3d';el('hs-3d-controls').hidden=m!=='3d';el('hs-stage-note').textContent=m==='art'?'ORIGINAL ART / 原画':'';el('hs-mode-note').textContent=m==='art'?'选择英雄，点击上方「以此英雄出战」。':'拖动旋转 · 放大后上下拖动查看';if(m==='3d')load()}
 document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.action==='hero-stage'){show('hero-stage');leaveHand();portraitLabel(false);select(selectedCharacter.slice(-2));if(!stageVisited){stageVisited=true;mode('3d')}else{el('hs-audition').hidden=state.mode!=='3d'||settings.reduce}}const action=b.getAttribute('data-hs-3d');if(action){if(!state.ready)return;finishEntrance();switch(action){case'left':state.yaw-=Math.PI/6;break;case'right':state.yaw+=Math.PI/6;break;case'in':adjustZoom(state.zoom+.25);break;case'out':adjustZoom(state.zoom-.25);break;}paint()}});
 el('hs-art-mode').onclick=()=>mode('art');el('hs-3d-mode').onclick=()=>mode('3d');el('hs-prev').onclick=()=>select(EchoCodex.adjacent(state.id,-1).id);el('hs-next').onclick=()=>select(EchoCodex.adjacent(state.id,1).id);el('hs-detail').onclick=()=>EchoCodexUI.showDetail(state.id);el('hs-trial').onclick=()=>startTrial('codex-'+state.id);el('hs-deploy').onclick=()=>{selectedCharacter=EchoCharacters.save(archiveStorage,'codex-'+state.id);updateCharacterLabel();intro(journeyStage())};
 canvas.addEventListener('dblclick',e=>{if(!state.ready)return;finishEntrance();if(state.handFocus)frameHand(state.handFocus);else{portraitLabel(false);state.pan=0;state.zoom=1;state.pitch=0}paint();e.preventDefault()});
 const all=document.createElement('button');all.className='hs-archive';all.textContent='全部图鉴 ↗';all.onclick=()=>EchoCodexUI.showGrid();document.querySelector('.hs-top').insertBefore(all,el('hs-trial'));
 const back=document.createElement('button');back.className='codex-to-stage';back.textContent='返回英雄档案 ↗';back.onclick=()=>{show('hero-stage');select(EchoCodexUI.current?.id||state.id)};document.querySelector('.codex-detail-header').append(back);
 canvas.addEventListener('pointerdown',e=>{if(!state.ready)return;finishEntrance();pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);pinch=distance();e.preventDefault()});
 canvas.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old||!state.ready)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){state.yaw+=(e.clientX-old.x)*.012;
   if(state.handFocus){
     const dy=(e.clientY-old.y)/Math.max(1,canvas.clientHeight);
     if(state.zoom>1.65)state.pan=clamp(state.pan+dy*.33/state.zoom,-.079,.076);
     else state.pitch=clamp(state.pitch+dy*2.8,-1.15,1.15)
   }else if(state.zoom>1)state.pan=clamp(state.pan+(e.clientY-old.y)*.007/state.zoom,-1.1,1.1);else state.pitch=clamp(state.pitch+(e.clientY-old.y)*.005,-.3,.3)}else{const d=distance();if(pinch>0)adjustZoom(state.zoom*d/pinch);pinch=d}paint();e.preventDefault()});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{pointers.delete(e.pointerId);pinch=distance()});
 canvas.addEventListener('wheel',e=>{if(!state.ready)return;finishEntrance();adjustZoom(state.zoom+(e.deltaY<0?.15:-.15));paint();e.preventDefault()},{passive:false});
 canvas.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')state.yaw-=.2;else if(e.key==='ArrowRight')state.yaw+=.2;else if(e.key==='+'||e.key==='=')adjustZoom(state.zoom+.25);else if(e.key==='-')adjustZoom(state.zoom-.25);else return;finishEntrance();paint();e.preventDefault()});
 select(selectedCharacter.slice(-2));window.EchoHeroStage={select,mode,get state(){return {...state}}};
})();
