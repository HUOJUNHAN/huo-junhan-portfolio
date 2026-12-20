/* ECHO: pure simulation. Original corridor BFS and three chapter layouts retained. */
(function(root){
'use strict';
const levels=[
{name:'试声',subtitle:'THE FIRST VOICE',description:'这里没有光。直到你，让第一片叶子听见。',map:['#############','#S....#....E#','#.###.#.###.#','#...#...#...#','###.#####.#.#','#...O.....#.#','#######.#####','#############']},
{name:'静行',subtitle:'THE LISTENING WOODS',description:'有些生命没有眼睛。它们记得，每一次声音落下的位置。',map:['###############','#S...#.....O..#','###..#.#####..#','#O...#.#...#..#','#.##...#.G....#','#....#.#.#.####','#.##.#...#.G.E#','###############']},
{name:'余响',subtitle:'WHAT REMAINS',description:'为沉睡的根系找到音调。让最后的余响，成为光。',map:['#################','#S....#....#..E.#','#.###.#.##.#.##.#','#.O.#...#..#....#','###.####..####..#','#...G...#....#..#','#.#####.###..#..#','#O..#...G.......#','#...#...##...O..#','#################']}];
const dirs=[[0,-1],[1,0],[0,1],[-1,0]],modes=[{name:'探测',range:7,speed:13,freq:520},{name:'低频',range:15,speed:10,freq:110},{name:'共鸣',range:5,speed:11,freq:262}];
const key=(x,y)=>x+','+y;
const materials={stone:{reflect:.65,delay:.12},root:{reflect:.42,delay:.22},moss:{reflect:.28,delay:.30}};
function acousticCell(map,x,y){if(tile(map,x,y)!=='#')return {material:'air',passable:true};const name=['stone','root','moss'][Math.abs(x*7+y*3)%3];return {material:name,passable:false,...materials[name]}}
function tile(map,x,y){return map[y]?.[x]||'#'}
function flood(map,x,y,range=Infinity,walls=false){const q=[[x,y,0]],d=new Map([[key(x,y),0]]);for(let i=0;i<q.length;i++){const [cx,cy,n]=q[i];if(n>=range)continue;for(const [dx,dy] of dirs){let nx=cx+dx,ny=cy+dy,k=key(nx,ny);if(nx<0||ny<0||ny>=map.length||nx>=map[0].length||d.has(k))continue;let wall=tile(map,nx,ny)==='#';if(wall&&!walls)continue;d.set(k,n+1);if(!wall)q.push([nx,ny,n+1]);}}return d;}
function nextStep(map,from,to){const d=flood(map,to.x,to.y);let best=null,value=d.get(key(from.x,from.y))??Infinity;for(const [dx,dy]of dirs){let p={x:from.x+dx,y:from.y+dy},v=d.get(key(p.x,p.y));if(v!==undefined&&v<value){best=p;value=v}}return best;}
// A wall sends the sound back through the corridor it came from. The
// preview and the travelling waves must use the same two-wall budget.
function bounce(map,w,x,y,d){
 if(!d||d>=w.range||w.bounces>=2||w.reflectedCount>=2||tile(map,x,y)!=='#')return null;
 const surface=acousticCell(map,x,y);
 for(const [dx,dy] of dirs){
   const px=x+dx,py=y+dy;
   if(tile(map,px,py)==='#'||w.dist.get(key(px,py))!==d-1)continue;
   const strength=w.strength*surface.reflect;
   const range=Math.min(4,Math.max(1,Math.ceil((w.range-d)*strength)));
   return {x:px,y:py,age:-surface.delay,range,dist:flood(map,px,py,range,true),arrived:new Set(),
      reflection:true,bounces:w.bounces+1,strength,reflectedCount:0,born:false,material:surface.material,
      totalDistance:(w.totalDistance||0)+d};
 }
 return null;
}
function echoDelay(map,from,relay,range){
 const dest=key(relay.x,relay.y),speed=modes[2].speed;
 const waves=[{dist:flood(map,from.x,from.y,range,true),range,bounces:0,strength:1,reflectedCount:0,start:0}];
 let best=Infinity;
 for(const w of waves){
   for(const [k,d] of w.dist){
     if(d>=w.range||w.reflectedCount>=2)break;
     const [x,y]=k.split(',').map(Number),b=bounce(map,w,x,y,d);
     if(!b)continue;
     w.reflectedCount++;
     b.start=w.start+d/speed-b.age;
     if(b.dist.has(dest))best=Math.min(best,b.start+b.dist.get(dest)/speed);
     if(b.bounces<2)waves.push(b);
   }
 }
 return best;
}
function pathDistance(g,to){
 if(!g.paths)g.paths=new Map();
 const k=key(to.x,to.y);
 if(!g.paths.has(k))g.paths.set(k,flood(g.map,to.x,to.y));
 return g.paths.get(k);
}
function boosted(g){return g.character==='codex-05'&&g.rangeCharge&&g.time<g.skillUntil}
function ruleAt(g){return levels[g.stage].rule}
function tideOpen(time){return time%6<3}
function orderTarget(g){return g.relays.find(r=>!r.active)}
function canTarget(g,r){return !r.active&&(ruleAt(g)!=='order'||r===orderTarget(g))}
function relayCheck(g,r,w,d){
 const rule=ruleAt(g);
 if(rule==='distance')return w.type===1&&!w.reflection&&d>=3?'activate':'distance_wait';
 if(!canTarget(g,r))return 'order_wait';
 if(g.stage<2)return w.type===1?'mismatch':'activate';
 if(w.type!==2||w.pitch!==r.pitch)return 'mismatch';
 if(rule==='tide'&&!tideOpen(g.time))return 'tide_wait';
 if(r.requiresEcho&&!w.reflection)return 'need_echo';
 return 'activate';
}
// Show a warning before the next turn leads straight into a nearby guard.
// Only consider two visible cells. Never block the player's movement.
function directions(g,info,path){
 const {x,y}=g.player;
 const distance=path.get(key(x,y)),adjacent=[];
 for(const [i,[dx,dy]] of dirs.entries()){
   const nx=x+dx,ny=y+dy;
   if(path.get(key(nx,ny))!==distance-1)continue;
   const risk=g.guards.some(h=>Math.abs(h.x-nx)+Math.abs(h.y-ny)<=1);
   adjacent.push({i,risk});
 }
 const best=adjacent.find(a=>!a.risk)||adjacent[0];
 info.dir=best?.i??-1;
 info.blocked=!!best?.risk;
}
// Project a path once per distinct destination. Its first turn matches the on-screen arrow.
function route(g,dest,firstDir=-1){
 const dist=pathDistance(g,dest),path=[];
 let {x,y}=g.player,remaining=dist.get(key(x,y));
 while(Number.isFinite(remaining)){
  path.push(key(x,y));
  if(!remaining)break;
  const step=path.length===1&&firstDir>=0?dirs[firstDir]:dirs.find(([a,b])=>dist.get(key(x+a,y+b))===remaining-1);
  if(!step||dist.get(key(x+step[0],y+step[1]))!==remaining-1)break;
  x+=step[0];y+=step[1];remaining--;
 }
 return path;
}
// Cache the actual reflection model for the few cells near each ↶ plant.
// Never promise a cast simply because the straight-line distance fits.
function findEchoSpot(g,target,range){
 if(!g.echoSpots)g.echoSpots=new Map();
 const id=key(target.x,target.y)+'/'+range;
 if(!g.echoSpots.has(id)){
  const valid=new Set();
  for(const [k,d] of pathDistance(g,target)){
   if(d>range)break;
   const [x,y]=k.split(',').map(Number);
   if(Number.isFinite(echoDelay(g.map,{x,y},target,range)))valid.add(k);
  }
  g.echoSpots.set(id,valid);
 }
 const valid=g.echoSpots.get(id);
 for(const [k,steps] of pathDistance(g,g.player)){
  if(!valid.has(k))continue;
  const [x,y]=k.split(',').map(Number);
  return {x,y,steps};
 }
}
function reading(g,guide=false){
 const rule=ruleAt(g),here=key(g.player.x,g.player.y);
 const pending=g.relays.filter(r=>canTarget(g,r));
 const mode=rule==='distance'?1:g.stage<2&&g.mode!==2?0:2;
 const range=modes[mode].range+(boosted(g)?4:0);
 const ordered=rule==='order'?orderTarget(g):null;
 const candidates=pending.map(r=>({r,d:pathDistance(g,r).get(here)}))
  .filter(({r,d})=>Number.isFinite(d)&&(guide||d<=2||g.seen.has(key(r.x,r.y))))
  .sort((a,b)=>a.d-b.d);
 // Consuming a one-shot boost can shrink the preview range while its wave is still travelling.
 const travelling=candidates.filter(c=>c.r.pendingUntil>g.time).sort((a,b)=>a.r.pendingUntil-b.r.pendingUntil);
 const choice=travelling[0]||(rule==='distance'&&candidates.find(c=>c.d>=3&&c.d<=range))||candidates[0];
 const target=choice?.r||(!pending.length?g.exit:null);
 const info={rule,range,ordered,mode,target,done:!pending.length,ready:false};
 if(!target)return info;
 const dist=pathDistance(g,target),d=dist.get(here);
 info.d=d;
 directions(g,info,dist);
 if(info.done)return info;
 info.note=mode===2&&g.stage>=2?target.pitch:null;
 info.inFlight=(target.pendingUntil||0)>g.time;
 if(rule==='distance'&&d<3){
   // A nearby cul-de-sac may increase the distance once but never reach
   // three cells. Choose the shortest walk to an actual firing position.
   const options=pathDistance(g,g.player);
   let spot=null;
   for(const [k] of options)if(dist.get(k)===3){
     const [x,y]=k.split(',').map(Number);spot={x,y};break;
   }
   if(spot){
     const path=pathDistance(g,spot);
     directions(g,info,path);
     info.steps=path.get(here);
     info.castSpot=spot;
   }
   info.reason='close';
 }else if(d>range)info.reason='far';
 else if(target.requiresEcho){
   const cacheKey=here+'>'+key(target.x,target.y)+'/'+range;
   if(g.echoCache?.key!==cacheKey)g.echoCache={key:cacheKey,delay:echoDelay(g.map,g.player,target,range)};
   info.delay=g.echoCache.delay;
   if(!Number.isFinite(info.delay))info.reason='echo';
 }
 if(target.requiresEcho&&(info.reason==='echo'||info.reason==='far')&&!info.inFlight){
   const spot=findEchoSpot(g,target,range);
   if(spot){
     info.castSpot={x:spot.x,y:spot.y};
     info.steps=spot.steps;
     directions(g,info,pathDistance(g,spot));
   }
 }
 info.atSpot=!info.reason&&!info.inFlight&&(target.requiresEcho||rule==='distance');
 if(!info.reason&&rule==='tide'){
   const travel=d/modes[2].speed;
   if(!tideOpen(g.time)||!tideOpen(g.time+travel+.24))info.reason='tide';
 }
 if(!info.reason&&mode!==g.mode)info.reason='mode';
 if(!info.reason&&info.note!==null&&info.note!==g.pitch)info.reason='note';
 if(!info.reason&&g.cooldown>0)info.reason='cooldown';
 if(info.inFlight){info.reason='wave';delete info.castSpot;delete info.steps}
 info.ready=!info.reason;
 return info;
}
// Return a guard to its own patrol area. If the checkpoint is too close,
// find the nearest ordinary corridor to its home outside the safety radius.
function resetPatrols(g){
 const fromPlayer=pathDistance(g,g.player),taken=new Set();
 for(const guard of g.guards){
   const home=guard.home;
   let spot=home;
   if(fromPlayer.get(key(home.x,home.y))<5){
     for(const [cell] of pathDistance(g,home)){
       if(taken.has(cell)||!(fromPlayer.get(cell)>=5))continue;
       const [x,y]=cell.split(',').map(Number);
       if(tile(g.map,x,y)==='.'){spot={x,y};break}
     }
   }
   taken.add(key(spot.x,spot.y));
   Object.assign(guard,spot,{state:'patrol',timer:0,wait:2,target:null,route:0,heardId:0,heldUntil:0});
 }
}
class Game{
 constructor(stage=0,character='codex-01'){const aliases={moss:'codex-01',mist:'codex-07',crystal:'codex-05'};character=aliases[character]||character;this.character=/^codex-0[1-9]$/.test(character)?character:'codex-01';this.skillReadyAt=0;this.skillUntil=0;this.rangeCharge=false;this.skillUses=0;this.stage=stage;const raw=levels[stage].map,w=Math.max(...raw.map(r=>r.length));this.map=raw.map(r=>r.padEnd(w,'#'));this.width=w;this.height=this.map.length;this.time=0;this.status='play';this.seen=new Set();this.flash=new Map();this.relays=[];this.guards=[];this.waves=[];this.decoys=[];this.events=[];this.pulses=0;this.moves=0;this.cooldown=0;this.decoyCooldown=0;this.facing=2;this.mode=0;this.pitch=0;this.stepCooldown=0;this.waveId=0;this.fragments=[];this.usedDecoy=false;
 this.map.forEach((row,y)=>[...row].forEach((t,x)=>{if(t==='S')this.player={x,y};if(t==='E')this.exit={x,y};if(t==='O')this.relays.push({x,y,pitch:stage>=2?this.relays.length%3:0,requiresEcho:stage===2?this.relays.length===2:!!levels[stage].echoRelays?.includes(this.relays.length),active:false});if(t==='G')this.guards.push({x,y,home:{x,y},state:'patrol',timer:0,wait:2,target:null,route:0,heardId:0,speed:1.05-(this.guards.length%2)*.13});}));const locations=[{x:7,y:6},{x:1,y:6},{x:8,y:4}];this.fragments=stage<3?[{...locations[stage],id:'echo-'+stage,collected:false}]:[];this.reveal();}
 checkpoint=null;
 retryUsed=false;
 protectedUntil=0;
 canRetry(){return this.status==='lost'&&!this.retryUsed&&this.checkpoint!==null}
 retry(){
   if(!this.canRetry())return false;
   const {player,facing,lit}=this.checkpoint;
   this.retryUsed=true;
   this.checkpoint=null;
   this.player={...player};
   this.facing=facing;
   this.stepCooldown=0;
   // The run clock, counters, learned map and ability cooldowns never rewind.
   this.relays.forEach((r,i)=>{r.active=lit[i];r.pendingUntil=0;r.mismatchUntil=0});
   this.waves.length=this.decoys.length=this.events.length=0;
   resetPatrols(this);
   this.protectedUntil=this.time+3;
   this.status='play';
   this.reveal();this.skillTick?.(true);
   return true;
 }
 emit(type,data={}){this.events.push({type,...data})}
 reveal(){const {x,y}=this.player;this.seen.add(key(x,y));for(const[dx,dy]of dirs)this.seen.add(key(x+dx,y+dy));}
 move(dir){if(this.status!=='play'||this.stepCooldown>0)return false;this.facing=dir;const [dx,dy]=dirs[dir],x=this.player.x+dx,y=this.player.y+dy;this.stepCooldown=.14;if(tile(this.map,x,y)==='#'){this.seen.add(key(x,y));this.emit('wall');return false}this.player={x,y};this.moves++;this.reveal();for(const f of this.fragments)if(!f.collected&&f.x===x&&f.y===y){f.collected=true;this.interactAt=this.time;this.emit('fragment',{id:f.id,stage:this.stage})}this.emit('step');this.skillTick?.();this.collision();if(this.status==='play'&&x===this.exit.x&&y===this.exit.y){if(this.relays.every(r=>r.active)){this.status='clear';this.emit('clear')}else this.emit('locked')}return true;}
 collision(){
   if(this.status!=='play'||this.time<this.protectedUntil)return;
   if(this.guards.some(g=>g.x===this.player.x&&g.y===this.player.y)){this.status='lost';this.emit('lost')}
 }
 pulse(type=this.mode,origin=this.player,decoy=false){if(this.status!=='play'||(!decoy&&this.cooldown>0)||type<0||type>2)return false;if(this.stage===0&&type===1)return false;const m=modes[type],boost=!decoy&&boosted(this),range=m.range+(boost?4:0),quiet=!decoy&&this.character==='codex-07'&&this.time<this.skillUntil;if(boost){this.rangeCharge=false;this.skillUntil=this.time}if(!decoy){this.cooldown=.65;this.castAt=this.time;this.pulses++;this.consumeSkill?.("pulse",boost)}const wave={x:origin.x,y:origin.y,type,pitch:this.pitch,decoy,quiet,boost,age:0,range,dist:flood(this.map,origin.x,origin.y,range,true),arrived:new Set(),reflection:false,bounces:0,strength:1,rootId:++this.waveId,reflectedCount:0,born:true};if(!decoy)for(const r of this.relays){
   if(!canTarget(this,r))continue;
   const d=wave.dist.get(key(r.x,r.y));if(d===undefined)continue;
   const check=relayCheck(this,r,wave,d);
   const wait=check==='need_echo'?echoDelay(this.map,origin,r,range):check==='activate'?d/m.speed:Infinity;
   if(Number.isFinite(wait)){
    r.pendingUntil=Math.max(r.pendingUntil||0,this.time+wait+.27);
    wave.hasAnswer=true;
   }
 }this.waves.push(wave);this.emit(decoy?'decoy':'pulse',{mode:type,pitch:this.pitch,rootId:wave.rootId,range,quiet,boost});return true;}
 plantDecoy(){if(this.stage===0||this.decoyCooldown>0||this.status!=='play')return false;this.decoys.push({...this.player,delay:2.5});this.decoyCooldown=8;this.usedDecoy=true;this.consumeSkill?.("plant");this.emit('plant');return true;}
 update(dt){
 if(this.status!=='play')return;
 const before=this.time;
 dt=Math.min(Math.max(dt,0),.1);this.time+=dt;this.skillTick?.();this.cooldown=Math.max(0,this.cooldown-dt);this.stepCooldown=Math.max(0,this.stepCooldown-dt);this.decoyCooldown=Math.max(0,this.decoyCooldown-dt);
 if(before<this.protectedUntil&&this.time>=this.protectedUntil){
   this.collision();
   if(this.status!=='play')return;
 }
 for(const d of this.decoys){d.delay-=dt;if(d.delay<=0&&!d.fired){d.fired=true;this.pulse(1,d,true)}}this.decoys=this.decoys.filter(d=>!d.fired);
 const reflected=[];
 for(const w of this.waves){
   const wasPending=w.age<0;w.age+=dt;if(w.age<0)continue;
   if(wasPending&&!w.born){w.born=true;this.emit('echo',{pitch:w.pitch,mode:w.type,rootId:w.rootId,distance:w.totalDistance,material:w.material,strength:w.strength,x:w.x,y:w.y,bounces:w.bounces});}
   const front=w.age*modes[w.type].speed;
   for(const [k,d]of w.dist){
     if(d>front||w.arrived.has(k))continue;
     w.arrived.add(k);this.seen.add(k);
     this.flash.set(k,Math.max(this.flash.get(k)||0,this.time+Math.max(.3,(w.reflection?1.3*w.strength:3)-d*.14)));
     const [x,y]=k.split(',').map(Number);
     const b=bounce(this.map,w,x,y,d);
     if(b){
       w.reflectedCount++;
       reflected.push({...b,type:w.type,pitch:w.pitch,decoy:w.decoy,quiet:w.quiet,boost:w.boost,rootId:w.rootId});
     }
     for(const r of this.relays){
       if(r.x!==x||r.y!==y||r.active||w.decoy)continue;
       const result=relayCheck(this,r,w,d);
       const data={pitch:r.pitch,x,y,reflected:w.reflection,rootId:w.rootId};
       if(result==='activate'){
         r.active=true;r.pendingUntil=0;r.mismatchUntil=0;
         // Capture where the player is on arrival, even for a delayed echo.
         if(!this.retryUsed)this.checkpoint={player:{...this.player},facing:this.facing,lit:this.relays.map(t=>t.active)};
         this.emit('activate',data);
         this.skillTick?.(true);
         if(this.player.x===this.exit.x&&this.player.y===this.exit.y&&this.relays.every(t=>t.active)){
           this.status='clear';this.emit('clear');return;
         }
       }else if(!w.reflection){
         if(result==='mismatch'&&!w.hasAnswer)r.mismatchUntil=this.time+1;
         if(result==='tide_wait')r.pendingUntil=0;
         this.emit(result,{...data,expected:r.pendingUntil>this.time,distance:d,
           incidental:!!w.hasAnswer&&['mismatch','order_wait','distance_wait'].includes(result)});
       }
     }
   }
   for(const guard of this.guards){
     if(w.quiet&&!w.decoy)continue;
     const d=w.dist.get(key(guard.x,guard.y)),hearing=w.type===0?5:w.range;
     if(d===undefined||d>hearing||(front<d||front-d>Math.max(.9,dt*modes[w.type].speed))||guard.heardId===w.rootId||w.strength<.22)continue;
     guard.heardId=w.rootId;guard.target={x:w.x,y:w.y};guard.state=w.decoy?'distracted':'alert';guard.timer=w.decoy?7:5;guard.wait=.5;
     this.emit('alert',{decoy:w.decoy,x:guard.x,y:guard.y,rootId:w.rootId});
   }
 }
 this.waves=this.waves.filter(w=>w.age<0||w.age<(w.range/modes[w.type].speed)+.8).concat(reflected);
 for(const guard of this.guards){
   guard.timer-=dt;guard.wait-=dt;
   if((guard.heldUntil||0)>this.time)continue;
   if(guard.wait>0)continue;
   if(guard.state==='alert'){guard.state='investigate';guard.wait=.35;continue}
   if(guard.state==='investigate'||guard.state==='distracted'){
     const p=guard.target&&nextStep(this.map,guard,guard.target);
     if(p&&guard.timer>0){Object.assign(guard,p);guard.wait=guard.state==='distracted'?.65:.7}
     else {guard.state='search';guard.timer=2.8;guard.wait=.7;this.emit('search',{x:guard.x,y:guard.y})}
   }else if(guard.state==='search'){
     if(guard.timer<=0){guard.state='return';guard.target=null;guard.wait=.6}
     else{const options=dirs.map(([dx,dy])=>({x:guard.x+dx,y:guard.y+dy})).filter(p=>tile(this.map,p.x,p.y)!=='#');const p=options[(Math.floor(this.time)+guard.home.x)%options.length];if(p)Object.assign(guard,p);guard.wait=.85}
   }else if(guard.state==='return'){
     const p=nextStep(this.map,guard,guard.home);if(p){Object.assign(guard,p);guard.wait=guard.speed}else{guard.state='patrol';guard.wait=guard.speed}
   }else if(guard.patrolPath?.length){
     const p=guard.patrolPath[guard.route%guard.patrolPath.length];
     if(p.x!==guard.x||p.y!==guard.y)Object.assign(guard,nextStep(this.map,guard,p));
     if(p.x===guard.x&&p.y===guard.y)guard.route=(guard.route+1)%guard.patrolPath.length;
     guard.wait=guard.speed;
   }else{
     const candidates=dirs.map(([dx,dy],i)=>({x:guard.x+dx,y:guard.y+dy,i})).filter(p=>tile(this.map,p.x,p.y)!=='#');let options=candidates.filter(p=>p.i!==(guard.route+2)%4);if(!options.length)options=candidates;const p=options[Math.floor(this.time+guard.home.x)%options.length];if(p){guard.route=p.i;Object.assign(guard,{x:p.x,y:p.y})}guard.wait=guard.speed;
   }
   this.collision();if(this.status!=='play')break;
 }
 if(this.status==='play'&&this.skillFx?.bell)this.skillTick();
 }
}
const api={Game,reading,route,canTarget,echoDelay,tideOpen,levels,modes,dirs,key,tile,flood,nextStep,acousticCell,materials};if(typeof module!=='undefined')module.exports=api;else root.Echo=api;
})(globalThis);
