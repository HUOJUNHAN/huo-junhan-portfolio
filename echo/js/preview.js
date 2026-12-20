'use strict';
let audition=null,auditionSerial=0,lastAudition='wind';
const auditionNames={wind:'风息共鸣',ambience:'森林环境音',menu:'首页配乐','chapter-01':'试声配乐','chapter-02':'静行配乐','chapter-03':'余响配乐','chapter-04':'潮光 · 竖琴','chapter-05':'羽息 · 木管','chapter-06':'晶露 · 颤音琴','chapter-07':'雾钟 · 远钟','chapter-08':'归根 · 合奏',ending:'结局配乐'};
function auditionMessage(text){$('audition-status').textContent=text;const d=$('dialog-audition-status');if(d)d.textContent=text;$('audition-bar').hidden=modal.open;soundStatus();}
function stopPreview(restore=true,keepMessage=false){
 const old=audition;audition=null;auditionSerial++;
 if(old){clearTimeout(old.timer);clearInterval(old.ticker);old.manager?.dispose();audio.stop();audio.active=screen==='game'&&game?.status==='play';if(audio.active)ambienceTimer=0}
 if(restore)bgm.resume('audition');else bgm.reasons.delete('audition');
 if(!keepMessage){$('audition-bar').hidden=true;const d=$('dialog-audition-status');if(d)d.textContent=''}
 document.querySelectorAll('[data-listen]').forEach(b=>b.setAttribute('aria-pressed','false'));soundStatus();
}
async function startPreview(key,button){
 if(key==='selected')key=$('audition-choice')?.value||'wind';
 if(!auditionNames[key])return;
 if(audition?.key===key){stopPreview();return}
 stopPreview();lastAudition=key;
 if(settings.muted||settings.volume===0||(key==='ambience'?settings.ambienceVolume===0:key==='wind'?settings.sfxVolume===0:settings.bgmVolume===0)){auditionMessage('当前试听音量为 0；请先在设置中开启对应声音。');return}
 const session={key,id:++auditionSerial,active:audio.active,manager:null,timer:null,ticker:null,started:false};audition=session;button?.setAttribute('aria-pressed','true');bgm.suspend('audition');auditionMessage('正在加载「'+auditionNames[key]+'」…');
 const current=()=>audition===session;
 const fail=()=>{if(!current())return;stopPreview(true,true);auditionMessage('试听未能播放。可再次点击试听重试，或继续游戏。')};
 const countdown=()=>{if(!current()||session.started)return;clearTimeout(session.timer);session.started=true;let left=key==='wind'?6:5;auditionMessage('正在试听「'+auditionNames[key]+'」 · '+left+' 秒');session.ticker=setInterval(()=>{if(current())auditionMessage('正在试听「'+auditionNames[key]+'」 · '+Math.max(0,--left)+' 秒')},1000);session.timer=setTimeout(()=>{if(current())stopPreview()},left*1000)};
 const ready=audio.init();
 if(key!=='wind'&&key!=='ambience'){
  session.manager=new BGMManager(window.ECHO_AUDIO_MANIFEST,{output:audio,onStatus:state=>{if(state==='playing')countdown();if(state==='error'||state==='blocked')fail()}});session.manager.setMasterVolume(settings.volume);session.manager.setBgmVolume(settings.bgmVolume);session.manager.transitionTo(key);session.manager.unlockFromGesture();ready.then(ok=>{if(!ok&&audio.state!=='unavailable')fail()});session.timer=setTimeout(()=>{if(current()&&!session.started)fail()},15000);
 }else{
  if(!await ready||!current()){if(current())fail();return}
  if(key==='wind'){
   if(!await audio.loadSamples(true)||!current()){if(current())fail();return}
   audio.playNote(0,.48);countdown();
  }else{audio.active=true;audio.ambience(levels[selectedStage].room??selectedStage);countdown()}
 }
}
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b?.dataset.listen!==undefined)startPreview(b.dataset.listen,b);if(b?.hasAttribute('data-stop-preview'))stopPreview()});
$('audition-stop').onclick=()=>stopPreview();
modal.addEventListener('close',()=>stopPreview());
addEventListener('blur',()=>stopPreview());
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});
addEventListener('pagehide',()=>stopPreview(false));
document.addEventListener('click',e=>{if(e.target.closest('#audio-toggle'))stopPreview()},true);
modal.addEventListener('input',()=>{if(!audition)return;if(settings.muted){stopPreview();return}audition.manager?.setMasterVolume(settings.volume);audition.manager?.setBgmVolume(settings.bgmVolume)});
