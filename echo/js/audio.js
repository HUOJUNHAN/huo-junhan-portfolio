'use strict';
class EchoAudio{
 constructor(){this.ctx=null;this.volume=.55;this.sfxVolume=1;this.ambienceVolume=.45;this.bgmVolume=.45;this.muted=false;this.active=false;this.nodes=new Set();this.state='locked';this.onState=()=>{};this.ambient=null;this.sampleBuffers=[];this.sampleState='idle';this.sampleTask=null;this.onSamples=()=>{};this.echoHistory=new Map();this.lastPitch=0}
 clamp(v){return Number.isFinite(+v)?Math.max(0,Math.min(1,+v)):0}
 status(value){this.state=value;this.onState(value)}
 async init(){
  try{
   if(!this.ctx){
    const A=window.AudioContext||window.webkitAudioContext;if(!A){this.status('unavailable');return false}
    this.ctx=new A();const c=this.ctx;
    this.master=c.createGain();this.compressor=c.createDynamicsCompressor();this.compressor.threshold.value=-8;this.compressor.knee.value=12;this.compressor.ratio.value=8;this.compressor.attack.value=.006;this.compressor.release.value=.2;
    this.master.connect(this.compressor).connect(c.destination);
    for(const name of ['music','sfx','ambience','ui']){this[name+'Bus']=c.createGain();this[name+'Bus'].connect(this.master)}
    this.reverb=c.createConvolver();this.wet=c.createGain();this.wet.gain.value=.12;this.reverbFilter=c.createBiquadFilter();this.reverbFilter.type='lowpass';this.reverbFilter.frequency.value=1600;this.reverb.connect(this.reverbFilter).connect(this.wet).connect(this.sfxBus);this.setRoom(0);this.apply();
    c.onstatechange=()=>this.status(c.state==='running'?'running':c.state==='closed'?'error':'blocked');
   }
   this.status('loading');await this.ctx.resume();const ok=this.ctx.state==='running';this.status(ok?'running':'blocked');if(ok&&this.sampleState==='idle')this.loadSamples();return ok;
  }catch(error){this.status(error?.name==='NotAllowedError'?'blocked':'error');return false}
 }
 apply(){if(!this.master)return;const t=this.ctx.currentTime;for(const [node,value] of [[this.master,this.muted?0:this.volume],[this.musicBus,this.bgmVolume],[this.sfxBus,this.sfxVolume],[this.uiBus,this.sfxVolume],[this.ambienceBus,this.ambienceVolume]])node.gain.setTargetAtTime(this.clamp(value),t,.025)}
 attachMusic(element){
  if(!this.ctx||!this.musicBus||!this.ctx.createMediaElementSource)return null;
  let source;try{const gain=this.ctx.createGain();gain.gain.value=0;source=this.ctx.createMediaElementSource(element);source.connect(gain).connect(this.musicBus);element.volume=1;return {source,gain}}catch(error){if(source)source.disconnect();return null}
 }
 setMusicGain(route,value){if(route)this.smooth(route.gain.gain,this.clamp(value))}
 smooth(param,value){param.setTargetAtTime(value,this.ctx.currentTime,.025)}
 setRoom(stage){if(!this.ctx)return;const duration=[.85,1.15,1.55][stage],rate=this.ctx.sampleRate,b=this.ctx.createBuffer(2,Math.floor(rate*duration),rate);let seed=142;for(let c=0;c<2;c++){const a=b.getChannelData(c);for(let i=0;i<a.length;i++){seed=(seed*16807)%2147483647;a[i]=((seed/2147483647)*2-1)*Math.pow(1-i/a.length,3)*.3}}this.reverb.buffer=b;}
 async loadSamples(retry=false){
  if(!this.ctx||!window.ECHO_RESONANCE_MANIFEST)return false;
  if(this.sampleTask)return this.sampleTask;if(this.sampleState==='ready')return true;if(this.sampleState==='error'&&!retry)return false;
  this.sampleState='loading';this.sampleLoaded=0;this.onSamples();
  this.sampleTask=(async()=>{try{
   const buffers=await Promise.all(window.ECHO_RESONANCE_MANIFEST.notes.map(async note=>{const res=await fetch(note.file,{signal:AbortSignal.timeout(15000)});if(!res.ok)throw Error('sample load failed');const buffer=await this.ctx.decodeAudioData(await res.arrayBuffer());this.sampleLoaded++;this.onSamples();return buffer}));
   this.sampleBuffers=buffers;this.sampleState='ready';return true;
  }catch{this.sampleState='error';return false}finally{this.sampleTask=null;this.onSamples()}})();return this.sampleTask;
 }
 sample(freq,duration=2,volume=.5,delay=0,pan=0,cutoff=4800,bus='sfx'){
  if(!this.ctx||this.ctx.state!=='running'||this.sampleState!=='ready')return false;
  const frequencies=(window.ECHO_RESONANCE_MANIFEST?.notes||[]).map(n=>n.frequencyHz);if(frequencies.length!==3)return false;let index=0;for(let i=1;i<3;i++)if(Math.abs(Math.log2(freq/frequencies[i]))<Math.abs(Math.log2(freq/frequencies[index])))index=i;
  const c=this.ctx,t=c.currentTime+delay,o=c.createBufferSource(),g=c.createGain(),filter=c.createBiquadFilter(),p=c.createStereoPanner?c.createStereoPanner():c.createGain();o.buffer=this.sampleBuffers[index];o.playbackRate.value=Math.max(.2,Math.min(4,freq/frequencies[index]));const length=Math.min(duration,o.buffer.duration/o.playbackRate.value),level=this.clamp(volume);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(level,t+Math.min(.018,length*.15));g.gain.setValueAtTime(level,t+length*.65);g.gain.linearRampToValueAtTime(0,t+length);filter.type='lowpass';filter.frequency.value=cutoff;if(p.pan)p.pan.value=Math.max(-1,Math.min(1,pan));o.connect(g).connect(filter).connect(p);p.connect(bus==='ui'?this.uiBus:this.sfxBus);if(bus!=='ui')p.connect(this.reverb);
  if(this.nodes.size>=24){const oldest=this.nodes.values().next().value;try{oldest.stop()}catch{}this.nodes.delete(oldest)}this.nodes.add(o);o.onended=()=>{o.disconnect();g.disconnect();filter.disconnect();p.disconnect();this.nodes.delete(o)};o.start(t);o.stop(t+length+.02);return true;
 }
 tone(freq,duration=.25,volume=.12,delay=0,type='sine',pan=0,cutoff=4800,bus='sfx'){return this.sample(freq,duration,volume*2.2,delay,pan,Math.min(4800,cutoff),bus)}
 playNote(pitch,volume=.65){return this.sample([261.6256,329.6276,391.9954][pitch]||261.6256,2.6,volume,0,0,3800)}
 event(e){
  const notes=[261.6256,329.6276,391.9954],dx=(e.x??e.listener?.x??0)-(e.listener?.x??0),dy=(e.y??e.listener?.y??0)-(e.listener?.y??0),distance=Math.hypot(dx,dy),pan=Math.max(-.8,Math.min(.8,dx/8)),gain=1/(1+distance*.2);
  switch(e.type){
   case'step':case'wall':case'search':case'mismatch':break;
   case'pulse':case'decoy':{
    this.lastPitch=e.pitch??0;
    if(e.mode===2)this.playNote(this.lastPitch,.7);
    else if(e.mode===1)this.sample(130.8128,1.5,.48,0,pan,1300);
    else this.sample(261.6256,.8,.44,0,0,2300);
    break;
   }
   case'echo':{
    if(!this.ctx||e.strength<.12)break;
    const now=this.ctx.currentTime,id=e.rootId??'legacy';for(const [k,v] of this.echoHistory)if(now-v.first>6)this.echoHistory.delete(k);
    const record=this.echoHistory.get(id)||{count:0,last:-Infinity,first:now};if(record.count>=3||now-record.last<.16)break;
    record.count++;record.last=now;this.echoHistory.set(id,record);
    const color={stone:2000,root:1200,moss:700}[e.material]||1100,absorption={stone:1,root:.65,moss:.35}[e.material]||.7;
    const frequency=e.mode===1?130.8128:e.mode===0?261.6256:notes[e.pitch??this.lastPitch];
    this.sample(frequency,.85,.22*(e.strength??.3)*gain*absorption,0,pan,color/(1+distance*.08));break;
   }
   case'activate':{const n=notes[e.pitch]||notes[0];this.sample(n,2.2,.38,0,-.1,3200);this.sample(n*1.5,2.1,.17,.18,.2,2600);break}
   case'fragment':this.sample(notes[2],1.8,.28,0,-.15,2000);this.sample(notes[0]*2,1.5,.15,.22,.15,1600);break;
   case'alert':this.sample(73.416,1.2,.34*gain,0,pan,950);break;
   case'lost':this.sample(notes[0],1.3,.3,0,0,1200);this.sample(notes[0]*.5,1.7,.24,.35,0,700);break;
   case'clear':[0,2,1].forEach((n,i)=>this.sample(notes[n],3,.32,i*.3,0,1900));break;
   case'plant':this.sample(notes[0],.24,.12,0,0,750);break;
  }
 }
 ambience(stage){
  if(!this.ctx||this.ctx.state!=='running'||!this.active)return;
  if(this.ambient?.stage===stage)return;this.stopAmbience();
  const c=this.ctx,buffer=c.createBuffer(1,c.sampleRate*12,c.sampleRate),data=buffer.getChannelData(0);let seed=139+stage;
  for(let i=0;i<data.length;i++){seed=(seed*16807)%2147483647;data[i]=(seed/2147483647*2-1)*(.7+.3*Math.sin(i/data.length*Math.PI*2))}
  const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();source.buffer=buffer;source.loop=true;filter.type='lowpass';filter.frequency.value=[650,330,850][stage]||650;gain.gain.setValueAtTime(0,c.currentTime);gain.gain.linearRampToValueAtTime(.09,c.currentTime+2);source.connect(filter).connect(gain).connect(this.ambienceBus);source.start();this.ambient={source,filter,gain,stage};
 }
 stopAmbience(){const a=this.ambient;if(!a)return;this.ambient=null;try{a.source.stop()}catch{}a.source.disconnect();a.filter.disconnect();a.gain.disconnect()}
 stop(){for(const o of this.nodes){try{o.stop()}catch{}}this.nodes.clear();this.echoHistory.clear();this.stopAmbience()}
}
if(typeof module!=='undefined')module.exports=EchoAudio;
