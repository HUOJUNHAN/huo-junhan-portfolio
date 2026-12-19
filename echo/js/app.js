'use strict';
const $=id=>document.getElementById(id),{Game,levels,modes,key,tile,dirs}=Echo;
const canvas=$('map'),ctx=canvas.getContext('2d'),audio=new EchoAudio(),bgm=new BGMManager(window.ECHO_AUDIO_MANIFEST,{output:audio,onStatus:()=>soundStatus()}),modal=$('modal');
let trialHero=null;
let game=null,practicing=false,screen='home',selectedStage=0,last=0,ambienceTimer=0,modalKind='',held=null,queuedMove=null,settings={settingsVersion:3,volume:.55,bgmVolume:.45,sfxVolume:1,ambienceVolume:.45,muted:false,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches},records={};
try{Object.assign(settings,JSON.parse(localStorage.getItem('echo-settings')||'{}'));records=JSON.parse(localStorage.getItem('echo-records')||'{}')||{}}catch{}
let archiveStorage=null;try{archiveStorage=window.localStorage}catch{}const progress=EchoArchive.load(archiveStorage),extraProgress=EchoExtra.load(archiveStorage);
let selectedCharacter=EchoCharacters.load(archiveStorage);
const worldImages=['world-01_chapter_first_voice.webp','world-02_chapter_listening_woods.webp','world-03_chapter_echo_reflection.webp'];
function imageURL(name){return 'assets/images/'+name}
function levelImage(i){return imageURL(worldImages[i]||levels[i].image)}
function levelMusic(i){return levels[i].music||`chapter-0${i+1}`}
function chapterRecord(i){return i<3?(records[i]||progress.chapters[i]):extraProgress.chapters[i]}
function chapterAvailable(i){if(!Number.isInteger(i)||i<0||i>=levels.length)return false;if(i<3)return true;if(i===3)return !!(progress.chapters[2]||records[2]||extraProgress.chapters[3]);return !!(extraProgress.chapters[i-1]||extraProgress.chapters[i])}
settings.volume=Number.isFinite(settings.volume)?Math.max(0,Math.min(1,settings.volume)):.55;
settings.bgmVolume=Number.isFinite(settings.bgmVolume)?Math.max(0,Math.min(1,settings.bgmVolume)):.45;
settings.sfxVolume=Number.isFinite(settings.sfxVolume)?Math.max(0,Math.min(1,settings.sfxVolume)):1;settings.settingsVersion=3;settings.ambienceVolume=Number.isFinite(settings.ambienceVolume)?Math.max(0,Math.min(1,settings.ambienceVolume)):.45;
function save(){try{localStorage.setItem('echo-settings',JSON.stringify(settings));localStorage.setItem('echo-records',JSON.stringify(records))}catch{}EchoArchive.save(archiveStorage,progress);EchoExtra.save(archiveStorage,extraProgress)}
function applySettings(){audio.volume=settings.volume;audio.sfxVolume=settings.sfxVolume;audio.ambienceVolume=settings.ambienceVolume;audio.bgmVolume=settings.bgmVolume;audio.muted=settings.muted;audio.apply();bgm.setMasterVolume(settings.volume);bgm.setBgmVolume(settings.bgmVolume);bgm.setMuted(settings.muted);document.body.classList.toggle('reduce',settings.reduce);$('audio-toggle').textContent=settings.muted?'◌ 声音 关':'◌ 声音 开';$('audio-toggle').setAttribute('aria-pressed',String(settings.muted));soundStatus();save()}
function soundStatus(){
 const el=$('sound-state');if(!el)return;
 const unavailable=audio.state==='unavailable';
 const previewActive=typeof audition==='object'&&audition!==null;
 const state=settings.muted?'muted':previewActive?(audition.started?'preview':'loading'):bgm.status==='error'?'error':bgm.status==='blocked'||audio.state==='blocked'||audio.state==='error'?'blocked':bgm.status==='paused'?'paused':bgm.status==='playing'&&(audio.ctx?.state==='running'||unavailable)?'playing':bgm.status==='ended'?'ended':bgm.status==='loading'||audio.state==='loading'?'loading':'locked';
 const labels={preview:'正在试听',locked:'声音未开启',loading:'声音加载中',playing:unavailable?'音乐已开启 · 音效不可用':'声音已开启',blocked:'声音受限 · 点击重试',error:'音乐加载失败 · 点击重试',paused:'声音已暂停',ended:'配乐已结束',muted:'已静音'};
 el.textContent=labels[state];el.dataset.state=state;el.setAttribute('aria-label',labels[state]);
 const retry=$('sound-retry');retry.hidden=!['locked','blocked','error'].includes(state);retry.textContent=state==='locked'?'开启声音':'重试声音';
}
function unlockSound(retry=false){
 const pending=audio.init();if(retry)bgm.retry();else if(!bgm.unlocked)bgm.unlockFromGesture();
 pending.then(()=>soundStatus());
}
audio.onState=()=>soundStatus();
applySettings();
const assets={};for(const n of ['traveller','traveller-sheet','floor-texture','guardian','resonator-off','resonator-on']){const i=new Image();i.src='assets/images/'+n+(n==='traveller'||n==='traveller-sheet'||n==='floor-texture'||n==='guardian'?'.webp':'.svg');assets[n]=i;}
function show(id){if(id!=='game'){trialHero=null;delete $('game').dataset.trial;delete $('game').dataset.next}if(typeof stopPreview==='function')stopPreview(false);releaseControls();if(modal.open)modal.close();screen=id;document.body.dataset.screen=id;document.body.dataset.stage=String(selectedStage+1);document.querySelectorAll('.screen').forEach(el=>el.classList.toggle('active',el.id===id));const track=id==='intro'||id==='game'?levelMusic(selectedStage):id==='ending'?'ending':'menu';bgm.setOverlay(1);bgm.transitionTo(track);bgm.resume('game');const w=document.querySelector('.wipe');w.classList.remove('run');void w.offsetWidth;w.classList.add('run');audio.active=id==='game';if(!audio.active)audio.stop();window.scrollTo(0,0);if(id==='home')refreshHome();if(id==='game'){resize();canvas.focus()}else{const heading=$(id).querySelector('h1,h2');if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true})}}}
function chapters(){
 const list=$('chapter-list');list.innerHTML='';levels.forEach((l,i)=>{
 const available=chapterAvailable(i),record=chapterRecord(i),entry=document.createElement('article'),b=document.createElement('button');entry.className='chapter-option';b.className='chapter-card';b.dataset.chapter=i;b.disabled=!available;b.setAttribute('aria-label',`${l.name}，${available?(record?'已完成':'可进入'):'尚未解锁'}`);
 b.innerHTML=`<img loading="lazy" decoding="async" src="${levelImage(i)}" alt=""><div class="copy"><span class="number">${String(i+1).padStart(2,'0')}</span><span class="chapter-state">${available?(record?'✦ 已完成':'◇ 可探索'):'◈ 尚未解锁'}</span><h3>${l.name}</h3><span class="eyebrow">${l.subtitle}</span><p>${l.description}</p><small>${record?`最少 ${record.pulses} 次发声`:available?'进入这一章 ↗':i===3?'完成「余响」后开启':'完成上一章后开启'}</small></div>`;entry.append(b);
 const actions=document.createElement('div');actions.className='chapter-actions';
 if(available){
   const listen=document.createElement('button');
   listen.className='chapter-listen';listen.dataset.listen=levelMusic(i);
   listen.textContent=i>=2?'▷ 试听配乐 · 5 秒':'▷ 试听「'+l.name+'」配乐 · 5 秒';
   actions.append(listen);
 }
 if(i>=2){
   const practice=document.createElement('button');
   practice.className=available?'practice-button':'chapter-listen practice-button';
   practice.dataset.practice=i;
   practice.textContent=available?'练习本章':'练习本章 · 无听守，不计进度 ↗';
   practice.setAttribute('aria-label','练习「'+l.name+'」，无听守，不计进度');
   practice.onclick=()=>intro(i,true);
   actions.append(practice);
 }
 entry.append(actions);list.append(entry)
 });show('chapters')}
function intro(stage,practice=false){
 if(!Number.isInteger(stage)||!levels[stage]||(!practice&&!chapterAvailable(stage)))return;
 trialHero=null;practicing=practice;
 selectedStage=stage;$('intro-art').src=levelImage(stage);$('intro-number').textContent=`${practicing?'练习':'CHAPTER'} ${String(stage+1).padStart(2,'0')} / ${levels[stage].subtitle}`;$('intro-title').textContent=levels[stage].name;$('intro-description').textContent=(practicing?'练习中没有听守，不计成绩，也不会解锁下一章。':'')+levels[stage].description;
 $('intro-rule').textContent=briefRules[stage];
 $('fast-entry').classList.toggle('returning',!!chapterRecord(stage));
 show('intro')}

