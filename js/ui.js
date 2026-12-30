// menus, loading, shipyard, settings, modes. Uses the existing race loop.
(()=>{
const store=k=>{try{return JSON.parse(localStorage.getItem(k)||'null')}catch(e){return null}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const S=Object.assign({gfx:'high',sky:'clear',shadow:1,refl:1,water:1,scale:1.25,fps:0,master:1,music:.6,ocean:.7,engine:.7,fx:.8,steer:1,cam:1,keys:1},store('settings')||{});
window.settings=S;
if(S.shadow===true)S.shadow=1;if(S.shadow===false)S.shadow=0;if(S.refl===true)S.refl=1;if(S.refl===false)S.refl=0;
S.shadow=+S.shadow||0;S.refl=+S.refl||0;S.water=+S.water||1;
const OPTIONS=['Flag','Fog lights','Nav lights','Radar gear','Antenna','Exhaust','Engine','Steering','Reinforced hull','Bumpers','Brakes','Stripes','Gloss finish','Matte finish','Metallic finish'];
const FINISH=['Gloss finish','Matte finish','Metallic finish'];
cfg.looks=cfg.looks||{};
function rememberLook(){cfg.looks[cfg.ship]={paint:cfg.paint,custom:paints.Custom??null,on:[...cfg.on].filter(n=>OPTIONS.includes(n))}}
function restoreLook(name){const L=cfg.looks[name];if(!L){cfg.paint='Factory';FINISH.forEach(n=>cfg.on.delete(n));cfg.on.delete('Stripes');return}
 if(L.paint==='Custom'||L.paint in paints)cfg.paint=L.paint;
 if(Number.isFinite(L.custom))paints.Custom=L.custom>>>0;
 if(Array.isArray(L.on))cfg.on=new Set(L.on.filter(n=>OPTIONS.includes(n)))}
function loadLoadout(){const d=store('loadout');if(!d||typeof d!=='object')return;
 if(d.looks&&typeof d.looks==='object')cfg.looks=d.looks;
 if(SHIPS[d.ship])cfg.ship=d.ship;
 if(d.paint==='Custom'||d.paint in paints)cfg.paint=d.paint;
 if(Number.isFinite(d.custom))paints.Custom=d.custom>>>0;
 cfg.on=new Set((Array.isArray(d.on)?d.on:[]).filter(n=>OPTIONS.includes(n)));
 if(d.level>=1&&d.level<=5)startLevel=d.level|0;
 if(cfg.looks[cfg.ship])restoreLook(cfg.ship);else rememberLook()}
function saveLoadout(){rememberLook();save('loadout',{ship:cfg.ship,paint:cfg.paint,custom:paints.Custom??null,on:[...cfg.on],level:startLevel,looks:cfg.looks})}
loadLoadout();
let screen='title',mode=store('mode')||'endless',tab='SHIPS',loadPct=0,menuShip=0;
const ships=Object.keys(SHIPS);
const cats={'Patrol boat':'Patrol','Speedboat':'Sport','Cargo ship':'Industrial',Yacht:'Luxury','Rescue boat':'Rescue','Military vessel':'Naval','Racing boat':'Race'};
const root=document.createElement('div');document.body.append(root);
root.innerHTML=`<div id="title"><div class="brand"><h1>CRUISE<br>RACING</h1><p>Sea trial. Pick a hull, read the water, stay in the lane.</p>
<div class="nav">
<button data-go="play">PLAY</button><button data-go="yard">SHIPYARD</button><button data-go="modes">GAME MODES</button>
<button data-go="settings">SETTINGS</button><button data-go="help">HOW TO PLAY</button><button data-go="credits">CREDITS</button>
</div></div></div>
<div id="load"><h2>CRUISE RACING</h2><div id="loadShip">Preparing the wake</div><div class="bar"><i id="loadBar"></i></div><div id="loadPct">0%</div><div id="loadTask">Starting</div><button id="loadRetry" hidden>RETRY</button></div>
<div id="panel"><div class="sheet" id="sheet"></div></div>`;
const $=id=>document.getElementById(id);
function show(id,on){$(id).classList.toggle('on',!!on)}
function hideHud(h){for(const e of[$('hud'),$('menu'),$('sc'),$('flash'),...document.querySelectorAll('.pad'),map2])if(e)e.style.visibility=h?'hidden':''}
function applyGfx(){
 const gfx=S.gfx,cap=gfx==='ultra'?1.75:gfx==='high'?1.5:gfx==='medium'?1.1:.85;
 const pr=gfx==='low'?.7:gfx==='medium'?.9:gfx==='ultra'?1.35:1.1;
 R.setPixelRatio(Math.min(cap,Math.min(devicePixelRatio,1.75)*Math.min(S.scale,1.35)*pr));
 R.shadowMap.enabled=S.shadow>0&&gfx!=='low';
 sun.castShadow=R.shadowMap.enabled;
 const map=gfx==='ultra'&&S.shadow>=1.2?1536:S.shadow>=.8?1024:512;
 if(sun.shadow.mapSize.x!==map){sun.shadow.mapSize.set(map,map);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 const rs=!S.refl||gfx==='low'?128:gfx==='ultra'&&S.refl>=1.2?512:gfx==='high'&&S.refl>=.7?384:256;
 if(typeof rt!=='undefined')rt.setSize(rs,rs);
 if(window.OCEAN_SYS){
  OCEAN_SYS.setReflSize(rs);
  OCEAN_SYS.uniforms.uWaterQ.value=S.water;
  OCEAN_SYS.setSeaDetail((gfx==='low'||gfx==='medium')?96:128);
 }
 if(window.POST)POST.resize();
 if(window.SKY&&S.sky)SKY.setPreset(S.sky);
}
const ocean=window.OCEAN=new Audio('assets/audio/ambience-ocean-loop.wav');
ocean.loop=true;ocean.preload='auto';
function applyAudio(){ocean.volume=Math.max(0,Math.min(1,S.master*S.ocean));if(window.AUDIO)AUDIO.apply(S)}
function startAudio(){if(window.AUDIO)AUDIO.unlock();applyAudio();if(ocean.paused)ocean.play().catch(()=>{})}
addEventListener('pointerdown',startAudio);addEventListener('keydown',startAudio);
window.OCEAN_AUDIO=new Promise((ok,no)=>{
 if(ocean.readyState>=3)return ok();
 ocean.addEventListener('canplaythrough',()=>ok(),{once:true});
 ocean.addEventListener('error',()=>no(new Error('Ocean audio failed to load')),{once:true});
 ocean.load();
});
window.HDRI=Promise.resolve();
function persist(){save('settings',S);applyGfx();applyAudio()}
applyGfx();applyAudio();

function stats(){return[
 ['Speed',Math.min(1,Math.sqrt(P.pow/P.drag)/1.7),Math.round(43*Math.sqrt(P.pow/P.drag))+' kn'],
 ['Accel',Math.min(1,P.pow/2.4),Math.round(P.pow*100)+'%'],
 ['Turn',Math.min(1,P.turn/2),Math.round(P.turn*100)+'%'],
 ['Brake',Math.min(1,(P.brake||4)/8.4),((P.brake||4).toFixed(1))+' m/s²'],
 ['Tough',Math.min(1,P.armor/3),Math.round(P.armor*100)+'%']]}
function shipButtons(){return ships.map(n=>`<button data-a="ship" data-v="${n}" class="${n===cfg.ship?'on':''}">${n}</button>`).join('')}
function yardHtml(){
 const bars=stats().map(([n,v,t])=>`<div class="stat"><span>${n}</span><meter max="1" value="${v}"></meter><span>${t}</span></div>`).join('');
 const body={
  SHIPS:`<div class="row">${shipButtons()}</div><p>${cats[cfg.ship]} · ${cfg.ship}</p>${bars}`,
  PAINT:`<div class="row">${Object.keys(paints).map(n=>`<button data-a="paint" data-v="${n}" class="${n===cfg.paint?'on':''}">${n}</button>`).join('')}</div>
   <div class="row">${['Gloss finish','Matte finish','Metallic finish','Stripes'].map(n=>`<button data-a="on" data-v="${n}" class="${cfg.on.has(n)?'on':''}">${n}</button>`).join('')}</div>
   <div class="row"><button data-a="resetLook" data-v="">Factory Reset</button></div>
   <label>Custom colour <input id="customPaint" type="color" value="#1d3a5c"></label>`,
  ACCESSORIES:`<div class="row">${['Flag','Fog lights','Nav lights','Radar gear','Antenna','Exhaust'].map(n=>`<button data-a="on" data-v="${n}" class="${cfg.on.has(n)?'on':''}">${n}</button>`).join('')}</div><p>Fitted gear appears on the ship preview.</p>`,
  UPGRADES:`<div class="row">${['Engine','Steering','Reinforced hull','Bumpers','Brakes'].map(n=>`<button data-a="on" data-v="${n}" class="${cfg.on.has(n)?'on':''}">${n}</button>`).join('')}</div>${bars}<p>Engine, steering, hull, bumpers and brakes change handling in the race.</p>`,
  PERFORMANCE:bars+`<p>Start level</p><div class="row">${[1,2,3,4,5].map(n=>`<button data-a="lv" data-v="${n}" class="${n===startLevel?'on':''}">${n}</button>`).join('')}</div>`
 }[tab];
 $('sheet').innerHTML=`<h2>${cfg.ship}</h2><div class="tabs">${['SHIPS','PAINT','ACCESSORIES','UPGRADES','PERFORMANCE'].map(n=>`<button data-tab="${n}" class="${n===tab?'on':''}">${n}</button>`).join('')}</div>
 ${body}<div class="row"><button data-cam="1">Front</button><button data-cam="2">Side</button><button data-cam="3">Rear</button><button data-cam="4">Top</button><button data-cam="5">3/4</button></div><div class="foot"><button id="setSail">START GAME</button><button data-go="title">BACK TO MAIN MENU</button></div>
 <small>Drag the sea to rotate. Scroll to zoom. Front / side / rear / top: 1 2 3 4</small>`}

function openPanel(kind){
 screen=kind;window.uiView=kind==='yard'?'yard':'menu';paused=true;show('title',0);show('load',0);show('panel',1);hideHud(1);
 if(kind==='yard'){apply();yardHtml();return}
 if(kind==='modes'){$('sheet').innerHTML=`<h2>GAME MODES</h2>${[['endless','Endless Survival','Keep going as the course tightens.'],['trial','Time Trial','Reach 800 m before time runs out.'],['challenge','Obstacle Challenge','A denser, meaner lane.'],['roam','Free Roam','Sail with no obstacle clock.'],['champ','Championship','Three legs: levels 1, 3 and 5.']].map(([id,n,d])=>`<button data-mode="${id}" class="${mode===id?'on':''}">${n}</button><p>${d}</p>`).join('')}<div class="foot"><button data-go="title">BACK TO MAIN MENU</button></div>`;return}
 if(kind==='settings'){$('sheet').innerHTML=`<h2>SETTINGS</h2>
  <p>Atmosphere &amp; Sky</p><div class="row">${[['clear','Clear'],['golden','Golden hour'],['sunset','Sunset'],['overcast','Overcast']].map(([id,lbl])=>`<button data-set="sky" data-v="${id}" class="${S.sky===id?'on':''}">${lbl}</button>`).join('')}</div>
  <p>Graphics</p><div class="row">${['low','medium','high','ultra'].map(n=>`<button data-set="gfx" data-v="${n}" class="${S.gfx===n?'on':''}">${n}</button>`).join('')}</div>
  <label>Water quality <input data-set="water" type="range" min="0.3" max="1.5" step="0.05" value="${S.water}"></label>
  <label>Shadow quality <input data-set="shadow" type="range" min="0" max="1.5" step="0.1" value="${S.shadow}"></label>
  <label>Reflection quality <input data-set="refl" type="range" min="0" max="1.5" step="0.1" value="${S.refl}"></label>
  <label>Resolution scale <input data-set="scale" type="range" min="0.75" max="1.5" step="0.05" value="${S.scale}"></label>
  <label><input data-set="fps" type="checkbox" ${S.fps?'checked':''}> Show FPS counter</label>
  <p>Audio</p>
  <label>master <input data-set="master" type="range" min="0" max="1" step="0.05" value="${S.master}"></label>
  <label>ocean <input data-set="ocean" type="range" min="0" max="1" step="0.05" value="${S.ocean}"></label>
  <label>music <input data-set="music" type="range" min="0" max="1" step="0.05" value="${S.music}"></label>
  <label>engine <input data-set="engine" type="range" min="0" max="1" step="0.05" value="${S.engine}"></label>
  <label>effects <input data-set="fx" type="range" min="0" max="1" step="0.05" value="${S.fx}"></label>
  <p>Controls</p>
  <label>Steering sensitivity <input data-set="steer" type="range" min="0.5" max="1.8" step="0.05" value="${S.steer}"></label>
  <label>Camera sensitivity <input data-set="cam" type="range" min="0.5" max="1.8" step="0.05" value="${S.cam}"></label>
  <div class="foot"><button data-go="title">BACK TO MAIN MENU</button></div>`;return}
 if(kind==='help'){$('sheet').innerHTML=`<h2>HOW TO PLAY</h2><p>Steer with arrows or WASD. Hold Ahead or W to drive, Reverse or S to slow, Space to boost. L toggles the searchlight.</p><p>Stay in the open lane. Hits raise damage and cut combo. Reach distance to score. At 100 damage the ship sinks.</p><p>Endless raises level every 500 m. Time Trial needs 800 m. Free Roam has empty water. Championship runs three harder legs.</p><div class="foot"><button data-go="title">BACK TO MAIN MENU</button></div>`;return}
 if(kind==='credits'){$('sheet').innerHTML=`<h2>CREDITS</h2><p>Cruise Racing: Sea Trial</p><p>Ship, buoy and container models: Kenney Watercraft Kit (CC0).</p><p>Sky: Poly Haven Blue Lagoon. Ocean loop: mildlyuseless ambience-ocean-loop.</p><div class="foot"><button data-go="title">BACK TO MAIN MENU</button></div>`}
}
function title(){screen='title';window.uiView='title';paused=true;show('title',1);show('load',0);show('panel',0);hideHud(1);$('yard').style.display='none'}
function playHud(fresh=true){screen='play';window.uiView='play';paused=false;show('title',0);show('load',0);show('panel',0);hideHud(0);$('yard').style.display='none';
 if(fresh){window.leg=1;window.modeT=0;window.runLevel=mode==='champ'?1:startLevel}
 reset();apply();window.gameMode=mode;window.ended=0}
function showEnd(title,html){const sc=score|0;if(sc>best){best=sc;try{localStorage.setItem('best',best)}catch(e){}}screen='results';window.uiView='menu';paused=true;window.ended=1;show('title',0);show('load',0);show('panel',1);hideHud(1);
 $('sheet').innerHTML=`<h2>${title}</h2>${html}<div class="foot"><button id="again">RESTART</button><button data-go="title">MAIN MENU</button></div>`}
function pauseMenu(){if(screen!=='play')return;screen='pause';window.uiView='menu';paused=true;show('panel',1);hideHud(1);
 $('sheet').innerHTML=`<h2>PAUSED</h2><p>${cfg.ship} · ${Math.max(0,s.z)|0} m · score ${score|0}</p><div class="foot"><button id="resume">RESUME</button><button id="again">RESTART</button><button data-go="title">MAIN MENU</button></div>`}

async function loadThen(next){
 screen='load';window.uiView='load';show('title',0);show('panel',0);show('load',1);hideHud(1);$('loadRetry').hidden=true;
 const tasks=[
  ['Initializing game engine',()=>{if(typeof THREE==='undefined')throw new Error('Three.js failed to load')}],
  ['Loading environment assets',async()=>{if(!scene||!water)throw new Error('Scene missing');try{await window.HDRI}catch(e){console.warn(e)}}],
  ['Preparing ocean shaders',()=>{if(!water.material.fragmentShader)throw new Error('Ocean shader missing');water.material.needsUpdate=true}],
  ['Loading ship models',async()=>{
   const tick=()=>{const L=window.SHIP_LOAD;if(!L)return;const p=Math.round(30+50*(L.done/Math.max(1,L.total)));$('loadBar').style.width=p+'%';$('loadPct').textContent=p+'%';$('loadShip').textContent='Ships '+L.done+' / '+L.total};
   tick();const iv=setInterval(tick,80);
   try{await window.SHIP_GLB}finally{clearInterval(iv)}
   if(!window.SHIP_MODELS||!ships.every(n=>SHIP_MODELS[n]&&SHIP_MODELS[n].children.length>0))throw new Error('A ship model failed to load');
   if(window.SHIP_LOAD&&SHIP_LOAD.failed.length)$('loadTask').textContent='Some models used fallback: '+SHIP_LOAD.failed.join(', ');
  }],
  ['Preparing obstacle assets',()=>{if(!K.rock||!rockG)throw new Error('Obstacle kit missing')}],
  ['Loading ocean audio',async()=>{try{await window.OCEAN_AUDIO}catch(e){console.warn(e)}}],
  ['Initializing physics',()=>{reset();if(!s)throw new Error('Physics state missing')}],
  ['Generating procedural course',()=>{cseed=1;rand=rng(cseed);row(60);objs.slice().forEach(drop)}],
  ['Preparing lighting and reflections',()=>{R.compile(scene,cam)}],
  ['Initializing gameplay systems',()=>{apply();window.gameMode=mode}],
  ['Finalizing game environment',()=>{R.render(scene,cam)}]
 ];
 try{
  for(let i=0;i<tasks.length;i++){
   $('loadTask').textContent=tasks[i][0];
   await tasks[i][1]();
   loadPct=Math.round((i+1)/tasks.length*100);
   if(i<tasks.length-1)loadPct=Math.min(loadPct,99);
   $('loadBar').style.width=loadPct+'%';$('loadPct').textContent=loadPct+'%';
   await new Promise(r=>requestAnimationFrame(r));
  }
  next();
 }catch(err){
  $('loadTask').textContent='Failed: '+err.message; $('loadRetry').hidden=false;
  $('loadRetry').onclick=()=>loadThen(next);
 }
}

function yardCam(v){
 const h=window.HULL&&HULL[cfg.ship],sc=(ship.scale&&ship.scale.x)||1;
 const fitZ=h?Math.max(20,h.halfL*sc*2.5):22*Math.max(1,sc);
 if(v==='1'){ang=0;zoom=fitZ}
 if(v==='2'){ang=Math.PI/2;zoom=fitZ}
 if(v==='3'){ang=Math.PI;zoom=fitZ*1.08}
 if(v==='4'){ang=2.4;zoom=Math.max(36,fitZ*1.5)}
 if(v==='5'){ang=2.35;zoom=fitZ*1.08}
}
root.addEventListener('click',e=>{
 const t=e.target.closest('button'); if(!t)return;
 if(window.AUDIO)AUDIO.click();
 if(t.dataset.go==='play')return loadThen(()=>openPanel('yard'));
 if(t.dataset.go==='yard')return loadThen(()=>openPanel('yard'));
 if(t.dataset.go){if(t.dataset.go==='title'){reset();return title()}return openPanel(t.dataset.go)}
 if(t.dataset.mode){mode=t.dataset.mode;save('mode',mode);openPanel('modes');return}
 if(t.dataset.tab){tab=t.dataset.tab;yardHtml();return}
 if(t.id==='setSail'){startAudio();return loadThen(playHud)}
 if(t.dataset.cam){yardCam(t.dataset.cam);return}
 if(t.dataset.set){const k=t.dataset.set;S[k]=t.dataset.v??(t.type==='checkbox'?+t.checked:+t.value);
  if(k==='gfx'){S.shadow=S.gfx==='low'?0:S.gfx==='medium'?.6:S.gfx==='ultra'?1.5:1;S.refl=S.gfx==='low'?0:S.gfx==='medium'?.5:S.gfx==='ultra'?1.5:1;S.water=S.gfx==='low'?.4:S.gfx==='medium'?.8:S.gfx==='ultra'?1.4:1;S.scale=S.gfx==='low'?.85:S.gfx==='ultra'?1.4:1.15}
  persist();openPanel('settings');return}
 if(t.id==='resume'){screen='play';window.uiView='play';paused=false;show('panel',0);hideHud(0);return}
 if(t.id==='again'){startAudio();return playHud()}
 if(t.id==='nextLeg'){window.leg=(window.leg||1)+1;window.runLevel=[1,3,5][window.leg-1]||5;playHud(false);window.modeT=window.champT||0;return}
  if(t.dataset.a){
  const {a,v}=t.dataset;
  if(a==='resetLook'){cfg.paint='Factory';FINISH.forEach(n=>cfg.on.delete(n));cfg.on.delete('Stripes');rememberLook()}
  else if(a==='ship'){rememberLook();cfg.ship=v;restoreLook(v)}
  else if(a==='on'){if(FINISH.includes(v)){const had=cfg.on.has(v);FINISH.forEach(n=>cfg.on.delete(n));if(!had)cfg.on.add(v)}
   else cfg.on[cfg.on.has(v)?'delete':'add'](v)}
  else if(a==='lv')startLevel=+v;
  else cfg[a]=v;
  apply();saveLoadout();yardHtml();
 }
});
root.addEventListener('input',e=>{
 if(e.target.id==='customPaint'){paints.Custom=parseInt(e.target.value.slice(1),16);cfg.paint='Custom';rememberLook();apply();saveLoadout();tab='PAINT';yardHtml()}
 if(e.target.dataset.set){S[e.target.dataset.set]=e.target.type==='checkbox'?+e.target.checked:+e.target.value;persist()}
});
addEventListener('keydown',e=>{
 if(screen!=='yard')return;
 if(e.code==='Digit1')yardCam('1');
 if(e.code==='Digit2')yardCam('2');
 if(e.code==='Digit3')yardCam('3');
 if(e.code==='Digit4')yardCam('4');
 if(e.code==='Digit5')yardCam('5');
});

const nav=new THREE.Group(),ant=new THREE.Group(),exh=new THREE.Group(),rad=new THREE.Group();
ship.add(nav,ant,exh,rad);
mk(boxG,new THREE.MeshBasicMaterial({color:0xff3333}),nav,-1.6,2.2,1).scale.set(.2,.2,.2);
mk(boxG,new THREE.MeshBasicMaterial({color:0x33ff66}),nav,1.6,2.2,1).scale.set(.2,.2,.2);
mk(cylG,M.box,ant,0,5.4,-1).scale.set(.05,2.2,.05);
mk(cylG,M.wreck,exh,.8,2.4,-3).scale.set(.25,1.1,.25);
mk(boxG,M.steel||M.box,rad,0,4.6,-.4).scale.set(1.4,.12,.25);
mk(cylG,M.steel||M.box,rad,0,3.6,-.4).scale.set(.06,2,.06);
const keepApply=apply;
apply=function(){keepApply();
 nav.visible=cfg.on.has('Nav lights');ant.visible=cfg.on.has('Antenna');exh.visible=cfg.on.has('Exhaust');rad.visible=cfg.on.has('Radar gear');
};
window.fitGear=h=>{
 const y=h.maxY,z=h.cz,b=h.halfB,L=h.halfL,deck=h.minY+h.height*.58;
 nav.position.set(0,deck,z);nav.children[0].position.set(-b*.9,0,L*.12);nav.children[1].position.set(b*.9,0,L*.12);
 ant.position.set(b*.15,y+.15,z-L*.2);ant.children[0].position.set(0,h.height*.18,0);ant.children[0].scale.set(.04,Math.max(.8,h.height*.35),.04);
 exh.position.set(b*.2,h.minY+h.height*.42,z-L*.72);exh.children[0].position.set(0,h.height*.12,0);
 const radZ=cfg.ship==='Cargo ship'?z-L*.6:z-L*.08;
 const mastH=Math.max(.5,y+.08-deck);
 rad.position.set(0,y+.08,radZ);rad.children[0].position.set(0,0,0);rad.children[0].scale.set(Math.max(.8,b*.55),.1,.2);
 if(rad.children[1]){rad.children[1].position.set(0,-mastH/2,0);rad.children[1].scale.set(.06,mastH,.06)}
};

const RN=400,rp=new Float32Array(RN*3),rv=new Float32Array(RN);
const rain=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({color:0xa8c0c8,size:.12,transparent:true,opacity:.55}));
rain.geometry.setAttribute('position',new THREE.BufferAttribute(rp,3));rain.frustumCulled=false;scene.add(rain);
for(let i=0;i<RN;i++){rp[i*3]=(Math.random()-.5)*80;rp[i*3+1]=Math.random()*30;rp[i*3+2]=(Math.random()-.5)*80}
const fpsEl=document.createElement('div');
fpsEl.style.cssText='position:fixed;bottom:8px;right:10px;z-index:20;background:#04141ccc;color:#9ef5c8;font:700 14px monospace;padding:4px 8px;border-radius:4px;pointer-events:none;display:none';
document.body.append(fpsEl);
let fpsFrames=0,fpsLast=performance.now();
window.__FPS_STATS={fps:0,ms:0};
let flash=0;
const baseRender=R.render;
R.render=(sc,c)=>{
 fpsFrames++;
 const nowFps=performance.now(),elapsed=nowFps-fpsLast;
 if(elapsed>=500){
  const fps=Math.round(fpsFrames*1000/elapsed),ms=+(elapsed/fpsFrames).toFixed(1);
  window.__FPS_STATS={fps,ms};
  const showFps=!!(S.fps||/[?&]debug=1/.test(location.search));
  fpsEl.style.display=showFps?'block':'none';
  if(showFps)fpsEl.textContent=`${fps} FPS (${ms} ms)`;
  fpsFrames=0;fpsLast=nowFps;
 }
 if(screen==='title'||screen==='load'){
  const scShip=(ship.scale&&ship.scale.x)||1;
  const dist=22*Math.max(0.85,scShip);
  c.position.set(Math.sin(T*.14)*dist+4, 6.2+Math.sin(T*.32)*.45, Math.cos(T*.14)*dist+3);
  c.lookAt(ship.position.x-3.2, ship.position.y+1.6, ship.position.z);
  ship.rotation.y=T*.14;
  ship.rotation.x=Math.sin(T*1.1)*.022;
  ship.rotation.z=Math.cos(T*.85)*.028;
 }
 if(S.gfx!=='low'){
  const storm=windI===2||mode==='challenge';
  rain.visible=storm;rain.position.copy(ship.position);
  if(storm){for(let i=0;i<RN;i++){rp[i*3+1]-=.7;if(rp[i*3+1]<0)rp[i*3+1]=28}rain.geometry.attributes.position.needsUpdate=true;
   if(Math.random()<.004)flash=1; flash*=.85; R.toneMappingExposure=(window.SKY?SKY.getPresetData().exposure:1.05)+flash*.8}
 } else rain.visible=false;
 baseRender(sc,c);
};
const baseStep=step;
step=function(dt){
 if(screen!=='play'){paused=true}
 baseStep(dt);
 if(screen!=='play')return;
 window.modeT=(window.modeT||0)+dt;
 const dist=Math.max(0,s.z)|0,sc=score|0;
 if(s.dmg>=100){if(sc>best){best=sc;try{localStorage.setItem('best',best)}catch(e){}}
  return showEnd('GAME OVER',`<p>Ship: ${cfg.ship}</p><p>Distance: ${dist} m</p><p>Score: ${sc}</p><p>Best: ${best}</p>`)}
 if(mode==='trial'&&s.z>=800)return showEnd('TIME TRIAL',`<p>Finished in ${modeT.toFixed(1)} s.</p><p>Distance: ${dist} m</p><p>Score: ${sc}</p><p>Ship: ${cfg.ship}</p>`);
 if(mode==='trial'&&modeT>90&&s.z<800)return showEnd('TIME TRIAL',`<p>Time expired at ${dist} m.</p><p>Score: ${sc}</p><p>Best: ${best}</p>`);
 if(mode==='champ'&&s.z>=400){
  window.champT=modeT;
  if((window.leg||1)>=3)return showEnd('CHAMPIONSHIP',`<p>All three legs complete in ${modeT.toFixed(1)} s.</p><p>Score: ${sc}</p><p>Ship: ${cfg.ship}</p>`);
  paused=true;screen='results';show('panel',1);hideHud(1);
  $('sheet').innerHTML=`<h2>LEG ${window.leg} COMPLETE</h2><p>Distance ${dist} m · score ${sc}</p><p>Next leg: level ${[3,5][window.leg-1]}</p><div class="foot"><button id="nextLeg">NEXT LEG</button><button data-go="title">MAIN MENU</button></div>`;
 }
};
const baseRow=row;
row=function(z){
 if(mode==='roam')return;
 baseRow(z);
 if(mode==='challenge'&&rand()<.45)spawn('debris',lane(z)+(rand()<.5?-1:1)*(8+rand()*10),z+10,{});
};
if(!K.debris){K.debris=[1.6,800,.4];
 const oldBuild=build;
 build=function(t){if(t!=='debris')return oldBuild(t);const g=new THREE.Group();mk(boxG,M.wood,g,0,.3,0).scale.set(2.2,.4,1.1);scene.add(g);return g}}

addEventListener('keydown',e=>{if(e.code!=='Escape'||e.repeat)return;if(screen==='play')pauseMenu();else if(screen==='pause'){screen='play';window.uiView='play';paused=false;show('panel',0);hideHud(0)}});
$('yard').style.display='none';
const yardBtn=[...$('menu').querySelectorAll('button')].find(b=>b.textContent==='Shipyard');
if(yardBtn)yardBtn.onclick=()=>{reset();apply();openPanel('yard');yardBtn.blur()};
apply();saveLoadout();
title();
})();
