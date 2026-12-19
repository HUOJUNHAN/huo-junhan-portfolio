/* Independent music bus: at most two media elements, one transition clock. */
(function(root){
'use strict';
class BGMManager{
 constructor(manifest,options={}){
  this.output=options.output||null;this.onStatus=options.onStatus||(()=>{});this.status='locked';this.tracks=manifest?.tracks||{};this.makeAudio=options.makeAudio||(()=>new Audio());
  this.clock=options.clock||(()=>performance.now());this.request=options.request||((fn)=>requestAnimationFrame(fn));this.cancel=options.cancel||((id)=>cancelAnimationFrame(id));
  this.warn=options.warn||((...args)=>console.warn(...args));this.current=null;this.outgoing=null;this.desired='menu';this.unlocked=false;this.reasons=new Set();this.frame=null;this.fade=null;this.duckUntil=0;this.duckLevel=1;this.master=.55;this.music=.45;this.muted=false;this.overlay=1;this.disposed=false;
 }
 setStatus(value){this.status=value;this.onStatus(value)}
 retry(){this.failedKey=null;return this.unlockFromGesture()}
 setMasterVolume(v){this.master=this.clamp(v);this.render(this.clock())}
 setBgmVolume(v){this.music=this.clamp(v);this.render(this.clock())}
 setMuted(v){this.muted=!!v;this.render(this.clock())}
 setOverlay(v){this.overlay=this.clamp(v);this.render(this.clock())}
 clamp(v){return Number.isFinite(+v)?Math.max(0,Math.min(1,+v)):0}
 async unlockFromGesture(){if(this.disposed)return;this.unlocked=true;if(this.reasons.size)return;if(!this.current||this.current.key!==this.desired)this.transitionTo(this.desired);else if(!this.current.ended){this.play(this.current);this.render(this.clock());if(this.fade||this.duckLevel<1)this.schedule()}}
 transitionTo(key,seconds=1.5){
  if(this.disposed||!this.tracks[key])return;if(this.desired!==key)this.failedKey=null;this.desired=key;if(this.failedKey===key)return;
  if(!this.unlocked||this.reasons.size)return;
  if(this.current?.key===key)return;
  if(this.outgoing)this.release(this.outgoing);
  this.outgoing=this.current;const slot=this.create(key);this.current=slot;
  if(!slot){if(this.outgoing)this.release(this.outgoing);this.outgoing=null;return}
  if(this.outgoing)this.outgoing.gain=Math.max(0,this.outgoing.gain);
  slot.gain=this.outgoing?0:0;this.fade={start:this.clock(),duration:Math.max(.01,seconds)*1000,from:this.outgoing?.gain||0};
  this.render(this.clock());this.play(slot);this.schedule();
 }
 create(key){
  this.setStatus('loading');const track=this.tracks[key],formats=['ogg','mp3'].filter(f=>track.files?.[f]);let element;try{element=this.makeAudio()}catch(error){this.warn('ECHO BGM unavailable:',key);this.setStatus('error');return null}
  const supported=formats.filter(f=>{try{return !element.canPlayType||element.canPlayType(f==='ogg'?'audio/ogg; codecs="vorbis"':'audio/mpeg')}catch{return false}});
  const order=supported.length?[...supported,...formats.filter(f=>!supported.includes(f))]:formats;
  if(!order.length)return null;
  const slot={key,element,order,index:0,gain:0,ended:false,disposed:false,attempt:0};
  element.preload='auto';element.loop=!!track.loop;element.src=track.files[order[0]];
  slot.route=this.output?.attachMusic(element);slot.error=()=>this.fallback(slot);slot.end=()=>{slot.ended=true;if(this.current===slot)this.setStatus('ended')};slot.playing=()=>{if(this.current===slot)this.setStatus('playing')};slot.waiting=()=>{if(this.current===slot&&!this.reasons.size)this.setStatus('loading')};element.addEventListener('playing',slot.playing);element.addEventListener('waiting',slot.waiting);element.addEventListener('error',slot.error);element.addEventListener('ended',slot.end);return slot;
 }
 play(slot){if(!slot||slot.disposed||this.reasons.size||!this.unlocked||slot.ended)return;let promise;const attempt=++slot.attempt;try{promise=slot.element.play()}catch(error){this.handlePlayError(slot,error,attempt);return}if(promise?.then)promise.then(()=>{if(!slot.disposed&&attempt===slot.attempt&&!this.reasons.size&&this.current===slot)this.setStatus('playing')},error=>this.handlePlayError(slot,error,attempt))}
 handlePlayError(slot,error,attempt){if(slot.disposed||attempt!==slot.attempt||this.reasons.size||error?.name==='AbortError')return;if(error?.name==='NotAllowedError'){if(this.outgoing===slot){this.release(slot);this.outgoing=null;return}this.unlocked=false;this.setStatus('blocked');this.cancelFrame();return}this.fallback(slot)}
 fallback(slot){if(slot.disposed||slot.index>=slot.order.length)return;if(this.outgoing===slot){this.release(slot);this.outgoing=null;return;}slot.attempt++;slot.index++;if(slot.index>=slot.order.length){this.warn('ECHO BGM unavailable:',slot.key);this.failedKey=slot.key;this.setStatus('error');if(this.current===slot){this.current=null;if(this.outgoing)this.release(this.outgoing);this.outgoing=null}else if(this.outgoing===slot){this.outgoing=null;if(this.current)this.current.gain=1}this.release(slot);this.fade=null;this.render(this.clock());return}slot.element.src=this.tracks[slot.key].files[slot.order[slot.index]];slot.element.load();this.play(slot)}
 duck(amount=.48,durationMs=850){if(this.disposed)return;const now=this.clock();this.duckLevel=Math.min(this.duckLevel,this.clamp(amount));this.duckUntil=Math.max(this.duckUntil,now+durationMs);this.render(now);this.schedule()}
 suspend(reason='manual'){if(this.disposed)return;const was=this.reasons.size;this.reasons.add(reason);if(was)return;this.cancelFrame();if(this.outgoing){this.release(this.outgoing);this.outgoing=null}this.fade=null;if(this.current){this.current.gain=1;this.current.attempt++;if(this.current.route){const slot=this.current;slot.pauseTimer=setTimeout(()=>{if(!slot.disposed&&this.reasons.size)slot.element.pause()},120)}else this.current.element.pause()}this.setStatus('paused');this.render(this.clock())}
 resume(reason='manual'){if(this.disposed)return;this.reasons.delete(reason);if(this.reasons.size||!this.unlocked)return;if(!this.current||this.current.key!==this.desired)this.transitionTo(this.desired);else{clearTimeout(this.current.pauseTimer);this.render(this.clock());this.play(this.current);if(this.duckLevel<1)this.schedule()}}
 render(now){
  if(this.fade){const t=Math.max(0,Math.min(1,(now-this.fade.start)/this.fade.duration));if(this.current)this.current.gain=t;if(this.outgoing)this.outgoing.gain=this.fade.from*(1-t);if(t>=1){if(this.outgoing)this.release(this.outgoing);this.outgoing=null;this.fade=null}}
  let duck=1;if(now<this.duckUntil)duck=this.duckLevel;else if(this.duckLevel<1){duck=Math.min(1,this.duckLevel+(now-this.duckUntil)/550*(1-this.duckLevel));if(duck>=1)this.duckLevel=1}
  for(const slot of [this.current,this.outgoing])if(slot&&!slot.disposed){try{if(slot.route)this.output.setMusicGain(slot.route,this.reasons.size?0:this.overlay*duck*slot.gain);else slot.element.volume=this.muted||this.reasons.size?0:this.clamp(this.master*this.music*this.overlay*duck*slot.gain)}catch{}}
 }
 schedule(){if(this.frame!==null||this.reasons.size||this.disposed)return;this.frame=this.request(t=>{this.frame=null;if(this.reasons.size||this.disposed)return;this.render(t);if(this.fade||this.duckLevel<1)this.schedule()})}
 cancelFrame(){if(this.frame!==null)this.cancel(this.frame);this.frame=null}
 release(slot){if(!slot||slot.disposed)return;slot.disposed=true;slot.attempt++;clearTimeout(slot.pauseTimer);if(slot.route){slot.route.source.disconnect();slot.route.gain.disconnect()}try{slot.element.pause();slot.element.removeEventListener('error',slot.error);slot.element.removeEventListener('playing',slot.playing);slot.element.removeEventListener('waiting',slot.waiting);slot.element.removeEventListener('ended',slot.end);slot.element.removeAttribute('src');slot.element.load()}catch{}}
 stop(){this.cancelFrame();this.release(this.current);this.release(this.outgoing);this.current=null;this.outgoing=null;this.fade=null}
 dispose(){this.stop();this.disposed=true}
}
if(typeof module!=='undefined')module.exports=BGMManager;else root.BGMManager=BGMManager;
})(globalThis);