const tutorialText=[
 ['先让世界显现','移动时只能看见身边一小片空间。按发声键发出探测音，声音会沿通道转弯，逐渐揭示路线。让声波抵达共鸣植物，再前往金色出口。'],
 ['声音，也会被听见','听守缓慢巡逻，听到声音后追向发声位置。低频音传播更远，也更危险。点诱饵或按 F，2.5 秒后诱饵会响起。趁它还没响先离开。'],
 ['找到相同的频率','不需要懂乐理：① 看植物上写的 C、E 或 G；② 点游戏下方相同字母（会自动选中共鸣）；③ 按“发出声音”或空格。点字母只是试听，不会发出游戏声波。若提示需要 G ↶，先靠近那株植物和旁边的墙，选择 G 发声，等回波返回，不用连续按。']];
function openModal(kind,html){if(typeof stopPreview==='function')stopPreview(true);releaseControls();modalKind=kind;modal.dataset.kind=kind;$('modal-content').innerHTML=html;
 const heading=modal.querySelector('h2');
 if(heading){heading.id='modal-heading';modal.setAttribute('aria-labelledby',heading.id)}else modal.removeAttribute('aria-labelledby');
 if(!modal.open)modal.showModal();modal.scrollTop=0;if(game&&game.status==='play'&&screen==='game')game.status='paused';if(screen==='game'&&game?.status==='paused')bgm.suspend('game');else bgm.setOverlay(kind==='lost'||kind==='clear'?.35:.55);audio.active=false;audio.stop()}
function tutorial(){
 const [title,copy]=tutorialText[selectedStage]||[levels[selectedStage].name,steps[selectedStage]];
 openModal('tutorial','<span class="eyebrow">FIELD GUIDE / 0'+(selectedStage+1)+'</span><h2>'+title+'</h2><p>'+copy+'</p>'+instructions(selectedStage)+skillText(selectedCharacter)+routeSetting()+'<button class="primary" data-action="begin">我准备好了 ↗</button><button data-action="close">返回插画</button>');
}
function begin(){game=new Game(selectedStage,trialHero||selectedCharacter);
 if(!practicing){settings.lastStage=selectedStage;save()}
 resetTrail();
 if(trialHero)setupTrial(game);else if(practicing)game.guards.length=0;EchoModels.load(game.character);if(selectedStage>=2)game.mode=selectedStage===4?1:2;tuningTarget=null;$('tuning-feedback').textContent='';$('tune-target').hidden=true;$('game').style.setProperty('--scene-art','url("'+$('intro-art').src+'")');const begunGame=game;audio.init().then(()=>{if(game!==begunGame)return;audio.setRoom(levels[begunGame.stage].room??begunGame.stage);audio.active=screen==='game'&&begunGame.status==='play'});ambienceTimer=0;show('game');message(practicing?'练习模式 · 没有听守，放心试音。':selectedStage>=3?levels[selectedStage].goal:selectedStage===2?'看植物字母，点下方相同的 C / E / G，再按“发出声音”。':'发出第一声，寻找紫色共鸣植物。');sync()}
function message(text,priority=1,seconds=2.3){
 if(trialHero)return;
 if(game&&game.noticeUntil>game.time&&game.noticePriority>priority)return;
 if(game){game.noticeUntil=game.time+seconds;game.noticePriority=priority}
 putText('message',text);
}
function pause(){if(screen!=='game'||!game||game.status!=='play')return;if(trialHero)return trialPanel('pause');openModal('pause',`<span class="eyebrow">A MOMENT OF SILENCE</span><h2>让回声，歇一会。</h2><p>迷宫与听守已暂停。</p><button class="primary" data-action="resume">继续探索 ↗</button><button data-action="restart">重试本章</button><button data-action="archive">探索档案</button><button data-action="help">玩法说明</button><button data-action="settings">声音与感知</button><button data-action="chapters">章节选择</button><button data-action="home">首页</button>`)}
function helpModal(){
 if(trialHero)return trialPanel('pause');
 if(screen!=='game'||!game)return;
 openModal('help','<span class="eyebrow">玩法说明　/　0'+(game.stage+1)+'</span><h2>'+levels[game.stage].name+'</h2><p>'+steps[game.stage]+'</p>'+instructions(game.stage)+skillText(game.character)+routeSetting()+'<button class="primary" data-action="resume">继续探索 ↗</button>');
}
function resume(){modal.close();bgm.setOverlay(1);bgm.resume('game');if(game?.status==='paused'){game.status='play';audio.active=true;audio.init();sync();canvas.focus()}}
function settingsModal(){openModal('settings',`<span class="eyebrow">SOUND & PERCEPTION</span><h2>声音与感知</h2><label>总音量 <output id="volume-value">${Math.round(settings.volume*100)}%</output><input id="volume" aria-label="总音量" type="range" min="0" max="100" value="${Math.round(settings.volume*100)}"></label><label>背景音乐 <output id="bgm-volume-value">${Math.round(settings.bgmVolume*100)}%</output><input id="bgm-volume" aria-label="背景音乐音量" type="range" min="0" max="100" value="${Math.round(settings.bgmVolume*100)}"></label><label>游戏音效 <output id="sfx-volume-value">${Math.round(settings.sfxVolume*100)}%</output><input id="sfx-volume" aria-label="游戏音效音量" type="range" min="0" max="100" value="${Math.round(settings.sfxVolume*100)}"></label><label>环境音 <output id="ambience-volume-value">${Math.round(settings.ambienceVolume*100)}%</output><input id="ambience-volume" aria-label="环境音音量" type="range" min="0" max="100" value="${Math.round(settings.ambienceVolume*100)}"></label><label><input id="mute" type="checkbox" ${settings.muted?'checked':''}> 静音（视觉提示保留）</label><label><input id="reduce" type="checkbox" ${settings.reduce?'checked':''}> 减少动态效果</label><div class="preview-options"><h3>先听，再调整</h3><select id="audition-choice" aria-label="选择试听内容"><option value="wind">风息共鸣</option><option value="ambience">森林环境音</option><option value="menu">首页配乐</option><option value="chapter-01">试声配乐</option><option value="chapter-02">静行配乐</option><option value="chapter-03">余响配乐</option><option value="chapter-04">潮汐回廊 · 潮光</option><option value="chapter-05">风脊峡谷 · 羽息</option><option value="chapter-06">镜晶温室 · 晶露</option><option value="chapter-07">雾钟遗城 · 雾钟</option><option value="chapter-08">根海之心 · 归根</option><option value="ending">结局配乐</option></select><button data-listen="selected">试听 5 秒</button><button data-stop-preview>停止</button><p id="dialog-audition-status" role="status"></p></div><p>首次操作后播放音乐。耳机有助于感知回声；音调和警戒状态也以文字呈现。</p><button class="primary" data-action="close">保存并返回 ↗</button>`)}
function archiveModal(){const fragments=['第一声：石壁并不沉默，声波会带着路的形状回来。','静行：它们倾听的不是你，而是你刚刚留下的声音。','余响：当不同的声音相遇，黑暗也会记得光。'];const found=fragments.map((t,i)=>`<li>${progress.fragments.includes('echo-'+i)?t:'尚未发现 · 在第 '+(i+1)+' 章寻找金色碎片'}</li>`).join('');const plants=progress.plants.length?`已记录 ${progress.plants.length} 种章节 / 音调组合。C、E、G 植物回应相同音调；带 ↶ 标记的植物只回应反射声。`:'尚未记录：唤醒共鸣植物后解锁。';const guardian=progress.guardian?'耳叶听守：巡逻、调查最后声源、搜索，随后返回；延时诱饵可以改变它的目标。':'尚未记录：在静行或余响中与听守相遇。';const chapters=levels.map((l,i)=>{const r=chapterRecord(i);return `<li>${l.name}：${r&&Number.isFinite(r.pulses)?`最少 ${r.pulses} 次发声${Number.isFinite(r.explored)?` · 上次探索 ${r.explored}%`:''}${r.noDecoy?' · 无诱饵通关':''}`:'尚无通关记录'}</li>`}).join('');openModal('archive',`<span class="eyebrow">THE LISTENING ARCHIVE</span><h2>探索档案</h2><p>声音碎片 ${progress.fragments.length} / 3 · 收集三枚后完成第三章，可看到另一段结局文字。</p><h3>声音碎片</h3><ul>${found}</ul><h3>植物图鉴</h3><p>${plants}</p><h3>听守图鉴</h3><p>${guardian}</p><h3>探索与挑战</h3><ul>${chapters}</ul><button class="primary" data-action="close">返回 ↗</button>`)}
function finish(lost){if(trialHero)return trialPanel(lost?'lost':'retry');audio.active=false;releaseControls();if(!lost&&!practicing){const prev=chapterRecord(game.stage);if(game.stage<3&&(!prev||game.pulses<prev.pulses))records[game.stage]={pulses:game.pulses,moves:game.moves};const floor=game.map.reduce((n,row)=>n+[...row].filter(t=>t!=='#').length,0);const explored=[...game.seen].filter(k=>{const [x,y]=k.split(',').map(Number);return Echo.tile(game.map,x,y)!=='#'}).length;const target=game.stage<3?progress.chapters:extraProgress.chapters,old=target[game.stage]||{};target[game.stage]={...old,pulses:Math.min(Number.isFinite(old.pulses)?old.pulses:Infinity,game.pulses),moves:game.moves,seconds:Math.floor(game.time),explored:Math.round(explored/floor*100),noDecoy:!!old.noDecoy||!game.usedDecoy};settings.lastStage=followingStage(game.stage);save()}
const retry=lost&&game.canRetry();
openModal(lost?'lost':'clear',`<span class="eyebrow">${lost?'THE WOODS HEARD YOU':'A VOICE ANSWERED'}</span><h2>${lost?(retry?'回声还在。':'听守发现了你。'):practicing?'练习完成。':'这一段回声，有了归处。'}</h2><p>${lost?(retry?'可以回到上次共鸣的位置，保留已唤醒的植物。每局一次，恢复后有 3 秒保护。':'发声后离开原地，或先留下诱饵引开听守。'):practicing?'你找到了出口。本次练习不计进度。':'所有共鸣器已苏醒，你找到了出口。'}</p><div class="result-number">${game.pulses} <small>次发声</small></div><p>${game.moves} 步 · ${Math.floor(game.time)} 秒</p> ${retry?'<button class="primary" data-action="checkpoint">从上次共鸣继续 ↗</button>':''}<button class="${retry?'':'primary'}" data-action="${lost||practicing?'restart':game.stage===2||game.stage===7?'ending':'next'}">${lost?'重试本章':practicing?'再练一次':game.stage===2?'前往潮汐回廊':game.stage===7?'走向光明':'进入下一章'} ↗</button><button data-action="chapters">章节选择</button><button data-action="home">首页</button>`);
// The result sting is played after opening the dialog so it is not stopped by it.
audio.event({type:lost?'lost':'clear'});}
function sync(){
 if(!game)return;
 const r=game.relays.filter(r=>r.active).length;
 putText('chapter-label',trialHero?'技能试炼 / '+EchoCharacters.get(trialHero).name:(practicing?'练习 0':'CHAPTER 0')+(game.stage+1)+' / '+levels[game.stage].name);
 syncGoal();
 $('relay-count').textContent=trialHero?'目标 '+(game.trial.goal?1:0)+' / 1':`共鸣 ${r} / ${game.relays.length}`;$('pulse-count').textContent=`发声 ${String(game.pulses).padStart(2,'0')}`;const nearby=game.guards.some(g=>Math.abs(g.x-game.player.x)+Math.abs(g.y-game.player.y)===1),alert=nearby||game.guards.some(g=>g.state!=='patrol');$('guard-status').textContent=game.protectedUntil>game.time?'◇ 保护 '+Math.ceil(game.protectedUntil-game.time)+' 秒':game.guards.length?(nearby?'△ 听守在身旁':alert?'△ 听守正在寻声':'◇ 听守巡逻中'):'◇ 此处寂静';$('guard-status').style.color=game.protectedUntil>game.time?'#92f5de':alert?'#e2a69c':'#b6d879';if(!nearby&&!(game.protectedUntil>game.time)&&game.guards.some(h=>h.heldUntil>game.time)){
  putText('guard-status','◇ 听守停留 '+Math.ceil(Math.max(...game.guards.map(h=>h.heldUntil||0))-game.time)+' 秒');$('guard-status').style.color='#ddc6fb';
 }
 document.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('selected',+b.dataset.mode===game.mode);b.setAttribute('aria-pressed',String(+b.dataset.mode===game.mode));b.disabled=game.stage===0&&+b.dataset.mode===1});$('pitch').textContent=game.stage===4?'无需调音':`音调 ${['C','E','G'][game.pitch]} · Q`;$('pitch').disabled=game.mode!==2||game.stage===4;$('decoy').disabled=game.stage===0||game.decoyCooldown>0;$('decoy').textContent=game.stage===0?'诱饵 · 第二章开启':game.decoyCooldown>0?`诱饵冷却 ${Math.ceil(game.decoyCooldown)}s`:'留下诱饵 · F';$('cast').disabled=game.cooldown>0;syncTuning();window.EchoCharacterUI?.syncSkill();}
