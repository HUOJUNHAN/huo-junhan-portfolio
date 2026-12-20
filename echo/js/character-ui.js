'use strict';
/* The stage selects the same nine heroes that the game uses. */
function updateCharacterLabel(){const c=EchoCharacters.get(selectedCharacter);$('selected-character-label').textContent=c.name+' · '+c.skill;$('home-portrait').src=imageURL('hero-'+c.id.slice(-2)+'.webp')}
const skillMarks=[
 ['随行照亮 6 格','M16 3l4 6 5 2-2 13-7 4-7-4-2-13 5-2zM7 11h18M9 23h14m-7-9 2 4-2 3-2-3z'],
 ['定住附近听守','M5 23q4-4 4-10a7 7 0 0 1 14 0q0 6 4 10zM13 26q3 5 6 0M16 3v3M3 13l2-5m22 0 2 5'],
 ['标出目标路线','M16 2 27 15 16 30 5 15zM16 2l-5 13 5 15 5-15zM5 15h22'],
 ['照亮目标周围','M6 25Q2 10 15 9L27 4q0 21-17 21zM5 28 21 12M13 20l-1-6m1 6h7'],
 ['下一声 +4 格','M3 11q7 5 0 10m6-14q11 9 0 18M15 3q15 13 0 26m6-13h9l-4-4m4 4-4 4'],
 ['重置或免冷却','M5 13a11 11 0 0 1 20-4l1-5m-1 5-5 1M27 19A11 11 0 0 1 7 23l-1 5m1-5 5-1m6-15-7 10h6l-3 8 8-11h-6z'],
 ['静默发声 5 秒','M16 15Q2-1 3 12q0 6 8 6-7 4-3 8 4 3 8-6 4 9 8 6 4-4-3-8 8 0 8-6 1-13-13 3zM13 5l3 6 3-6m-3 9v8'],
 ['重亮已知道路','M4 7q6-2 12 2 6-4 12-2v18q-6-2-12 2-6-4-12-2zM16 9v18M8 13l4 1m-4 4 4 1m8-5 4-1m-4 6 4-1'],
 ['前方诱饵 3 格','M16 29 8 16A9 9 0 1 1 24 16zM16 7l4 5-4 5-4-5zM8 23q-14 5 3 6m13-6q14 5-3 6']
];
function syncSkill(){
 if(!game)return;
 const c=EchoCharacters.get(game.character),fx=game.skillFx,button=$('skill');
 const left=Math.max(0,game.skillReadyAt-game.time),active=game.skillUntil>game.time;
 const [prompt,path]=skillMarks[Number(c.id.slice(-2))-1];
 if(button.dataset.hero!==c.id){
  button.dataset.hero=c.id;
  button.style.setProperty('--skill-color',c.color);
  $('skill-icon').setAttribute('d',path);putText('skill-label',c.skill);
  button.title=c.name+' · '+c.description+' '+c.limit;
 }
 const until=active?game.skillUntil-game.time:left;
 const state=active?(fx?.waiting?'待触发 ':'生效 ')+Math.ceil(until)+'s':left>0?'冷却 '+Math.ceil(left)+'s':(matchMedia('(pointer: coarse)').matches?'技能':'技能 · R');
 let hint=active||fx?.noticeUntil>game.time?fx.title:prompt;
 if(!active&&(!fx||!(fx.noticeUntil>game.time))){
  if(c.id==='codex-02'&&!game.guards.length)hint='静默照亮 5 格';
  if(c.id==='codex-06')hint=game.cooldown>0||game.decoyCooldown>0?'立即重置冷却':'下次免冷却';
  if((c.id==='codex-03'||c.id==='codex-04')&&game.relays.every(r=>r.active))hint=c.id==='codex-03'?'标出出口路线':'照亮出口周围';
 }
 button.disabled=game.status!=='play'||left>0;
 button.classList.toggle('skill-active',active);
 button.classList.toggle('skill-ready',left===0);
 const fill=active?until/Math.max(.1,game.skillUntil-fx.at):1-left/c.cooldown;
 button.style.setProperty('--skill-fill',Math.round(100*Math.max(0,Math.min(1,fill)))+'%');
 putText('skill-state',state);putText('skill-hint',hint);
 button.setAttribute('aria-label',c.name+'技能 '+c.skill+'，'+state+'，'+hint);
}
$('skill').onclick=()=>{if(screen==='game'&&!modal.open&&game?.useSkill()){sync();canvas.focus({preventScroll:true})}};
updateCharacterLabel();window.EchoCharacterUI={syncSkill,updateCharacterLabel};
