(()=>{'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const canvas=$('#world'), ctx=canvas.getContext('2d',{alpha:false});
const mapCanvas=$('#map-canvas'), mctx=mapCanvas.getContext('2d');
let W=960,H=540,DPR=1,last=0,running=false,started=false,paused=false,gameOver=false;
const world={w:260,h:260};
const player={x:130,y:205,a:-Math.PI/2,r:.38,health:100,food:84,water:72,warmth:68,day:1,min:642};
const keys={}, inv={bandage:1,berries:2,flare:1,cloth:3,wood:4,stone:2,spear:0};
const station={x:130,y:155}, tower={x:155,y:35};
let objects=[], enemies=[], goalStage=0, elapsed=0, weather=0;
const rand=(a,b)=>a+Math.random()*(b-a);

function resize(){const r=canvas.getBoundingClientRect();DPR=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(r.width*DPR);canvas.height=Math.round(r.height*DPR);W=canvas.width;H=canvas.height;ctx.imageSmoothingEnabled=false}
addEventListener('resize',resize);resize();

function seedWorld(){
 objects=[];
 for(let i=0;i<650;i++){let x=rand(5,255),y=rand(5,255); if(Math.hypot(x-player.x,y-player.y)<8)continue; objects.push({type:Math.random()<.78?'tree':'rock',x,y,s:rand(.7,1.35),phase:rand(0,6)});} 
 for(let i=0;i<18;i++) objects.push({type:['cloth','wood','stone','berries','can'][i%5],x:rand(15,245),y:rand(15,245),taken:false});
 enemies=[]; for(let i=0;i<7;i++) enemies.push({x:rand(20,240),y:rand(20,235),a:rand(0,Math.PI*2),speed:rand(.35,.7),health:2,alert:0});
}
seedWorld();

function isWall(x,y){if(x<2||y<2||x>world.w-2||y>world.h-2)return true;
 for(const o of objects)if(o.type==='tree'||o.type==='rock'){let dx=x-o.x,dy=y-o.y;if(dx*dx+dy*dy<(.85*o.s)**2)return true}return false}

function lineClear(ax,ay,bx,by){let d=Math.hypot(bx-ax,by-ay),n=Math.ceil(d/.5);for(let i=0;i<n;i++){let t=i/n;if(isWall(ax+(bx-ax)*t,ay+(by-ay)*t))return false}return true}

function move(dt){
 let f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0), s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
 if(s&&!f){player.a+=(s*.9)*dt} else {let sp=dt*(keys.ShiftLeft?5.2:3.25), dx=Math.cos(player.a)*f*sp+Math.cos(player.a+Math.PI/2)*s*sp,dy=Math.sin(player.a)*f*sp+Math.sin(player.a+Math.PI/2)*s*sp;if(!isWall(player.x+dx,player.y))player.x+=dx;if(!isWall(player.x,player.y+dy))player.y+=dy}
}

function project3D(ax,ay,z=0){let dx=ax-player.x,dy=ay-player.y,c=Math.cos(-player.a),s=Math.sin(-player.a);let rx=dx*c-dy*s,rz=dx*s+dy*c;if(rz<.1)return null;let sc=(H*.72)/rz;return{x:W/2+rx*sc,y:H*.58-z*sc,sc,r:rz}}

function render(){
 let horizon=H*.55,shade=155+Math.sin(elapsed*.05)*8;
 ctx.fillStyle=`rgb(${shade*.48},${shade*.54},${shade*.49})`;ctx.fillRect(0,0,W,horizon);
 ctx.fillStyle='#2a3027';ctx.fillRect(0,horizon,W,H-horizon);
 // atmospheric mist and distant treeline
 ctx.fillStyle='rgba(179,182,158,.18)';ctx.fillRect(0,horizon-H*.08,W,H*.18);
 for(let i=0;i<38;i++){let x=((i*97+42)%int(W));let y=horizon-(18+((i*31)%34));ctx.fillStyle=i%3?'#202820':'#252d24';ctx.beginPath();ctx.moveTo(x-12,y+28);ctx.lineTo(x,y-30);ctx.lineTo(x+12,y+28);ctx.fill()}
 const visible=[];
 for(const o of objects)if(!o.taken){let p=project3D(o.x,o.y);if(p&&p.r<42&&lineClear(player.x,player.y,o.x,o.y))visible.push({o,p})}
 for(const e of enemies){let p=project3D(e.x,e.y);if(p&&p.r<35&&lineClear(player.x,player.y,e.x,e.y))visible.push({o:{type:'enemy',e},p})}
 visible.push({o:{type:'station'},p:project3D(station.x,station.y)});visible.push({o:{type:'tower'},p:project3D(tower.x,tower.y)});
 visible.sort((a,b)=>b.p.r-a.p.r);
 for(const v of visible){if(!v.p)continue;drawObject(v.o,v.p)}
 // ground strips
 ctx.globalAlpha=.08;for(let i=0;i<20;i++){let y=horizon+(i*i*.42);ctx.fillStyle=i%2?'#9da08a':'#171c16';ctx.fillRect(0,y,W,1)}ctx.globalAlpha=1;
 // rifle/hand silhouette
 ctx.fillStyle='#171a16';ctx.beginPath();ctx.moveTo(W*.56,H);ctx.lineTo(W*.68,H*.84);ctx.lineTo(W*.76,H*.88);ctx.lineTo(W*.67,H);ctx.fill();
 // scanlines
 ctx.fillStyle='rgba(10,14,10,.12)';for(let y=0;y<H;y+=4)ctx.fillRect(0,y,W,1);
}

function drawObject(o,p){let x=p.x,y=p.y,s=p.sc;if(o.type==='tree'){let h=s*.95,w=s*.22;if(x+w>0&&x-w<W&&y+h>0){ctx.fillStyle='#30372d';ctx.fillRect(x-w*.16,y-h*.12,w*.32,h*.42);ctx.fillStyle='#1d251d';ctx.beginPath();ctx.moveTo(x,y-h*.75);ctx.lineTo(x-w*.65,y-h*.05);ctx.lineTo(x+w*.65,y-h*.05);ctx.fill();ctx.fillStyle='#293229';ctx.beginPath();ctx.moveTo(x,y-h*.58);ctx.lineTo(x-w*.48,y-h*.15);ctx.lineTo(x+w*.48,y-h*.15);ctx.fill()}}
 else if(o.type==='rock'){ctx.fillStyle='#676a5c';ctx.beginPath();ctx.moveTo(x-s*.25,y+s*.12);ctx.lineTo(x-s*.18,y-s*.08);ctx.lineTo(x+s*.05,y-s*.18);ctx.lineTo(x+s*.28,y+s*.08);ctx.fill()}
 else if(o.type==='enemy'){let e=o.e;if(p.r<24){let size=Math.min(s*.45,80);ctx.fillStyle=e.alert?'#7a2e25':'#35362d';ctx.fillRect(x-size*.2,y-size*.35,size*.4,size*.35);ctx.fillStyle='#9b9b82';ctx.fillRect(x-size*.12,y-size*.48,size*.24,size*.16)}}
 else if(o.type==='station'){ctx.fillStyle='#777963';ctx.fillRect(x-s*.5,y-s*.18,s,y=s?.18:0);ctx.fillStyle='#9a4d3b';ctx.fillRect(x-s*.5,y-s*.18,s*.25,s*.18)}
 else if(o.type==='tower'){ctx.strokeStyle='#7b7b69';ctx.lineWidth=Math.max(1,s*.025);ctx.beginPath();ctx.moveTo(x-s*.22,y+s*.15);ctx.lineTo(x,y-s*.8);ctx.lineTo(x+s*.22,y+s*.15);ctx.moveTo(x-s*.18,y-s*.1);ctx.lineTo(x+s*.18,y-s*.1);ctx.stroke();ctx.fillStyle='#b05f49';ctx.fillRect(x-s*.02,y-s*.84,s*.04,s*.04)}
 else if(['cloth','wood','stone','berries','can'].includes(o.type)){ctx.fillStyle=o.type==='berries'?'#a26750':o.type==='cloth'?'#aaa98d':'#777861';ctx.fillRect(x-s*.07,y-s*.06,s*.14,s*.12)}
}

function interactPrompt(){let target=null,best=.4;
 for(const o of objects)if(!o.taken&&['cloth','wood','stone','berries','can'].includes(o.type)){let d=Math.hypot(o.x-player.x,o.y-player.y);if(d<1.3&&d<best){target=o;best=d}}
 let dS=Math.hypot(station.x-player.x,station.y-player.y),dT=Math.hypot(tower.x-player.x,tower.y-player.y);
 if(dS<3)target={special:'station'};if(dT<3)target={special:'tower'};
 const prompt=$('#prompt');if(target){prompt.classList.add('show');$('#prompt-text').textContent=target.special==='station'?'ENTER RANGER STATION':target.special==='tower'?'ACTIVATE RELAY':`TAKE ${target.type.toUpperCase()}`;$('#aim-label').textContent=target.special||target.type||''}else{prompt.classList.remove('show');$('#aim-label').textContent=''}
 return target
}
function interact(){const t=interactPrompt();if(!t)return;if(t.special==='station'){goalStage=Math.max(goalStage,1);toast('Ranger station reached. The tower is to the north.');$('#objective').textContent='Reach the Northwood relay tower';$('#subobjective').textContent='The final radio beacon is 4 km beyond the ridge.'}
 if(t.special==='tower'){if(goalStage<1){toast('The relay is sealed. Search the ranger station first.')}else end(true)}
 if(t.type){t.taken=true;inv[t.type]=(inv[t.type]||0)+1;toast(`Collected ${t.type}`);renderPack()}}

function survival(dt){elapsed+=dt;player.food=Math.max(0,player.food-dt*.085);player.water=Math.max(0,player.water-dt*.12);player.warmth=Math.max(0,player.warmth-dt*(weather>.7?.9:.22));if(player.food<=0||player.water<=0)player.health-=dt*.65;for(const e of enemies){let d=Math.hypot(e.x-player.x,e.y-player.y);if(d<5&&lineClear(player.x,player.y,e.x,e.y)){e.alert=1;e.a=Math.atan2(player.y-e.y,player.x-e.x);if(d>.8){e.x+=Math.cos(e.a)*e.speed*dt;e.y+=Math.sin(e.a)*e.speed*dt}else player.health-=dt*5}else e.alert=0} 
 if(player.health<=0)end(false)
 let minutes=dt*1.7;player.min+=minutes;if(player.min>=1440){player.min-=1440;player.day++}weather=Math.max(0,Math.min(1,.5+Math.sin(elapsed*.025)*.35));
 updateHUD()
}

function updateHUD(){const set=(n,v)=>{$('#'+n+'-fill').style.width=Math.max(0,v)+'%';$('#'+n+'-val').textContent=Math.ceil(v)};set('health',player.health);set('food',player.food);set('water',player.water);set('warm',player.warmth);let h=Math.floor(player.min/60)%24,m=Math.floor(player.min%60);$('#clock').innerHTML=`DAY ${String(player.day).padStart(2,'0')} &nbsp; ${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;$('#coords').textContent=`N 45° ${String(Math.floor(player.y*.17)).padStart(2,'0')}' · W 123° ${String(Math.floor(player.x*.12)).padStart(2,'0')}'`;$('#weather').textContent=weather>.7?'FOG / COLD':'OVERCAST';$('#status-text').textContent=`NO SIGNAL · ${(Math.hypot(tower.x-player.x,tower.y-player.y)/28).toFixed(1)} KM`; 
 let zone=player.y<100?'UPPER RIDGE':player.y>180?'LOWER TRAIL':station&&Math.abs(player.x-station.x)<25?'RANGER ROAD':'TIMBERLINE';$('#landmark').textContent='NORTHWOOD · '+zone}

function renderPack(){const g=$('#pack-grid');g.innerHTML='';[['hatchet','Hatchet','Worn'],['bandage','Bandage','× '+inv.bandage],['berries','Dry berries','× '+inv.berries],['flare','Flare','× '+inv.flare],['cloth','Cloth','× '+inv.cloth],['wood','Firewood','× '+inv.wood],['stone','Stone','× '+inv.stone],['spear','Crude spear','× '+inv.spear]].forEach((it,i)=>{const b=document.createElement('button');b.className='pack-item';b.innerHTML=`<span>${i%2?'◈':'✣'}</span><b>${it[1]}</b><small>${it[2]}</small>`;g.appendChild(b)})}

function craft(type){if(type==='bandage'&&inv.cloth>=2){inv.cloth-=2;inv.bandage++;toast('Crafted cloth bandage')}else if(type==='fire'&&inv.wood>=3){inv.wood-=3;player.warmth=Math.min(100,player.warmth+30);toast('Firewood bundle prepared')}else if(type==='spear'&&inv.wood>=2&&inv.stone>=1){inv.wood-=2;inv.stone--;inv.spear++;toast('Crude spear crafted')}else toast('Not enough materials');renderPack()}

function useSlot(i){if(i===0)toast('Hatchet equipped');if(i===1&&inv.bandage){inv.bandage--;player.health=Math.min(100,player.health+24);toast('Bandage used')}if(i===2&&inv.berries){inv.berries--;player.food=Math.min(100,player.food+18);toast('A bitter handful of berries')}if(i===3&&inv.flare){inv.flare--;weather=Math.max(0,weather-.5);toast('Flare fired — the ridge is lit')}}

let toastTimer;function toast(s){const e=$('#toast');e.textContent=s;e.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('show'),2200)}
function end(win){if(gameOver)return;gameOver=true;paused=true;$('#ending-screen').classList.remove('hidden');$('#ending-title').textContent=win?'SIGNAL RESTORED':'NO SIGNAL';$('#ending-text').textContent=win?'At 23:17, the relay answered back. Northwood is still there — somewhere beyond the static.':'The woods take what the storm leaves behind.'}

function drawMap(){mctx.fillStyle='#1a2019';mctx.fillRect(0,0,360,360);mctx.strokeStyle='#515747';mctx.lineWidth=1;for(let i=0;i<360;i+=30){mctx.beginPath();mctx.moveTo(i,0);mctx.lineTo(i,360);mctx.moveTo(0,i);mctx.lineTo(360,i);mctx.stroke()}for(let i=0;i<14;i++){mctx.fillStyle=i%2?'#2a3329':'#252e25';mctx.beginPath();mctx.arc((i*67)%360,(i*89)%360,14+(i%4)*8,0,7);mctx.fill()}const p=(x,y)=>[x/260*360,y/260*360];let [sx,sy]=p(station.x,station.y),[tx,ty]=p(tower.x,tower.y),[px,py]=p(player.x,player.y);mctx.fillStyle='#d0c9ad';mctx.fillText('◇',sx-4,sy+4);mctx.fillText('✦',tx-5,ty+5);mctx.fillStyle='#c66b50';mctx.beginPath();mctx.arc(px,py,5,0,7);mctx.fill()}

function loop(t){let dt=Math.min(.033,(t-last)/1000||0);last=t;if(running&&!paused&&!gameOver){move(dt);survival(dt)}render();if(running)interactPrompt();requestAnimationFrame(loop)}requestAnimationFrame(loop);

addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyE')interact();if(e.code==='Tab'||e.code==='Escape'){e.preventDefault();togglePack()}if(/^Digit[1-4]$/.test(e.code))useSlot(+e.code.slice(-1)-1);if(e.code==='KeyM')toggleMap()});addEventListener('keyup',e=>keys[e.code]=false);
canvas.addEventListener('click',()=>{if(started&&!paused)canvas.requestPointerLock?.()});document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas&&running){player.a+=e.movementX*.0021}});

function togglePack(){if(gameOver)return;let el=$('#inventory-screen'),open=el.classList.toggle('hidden')===false;paused=open;if(open){renderPack();document.exitPointerLock?.()}}function toggleMap(){if(gameOver)return;let el=$('#map-screen'),open=el.classList.toggle('hidden')===false;paused=open;if(open){drawMap();document.exitPointerLock?.()}}
$('#begin').addEventListener('click',()=>{$('#start-screen').classList.add('hidden');started=true;running=true;paused=false;canvas.requestPointerLock?.();toast('Find the old ranger station.')});
$('#close-pack').addEventListener('click',togglePack);$('#close-map').addEventListener('click',toggleMap);$('#restart').addEventListener('click',()=>location.reload());
$$('.recipe').forEach(b=>b.addEventListener('click',()=>craft(b.dataset.recipe)));$$('.slot').forEach((b,i)=>b.addEventListener('click',()=>{$$('.slot').forEach(x=>x.classList.remove('active'));b.classList.add('active');useSlot(i)}));
$('#touch-use').addEventListener('click',interact);$$('[data-move]').forEach(b=>{let code={forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD'}[b.dataset.move];let on=e=>{e.preventDefault();keys[code]=true};let off=e=>{e.preventDefault();keys[code]=false};b.addEventListener('pointerdown',on);b.addEventListener('pointerup',off);b.addEventListener('pointerleave',off)});$('#look-left').addEventListener('click',()=>player.a-=.18);$('#look-right').addEventListener('click',()=>player.a+=.18);
})();