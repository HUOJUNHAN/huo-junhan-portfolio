/* A tactile, fog-bound garden. Visibility comes only from explored cells and travelling sound. */
const Scene={
  owner:null,terrain:null,layer:document.createElement('canvas'),mask:document.createElement('canvas'),camera:null,unit:112,
  random(x,y,n=0){const v=Math.sin(x*127.1+y*311.7+n*74.7)*43758.5453;return v-Math.floor(v)},
  fern(c,x,y,size,angle,color){
    c.save();c.translate(x,y);c.rotate(angle);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=Math.max(.6,size*.025);
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-size*.1,-size*.5,size*.14,-size);c.stroke();
    for(let i=1;i<8;i++){const t=i/8,yy=-size*t,xx=size*.14*t*t,leaf=size*.26*Math.sin(t*Math.PI);for(const side of [-1,1]){c.beginPath();c.moveTo(xx,yy);c.quadraticCurveTo(xx+side*leaf,yy+size*.04,xx+side*leaf*.9,yy-size*.16);c.quadraticCurveTo(xx+side*leaf*.3,yy-size*.1,xx,yy);c.fill()}}
    c.restore();
  },
  build(g){
    const t=this.unit,world=document.createElement('canvas');world.width=g.width*t;world.height=g.height*t;const c=world.getContext('2d');c.fillStyle='#101b18';c.fillRect(0,0,world.width,world.height);
    // Low, rounded moss-covered boulders frame the route without forming a grid.
    for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++)if(tile(g.map,x,y)==='#'){
      const material=Echo.acousticCell(g.map,x,y).material;
      c.fillStyle='#1a2b22';c.fillRect(x*t,y*t,t,t);
      for(let n=0;n<2;n++){const rx=(x+.18+this.random(x,y,n)*.64)*t,ry=(y+.18+this.random(y,x,n+2)*.64)*t,r=t*(.28+this.random(x,y,n+4)*.2),points=[];for(let j=0;j<7;j++){const a=j*Math.PI*2/7,rr=r*(.58+this.random(x+n,y+j,n+30)*.68);points.push([rx+Math.cos(a)*rr,ry+Math.sin(a)*rr*.67])}const shade=c.createLinearGradient(rx-r,ry-r,rx+r,ry+r);shade.addColorStop(0,material==='moss'?'#344938':material==='root'?'#3d4435':'#36483a');shade.addColorStop(.6,'#273a2e');shade.addColorStop(1,'#1a2c23');c.fillStyle=shade;c.beginPath();c.moveTo(points[0][0],points[0][1]);for(let j=1;j<7;j++)c.lineTo(points[j][0],points[j][1]);c.closePath();c.fill();c.strokeStyle='#95a87e20';c.lineWidth=1;c.stroke();}
      for(let n=0;n<3;n++)this.fern(c,(x+this.random(x,y,n+10))*t,(y+this.random(y,x,n+12))*t,t*(.16+this.random(x,y,n+15)*.24),this.random(x,y,n+20)*6.28,['#506a4d','#5a7050','#3c5541'][n]);
      for(let n=0;n<7;n++){c.fillStyle=n%3?'#93a67924':'#c5b8911c';c.beginPath();c.ellipse((x+this.random(x,y,n+46))*t,(y+this.random(y,x,n+56))*t,1.5+this.random(x,y,n+66)*2,1,0,0,6.28);c.fill()}
      c.strokeStyle='#a0ad8140';c.lineWidth=1.2;c.beginPath();c.moveTo(x*t+t*.1,y*t+t*.78);c.bezierCurveTo(x*t+t*.25,y*t+t*.48,x*t+t*.58,y*t+t*.72,x*t+t*.72,y*t+t*.38);c.stroke();
    }
    const path=new Path2D();
    for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++)if(tile(g.map,x,y)!=='#'){
      path.roundRect((x+.06)*t,(y+.06)*t,t*.88,t*.88,t*.19);
      if(tile(g.map,x+1,y)!=='#')path.rect((x+.5)*t,(y+.1)*t,t,t*.8);
      if(tile(g.map,x,y+1)!=='#')path.rect((x+.1)*t,(y+.5)*t,t*.8,t);
      if(tile(g.map,x+1,y)!=='#'&&tile(g.map,x,y+1)!=='#'&&tile(g.map,x+1,y+1)!=='#')path.rect((x+.5)*t,(y+.5)*t,t,t);
    }
    // One composite silhouette keeps the lip continuous across turns.
    c.save();c.shadowColor='#010c0c';c.shadowBlur=24;c.shadowOffsetY=12;
    c.fillStyle='#0a1614';c.fill(path);c.restore();
    for(const [offset,color] of [[12,'#10231d'],[9,'#344b38'],[5,'#62755a'],[1,'#192e29'],[-2,'#9eb187']]){
      c.save();c.translate(0,offset);c.fillStyle=color;c.fill(path);c.restore();
    }
    c.save();c.clip(path);const texture=assets['floor-texture'];
    if(texture?.complete&&texture.naturalWidth){const pattern=c.createPattern(texture,'repeat');pattern.setTransform(new DOMMatrix().scale(.51));c.fillStyle=pattern;}else c.fillStyle='#849678';
    c.fillRect(0,0,world.width,world.height);
    c.fillStyle=['#2a5039a0','#273954a8','#244547a8','#165161a8','#56432698','#2e4e58a3','#4c394795','#2a4248a6'][g.stage]||'#25483996';
    c.fillRect(0,0,world.width,world.height);
    c.save();c.globalCompositeOperation='screen';c.fillStyle='#203129';c.fillRect(0,0,world.width,world.height);c.restore();
    for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++)if(tile(g.map,x,y)!=='#'){
      const px=(x+.24+this.random(x,y,40)*.5)*t,py=(y+.24+this.random(x,y,41)*.5)*t;c.save();c.translate(px,py);c.rotate((this.random(x,y,42)-.5)*.8);const stone=c.createRadialGradient(-t*.1,-t*.09,0,0,0,t*.47);stone.addColorStop(0,'#c5c5a82b');stone.addColorStop(1,'#64735e08');c.fillStyle=stone;c.beginPath();c.ellipse(0,0,t*(.27+this.random(x,y,43)*.13),t*(.17+this.random(x,y,44)*.09),0,0,6.28);c.fill();c.strokeStyle='#d8d1a52c';c.lineWidth=1.2;c.beginPath();c.arc(0,0,t*.29,Math.PI*1.1,Math.PI*1.68);c.stroke();c.restore();
      for(let n=0;n<4;n++){const px=(x+this.random(x,y,n))*t,py=(y+this.random(y,x,n+5))*t;c.fillStyle=n===1?'#b8a4cc66':'#eee0b63b';c.beginPath();c.ellipse(px,py,1+n*.3,2+n*.4,this.random(x,y,n)*6,0,6.28);c.fill()}
      if(this.random(x,y,28)>.78){const px=(x+.23)*t,py=(y+.75)*t;c.strokeStyle='#ad9b8055';c.lineWidth=2;c.beginPath();c.moveTo(px,py);c.lineTo(px,py-8);c.moveTo(px+9,py+3);c.lineTo(px+9,py-4);c.stroke();c.fillStyle='#b8a1d077';c.beginPath();c.ellipse(px,py-8,6,3,0,Math.PI,0);c.ellipse(px+9,py-4,4,2,0,Math.PI,0);c.fill()}
      if(this.random(x,y,31)>.83){c.fillStyle='#c2ad7c66';c.beginPath();c.ellipse((x+.7)*t,(y+.28)*t,8,3,this.random(x,y,33)*6,0,6.28);c.fill()}
    }
    // Bevel and moss sit only on exposed edges. Occasional worn joints
    // separate sections of paving without turning the path into a grid.
    for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++)if(tile(g.map,x,y)!=='#'){
      const u=(x+.5)*t,v=(y+.5)*t;
      for(const [i,[dx,dy]]of dirs.entries()){
        c.save();c.translate(u,v);c.rotate(i*Math.PI/2);
        if(tile(g.map,x+dx,y+dy)==='#'){
          const edge=c.createLinearGradient(0,-t*.45,0,-t*.14);
          edge.addColorStop(0,'#10241fd1');edge.addColorStop(.45,'#213b3270');edge.addColorStop(1,'#28322b00');
          c.fillStyle=edge;c.fillRect(-t*.5,-t*.45,t,.31*t);
          c.strokeStyle=i===2?'#ceb778a8':'#c3ddaaa2';c.lineWidth=2;
          c.beginPath();c.moveTo(-t*.38,-t*.355);c.quadraticCurveTo(t*.05,-t*.41,t*.37,-t*.355);c.stroke();
          for(let n=0;n<13;n++){
            const a=this.random(x,i+y,113+n),b=this.random(y,x+i,290+n);
            c.fillStyle=['#b8bb70a8','#4e7c4dde','#1d4a39d8','#93ae6999'][n%4];
            c.beginPath();c.ellipse((a-.5)*t,(-.39+.1*b)*t,3+b*6,1.5+b*2,a*3.14,0,6.28);c.fill();
          }
        }else if(i<2&&this.random(x,y,i+99)>.21){
          const k=(this.random(x,y,i+77)-.5)*.15*t;
          for(const [a,shade] of [[1,'#c6d8a656'],[-1,'#102e2ad0']]){
            c.strokeStyle=shade;c.lineWidth=1.9;c.beginPath();
            c.moveTo(-t*.39,-t*.50+a);c.lineTo(-t*.22,-t*.5+k+a);c.lineTo(t*.13,-t*.52+a);c.lineTo(t*.41,-t*.5-k*.8+a);c.stroke();
          }
        }
        c.restore();
      }
    }
    c.restore();
    this.blooms=new WeakMap();
    this.terrain=world;this.owner=g;this.camera=null;this.playerMotion=null;this.cameraTime=null;this.textureReady=!!texture?.naturalWidth;
  },
  glow(c,x,y,r,color,alpha=1){c.save();c.globalAlpha=alpha;const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,color);gr.addColorStop(1,'transparent');c.fillStyle=gr;c.fillRect(x-r,y-r,r*2,r*2);c.restore()},
  // Only the presentation is interpolated: the simulation, collision and sounds
  // continue to use the exact grid position. Every segment joins adjacent cells,
  // so turning a corner cannot cut diagonally across a wall.
  visualPlayer(g,reduce=false){
    const now=Number.isFinite(g.time)?g.time:0,target={x:g.player.x,y:g.player.y};let m=this.playerMotion;
    if(!m||m.owner!==g||reduce||g.status!=='play'||now<m.lastTime){
      this.playerMotion={owner:g,from:target,to:target,start:now,lastTime:now};
      return {...target,moving:false};
    }
    if(target.x!==m.to.x||target.y!==m.to.y){
      const distance=Math.abs(target.x-m.to.x)+Math.abs(target.y-m.to.y);
      const elapsed=Math.max(0,Math.min(.14,.14-(Number.isFinite(g.stepCooldown)?g.stepCooldown:0)));
      m.from=distance===1?m.to:target;m.to=target;m.start=distance===1?now-elapsed:now-.14;
    }
    m.lastTime=now;const t=Math.max(0,Math.min(1,(now-m.start)/.14));
    return {x:m.from.x+(m.to.x-m.from.x)*t,y:m.from.y+(m.to.y-m.from.y)*t,moving:t<1&&(m.from.x!==m.to.x||m.from.y!==m.to.y)};
  },
  followCamera(target,now,snap=false){
    const dt=this.cameraTime===null||now<this.cameraTime?0:Math.max(0,Math.min(.1,now-this.cameraTime));this.cameraTime=now;
    if(!this.camera||!Number.isFinite(this.camera.x)||!Number.isFinite(this.camera.y)||snap)this.camera={...target};
    else{const blend=1-Math.exp(-20*dt);this.camera.x+=(target.x-this.camera.x)*blend;this.camera.y+=(target.y-this.camera.y)*blend}
    return this.camera;
  },
  // Cache scenery at viewport resolution. It contains no maze data.
  backdrop(g,w,h,dpr,art,small){
    const scene=document.createElement('canvas');scene.width=w;scene.height=h;
    const c=scene.getContext('2d');
    c.fillStyle='#0b211e';c.fillRect(0,0,w,h);
    if(art?.complete&&art.naturalWidth){
      const sx=art.naturalWidth*.36,sw=art.naturalWidth-sx,sh=art.naturalHeight;
      const scale=Math.max(w/sw,h/sh),aw=sw*scale,ah=sh*scale;
      c.globalAlpha=g.stage===1?.71:g.stage>=4?.46:.57;
      c.drawImage(art,sx,0,sw,sh,(w-aw)/2,(h-ah)*.41,aw,ah);c.globalAlpha=1;
    }
    const veil=c.createLinearGradient(0,0,0,h);
    veil.addColorStop(0,'#05141688');veil.addColorStop(.32,'#06181842');veil.addColorStop(.69,'#081d1a6b');veil.addColorStop(1,'#031213bd');
    c.fillStyle=veil;c.fillRect(0,0,w,h);
    this.glow(c,w*.46,h*.51,Math.max(w*.33,h*.8),'#001714',.65);
    const vignette=c.createRadialGradient(w*.49,h*.48,h*.16,w*.5,h*.5,Math.max(w*.59,h*.76));
    vignette.addColorStop(0,'transparent');vignette.addColorStop(.72,'#05171632');vignette.addColorStop(1,'#030b0bf5');c.fillStyle=vignette;c.fillRect(0,0,w,h);
    // Foreground layers frame the illuminated stone. No icons sit in this pass.
    const size=Math.min(h*.35,w*.17);
    for(const side of [-1,1])for(let j=0;j<15;j++){
      const high=j%4===1,x=(side===1?w:0)+size*side*this.random(j,33)*.38;
      const y=high?-size*.16:h*(1-this.random(j,57)*.84)+size*.46;
      const scale=size*(.43+this.random(j,23)*1.33);
      const angle=side*((high?Math.PI:0)+(high?1:-1)*(.19+this.random(j,52)*1.05));
      this.fern(c,x,y,scale,angle,['#142923f0','#43614f6e','#091c1bd1','#77976052'][j%4]);
    }
    this.scenery=scene;this.backdropOwner=g;this.artSource=art?.naturalWidth;
  },
  // All marks sit below waves, objectives, the traveller and interaction prompts.
  skillEffect(g,visible,pos,playerX,playerY,cell,dpr,w,h){
    const fx=g.skillFx;
    if(!fx||fx.id!==g.character||fx.kind==='refund')return;
    const age=g.time-fx.at,instant=fx.kind==='repair'||fx.kind==='decoy';
    const remaining=(instant?fx.at+1.25:g.skillUntil)-g.time;
    if(age<0||remaining<=0||(fx.id==='codex-05'&&!g.rangeCharge))return;
    const still=settings.reduce,t=still ? .48:age,fade=still?1:Math.min(1,remaining*3),
      tone=EchoCharacters.get(fx.id).color,pi=Math.PI,beat=.5+.5*Math.sin(t*4);
    ctx.save();
    ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=tone;ctx.fillStyle=tone;
    ctx.lineWidth=1.6*dpr;ctx.globalAlpha=.85*fade;
    const dot=(x,y,r)=>{ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill()};
    const ring=(x,y,r,v,a=0,from=0,to=2*pi)=>{
      ctx.beginPath();ctx.ellipse(x,y,r,v,a,from,to);ctx.stroke();
    };
    const star=(x,y,r)=>{
      ctx.beginPath();
      for(let i=0;i<8;i++){
        const a=i*pi/4,s=i%2?r*.28:r;
        ctx.lineTo(x+Math.cos(a)*s,y+Math.sin(a)*s*1.4);
      }
      ctx.closePath();ctx.fill();
    };
    const leaf=(x,y,a,r)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();
      ctx.moveTo(0,0);ctx.quadraticCurveTo(-r*.7,-r*.65,0,-r);
      ctx.quadraticCurveTo(r*.7,-r*.65,0,0);ctx.fill();ctx.restore();
    };
    // Never bridge an unseen cell or a wall, even if a cast's target is known.
    const lit=(x,y)=>visible.has(key(x,y))&&tile(g.map,x,y)!=='#';
    let previous=null;
    for(const k of (fx.id==='codex-07'?[]:fx.tiles||[])){
      const [x,y]=k.split(',').map(Number),[px,py]=pos(x,y);
      if(px< -cell||py< -cell||px>w+cell||py>h+cell||!lit(x,y)){previous=null;continue}
      const phase=(t*1.12+this.random(x,y))%1;
      ctx.globalAlpha=fade*(.46+.28*Math.sin(phase*2*pi));
      switch(fx.id){
        case 'codex-01':
          this.glow(ctx,px,py,cell*.43,'#ffcd67',.28*fade);
          ctx.fillStyle='#fff4ba';star(px,py,Math.max(3*dpr,.075*cell));break;
        case 'codex-02':
          ring(px,py,cell*.15,cell*.074);dot(px,py,2*dpr);break;
        case 'codex-03':
          if(previous&&Math.abs(previous.x-x)+Math.abs(previous.y-y)===1){
            ctx.globalAlpha=fade*.86;ctx.strokeStyle='#94e1ff';ctx.fillStyle='#eafcff';
            ctx.beginPath();ctx.moveTo(previous.px,previous.py);ctx.lineTo(px,py);ctx.stroke();
            const f=(t*1.7)%1;
            dot(previous.px+(px-previous.px)*f,previous.py+(py-previous.py)*f,2.7*dpr);
          }
          previous={x,y,px,py};break;
        case 'codex-04':
          ctx.fillStyle='#ccff9f';leaf(px,py,-.85,cell*.13);leaf(px,py,.54,cell*.18);break;
        case 'codex-08':
          ctx.fillStyle='#e6d3ff';star(px+cell*.18,py+(.25-phase*.48)*cell,cell*.06);break;
      }
    }
    if(fx.target&&lit(fx.target.x,fx.target.y)){
      const [x,y]=pos(fx.target.x,fx.target.y);
      ctx.globalAlpha=.95*fade;
      if(fx.id==='codex-04'){
        for(let i=0;i<8;i++){
          const a=i*pi/4+t*.33;
          leaf(x+Math.sin(a)*cell*.35,y-Math.cos(a)*cell*.35,a+.58,cell*.16);
        }
      }else if(fx.id==='codex-09'){
        this.glow(ctx,x,y,cell*.64,'#79dfff',.52*fade);
        ring(x,y,cell*(.38+.12*beat),cell*.19);
        ctx.fillStyle='#dcfaff';star(x,y,cell*.16);
      }
    }
    // Use cell units for silhouettes but keep strokes legible on compact screens.
    this.glow(ctx,playerX,playerY,cell*.95,tone,(.24+.12*beat)*fade);
    ctx.translate(playerX,playerY+cell*.24);ctx.scale(cell,cell);
    ctx.lineWidth=1.7*dpr/cell;ctx.shadowColor=tone;ctx.shadowBlur=5*dpr;
    ctx.fillStyle='#fffbe9';ctx.globalAlpha=.94*fade;
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      switch(fx.id){
        case 'codex-01':
          ring(0,0,.53,.19,0,-1.4,1.4);star(.53,-.05-.14*beat,.094);break;
        case 'codex-02':
          ring(.46,-.15,.17,.085);ring(.46,-.15,.24,.13);
          ctx.beginPath();ctx.arc(.46,-.21,.105,pi,2*pi);ctx.lineTo(.59,-.14);ctx.lineTo(.33,-.14);ctx.closePath();ctx.stroke();
          dot(.46,-.11,.034);break;
        case 'codex-03':
          for(let i=0;i<2;i++){
            const a=.33+i*.11+.06*beat;
            ctx.beginPath();ctx.moveTo(a,-.27);ctx.lineTo(a+.135,-.10);ctx.lineTo(a,.07);ctx.stroke();
          }
          break;
        case 'codex-04':
          ctx.fillStyle='#d5ffad';leaf(.32,.04,1.68,.22);leaf(.32,.04,.58+.26*beat,.37);break;
        case 'codex-05':
          for(let i=0;i<3;i++)ring(0,-.27,.39+i*.14+.05*beat,.25+i*.15,0,-.86,.86);
          break;
        case 'codex-06':
          ring(0,0,.59,.23,0,.06,1.32);
          ctx.translate(.48,-.22);ctx.rotate(t*2.4);
          ctx.strokeStyle='#bdeeff';ring(0,0,.145,.145,0,.65,pi*2);
          ctx.beginPath();ctx.moveTo(.07,-.03);ctx.lineTo(.145,.065);ctx.lineTo(.22,-.03);
          ctx.closePath();ctx.fill();
          break;
        case 'codex-07':
          ctx.fillStyle='#ecc3ff';
          leaf(.32,-.23,.52+beat*.26,.42);leaf(.32,-.23,2.28-beat*.2,.28);
          ring(0,-.34,.65,.58,0,-1.1,1.1);break;
        case 'codex-08':
          ring(0,-.28,.54,.22,.58,0,pi*2);star(.5,-.56+.16*beat,.084);break;
        case 'codex-09':
          ctx.beginPath();ctx.moveTo(0,.2);ctx.lineTo(.65,0);ctx.lineTo(0,-.2);ctx.stroke();
          star(.61,-.04-.14*beat,.095);break;
      }
      ctx.restore();
    }
    ctx.restore();
  },
  frameCorridor(g,p,w,h,dpr){
    const normal=Math.max(42*dpr,Math.min(104*dpr,w/5.25,h/4.55));
    if(!g.trial){
      const cell=normal,guide=g.guide;
      let x=w*.48,y=h*.51;
      // A short pan keeps a nearby, revealed destination clear of the caption.
      // Avoid zooming the character or sliding the camera towards uncharted tiles.
      const focus=guide?.castSpot||guide?.target;
      if(focus&&g.seen.has(key(focus.x,focus.y))&&Math.abs(focus.x-p.x)+Math.abs(focus.y-p.y)<4){
        const safe=(origin,offset,lo,hi,min,max)=>{
          const correction=Math.max(lo-origin-offset,Math.min(0,hi-origin-offset));
          const blend=Math.min(1,4-Math.abs(focus.x-p.x)-Math.abs(focus.y-p.y));
          return Math.max(min,Math.min(max,origin+correction*blend));
        };
        x=safe(x,(focus.x-p.x)*cell,.85*cell,w-.85*cell,Math.max(w*.30,cell*1.2),w*.67);
        y=safe(y,(focus.y-p.y)*cell,.68*cell,h-.6*cell-(innerHeight<=600||innerWidth<=800?36:4)*dpr,
          Math.max(h*.32,cell*1.28),h*.64);
      }
      return {cell,target:{x:x-(p.x+.5)*cell,y:y-(p.y+.5)*cell}};
    }
    // Keep the starting bend, leaf and hero together, above the two-line mobile caption.
    // The camera starts following once the player leaves the training area.
    const mobile=innerHeight<=600||innerWidth<=1080;
    const room=h-(mobile?44:8)*dpr;
    const bend=![2,7,9].includes(g.trial.n);
    const cell=Math.min(normal,w/5.2,room/(bend?4.25:3.4));
    const startX=w/2-1.5*cell,startY=bend?room/2-.67*cell:room*.54;
    const hold=(origin,value,low,high)=>Math.max(low,Math.min(high,origin+value*cell));
    const x=hold(startX,p.x-1,cell*.86,w-cell*.86);
    const y=hold(startY,p.y-1,cell*1.35,room-cell*.78);
    return {cell,target:{x:x-(p.x+.5)*cell,y:y-(p.y+.5)*cell}};
  },
  render(){
    if(!game||screen!=='game'||canvas.clientWidth<=0||canvas.clientHeight<=0||canvas.width<=0||canvas.height<=0)return;
    const g=game,w=canvas.width,h=canvas.height,dpr=w/canvas.clientWidth,small=canvas.clientWidth<600,tm=settings.reduce?0:g.time;
    if(this.owner!==g||!this.textureReady&&assets['floor-texture']?.naturalWidth)this.build(g);
    const visual=this.visualPlayer(g,settings.reduce);
    const view=this.frameCorridor(g,visual,w,h,dpr),{cell,target}=view;
    this.followCamera(target,g.time,settings.reduce||g.status!=='play'||this.viewWidth!==w||this.viewHeight!==h);
    this.viewWidth=w;this.viewHeight=h;
    const left=this.camera.x,top=this.camera.y,pos=(x,y)=>[left+(x+.5)*cell,top+(y+.5)*cell];
    const art=$('intro-art');
    if(this.backdropOwner!==g||this.scenery.width!==w||this.scenery.height!==h||this.artSource!==art?.naturalWidth)this.backdrop(g,w,h,dpr,art,small);
    ctx.drawImage(this.scenery,0,0);
    if(this.layer.width!==w||this.layer.height!==h){this.layer.width=w;this.layer.height=h;this.mask.width=w;this.mask.height=h}
    const lc=this.layer.getContext('2d'),mc=this.mask.getContext('2d');lc.clearRect(0,0,w,h);mc.clearRect(0,0,w,h);
    lc.drawImage(this.terrain,left,top,g.width*cell,g.height*cell);
    const local=Echo.flood(g.map,g.player.x,g.player.y,2,true);
    const visible=new Set([...g.seen,...local.keys()]);
    for(const k of visible){
      const[x,y]=k.split(',').map(Number),[px,py]=pos(x,y);
      if(x<0||y<0||x>=g.width||y>=g.height||px< -cell||py< -cell||px>w+cell||py>h+cell)continue;
      const dist=local.get(k),flash=Math.max(0,(g.flash.get(k)||0)-g.time);
      const a=Math.max(dist===undefined?0:1-dist*.086,flash>0?Math.min(1,.48+flash*.27):.43);
      mc.fillStyle='rgba(255,255,255,'+a+')';mc.beginPath();mc.roundRect(px-cell*.53,py-cell*.52,cell*1.06,cell*1.095,cell*.21);mc.fill();
    }
    lc.globalCompositeOperation='destination-in';lc.filter='blur('+cell*.095+'px)';lc.drawImage(this.mask,0,0);lc.filter='none';lc.globalCompositeOperation='source-over';ctx.drawImage(this.layer,0,0);
    const [playerX,playerY]=pos(visual.x,visual.y);
    this.glow(ctx,playerX,playerY,cell*1.74,'#b4e797',.125);
    const guide=g.guide;
    this.labels=[];this.avoid=[[playerX-cell*.36,playerY-cell*1.14,playerX+cell*.36,playerY+cell*.42]];
    // Keep the top-right map and mobile caption clear.
    const insetMap=typeof trailOpen!=='undefined'&&trailOpen,compactMap=innerWidth<=1080||innerHeight<=600;
    const reservedWidth=insetMap?(compactMap?(innerWidth<=700?99:162):255):(compactMap?52:90);
    const reservedHeight=insetMap?(compactMap?75:116):(compactMap?52:60);
    this.avoid.push([w-reservedWidth*dpr,0,w,reservedHeight*dpr]);
    for(let i=0;i<(small?22:46);i++){
      const x=this.random(i,901)*w+Math.sin(tm*.37+i)*12*dpr,y=this.random(i,771)*h+Math.cos(tm*.49+i)*7*dpr;
      const a=.45+.4*Math.sin(i*7.1+tm*1.53),r=(.7+this.random(i,919)*.8)*dpr;
      if(Math.abs(x-playerX)<cell&&Math.abs(y-playerY)<cell*1.2)continue;
      this.glow(ctx,x,y,r*6,i%3?'#b5ffd5':'#ffdd78',a*.34);
      ctx.fillStyle=i%3?'#c5ffdf':'#ffe28b';ctx.globalAlpha=a;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
    }
    this.skillEffect(g,visible,pos,playerX,playerY,cell,dpr,w,h);
    // Echo and minimum-distance puzzles share the same marker as the guide and map.
    const spot=castMarker(g);
    if(spot&&!guide.blocked){
      const [x,y]=pos(spot.x,spot.y),tint='#8dffe6';
      const radius=cell*(.31+.025*Math.sin(tm*3.6));
      ctx.save();
      this.glow(ctx,x,y,cell*.72,tint,.25);
      ctx.fillStyle='#102c2ac4';ctx.strokeStyle=tint;ctx.lineWidth=1.8*dpr;
      ctx.beginPath();ctx.ellipse(x,y,radius,radius*.65,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.lineWidth=1.6*dpr;ctx.lineJoin='round';ctx.lineCap='round';
      const step=radius*.21;
      ctx.beginPath();ctx.moveTo(x-3*step,y);ctx.lineTo(x-1.4*step,y);ctx.lineTo(x-.65*step,y-step);
      ctx.lineTo(x+.35*step,y+step);ctx.lineTo(x+step,y);ctx.lineTo(x+3*step,y);ctx.stroke();
      ctx.restore();
      this.avoid.push([x-radius,y-radius*.65,x+radius,y+radius*.65]);
      this.label('发声点',x,y,tint,dpr,5);
    }
    // The wave is a connected frontier on the corridor graph, rather than a circle in every tile.
    for(const wave of g.waves){const front=wave.age*modes[wave.type].speed,color=wave.reflection?'#f2d5ff':wave.type===2?'#dbb2ff':wave.type===1?'#f7ce78':'#a4ffda';ctx.save();ctx.lineCap='round';ctx.lineJoin='round';for(const[k,d]of wave.dist){if(front<d||front>d+2.1)continue;const[x,y]=k.split(',').map(Number),[px,py]=pos(x,y),a=(wave.strength||1)*(1-(front-d)/2.1)*(1-d/(wave.range+3));ctx.globalAlpha=a;ctx.strokeStyle=color;ctx.lineWidth=(wave.type===1?3:wave.type===2?2:1.5)*dpr;
      if(tile(g.map,x,y)==='#'){
        // A wall catches a wave on its *near* edge, not inside the stone.
        for(const [dx,dy]of dirs){
          if(wave.dist.get(key(x+dx,y+dy))!==d-1||tile(g.map,x+dx,y+dy)==='#')continue;
          const ux=px+dx*cell*.55,uy=py+dy*cell*.55;
          ctx.beginPath();ctx.moveTo(ux+dy*cell*.23,uy-dx*cell*.23);ctx.quadraticCurveTo(ux-dx*cell*.16,uy-dy*cell*.16,ux-dy*cell*.23,uy+dx*cell*.23);ctx.stroke();
          this.glow(ctx,ux,uy,cell*.35,color,a*.4);
        }
        continue;
      }
      for(const[dx,dy]of dirs){if(wave.dist.get(key(x+dx,y+dy))!==d-1||tile(g.map,x+dx,y+dy)==='#')continue;ctx.beginPath();ctx.moveTo(px-dy*cell*.12,py+dx*cell*.12);ctx.quadraticCurveTo(px+dx*cell*.45+dy*cell*.16,py+dy*cell*.45-dx*cell*.16,px+dx*cell,py+dy*cell);ctx.stroke()}
      ctx.fillStyle=color;ctx.beginPath();ctx.arc(px,py,2*dpr,0,6.28);ctx.fill();this.glow(ctx,px,py,cell*.5,color,a*.14);
    }ctx.restore();}
    for(const r of g.relays){
      const k=key(r.x,r.y);if(!g.seen.has(k)&&!local.has(k))continue;
      const[x,y]=pos(r.x,r.y);
      if(x< -cell||y< -cell||x>w+cell||y>h+cell)continue;
      const wrong=!r.active&&(r.mismatchUntil||0)>g.time,current=r===guide?.target,locked=!r.active&&!Echo.canTarget(g,r);
      const lit=wrong?'#ffb097':r.active?'#9bffce':locked?'#b6b2c5':'#deb4ff';
      if(!this.blooms.has(r)||!r.active)this.blooms.set(r,r.active?-20:g.time);
      const age=g.time-this.blooms.get(r),beat=.5+.5*Math.sin(tm*3.4+r.pitch);
      const nearPlayer=Math.abs(playerX-x)<cell*.54&&y>playerY-cell*1.4&&y<playerY+cell*.39;
      const shift=nearPlayer&&Math.abs(y-playerY)<cell*.58?cell*.49*(guide?.dir===1?-1:1):0;
      const bx=x+shift,by=y-(nearPlayer&&!shift?.18:.055)*cell;
      this.avoid.push([bx-cell*.32,by-cell*.32,bx+cell*.32,by+cell*.32]);
      this.glow(ctx,bx,by,cell*(current?1.06:.82),lit,current?.28+beat*.13:.21);
      ctx.save();ctx.strokeStyle=lit;ctx.lineWidth=1.35*dpr;
      ctx.fillStyle='#162122cb';ctx.beginPath();ctx.ellipse(bx,by+cell*.23,cell*(shift?.25:.33),cell*.134,0,0,6.28);ctx.fill();ctx.stroke();
      if(current&&!shift){
        ctx.strokeStyle=guide?.ready?'#fff6be':lit;
        ctx.globalAlpha=.45+beat*.42;ctx.beginPath();ctx.ellipse(bx,by+cell*.23,cell*(.4+beat*.06),cell*(.18+beat*.027),0,0,6.28);ctx.stroke();
        ctx.globalAlpha=1;
      }
      if(r.active&&age<.96&&!settings.reduce){
        const t=age/.96;ctx.globalAlpha=1-t;ctx.strokeStyle='#ffeda9';
        ctx.beginPath();ctx.arc(bx,by,cell*(.25+1.1*t),0,6.28);ctx.stroke();
        for(let n=0;n<15;n++){
          const a=this.random(n,r.pitch)*6.28,rad=cell*(.25+(.55+this.random(n,94)*.68)*t);
          const px=bx+rad*Math.cos(a),py=by+rad*Math.sin(a)*.65-cell*t*.45;
          ctx.fillStyle=n%2?'#ffeda9':lit;ctx.beginPath();ctx.ellipse(px,py,2.4*dpr,1.25*dpr,a,0,6.28);ctx.fill();
        }
        ctx.globalAlpha=1;
      }
      ctx.shadowColor=lit;ctx.shadowBlur=10*dpr;
      if(!sprite(r.active?'resonator-on':'resonator-off',bx,by-cell*.055,cell*(nearPlayer?.57:current?.84:.71))){
        ctx.strokeStyle=lit;ctx.lineWidth=2*dpr;ctx.beginPath();ctx.moveTo(bx,by-cell*.25);ctx.lineTo(bx+cell*.18,by);ctx.lineTo(bx,by+cell*.25);ctx.lineTo(bx-cell*.18,by);ctx.closePath();ctx.stroke();
      }
      ctx.restore();
      const note=['C','E','G'][r.pitch];
      const tag=r.active?'已共鸣':g.stage===4?'低频 ≥3':g.stage<2?'共鸣植物':locked?note+' · 未轮到':(r.requiresEcho?note+' ↶':note)+(wrong?' · 选此音':'');
      this.label(tag,bx,by,lit,dpr,current?4:2);
    }
    for(const f of g.fragments){if(f.collected||(!g.seen.has(key(f.x,f.y))&&!local.has(key(f.x,f.y))))continue;const[x,y]=pos(f.x,f.y);this.glow(ctx,x,y,cell*.5,'#e9cd8d',.18);ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);ctx.fillStyle='#e6d5a1';ctx.fillRect(-cell*.11,-cell*.11,cell*.22,cell*.22);ctx.restore();this.label('声音碎片',x,y,'#eadbb3',dpr)}
    if(g.seen.has(key(g.exit.x,g.exit.y))||local.has(key(g.exit.x,g.exit.y))){const[x,y]=pos(g.exit.x,g.exit.y),open=g.relays.every(r=>r.active);this.glow(ctx,x,y,cell,'#e9cd8d',open?.22:.07);ctx.strokeStyle=open?'#f4db9d':'#8b8469';ctx.lineWidth=4*dpr;ctx.beginPath();ctx.moveTo(x-cell*.25,y+cell*.3);ctx.lineTo(x-cell*.25,y-cell*.12);ctx.arc(x,y-cell*.12,cell*.25,Math.PI,0);ctx.lineTo(x+cell*.25,y+cell*.3);ctx.stroke();this.label(open?'出口已开启':'沉睡之门',x,y,'#f7d993',dpr,open?5:2)}
    for(const decoy of g.decoys){const[x,y]=pos(decoy.x,decoy.y);this.glow(ctx,x,y,cell*.6,'#b7a2d4',.25);ctx.strokeStyle='#b7a2d4';ctx.lineWidth=2*dpr;ctx.beginPath();ctx.arc(x,y,cell*.24,-Math.PI/2,-Math.PI/2+6.28*decoy.delay/2.5);ctx.stroke();this.label(Math.ceil(decoy.delay)+'s',x,y,'#e2d7ed',dpr)}
    for(const guard of g.guards){
      const k=key(guard.x,guard.y);
      if(!local.has(k)&&(g.flash.get(k)||0)<=g.time)continue;
      const [x,y]=pos(guard.x,guard.y),held=guard.heldUntil>g.time;
      const color=held?'#ebcaff':{patrol:'#ffb990',alert:'#ff9268',investigate:'#ff8f84',search:'#f7ce8e',return:'#dec091',distracted:'#b6d879'}[guard.state];
      const speed=guard.state==='search'?3:guard.state==='investigate'?4:1.5;
      this.avoid.push([x-cell*.36,y-cell*.37,x+cell*.36,y+cell*.37]);
      this.glow(ctx,x,y,cell*.95,color,.38);
      ctx.save();ctx.fillStyle='#0b1713dd';ctx.strokeStyle=color;ctx.globalAlpha=.82;ctx.lineWidth=1.3*dpr;
      ctx.beginPath();ctx.arc(x,y,cell*.32,0,6.28);ctx.fill();ctx.stroke();
      ctx.globalAlpha=1;ctx.shadowColor=color;ctx.shadowBlur=14*dpr;
      if(!sprite('guardian',x,y,cell*(guard.state==='alert'?1:.9),held?0:Math.sin(tm*speed+guard.home.x)*.06)){
        ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,cell*.22,0,6.28);ctx.fill();
      }
      if(held){
        const r=Math.max(7*dpr,cell*.13);
        ctx.translate(x+cell*.22,y-cell*.22);ctx.shadowBlur=0;ctx.fillStyle='#241632';
        ctx.beginPath();ctx.arc(0,0,r,0,2*Math.PI);ctx.fill();ctx.stroke();ctx.fillStyle=color;
        for(const dx of [-.4,.12])ctx.fillRect(dx*r,-.45*r,.28*r,.9*r);
      }else if(!settings.reduce&&guard.state!=='patrol'&&guard.state!=='return'){
        ctx.strokeStyle=color;ctx.globalAlpha=.45;ctx.lineWidth=dpr;
        ctx.beginPath();ctx.arc(x,y,cell*(.38+.07*(.5+.5*Math.sin(tm*speed))),0,Math.PI*1.5);ctx.stroke();
      }
      ctx.restore();
      this.label(held?'停留 '+Math.ceil(guard.heldUntil-g.time)+'s':{patrol:'◇ 巡逻',alert:'! 警觉',investigate:'!! 调查',search:'? 搜索',return:'↶ 返回',distracted:'~ 干扰'}[guard.state],x,y,color,dpr,6);
    }
    // The same marker becomes a foot ring when the hero reaches casting distance.
    if(!g.trial&&guide?.atSpot&&!guide.inFlight&&settings.routeHints!==false){
      ctx.save();ctx.strokeStyle='#8dffe6';ctx.lineWidth=2*dpr;ctx.globalAlpha=.87;
      ctx.beginPath();ctx.ellipse(playerX,playerY+cell*.27,cell*.45,cell*.205,0,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }
    // Each traveller uses its own live 3D model.
    ctx.save();ctx.fillStyle='#020c09a8';ctx.beginPath();ctx.ellipse(playerX,playerY+cell*.28,cell*.30,cell*.12,0,0,6.28);ctx.fill();ctx.strokeStyle='#d8c58b88';ctx.lineWidth=1.2*dpr;ctx.beginPath();ctx.ellipse(playerX,playerY+cell*.27,cell*.35,cell*.14,0,0,6.28);ctx.stroke();ctx.restore();
    const moving=visual.moving,bob=0,sheet=assets['traveller-sheet'];
    this.glow(ctx,playerX+cell*.17,playerY+cell*.12,cell*.55,'#f1ce8b',.17);
    if(!settings.reduce){const cast=Math.max(0,1-(g.time-(g.castAt??-10))/.65),interact=Math.max(0,1-(g.time-(g.interactAt??-10))/.8);if(cast>0||interact>0){ctx.save();ctx.strokeStyle=interact>0?'#e5cc8d':'#c1dc9c';ctx.globalAlpha=Math.max(cast,interact)*.7;ctx.lineWidth=2*dpr;ctx.beginPath();ctx.arc(playerX,playerY,cell*(.25+(1-Math.max(cast,interact))*.45),0,6.28);ctx.stroke();ctx.restore()}}
    if(window.EchoModels?.drawGame(ctx,g.character||'codex-01',playerX,playerY-cell*.345+bob,cell*1.46,g.time,g.facing,moving,settings.reduce,{owner:g,distance:g.moves-Math.hypot(g.player.x-visual.x,g.player.y-visual.y),castAt:Math.max(g.castAt??-10,g.skillAt??-10)})){}else if(sheet.complete&&sheet.naturalWidth){const sw=sheet.naturalWidth/4,sh=sheet.naturalHeight/2,row=moving&&!settings.reduce?Math.floor(tm*8)%2:0,size=cell*1.05;ctx.drawImage(sheet,g.facing*sw,row*sh,sw,sh,playerX-size/2,playerY-size/2+bob,size,size)}else if(!sprite('traveller',playerX,playerY,cell*.85)){ctx.fillStyle='#e4dec3';ctx.beginPath();ctx.arc(playerX,playerY,cell*.19,0,6.28);ctx.fill()}
    // One unobtrusive compass mark follows the next corridor turn.
    if(!g.trial&&guide&&!guide.blocked&&settings.routeHints!==false&&(g.stage>=2||g.pulses>0||guide.done||g.skillUntil>g.time&&g.skillFx?.target)&&guide.dir>=0&&
       (guide.done||['far','close','echo'].includes(guide.reason))){
      const [dx,dy]=dirs[guide.dir],tint=guide.done?'#f7d991':'#dfc8ff';
      const px=playerX+dx*cell*.62,py=playerY+dy*cell*(dy<0?1.24:.62);
      this.avoid.push([px-10*dpr,py-10*dpr,px+10*dpr,py+10*dpr]);
      ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(dy,dx));ctx.scale(dpr,dpr);
      ctx.lineCap='round';ctx.lineJoin='round';
      ctx.beginPath();ctx.moveTo(-4,-6);ctx.lineTo(2,0);ctx.lineTo(-4,6);
      ctx.strokeStyle='#101822db';ctx.lineWidth=6;ctx.stroke();
      ctx.strokeStyle=tint;ctx.lineWidth=2.6;ctx.stroke();ctx.restore();
    }
    if(!g.trial&&!g.skillUses&&g.pulses===0&&g.moves===0&&g.time<9&&g.stage<2){
      this.label('发声照亮前方',playerX,playerY+cell*.13,'#e9e3bb',dpr);
    }
    this.drawLabels(w,h,dpr,cell,small);
  },
  label(text,x,y,color,dpr,priority=1){
    this.labels.push({text,x,y,color,priority});
  },
  drawLabels(w,h,dpr,cell,small){
    const margin=5*dpr,limit=h-(small?31:6)*dpr;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='500 '+(small?11:12)*dpr+'px "Microsoft YaHei",sans-serif';
    const ry=(small?10:11)*dpr;
    for(const {text,x,y,color,priority} of this.labels.sort((a,b)=>b.priority-a.priority)){
      if(x<0||x>w||y<0||y>limit+cell*.27)continue;
      const rx=ctx.measureText(text).width*.5+7*dpr;
      const step=cell*.36+ry+dpr*4,side=cell*.4+rx+4*dpr;
      const offsets=priority===6?[-step,step]:[step,-step];
      const positions=[[0,offsets[0]],[0,offsets[1]],[side,0],[-side,0],[side,step],[-side,step],[side,-step],[-side,-step]];
      for(const [dx,dy]of positions){
        const px=Math.min(w-margin-rx,Math.max(margin+rx,x+dx)),py=y+dy;
        if(py-ry<margin||py+ry>limit)continue;
        const box=[px-rx,py-ry,px+rx,py+ry];
        if(this.avoid.some(([l,t,r,b])=>box[2]+dpr>l&&box[0]-dpr<r&&box[3]+dpr>t&&box[1]-dpr<b))continue;
        this.avoid.push(box);
        ctx.fillStyle='#071517ed';ctx.strokeStyle=color;ctx.lineWidth=dpr;
        ctx.beginPath();ctx.roundRect(px-rx,py-ry,rx*2,ry*2,5*dpr);ctx.fill();ctx.globalAlpha=priority>=4?.68:.35;ctx.stroke();
        ctx.globalAlpha=1;ctx.fillStyle=color;ctx.fillText(text,px,py+.5*dpr);
        break;
      }
    }
    ctx.restore();
  }
};