function events(){if(!game)return;const es=game.events.splice(0);for(const e of es){if(e.incidental)continue;if(trialHero)trialEvent(e);if(e.type==='lost'||e.type==='clear'){finish(e.type==='lost');break}if(e.type==='fragment'&&!practicing){EchoArchive.add(progress.fragments,e.id);save()}if(e.type==='activate'){if(tuningTarget===e.pitch){tuningTarget=null;$('tune-target').hidden=true;$('tuning-feedback').textContent='这株植物已苏醒。继续寻找下一株。'}if(!practicing){EchoArchive.add(game.stage<3?progress.plants:extraProgress.plants,game.stage+'-'+e.pitch);save()}}if(e.type==='alert'&&game.stage<3&&!practicing){progress.guardian=true;save()}if(['pulse','decoy','alert','activate'].includes(e.type))bgm.duck(e.type==='pulse'&&e.mode===2?.38:.55,e.type==='pulse'&&e.mode===2?1200:850);if(e.type==='pulse')previewToken++;audio.event({...e,listener:game.player});if(e.type==='step'||e.type==='mismatch'||e.type==='need_echo'||e.type==='activate'||e.type==='order_wait'||e.type==='tide_wait'||e.type==='distance_wait')syncGoal();const texts={wall:'石壁挡住了去路。试着让声音寻找拐角。',locked:'出口尚未开启。还需要唤醒其余共鸣器。',pulse:['短促探测音正在沿通道扩散。','低频传得远，小心听守。','共鸣音已发出，等待相同频率的回应。'][e.mode],fragment:'拾起声音碎片。可在「探索档案」中阅读。',plant:'诱饵将在 2.5 秒后响起，先离开这里。',alert:e.decoy?'听守被诱饵干扰，正向诱饵移动。':'听守听见了声源。离开发声的位置！',mismatch:'这株植物不接受低频。点探测或共鸣，再发声。'};
 if(e.type==='pulse'){
  if(e.quiet)texts.pulse='静响生效了，这一声不会惊动听守。';
  else if(e.boost)texts.pulse='远析生效了，这一声能沿路传 '+e.range+' 格。';
  else if(!game.guards.length&&e.mode===1)texts.pulse='低频传得远，声波正沿通道扩散。';
 }
 if(e.type==='decoy')texts.decoy=game.guards.length?'诱饵已经响起，注意听守的动向。':'诱饵正在探路，不会唤醒植物。';
 if(e.type==='plant'&&!game.guards.length)texts.plant='诱饵将在 2.5 秒后响起，帮你探路。';
 if(e.type==='need_echo')texts.need_echo=e.expected?'音调正确，回声正在返回。':game.guide?.castSpot&&settings.routeHints!==false?'这里的回声够不到。跟随箭头去发声点。':'回声够不到。再靠近 ↶ 植物后发声。';
 if(e.type==='mismatch'&&game.stage>=2)texts.mismatch='这株需要 '+notes[e.pitch]+'。选同一个字母，再按发声。';
 if(e.type==='order_wait')texts.order_wait='先唤醒 '+(notes[Echo.reading(game).ordered?.pitch]||'下一株')+'，之前的进度已保留。';
 if(e.type==='distance_wait')texts.distance_wait=e.distance<3?'刚才只隔 '+e.distance+' 格。退到至少 3 格，用低频发声。':'这一章请用低频，离植物至少 3 格。';
 if(e.type==='skill'&&game.skillFx?.kind!=='decoy'&&game.noticePriority<=2){game.noticeUntil=0;syncGoal()}
 if(e.type==='tide_wait')texts.tide_wait='声音抵达时已经涨潮。下次平潮再发一次。';
 if(e.type==='activate')texts.activate=(e.reflected?'回声抵达，':'')+(game.stage>=2&&game.stage!==4?notes[e.pitch]+' 音':'植物')+'已唤醒。'+(game.relays.every(r=>r.active)?'出口已开启。':'继续找下一株。');
 if(texts[e.type])message(texts[e.type],({activate:5,order_wait:4,need_echo:4,distance_wait:4,tide_wait:4,mismatch:4,alert:3,locked:3,fragment:3,wall:1,pulse:2})[e.type]||2,e.type==='pulse'?.75:e.type==='need_echo'&&e.expected?.65:2.35);}}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.chapter!==undefined){intro(+b.dataset.chapter);return}if(b.dataset.mode!==undefined&&game?.status==='play'){game.mode=+b.dataset.mode;sync();canvas.focus({preventScroll:true});return}if(b.dataset.dir!==undefined){if(e.detail===0&&game?.status==='play')requestMove(+b.dataset.dir);return}switch(b.dataset.action){case'home':show('home');break;case'start':intro(journeyStage());break;case'fast-start':if(screen==='intro')begin();break;case'checkpoint':retryFromEcho();break;case'interlude':intro(3);break;case'chapters':chapters();break;case'about':show('about');break;case'handbook':handbook();break;case'archive':archiveModal();break;case'tutorial':tutorial();break;case'begin':case'restart':begin();break;case'pause':pause();break;case'help':helpModal();break;case'resume':resume();break;case'settings':settingsModal();break;case'close':if(screen==='game'&&game?.status==='paused')resume();else modal.close();break;case'next':intro(Math.min(levels.length-1,game.stage+1));break;case'ending':{
 const midway=game?.stage===2;
 $('interlude-next').hidden=!midway;
 $('ending').querySelector('.eyebrow').textContent=midway?'幕间　/　03 — 04':'THE SILENCE HAS BLOOMED';
 $('ending').querySelector('h2').textContent=midway?'潮声，从远处传来。':'你留下的声音，成为了光。';
 const special=progress.fragments.length===3;const p=$('ending').querySelector('.cinematic-copy p');p.textContent=game?.stage===7?'无数细小的声音汇成根海的回响。你穿过最后的黑暗，带着整座花园的记忆走向光。':special?'三枚声音碎片在光中重逢。你听见花园的记忆，也带走了它的名字。':'黑暗记得你的每一次呼唤。现在，世界回应了你。';show('ending');break}}});
