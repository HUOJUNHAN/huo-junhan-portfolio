'use strict';
(function(){
  const canvas=document.getElementById('codex-3d-canvas'),status=document.getElementById('codex-3d-status'),level=document.getElementById('codex-3d-zoom');
  const state={id:null,yaw:0,pitch:0,zoom:1,pan:0,ready:false},pointers=new Map();
  let generation=0,pinchDistance=0;
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  function redraw(){if(state.zoom===1)state.pan=0;level.textContent=Math.round(state.zoom*100)+'%';if(state.ready&&!EchoModels.drawCodex(canvas,'codex-'+state.id,state.yaw,state.pitch,state.zoom,state.pan)){state.ready=false;status.dataset.state='unavailable';status.textContent='3D 暂不可用，请查看下方完整设定图。'}}
  async function show(id){const serial=++generation;state.id=id;state.yaw=-.25;state.pitch=0;state.zoom=1;state.pan=0;state.ready=false;pointers.clear();pinchDistance=0;canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);level.textContent='100%';status.dataset.state='loading';status.textContent='正在加载 3D 角色…';const loaded=await EchoModels.load('codex-'+id);if(serial!==generation)return;state.ready=!!loaded&&EchoModels.available();status.dataset.state=state.ready?'ready':'unavailable';status.textContent=state.ready?'横向拖动旋转 · 双指或按钮缩放 · 放大后上下拖动看细节':'3D 暂不可用，请查看下方完整设定图。';redraw()}
  function perform(action){if(!state.ready)return;if(action==='left')state.yaw-=Math.PI/6;if(action==='right')state.yaw+=Math.PI/6;if(action==='zoom-in')state.zoom=clamp(state.zoom+.25,1,2.5);if(action==='zoom-out')state.zoom=clamp(state.zoom-.25,1,2.5);if(action==='reset'){state.yaw=0;state.pitch=0;state.zoom=1;state.pan=0}redraw()}
  document.querySelectorAll('[data-model-action]').forEach(b=>b.addEventListener('click',()=>perform(b.dataset.modelAction)));
  function distance(){const a=[...pointers.values()];return a.length<2?0:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)}
  canvas.addEventListener('pointerdown',e=>{if(!state.ready)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);pinchDistance=distance();e.preventDefault()});
  canvas.addEventListener('pointermove',e=>{const old=pointers.get(e.pointerId);if(!old||!state.ready)return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1){state.yaw+=(e.clientX-old.x)*.012;if(state.zoom>1)state.pan=clamp(state.pan+(e.clientY-old.y)*.007/state.zoom,-1.1,1.1);else state.pitch=clamp(state.pitch+(e.clientY-old.y)*.005,-.3,.3)}else{const d=distance();if(pinchDistance>0&&d>0)state.zoom=clamp(state.zoom*d/pinchDistance,1,2.5);pinchDistance=d}redraw();e.preventDefault()});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>{pointers.delete(e.pointerId);pinchDistance=distance()});
  canvas.addEventListener('wheel',e=>{if(!state.ready)return;state.zoom=clamp(state.zoom+(e.deltaY<0?.15:-.15),1,2.5);redraw();e.preventDefault()},{passive:false});
  canvas.addEventListener('keydown',e=>{const action={ArrowLeft:'left',ArrowRight:'right','+':'zoom-in','=':'zoom-in','-':'zoom-out','0':'reset'}[e.key];if(action){perform(action);e.preventDefault()}});
  window.EchoCodex3D={show,perform,get state(){return {...state}}};
})();
