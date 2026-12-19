/* The nine playable heroes; abilities never override a chapter's puzzle rules. */
(function(root){'use strict';
const list=[
 {id:'codex-01',name:'旅者',english:'THE TRAVELER',role:'探索',color:'#d4b578',skill:'路迹',cooldown:18,duration:5,description:'5 秒内，灯光随你移动，照亮沿路 6 格。',limit:'不会发声、唤醒植物或惊动听守。',story:'提灯追寻遗迹中的失落旋律。',music:'chapter-01'},
 {id:'codex-02',name:'铃兰',english:'THE FLOWER GUIDE',role:'治愈 / 引导',color:'#c2a5dd',skill:'安铃',cooldown:20,duration:3,description:'5 秒内，听守进入沿路 5 格时定身 3 秒。',limit:'未触发时返还冷却。无听守时照路，定身后仍要避让。',story:'以花铃和微光安抚紊乱的回声。',music:'chapter-02'},
 {id:'codex-03',name:'棱音',english:'THE RECORDER',role:'记录 / 解析',color:'#9dbfdf',skill:'析声',cooldown:20,duration:6,description:'6 秒内跟随目标指路。需要回声时指向发声点。',limit:'路线不会自动避开听守，也不会唤醒植物。',story:'采集并解析声波碎片的机械记录员。',music:'chapter-03'},
 {id:'codex-04',name:'露希',english:'THE FOREST LISTENER',role:'自然 / 共鸣',color:'#a9c18d',skill:'绿语',cooldown:20,duration:6,description:'照亮目标周围 2 格，标出特殊发声点，持续 6 秒。',limit:'只标出位置，仍需发声唤醒植物。',story:'聆听植物与土地留下的低语。',music:'chapter-04'},
 {id:'codex-05',name:'莱恩',english:'THE RESEARCHER',role:'研究 / 支援',color:'#8eaed3',skill:'远析',cooldown:16,duration:8,description:'8 秒内的下一次发声，沿通道多传播 4 格。',limit:'未发声会返还冷却。仍要满足音调与回声条件。',story:'把复杂声纹化作可以辨认的线索。',music:'chapter-05'},
 {id:'codex-06',name:'澜',english:'THE ENGINEER',role:'技术 / 修复',color:'#8ac4dc',skill:'快修',cooldown:24,duration:0,description:'重置发声和诱饵冷却。都已就绪时，8 秒内下一次免冷却。',limit:'未使用会返还冷却。第一章不能放普通诱饵。',story:'用工具和蓝色能量修复失灵的装置。',music:'chapter-06'},
 {id:'codex-07',name:'琳',english:'THE RESONANCE GUIDE',role:'声纹 / 引导',color:'#d1a9e7',skill:'静响',cooldown:20,duration:5,description:'5 秒内发声不会引来听守，移动时照亮身边 3 格。',limit:'不会解除已有追踪，诱饵仍会被听见。',story:'以蝶光与铃音编织记忆路径。',music:'chapter-07'},
 {id:'codex-08',name:'夜珂',english:'THE ARCHIVIST',role:'记忆 / 档案',color:'#b39ad4',skill:'余忆',cooldown:18,duration:6,description:'重新照亮已经探索过的地图，持续 6 秒。',limit:'不会揭示尚未探索的道路或唤醒植物。',story:'守护被封存的故事与禁忌旋律。',music:'chapter-08'},
 {id:'codex-09',name:'淮绪',english:'THE BOUNDARY KEEPER',role:'守护 / 谜团',color:'#9bb4d8',skill:'界标',cooldown:22,duration:0,description:'在前方最多 3 格处引响诱饵，探路并吸引听守。',limit:'不唤醒植物。遇墙时改放到相邻通道。',story:'守望现实与回声世界的交界。',music:'chapter-01'}
];
const aliases={moss:'codex-01',mist:'codex-07',crystal:'codex-05'};
const get=id=>list.find(x=>x.id===(aliases[id]||id))||list[0];
function load(storage){try{return get(storage?.getItem('echo-character-v1')).id}catch{return list[0].id}}
function save(storage,id){const value=get(id).id;try{storage?.setItem('echo-character-v1',value)}catch{}return value}
function install(Echo){
 const G=Echo.Game;if(G.prototype.useSkill)return;
 function illuminate(g,keys){
  const fx=g.skillFx;
  fx.tiles=[];
  for(const k of keys){
   g.seen.add(k);
   g.flash.set(k,Math.max(g.flash.get(k)||0,g.skillUntil));
   const [x,y]=k.split(',').map(Number);
   if(Echo.tile(g.map,x,y)!=='#')fx.tiles.push(k);
  }
 }
 function notify(g,title,kind){
  Object.assign(g.skillFx,{title,kind,waiting:false,noticeUntil:g.time+1.8});
  g.skillUntil=g.time;
 }
 // Refresh the marker after a step or a successful resonance. Never extend the timer.
 function updateLocator(g,fx){
  const info=Echo.reading(g,true),target=info.target;
  if(!target){g.skillReadyAt=g.time;notify(g,'暂时没有目标','refund');return}
  const spot=info.castSpot;
  fx.target={x:target.x,y:target.y};
  fx.castSpot=spot||null;
  if(fx.kind==='route'){
   const dest=spot||target,path=Echo.route(g,dest,info.dir);
   const head=spot?'发声点':info.done?'出口':'植物';
   fx.title=head+' · '+(path.length-1)+' 格';
   illuminate(g,path);
   // The plant can be beyond the last step of the playable route.
   const k=Echo.key(target.x,target.y);
   g.seen.add(k);g.flash.set(k,Math.max(g.flash.get(k)||0,g.skillUntil));
  }else{
   fx.title=info.done?'出口已标出':spot?'发声点已标出':'植物已标出';
   const keys=Echo.flood(g.map,target.x,target.y,2,true);
   if(spot)keys.set(Echo.key(spot.x,spot.y),0);
   illuminate(g,keys.keys());
  }
 }
 // Follow the hero by tile. Only a pending bell checks moving guards between steps.
 G.prototype.skillTick=function(force=false){
  const fx=this.skillFx;
  if(!fx)return;
  if(this.skillUntil<=this.time){
   if(fx.waiting){
    this.skillReadyAt=this.time;
    this.rangeCharge=false;
    notify(this,'未触发 · 已返还','refund');
   }
   return;
  }
  const p=this.player,here=Echo.key(p.x,p.y);
  if(fx.kind==='route'||fx.kind==='plant'){
   if(force||fx.from!==here){
    fx.from=here;
    updateLocator(this,fx);
   }
   return;
  }
  if(!fx.follow&&!fx.bell)return;
  if(here!==fx.from){
   fx.from=here;
   if(fx.follow)illuminate(this,Echo.flood(this.map,p.x,p.y,fx.follow,true).keys());
   if(fx.bell)fx.reach=Echo.flood(this.map,p.x,p.y,5);
  }
  if(!fx.bell)return;
  const caught=this.guards.filter(h=>fx.reach.has(Echo.key(h.x,h.y)));
  if(!caught.length)return;
  this.skillUntil=this.time+3;
  for(const h of caught){
   h.heldUntil=Math.max(h.heldUntil||0,this.skillUntil);
   this.seen.add(Echo.key(h.x,h.y));
   this.flash.set(Echo.key(h.x,h.y),Math.max(this.skillUntil,this.flash.get(Echo.key(h.x,h.y))||0));
  }
  Object.assign(fx,{kind:'held',bell:false,waiting:false,x:p.x,y:p.y,at:this.time,title:'定住 '+caught.length+' 位 · 绕行',tiles:caught.map(h=>Echo.key(h.x,h.y))});
 };
 // Spend a reserve only after a real player action has succeeded.
 G.prototype.consumeSkill=function(action,boost){
  const fx=this.skillFx;
  if(!fx?.waiting)return;
  if(boost&&fx.kind==='range')notify(this,'这一声 +4 格','used');
  if(fx.kind==='reserve'&&this.time<this.skillUntil){
   fx.action=action;
   if(action==='pulse')this.cooldown=0;else this.decoyCooldown=0;
   notify(this,action==='pulse'?'可立即再发声':'可再放诱饵','used');
  }
 };
 G.prototype.useSkill=function(){
  if(this.status!=='play')return false;
  this.skillTick();
  if(this.skillReadyAt>this.time)return false;
  const c=get(this.character),p=this.player;
  this.character=c.id;
  this.skillAt=this.time;
  this.skillReadyAt=this.time+c.cooldown;
  this.skillUntil=this.time+c.duration;
  this.skillUses++;
  const fx=this.skillFx={id:c.id,at:this.time,x:p.x,y:p.y,tiles:[],target:null,waiting:false};
  switch(c.id){
   case'codex-01':
    Object.assign(fx,{kind:'light',follow:6,title:'随行照亮 6 格'});break;
   case'codex-02':
    this.skillUntil=this.time+5;
    if(!this.guards.length){
     Object.assign(fx,{kind:'light',title:'无听守 · 照路'});
     illuminate(this,Echo.flood(this.map,p.x,p.y,5,true).keys());
    }else Object.assign(fx,{kind:'primed',waiting:true,bell:true,title:'等听守靠近'});
    break;
   case'codex-03':fx.kind='route';break;
   case'codex-04':fx.kind='plant';break;
   case'codex-05':
    this.rangeCharge=true;
    Object.assign(fx,{kind:'range',waiting:true,title:'下一声 +4 格'});break;
   case'codex-06':
    if(this.cooldown>0||this.decoyCooldown>0){
     this.cooldown=this.decoyCooldown=0;
     notify(this,'冷却已重置','repair');
    }else{
     this.skillUntil=this.time+8;
     Object.assign(fx,{kind:'reserve',waiting:true,title:'下一次免冷却'});
    }
    break;
   case'codex-07':
    Object.assign(fx,{kind:'quiet',follow:3,title:'发声不惊动'});break;
   case'codex-08':
    illuminate(this,[...this.seen]);
    fx.kind='recall';fx.title='重亮 '+fx.tiles.length+' 格';break;
   case'codex-09':{
    let target={...p},dir=this.facing,n=0;
    const [dx,dy]=Echo.dirs[dir];
    while(n<3&&Echo.tile(this.map,target.x+dx,target.y+dy)!=='#'){target.x+=dx;target.y+=dy;n++}
    if(!n){
     dir=Echo.dirs.findIndex(([x,y])=>Echo.tile(this.map,p.x+x,p.y+y)!=='#');
     if(dir>=0){const [x,y]=Echo.dirs[dir];target={x:p.x+x,y:p.y+y};n=1}
    }
    fx.target=target;
    this.pulse(this.stage===0?0:1,target,true);
    fx.rootId=this.waveId;
    notify(this,'诱饵 '+('↑→↓←'[dir]||'')+' '+n+' 格','decoy');
    break;
   }
  }
  this.skillTick();
  this.emit('skill',{character:c.id,skill:c.skill});return true;
 };
}
const api={list,get,load,save,install};if(typeof module!=='undefined')module.exports=api;else{root.EchoCharacters=api;install(root.Echo)}
})(globalThis);