$('audio-toggle').onclick=()=>{settings.muted=!settings.muted;applySettings();if(!settings.muted)unlockSound(true)};function castSound(){
 if(screen!=='game'||game?.status!=='play'||modal.open)return;
 audio.init();
 if(game.pulse()){game.noticeUntil=0;sync()}
 canvas.focus({preventScroll:true})
}
$('cast').onclick=castSound;$('pitch').onclick=()=>selectNote((game?.pitch+1)%3);$('decoy').onclick=()=>{if(game?.plantDecoy())sync();canvas.focus({preventScroll:true})};
modal.addEventListener('input',e=>{if(e.target.id==='route-option'){settings.routeHints=e.target.checked;save();if(screen==='game')sync();return}if(e.target.id==='ambience-volume'){settings.ambienceVolume=e.target.value/100;$('ambience-volume-value').textContent=e.target.value+'%'}if(e.target.id==='bgm-volume'){settings.bgmVolume=e.target.value/100;$('bgm-volume-value').textContent=e.target.value+'%'}if(e.target.id==='sfx-volume'){settings.sfxVolume=e.target.value/100;$('sfx-volume-value').textContent=e.target.value+'%'}if(e.target.id==='volume'){settings.volume=e.target.value/100;$('volume-value').textContent=e.target.value+'%'}if(e.target.id==='mute')settings.muted=e.target.checked;if(e.target.id==='reduce')settings.reduce=e.target.checked;applySettings()});modal.addEventListener('cancel',e=>{e.preventDefault();if(modalKind==='lost'||modalKind==='clear'||modalKind==='trial-result')return;if(screen==='game'&&game?.status==='paused')resume();else modal.close()});
const moveKeys=new Map();
const keys={w:0,arrowup:0,d:1,arrowright:1,s:2,arrowdown:2,a:3,arrowleft:3};
addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(k==='escape'&&screen==='game'&&!modal.open){e.preventDefault();pause();return}if(screen!=='game'||game?.status!=='play'||modal.open)return;if(keys[k]!==undefined){e.preventDefault();if(e.repeat||held?.pointer!==undefined)return;held={dir:keys[k],key:k};moveKeys.set(k,held);requestMove(keys[k]);return}if(k===' '){e.preventDefault();if(!e.repeat)castSound();return}if(e.repeat)return;if(['1','2','3'].includes(k)&&!(game.stage===0&&k==='2'))game.mode=+k-1;if(k==='q')selectNote((game.pitch+1)%3);if(k==='f')game.plantDecoy();if(['c','e','g'].includes(k)){e.preventDefault();selectNote(notes.indexOf(k.toUpperCase()));return}if(k==='m'){e.preventDefault();toggleTrail();return}if(k==='r'){e.preventDefault();game.useSkill()}sync()});
addEventListener('keyup',e=>{const k=e.key.toLowerCase();moveKeys.delete(k);if(held?.key===k)held=[...moveKeys.values()].pop()||null});
function requestMove(dir){if(screen!=='game'||game?.status!=='play'||modal.open)return false;if(game.stepCooldown>0){queuedMove={game,dir,expires:game.time+.22};return false}queuedMove=null;return game.move(dir)}
function releaseControls(keepQueued=false){held=null;moveKeys.clear();if(!keepQueued)queuedMove=null;document.querySelectorAll('[data-dir].pressed').forEach(b=>b.classList.remove('pressed'))}
document.querySelectorAll('[data-dir]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();if(game?.status!=='play'||modal.open||held?.pointer!==undefined)return;try{b.setPointerCapture(e.pointerId)}catch{}held={dir:+b.dataset.dir,pointer:e.pointerId};b.classList.add('pressed');requestMove(held.dir)});b.addEventListener('pointermove',e=>{if(held?.pointer!==e.pointerId)return;const pad=b.closest('.pad'),r=pad.getBoundingClientRect(),next=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-dir]');if(next&&pad.contains(next)&&!next.disabled){const direction=+next.dataset.dir;if(direction!==held.dir){pad.querySelectorAll('.pressed').forEach(x=>x.classList.remove('pressed'));next.classList.add('pressed');held.dir=direction;requestMove(direction)}}else if(e.clientX<r.left-8||e.clientX>r.right+8||e.clientY<r.top-8||e.clientY>r.bottom+8)releaseControls()});for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,e=>{if(held?.pointer===e.pointerId)releaseControls(name==='pointerup')})});

addEventListener('blur',()=>{releaseControls();bgm.suspend('blur');pause()});addEventListener('focus',()=>{bgm.resume('blur');if(audio.ctx&&!settings.muted)audio.init()});document.addEventListener('visibilitychange',()=>{if(document.hidden){releaseControls();bgm.suspend('hidden');pause();audio.stop()}else{bgm.resume('hidden');if(audio.ctx&&!settings.muted)audio.init()}});
function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);if(!r.width)return;canvas.width=Math.round(r.width*d);canvas.height=Math.round(r.height*d)}new ResizeObserver(resize).observe(canvas);
function sprite(name,x,y,size,angle=0,alpha=1){const img=assets[name];if(!img?.complete||!img.naturalWidth)return false;ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(img,-size/2,-size/2,size,size);ctx.restore();return true}
function draw(){Scene.render()}
let syncClock=0;function frame(now){const dt=last?Math.min((now-last)/1000,.1):0;last=now;if(screen==='game'&&game){if(game.status==='play'){if(queuedMove&&(queuedMove.game!==game||queuedMove.expires<game.time))queuedMove=null;if(game.stepCooldown<=0){const direction=queuedMove?.dir??held?.dir;if(direction!==undefined){queuedMove=null;game.move(direction)}}game.update(dt);ambienceTimer-=dt;if(ambienceTimer<=0){audio.ambience(levels[game.stage].room??game.stage);ambienceTimer=3.5}}events();if(trialHero&&game.status==='play')checkTrial();syncClock+=dt;if(syncClock>.12){sync();syncClock=0}draw(now)}requestAnimationFrame(frame)}requestAnimationFrame(frame);
const stories=[['THE WORLD','每一片叶子，都记得声音。','很久以前，光从这座花园退去。根系却仍在黑暗中生长。你是一名误入其中的旅人，唯一能够带走的，是自己的声音。','menu-main'],['WHAT IS ECHO','看不见的路，会回应你。','声音沿通道前行，绕过拐角，在石壁前留下回响。亮起的路线逐渐暗去，记忆留下微光。你需要读懂的，是声音抵达世界的次序。','chapter-01'],['SOUND MECHANISM','一声探路，一声远行，一声唤醒。','探测音小而克制；低频音深入迷宫，也暴露声源；共鸣音以 C、E、G 三种音调唤醒相同频率的植物。声音越远，风险越大。','chapter-03'],['THE GUARDIAN','它没有看见你。它听见了你。','听守是耳状叶片与根系交织的生物。它会巡逻，会追寻声音，也会被延时响起的诱饵引开。发声之后，不要留在原地。','chapter-02'],['THE RESONANCE','与世界，调到同一个频率。','紫色植物是沉睡的共鸣器。前两章用探测或共鸣唤醒它们。第三章起按提示选音，第五章改用远距离低频。全部激活后，金色出口才会开启。','chapter-01'],['EIGHT CHAPTERS','试声。静行。余响。','从发出第一声开始，学会在被倾听时保持安静，最终为错落的根系找到和声。八章各有不同的迷宫与共鸣规则。','chapter-03'],['THE ENDING','声音，也能够创造光明。','寻找全部共鸣器，走向出口。当最后一个音调落下，你曾经发出的声音，将汇成离开黑暗的那束光。','ending']];
$('story').innerHTML=stories.map((s,i)=>`<article class="story-section"><img loading="lazy" src="assets/images/${s[3]}.webp" alt="${s[1]}"><div><span class="eyebrow">0${i+1} / ${s[0]}</span><h3>${s[1]}</h3><p>${s[2]}</p></div></article>`).join('');const observer=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('revealed');observer.unobserve(e.target)}}),{threshold:.15});document.querySelectorAll('.story-section').forEach(el=>observer.observe(el));




const cover=new Image();cover.src=imageURL('world-00_home_echo_world.webp');Promise.race([cover.decode().catch(()=>{}),new Promise(r=>setTimeout(r,5000))]).then(()=>{$('loading').hidden=true});

// Autoplay is unlocked only by a user gesture; rejection remains recoverable.
for(const type of ['pointerdown','keydown'])document.addEventListener(type,e=>{if(e.isTrusted&&!e.target.closest?.('#sound-retry,#audio-toggle')&&!(e.type==='keydown'&&(e.repeat||e.ctrlKey||e.metaKey||e.altKey))&&(!bgm.unlocked||audio.ctx?.state!=='running'))unlockSound()},true);
$('sound-retry').onclick=()=>unlockSound(true);
// Ordinary menu actions stay quiet; pitch buttons retain intentional instrument previews.
modal.addEventListener('close',()=>bgm.setOverlay(1));
addEventListener('pagehide',e=>{if(e.persisted)bgm.suspend('pagehide');else bgm.dispose()});
addEventListener('pageshow',e=>{if(e.persisted){bgm.resume('pagehide');if(audio.ctx&&!settings.muted)audio.init()}});


let tuningTarget=null,previewToken=0;
function sampleStatus(){const el=$('sample-state');if(!el)return;el.textContent={idle:'共鸣音尚未加载',loading:`共鸣音加载 ${audio.sampleLoaded||0} / 3`,ready:'风息共鸣 · 吹奏实录',error:'共鸣音加载失败，可重试'}[audio.sampleState];$('sample-retry').hidden=audio.sampleState!=='error'}
audio.onSamples=sampleStatus;
$('sample-retry').onclick=()=>{audio.init().then(()=>audio.loadSamples(true))};
function syncTuning(){if(!game)return;$('tuning-guide').hidden=game.stage===4||(game.stage<2&&game.mode!==2&&tuningTarget===null);document.body.classList.toggle('tuning-active',!$('tuning-guide').hidden);document.querySelectorAll('[data-note]').forEach(b=>{const selected=game.mode===2&&game.pitch===+b.dataset.note;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));b.disabled=game.status!=='play'});sampleStatus()}
async function selectNote(pitch){if(screen!=='game'||game?.status!=='play'||modal.open)return;if(game.stage===4){message('本章用低频，无需调音。按 2 选择低频。',4);return}const currentGame=game,token=++previewToken;game.mode=2;game.pitch=pitch;game.noticeUntil=0;sync();canvas.focus({preventScroll:true});bgm.duck(.55,700);const ok=await audio.init();if(ok&&await audio.loadSamples()&&token===previewToken&&game===currentGame&&game.status==='play'&&screen==='game')audio.playNote(pitch,.48)}
document.querySelectorAll('[data-note]').forEach(b=>b.onclick=()=>selectNote(+b.dataset.note));$('tune-target').onclick=()=>{if(tuningTarget!==null)selectNote(tuningTarget)};

// The orientation notice is advisory; it never locks or blocks portrait play.
try{if(sessionStorage.getItem('echo-rotate-tip-dismissed')==='1')$('rotate-hint').hidden=true}catch{}
$('dismiss-rotation').onclick=()=>{$('rotate-hint').hidden=true;try{sessionStorage.setItem('echo-rotate-tip-dismissed','1')}catch{}};
/* Touch controls must also work as the second finger while movement is held. */
const directTouchButtons='#cast,#skill,#map-toggle,[data-mode],[data-note],#decoy,#tune-target,#sample-retry,.mobile-help,.pause-control';
const recentDirectTouches=new WeakMap(),activeDirectTouches=new Map();
document.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||screen!=='game'||game?.status!=='play'||modal.open)return;
 const button=e.target.closest(directTouchButtons);if(!button||button.disabled)return;
 recentDirectTouches.set(button,performance.now()+1500);activeDirectTouches.set(e.pointerId,button);
 e.preventDefault();button.click();
},true);
for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{const button=activeDirectTouches.get(e.pointerId);if(button){recentDirectTouches.set(button,performance.now()+1500);activeDirectTouches.delete(e.pointerId)}},true);
document.addEventListener('click',e=>{
 const button=e.target.closest(directTouchButtons);if(!button||!e.isTrusted||e.detail===0)return;
 const fromTouch=e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents||(!e.pointerType&&performance.now()<(recentDirectTouches.get(button)||0));
 if(fromTouch){e.preventDefault();e.stopImmediatePropagation()}
},true);
for(const type of ['blur','pagehide'])addEventListener(type,()=>activeDirectTouches.clear());
document.addEventListener('visibilitychange',()=>{if(document.hidden)activeDirectTouches.clear()});

// The goal line always belongs to the puzzle. Short-lived event notices
// and the skill cooldown have their own places and never change a selection.
const notes=['C','E','G'],arrows=['↑','→','↓','←'];
const steps=[
 '选择探测，按发声键照亮通道。让声波传到紫色植物，植物变绿后走进金色出口。',
 '用探测或共鸣唤醒紫色植物。听守会追到发声位置，发声后记得离开。',
 '靠近植物，选与它相同的字母，再按发声。G ↶ 需要墙面回声。看到「可回声」时发声一次，等回声返回。',
 '平潮和涨潮每 3 秒交替。先选同音，等出现「现在发声」再按。声波到达时必须是平潮。',
 '选低频，不用调音。按通道算，距植物 3 至 15 格时发声。太近时跟着箭头走到青色发声点。',
 'C 直接用同音唤醒。E ↶ 和 G ↶ 需要回声。先选同音，沿箭头走到青色光圈，看到「可回声」后发声一次。',
 '依次唤醒 C → E → G。只看左上角当前目标，先跳过「未轮到」的植物。顺序错了也会保留已点亮的植物。',
 '共四株，其中两株是 C。C 和 G 直接同音发声。E ↶ 和另一株 C ↶ 要等「可回声」再发声。唤醒全部四株后去出口。'
];
function instructions(stage){
 const touch=matchMedia('(pointer: coarse)').matches;
 const move=touch?'按住方向键，滑到其他方向可以换向。':'按住 WASD 或方向键移动。';
 const tuning=stage===4?'低频沿路传播 3 至 15 格可唤醒。普通共鸣音无效。':
   stage<2?'探测或共鸣都能唤醒植物。':'点 C、E、G 选音，自动切换至共鸣。选音只试听，发声才传播。';
 const keys=touch?'点圆形发声键。':stage===4?'按 2 选择低频，空格发声。':'空格发声，1 / 2 / 3 切换模式。C、E、G 直接选音，Q 循环换音。';
 return '<div class="tutorial-grid"><b>移动</b><span>'+move+'</span><b>唤醒</b><span>'+tuning+'</span><b>操作</b><span>'+keys+'</span>'+
 (practicing?'<b>练习</b><span>无听守，不记成绩。随时可重试。</span>':levels[stage].map.some(row=>row.includes('G'))?'<b>诱饵</b><span>点诱饵或按 F，2.5 秒后响起。放好后离开。</span>':'')+
 '<b>出口</b><span>全部唤醒后，走进金色出口。'+(practicing||!levels[stage].map.some(row=>row.includes('G'))?'':'箭头按通道指路，遇到听守请先避让。')+'</span></div>';
}
function skillText(id){
 const c=EchoCharacters.get(id);
 return '<p class="character-tutorial">'+c.name+' · '+c.skill+(matchMedia('(pointer: coarse)').matches?'　点技能键。':'　点技能或按 R。')+c.description+' '+c.limit+' 不用技能也能通关。</p>';
}
function routeSetting(){
 return '<label class="route-option"><input type="checkbox" id="route-option" '+(settings.routeHints!==false?'checked':'')+'> 显示目标距离和下一步方向</label>'
}
function putText(id,value){if($(id).textContent!==value)$(id).textContent=value}
function objectiveFor(info){
 const {target,d,dir,mode,rule,ordered,done,reason,range}=info;
 const next=settings.routeHints!==false?arrows[dir]||'':'';
 if(next&&info.blocked&&(done||['close','far','echo'].includes(reason)))return '听守挡路 · 先退开或绕行';
 if(done)return '金色出口已开'+(settings.routeHints!==false&&d?' · '+next+' '+d+' 格':'');
 if(!target&&game.stage<2&&game.pulses===0)return '按发声键，照亮通道';
 if(!target)return ordered?'下一株 '+notes[ordered.pitch]+' · 发声探路':rule==='distance'?'低频探路 · 离植物至少 3 格':'发声探路 · 寻找紫色植物';
 const tag=rule==='distance'?'低频':game.stage<2?'植物':notes[target.pitch]+(target.requiresEcho?' ↶':'');
 const loc=tag+(settings.routeHints!==false?' · '+d+' 格':'');
 const to=next?' '+next:'';
 if(info.castSpot&&next)return tag+' · 发声点 '+info.steps+' 步 '+next;
 const tune=info.note===null?'切换'+modes[mode].name:'选 '+notes[info.note]+' 音';
 switch(reason){
  case 'wave':return tag+(target.requiresEcho?' · 等回声返回':' · 声波传送中');
  case 'close':return loc+' · '+(game.mode===1?'再走 '+info.steps+' 步':'退开后选低频')+to;
  case 'far':return loc+' · 靠近至 '+range+' 格'+to;
  case 'echo':return loc+' · 回声不够，再靠近'+to;
  case 'tide':return loc+' · '+(game.mode!==2||game.pitch!==info.note?tune+'，等平潮':'等下一次平潮');
  case 'mode':case 'note':return loc+' · '+tune+'，再发声';
  case 'cooldown':return loc+' · 发声恢复中';
  default:return loc+(target.requiresEcho?' · 可回声，发声一次':' · 现在发声');
 }
}
function syncGoal(){
 const guideOn=!trialHero&&settings.routeHints!==false&&(game.stage>=2||game.pulses>0||game.skillUntil>game.time&&!!game.skillFx?.target);
 const info=Echo.reading(game,guideOn);
 game.guide=info;
 paintTrail();
 const {rule,target,ordered,done,note}=info;
 const text=trialHero?trialGoal():objectiveFor(info);
 putText('objective',text);
 $('objective').classList.toggle('danger',text.startsWith('听守挡路'));
 $('objective').dataset.ready=String(!trialHero&&info.ready);
 const left=game.time%6;
 const ruleText=rule==='tide'?(left<3?'平潮 ':'涨潮 ')+(Math.ceil((left<3?3-left:6-left)*10)/10).toFixed(1)+'s':
   rule==='distance'?'低频 ≥ 3 格':rule==='order'?'C → E → G':rule==='reflection'||rule==='finale'?'↶ 需回声':'';
 putText('world-rule',ruleText);
 $('world-rule').hidden=!ruleText||done;
 const wanted=note!=null&&target&&!done?note:ordered?.pitch;
 tuningTarget=wanted??null;
 const match=!info.inFlight&&tuningTarget!==null&&(game.mode!==2||game.pitch!==tuningTarget);
 $('tune-target').hidden=!match;
 if(match)putText('tune-target','选 '+notes[tuningTarget]+' 音');
 document.querySelectorAll('[data-note]').forEach(b=>b.classList.toggle('needed',match&&+b.dataset.note===tuningTarget));
 document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('needed',!info.inFlight&&!done&&!!target&&info.mode!==game.mode&&info.mode===+b.dataset.mode));
 $('cast').classList.toggle('can-wake',!trialHero&&info.ready);
 const sound=game.mode===2?notes[game.pitch]+' 共鸣':modes[game.mode].name;
 const castLabel=game.cooldown>0?'稍等':game.stage>=2?(game.mode===2?notes[game.pitch]+' 发声':sound+'发声'):'发出声音';
 const label=$('cast').querySelector('span');
 if(label.textContent!==castLabel)label.textContent=castLabel;
 $('cast').setAttribute('aria-label','发出声音，'+sound+'，快捷键空格');
 const inPosition=info.atSpot;
 const herePrompt=info.reason==='cooldown'?'发声恢复中，请稍等。':
   rule==='distance'?(game.mode===1?'距离合适，按低频发声。':'距离合适，切到低频再发声。'):
   match?'位置合适，选 '+notes[tuningTarget]+' 音再发声。':'站在这里发声一次，等回声返回。';
 const help=text.startsWith('听守挡路')?'注意听守，暂时别向前走。':
   inPosition?herePrompt:
   info.inFlight?(target.requiresEcho?'回声正在返回，无需连按。':'声波正在传向植物。'):
   info.castSpot&&settings.routeHints!==false&&target?.requiresEcho?(match?'先选 '+notes[tuningTarget]+' 音，':'')+(info.steps>3?'沿箭头寻找青色发声点。':'走到青色光圈，再发声。'):
   info.reason==='far'?(match?'这株需要 '+notes[tuningTarget]+'。':'')+(settings.routeHints===false?'靠近目标后再发声。':'再靠近 '+(info.d-info.range)+' 格，进入发声范围。'):
   info.reason==='echo'?'回声还传不到。沿通道靠近植物。':
   info.reason==='tide'?(match?'这株需要 '+notes[tuningTarget]+'。':'')+'先等平潮，看到「现在发声」再按。':
   info.reason==='cooldown'?'发声恢复中，稍等一下。':
   match?'这株需要 '+notes[tuningTarget]+'。选音后按发声。':
   info.done?'已全部唤醒。前往出口。':game.stage===4?'这一章用低频，不需要调音。':
   game.mode===2?'已选 '+notes[game.pitch]+' 音 · 按发声或空格':'点字母切换至共鸣';
 putText('tuning-feedback',trialHero?text:help);
 if(trialHero)return;
 if(game.noticeUntil<=game.time||!game.noticeUntil){
   const hint=text.startsWith('听守挡路')?'先避让，或留下诱饵再离开。':
     game.character==='codex-07'&&game.skillUntil>game.time&&game.guards.length&&!info.inFlight&&info.ready?'静响生效中，现在发声不会引来听守。':
     inPosition?herePrompt:
     info.castSpot&&settings.routeHints!==false&&info.reason==='close'?'走到青色光圈，选低频再发声。':
     info.reason==='far'&&settings.routeHints===false?'沿通道靠近目标，再按发声。':
     game.stage>=2&&['far','echo','tide'].includes(info.reason)?help:
     done?'所有植物已苏醒，前往金色出口。':info.inFlight?'等这一声传到目标，无需连按。':
     rule==='distance'?'沿通道计算距离。只用低频，贴着植物无法唤醒。':
     rule==='tide'?'声波抵达时要在平潮。看顶部提示，把握发声时机。':
     ordered?'按顺序唤醒。当前目标是 '+notes[ordered.pitch]+'，先别管其他音。':
     target?.requiresEcho?'↶ 等回声。靠近后选同音，发声一次即可。':
     game.stage>=2?'点对应字母，再按发声或空格。':game.pulses?'探测音能传 7 格。让声波碰到紫色植物。':'发声照亮道路，唤醒紫色植物。';
   putText('message',hint);
 }
}

// The handbook and the in-level help share chapter rules and the selected hero.
function handbook(){
 const labels=['探测','避开听守','同音与回声','平潮时机','低频距离','墙面反射','唤醒顺序','两株 C'];
 const chapters=levels.map((l,i)=>'<details data-guide-stage="'+i+'"><summary><em>0'+(i+1)+'</em><b>'+l.name+'</b><span>'+labels[i]+'</span></summary><p>'+steps[i]+'</p></details>').join('');
 const touch=matchMedia('(pointer: coarse)').matches;
 const hero=EchoCharacters.get(selectedCharacter);
 const controls=[
   ['移动','WASD / 方向键','按住方向键，滑动换向'],
   ['发声','空格','点右侧圆形发声键'],
   ['探测 / 低频 / 共鸣','1 / 2 / 3','点模式按钮'],
   ['选音','C / E / G　或 Q 轮换','点下方 C / E / G'],
   ['角色技能','R','点技能键'],
   ['留下诱饵','F','点「留下诱饵」'],
   ['探索地图','M','点地图图标'],['暂停','Esc','点「暂停」']
 ];
 const keys=controls.map(([label,key,tap])=>'<div><dt>'+label+'</dt><dd>'+(touch?tap:'<kbd>'+key+'</kbd>')+'</dd></div>').join('');
 const symbol=(paths)=>'<svg class="field-icon" aria-hidden="true" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'+paths+'</svg>';
 const pulse=symbol('<path d="M4 24h11l3-6 4 14 4-19 4 14 3-3h11M10 17a16 16 0 0 1 28 0M10 31a16 16 0 0 0 28 0M17 15a12 12 0 0 1 14-1M16 33a12 12 0 0 0 16 0"/><circle cx="24" cy="4" r="1"/><circle cx="24" cy="44" r="1"/>');
 const gate=symbol('<path d="M5 40h38M11 36V21C11 13 17 9 24 5c7 4 13 8 13 16v15M16 36V21c0-5 3-8 8-11 5 3 8 6 8 11v15M8 36h32M15 44h18"/><path fill="currentColor" d="m24 18 1.5 5 4 1.5-4 1.5-1.5 5-1.5-5-4-1.5 4-1.5z"/>');
 const plant='<img class="field-icon" src="'+imageURL('resonator-off.svg')+'" alt="">';
 const flow=[
   [pulse,'发声探路','按「发声」照亮前方。声波能沿通道拐弯。'],
   [plant,'唤醒植物','前两章用探测音唤醒紫色植物。之后看左上角提示。'],
   [gate,'找到出口','全部植物变绿后，走进金色出口。']
 ].map(([icon,title,copy])=>'<li>'+icon+'<div><h3>'+title+'</h3><p>'+copy+'</p></div></li>').join('');
 openModal('handbook',`<article id="handbook">
   <header><h2>玩法说明</h2><span aria-hidden="true">ECHO　/　FIELD GUIDE</span><button type="button" class="guide-jump" aria-controls="guide-pages">章节解法 ↓</button><button type="button" data-action="close" autofocus aria-label="关闭玩法说明">关闭 <i aria-hidden="true">×</i></button></header>
   <div id="guide-pages" class="guide-scroll" tabindex="0" role="region" aria-label="操作和章节解法">
     <ol class="guide-flow">${flow}</ol>
     <div class="guide-columns">
       <section>
         <h3>${touch?'手机操作':'键盘操作'}<small>${touch?'横屏时可双指操作':'也可以点击屏幕按钮'}</small></h3>
         <dl>${keys}</dl>
         <div class="guide-notes">
           <p><strong>共鸣</strong>　点字母只选音、试听。选好后再按发声。遇到 <b>↶</b>，靠近到显示「可回声」，发一次就好。</p>
           <p><strong>地图</strong>　白圈是你，紫点是植物，红点是听守，金色方块是出口。青色光圈表示适合发声的位置。地图只显示已知区域。</p>
           <p><strong>听守</strong>　会追向发声处。可以留下诱饵，趁它响起前离开。每局唤醒植物后，有一次从上次共鸣处继续的机会。</p>
           <p><strong>${hero.name} · ${hero.skill}</strong>　${hero.description}选角页可进「技能试炼」。冷却时仍能移动和发声。</p>
         </div>
       </section>
       <section class="guide-chapters" tabindex="-1">
         <h3>章节解法<small>点章节名展开</small></h3>
         ${chapters}
         <p class="guide-tip">想专心练共鸣？在「章节选择」点「练习本章」。第三至八章可练习，无听守，不计进度。</p>
       </section>
     </div>
   </div>
 </article>`);
 const panel=$('guide-pages'),chaptersPane=panel.querySelector('.guide-chapters'),jump=modal.querySelector('.guide-jump');
 const chapterTop=()=>chaptersPane.getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop;
 const atChapters=()=>panel.scrollTop>0&&(panel.scrollTop>=chapterTop()-10||panel.scrollTop+panel.clientHeight>=panel.scrollHeight-2);
 panel.onscroll=()=>putTextForJump();
 function putTextForJump(){
   const label=atChapters()?'回到顶部 ↑':'章节解法 ↓';
   if(jump.textContent!==label)jump.textContent=label;
 }
 jump.onclick=()=>{
   const back=atChapters();
   panel.scrollTop=back?0:chapterTop()-5;
   (back?panel:chaptersPane).focus({preventScroll:true});
   putTextForJump();
 };
 for(const row of chaptersPane.querySelectorAll('details'))row.ontoggle=()=>{
   if(!row.open||!panel.isConnected)return;
   const edge=row.getBoundingClientRect().bottom-panel.getBoundingClientRect().bottom;
   if(edge>0)panel.scrollTop+=edge+8;
 };
}

const briefRules=[
 '探测音能照亮通道，也能唤醒紫色植物。',
 '听守会追向声源。发声后离开原地。',
 '选择同音，再按发声。G ↶ 需要回声。',
 '平潮持续 3 秒。看到「现在发声」再按。',
 '使用低频，离植物至少 3 格。无需调音。',
 'E ↶ 和 G ↶ 需要回声。靠近后发声一次。',
 '先 C，再 E，最后 G。顺序错了也能继续。',
 '四株植物里有两株 C，留意其中的 ↶。'
];
function followingStage(stage){
 if(stage+1<levels.length&&chapterAvailable(stage+1)&&!chapterRecord(stage+1))return stage+1;
 const next=levels.findIndex((l,i)=>chapterAvailable(i)&&!chapterRecord(i));
 return next<0?stage:next;
}
function journeyStage(){
 const lastStage=settings.lastStage;
 if(chapterAvailable(lastStage))return lastStage;
 const latest=levels.reduce((n,l,i)=>chapterRecord(i)?i:n,-1);
 return latest>=0?followingStage(latest):0;
}
function refreshHome(){
 const n=journeyStage(),count=levels.filter((l,i)=>chapterRecord(i)).length;
 putText('voyage-label',chapterRecord(n)?'重游章节':count||n>0?'继续旅程':'开始游戏');
 putText('voyage-level','0'+(n+1)+'　'+levels[n].name);
 putText('complete-count','0'+count+' / 08');
 $('journey-track').innerHTML=levels.map((l,i)=>'<i class="'+(chapterRecord(i)?'cleared':i===n?'next':'')+'"></i>').join('');
 $('hs-deploy').title='以此英雄进入第 '+(n+1)+' 章 · '+levels[n].name;
 $('hs-deploy').firstChild.nodeValue=n===0?'以此英雄出战 ':'出战 · '+levels[n].name+' ';
}
refreshHome();
document.querySelector('.fireflies').innerHTML=Array.from({length:30},(_,i)=>
 '<i style="left:'+(30+(i*47%69))+'%;top:'+(12+(i*37%83))+'%;--glow:'+(5+i%7)+'s;animation-delay:-'+(i*1.59)+'s"></i>').join('');

function retryFromEcho(){
 if(screen!=='game'||!game?.retry())return;
 releaseControls();modal.close();bgm.setOverlay(1);bgm.resume('game');
 audio.active=true;audio.init();ambienceTimer=0;
 Scene.camera=null;Scene.cameraTime=null;Scene.playerMotion=null;
 game.noticeUntil=0;game.noticePriority=0;
 message('已回到上次共鸣处。3 秒保护期间可安全离开。',5,3);
 sync();canvas.focus({preventScroll:true});
}

// The map uses only observed walkable tiles. Remembered paths never reveal hidden patrols.
const pocket=matchMedia('(max-height:600px), (max-width:800px)');
let trailOpen=false,trailKey='';
function resetTrail(){
 setTrail(settings[pocket.matches?'mobileMap':'desktopMap']??!pocket.matches);
}
function setTrail(open){
 trailOpen=open;
 trailKey='';
 $('trail').hidden=!trailOpen;
 $('map-toggle').setAttribute('aria-expanded',String(trailOpen));
 $('map-toggle').setAttribute('aria-label',trailOpen?'收起探索地图':'展开探索地图');
}
function toggleTrail(){
 if(screen!=='game'||game?.status!=='play'||modal.open)return;
 settings[pocket.matches?'mobileMap':'desktopMap']=!trailOpen;
 resetTrail();paintTrail();save();canvas.focus({preventScroll:true});
}
$('map-toggle').onclick=toggleTrail;
pocket.addEventListener?.('change',()=>{if(screen==='game'){resetTrail();paintTrail()}});
function castMarker(g){
 const spot=g.guide?.castSpot;
 if(!spot||g.trial||g.guide.inFlight||g.guide.blocked)return null;
 const marked=g.skillUntil>g.time&&g.skillFx?.castSpot;
 if(!marked&&settings.routeHints===false)return null;
 if(!g.seen.has(key(spot.x,spot.y))&&!Echo.flood(g.map,g.player.x,g.player.y,2).has(key(spot.x,spot.y)))return null;
 if(g.guards.some(h=>h.x===spot.x&&h.y===spot.y&&(g.flash.get(key(h.x,h.y))>g.time||Math.abs(h.x-g.player.x)+Math.abs(h.y-g.player.y)<=2)))return null;
 return spot;
}
function paintTrail(){
 if(!game)return;
 const g=game,p=g.player;
 const fx=g.skillUntil>g.time&&['route','plant','recall'].includes(g.skillFx?.kind)?g.skillFx:null;
 // A brief view of distant targets on small screens. Manual map preferences always win.
 if(pocket.matches&&settings.mobileMap==null&&trailOpen!==!!fx)setTrail(!!fx);
 if(!trailOpen)return;
 const here=Echo.flood(g.map,p.x,p.y,2);
 const known=(pt)=>here.has(key(pt.x,pt.y))||g.seen.has(key(pt.x,pt.y));
 const visible=g.guards.filter(h=>here.has(key(h.x,h.y))||(g.flash.get(key(h.x,h.y))||0)>g.time);
 const spot=castMarker(g);
 const stamp=[fx?.at,fx?.target?.x,fx?.target?.y,spot?.x,spot?.y,p.x,p.y,g.seen.size,g.relays.map(r=>Number(r.active)).join(''),...visible.map(h=>key(h.x,h.y))].join('/');
 if(stamp===trailKey)return;
 trailKey=stamp;
 const s=Math.min(154/g.width,94/g.height);
 const X=x=>+(80+(x-(g.width-1)/2)*s).toFixed(2),Y=y=>+(50+(y-(g.height-1)/2)*s).toFixed(2);
 const point=(pt,r,fill,stroke='#111e19')=>'<circle cx="'+X(pt.x)+'" cy="'+Y(pt.y)+'" r="'+r+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="1.3"/>';
 let path='';
 for(const k of new Set([...g.seen,...here.keys()])){
   const [x,y]=k.split(',').map(Number);
   if(tile(g.map,x,y)==='#')continue;
   path+='M'+(X(x)-s/2)+' '+Y(y)+'h'+s;
 }
 let svg='<path stroke="#607f75" fill="none" stroke-width="'+(s+.2)+'" d="'+path+'"/>';
 if(fx){
   const tint=EchoCharacters.get(g.character).color;
   const marks=fx.tiles.map(k=>{const [x,y]=k.split(',').map(Number);return X(x)+','+Y(y)});
   if(fx.kind==='route')svg+='<polyline points="'+marks.join(' ')+'" stroke="'+tint+'" stroke-width="'+Math.max(2,s*.44)+'" fill="none" stroke-linejoin="round"/>';
   else svg+='<path d="'+marks.map(xy=>'M'+xy+'h.01').join('')+'" stroke="'+tint+'" stroke-linecap="round" stroke-width="3"/>';
   if(fx.target)svg+=point(fx.target,6.7,'none','#ffedb3');
 }
 for(const r of g.relays)if(known(r))svg+=point(r,3.8,r.active?'#aceda2':'#e3afff');
 if(known(g.exit))svg+='<rect width="7" height="7" fill="#ffd67e" x="'+(X(g.exit.x)-3.5)+'" y="'+(Y(g.exit.y)-3.5)+'"/>';
 if(spot)svg+=point(spot,4.5,'#173835','#6fffe2')+point(spot,1.65,'#8cffe9','none');
 for(const h of visible)svg+=point(h,4,'#ff876c');
 svg+=point(p,6.2,'#142925','#fff8ca')+point(p,3.2,'#fffde1','none');
 $('trail-map').innerHTML=svg;
}

// Short, unscored encounters use the chapter-two simulation and real input handlers.
// The selected hero and the journey are only changed by an explicit deployment.
function startTrial(id){
 trialHero=EchoCharacters.get(id).id;
 selectedStage=1;practicing=true;
 $('intro-art').src=levelImage(1);
 begin();
}
function setupTrial(g){
 const n=Number(g.character.slice(-2));
 g.trial={n,goal:null,stage:0};
 $('game').dataset.trial=String(n);
 g.facing=1;
 if(n===5)g.mode=2;
 g.fragments=[];
 if([2,7,9].includes(n)){
  const h=g.guards[0],spot={x:n===9?3:4,y:1};
  // The bell trial has a short, safe patrol. Other guards wait for a sound.
  Object.assign(h,spot,{home:{...spot},wait:n===2?.55:Infinity});
  if(n===2)h.patrolPath=[{x:3,y:1},{x:4,y:1}];
  g.guards=[h];
  for(const k of Echo.flood(g.map,1,1,3).keys()){g.seen.add(k);g.flash.set(k,Infinity)}
 }else g.guards=[];
}
function trialEvent(e){
 const g=game,t=g.trial,fx=g.skillFx;
 if(t.goal)return;
 if(e.type==='skill'){
  if(t.n===6&&fx.kind==='repair')t.goal='快修清除了剩余冷却。现在可以再次发声或留下诱饵。';
  if(t.n===8&&fx.kind==='recall'&&t.sounded)t.goal='余忆重新点亮了 '+fx.tiles.length+' 格旧路。经过已探索的岔路时，可以用它确认来路。';
  if(t.n===9)t.lure=fx.rootId;
  if(t.n===8&&!t.sounded){g.skillReadyAt=g.skillUntil=g.time;return}
  t.stage=1;
 }
 if(e.type==='step'&&t.n===1&&t.stage&&g.time<g.skillUntil)t.goal='灯光跟着你向前延伸。用路迹可以无声探索前方 6 格。';
 if(e.type==='pulse'){
  t.sounded=true;
  if(t.stage&&(t.n===3||t.n===4)&&g.time<g.skillUntil)t.root=e.rootId;
  if(t.n===5&&e.boost){t.root=e.rootId;t.range=e.range}
  if(t.n===6&&t.stage&&fx.kind==='used'&&fx.action==='pulse')t.goal='这一声没有进入冷却，可以马上再发一声。先放诱饵也能免去一次等待。';
  if(t.n===7&&e.quiet){
   const w=g.waves.find(w=>w.rootId===e.rootId&&!w.reflection),h=g.guards[0],d=w?.dist.get(key(h.x,h.y));
   if(d!=null&&d<=(w.type===0?5:w.range))t.quietAt=g.time;
  }
 }
 if(e.type==='activate'&&t.root&&e.rootId===t.root){
  if(t.n===3)t.goal='声波沿标记的路线拐弯，唤醒了植物。全部唤醒后，析声会指向出口。';
  if(t.n===4)t.goal='你找到了光环中央的植物，并用声波唤醒了它。绿语也可以照出出口附近的道路。';
  if(t.n===5)t.goal='这一声传到了植物。远析把传播范围从 '+(t.range-4)+' 格延长到 '+t.range+' 格，下一声恢复原来的距离。';
 }
 if(t.n===9&&e.type==='alert'&&e.decoy&&e.rootId===t.lure)t.goal='听守锁定了界标的位置。趁它调查声源时，从别的方向离开。';
}
function checkTrial(){
 const g=game,t=g.trial,fx=g.skillFx;
 if(!t.goal){
  if(t.n===2&&fx?.kind==='held')t.goal='安铃打断了巡逻。遇到听守时，利用这 3 秒绕开它，碰到它仍会被发现。';
  if([3,4,5].includes(t.n)&&g.relays.some(r=>r.active)&&!t.root)return trialPanel('retry');
  if(t.n===7&&g.guards[0].state!=='patrol')return trialPanel('heard');
  if(t.n===7&&t.quietAt!=null&&g.time>=t.quietAt+.55&&g.guards[0].state==='patrol'){
   t.goal='声波经过了听守，它依然在巡逻。静响能掩护新发出的声音，已经开始的追踪仍会继续。';
  }
  if(t.n===6&&fx?.kind==='used'&&fx.action==='plant')t.goal='这次诱饵免去了冷却，可以立刻再放一个。';
 }
 if(t.goal){
  if(t.finishAt==null){t.finishAt=g.time+(t.n===2?1.7:.95);sync()}
  if(g.time>=t.finishAt)trialPanel('won');
  return;
 }
 // No long cooldown after a missed exercise. Ordinary chapters keep full cooldowns.
 if(t.stage&&g.time>=Math.max(g.skillUntil,g.skillAt+1.6)&&!g.waves.length){
  if([3,4,5].includes(t.n)&&g.relays.some(r=>r.active))return trialPanel('retry');
  t.stage=0;t.root=null;t.quietAt=null;g.skillReadyAt=g.time;
  sync();
 }
}
function trialGoal(){
 const g=game,t=g.trial,c=EchoCharacters.get(g.character);
 let next='skill',text='用「'+c.skill+'」',hint=c.description;
 if(t.goal){next='';text='成功 · '+c.skill;hint='试炼完成 · '+c.name+'的「'+c.skill+'」生效了。'}
 else if(t.n===8&&!t.sounded){next='cast';text='先发声，记住道路';hint='发声探路，再用余忆让走廊重新亮起。'}
 else if(t.n===8)text='用「余忆」重亮旧路';
 else if(t.n===2){text='用「安铃」定住听守';hint='看前方巡逻的听守。点安铃，让它停下 3 秒。'}
 else if(t.n===9)text='用「界标」引开听守';
 else if(t.n===5){text='用「远析」延长声波';hint='转弯后第 6 格有植物。普通共鸣只能传 5 格。'}
 else if(t.n===7)text='用「静响」掩护发声';
 else if(t.n===6)text='用「快修」储存一次';
 else if(t.n===3)text='用「析声」找路';
 else if(t.n===4)text='用「绿语」找植物';
 if(t.stage&&!t.goal&&t.n!==8){
  if(t.n===2){next='';text='靠近听守至 5 格内'}
  else if(t.n===1){
   const dir=[1,2,3,0].find(i=>tile(g.map,g.player.x+dirs[i][0],g.player.y+dirs[i][1])!=='#');
   next='move';text='向'+'上右下左'[dir]+'走一步 '+arrows[dir];hint='留意脚下的灯光，它会随你前进。';
   $('game').dataset.move=String(dir);
  }
  else if(t.n===9||t.quietAt!=null||t.root&&g.waves.length){next='';text=t.root?'等声波抵达':'观察听守的反应'}
  else if(t.n===5&&!g.rangeCharge){next='';text='稍等，再试一次';hint='选共鸣后用远析，紧接着发声。'}
  else if(t.n>=3&&t.n<=7){
   next='cast';text=['沿着亮线发声','向植物发声','现在发声 · +4 格','发声，试试免冷却','现在发声，观察听守'][t.n-3];
   if([3,4,5].includes(t.n)&&g.mode===1){text='切到探测再发声';next='probe'}
   if((t.n===3||t.n===4)&&g.mode===2&&g.guide?.d>5){text='切到探测再发声';next='probe'}
  }
 }
 if($('game').dataset.next!==next)$('game').dataset.next=next;
 putText('message',hint);
 return text;
}
function trialPanel(state){
 const c=EchoCharacters.get(game.character),won=state==='won',paused=state==='pause';
 const title=won?'试炼完成':paused?'技能试炼':state==='lost'?'听守发现了你':state==='heard'?'听守听见了':'换个时机再试';
 const detail=won?game.trial.goal:paused?c.description+' '+c.limit+' 试炼不计入章节进度。':state==='heard'?'先用「静响」，再发声。它不会让已经听见的声音消失。':'先用「'+c.skill+'」，再按发声。'+c.description;
 modal.style.setProperty('--trial-color',c.color);
 openModal(paused?'trial-pause':'trial-result',
  '<span class="eyebrow">'+c.name+'　/　'+c.skill+'</span><h2>'+title+'</h2><p>'+detail+'</p>'+
  (paused?'<button class="primary" data-action="resume">继续试炼</button>':'')+
  (won?'<button class="primary" id="trial-deploy">以此英雄出战 ↗</button>':'')+
  '<button id="trial-again">再练一次</button><button id="trial-switch">换英雄</button><button data-action="home">首页</button>');
 const id=game.character;
 $('trial-again').onclick=()=>startTrial(id);
 $('trial-switch').onclick=()=>{show('hero-stage');EchoHeroStage.select(id.slice(-2))};
 if(won)$('trial-deploy').onclick=()=>{selectedCharacter=EchoCharacters.save(archiveStorage,id);updateCharacterLabel();intro(journeyStage())};
}
