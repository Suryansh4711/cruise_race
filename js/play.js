// course, ships, shipyard, scoring
const lin=c=>new THREE.Color(c).convertSRGBToLinear();
const mat=(c,m=0,r=.85)=>new THREE.MeshStandardMaterial({color:lin(c),metalness:m,roughness:r,flatShading:true});
function mk(geo,m,parent,x=0,y=0,z=0){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;parent.add(o);return o}
const rockG=new THREE.DodecahedronGeometry(1,1);{const p=rockG.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1+.3*Math.sin(x*5+y*3)*Math.sin(z*4+x*2);p.setXYZ(i,x*k,y*k,z*k)}rockG.computeVertexNormals()}
const cylG=new THREE.CylinderGeometry(1,1,1,14),boxG=box(1,1,1),ringG=new THREE.TorusGeometry(1,.08,4,32);
const M={rock:mat(0x55585a),box:mat(0xa8481c,.6,.5),wreck:mat(0x4a3024,.5,.7),barrel:mat(0xc3261a,.6,.4),wood:mat(0x7a5533),buoy:mat(0xe0a915,.3,.5),foam:mat(0xdff2f4)};
// radius, mass (kg), damage factor
const K={rock:[3,1e8,1.2],box:[2.8,3e4,1],wreck:[5,2e5,1.1],barrel:[1.1,400,0],wood:[2,1500,.3],buoy:[1.3,3000,.6],gate:[2.5,1e8,1],whirl:[9,0,0]};
function build(t){const g=new THREE.Group(),r=K[t][0],add=(geo,m,x,y,z,a,b,c)=>mk(geo,m,g,x,y,z).scale.set(a,b,c);
 if(t==='rock')add(rockG,M.rock,0,.3,0,r,r*.8,r);
 if(t==='box'){if(window.KIT_MESH&&KIT_MESH.box)g.add(KIT_MESH.box.clone());else add(boxG,M.box,0,.6,0,5,2.4,2.6)}
 if(t==='wreck'){add(boxG,M.wreck,0,.5,0,4,2,10);add(boxG,M.wreck,.5,2.2,-2,2.5,2,3);add(cylG,M.wreck,0,3,2,.15,5,.15);g.rotation.z=.3}
 if(t==='barrel')add(cylG,M.barrel,0,.5,0,.9,1.8,.9);
 if(t==='wood')for(let i=-1;i<2;i++)add(boxG,M.wood,0,.3,i*.9,4,.5,.6);
 if(t==='buoy'||t==='gate'){if(window.KIT_MESH&&KIT_MESH.buoy)g.add(KIT_MESH.buoy.clone());else{add(cylG,M.buoy,0,.8,0,r*.8,2,r*.8);add(cylG,M.barrel,0,2.8,0,.2,2,.2)}}
 if(t==='whirl')for(let i=1;i<4;i++){const m=mk(ringG,M.foam,g,0,.6,0);m.rotation.x=Math.PI/2;m.scale.setScalar(i*3)}
 scene.add(g);return g}

let cseed,rand,nextZ,level=1,startLevel=1,score=0,combo=1,paused=true,best=0;
try{best=+localStorage.getItem('best')||0}catch(e){}
const objs=[];
const rng=a=>()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const h1=i=>rng(cseed+i*997)();
const vn=x=>{const i=Math.floor(x),f=x-i;return h1(i)+(h1(i+1)-h1(i))*f*f*(3-2*f)};
// the safe lane follows two octaves of noise; nothing is placed inside it
const lane=z=>((vn(z/150)-.5)*1.4+(vn(z/61+40)-.5)*.4)*18*Math.min(1,Math.max(0,z-40)/120);
function spawn(t,x,z,extra){const o={t,x,z,x0:x,r:K[t][0],om:K[t][1],vx:0,vz:0,ph:rand()*6,mesh:build(t),...extra};objs.push(o);if(t!=='whirl')hard.push(o);return o}
const sharedGeo=new Set([rockG,boxG,cylG,ringG]),sharedMat=new Set(Object.values(M));
const scarMat=new THREE.MeshStandardMaterial({color:lin(0x1f1c1a),metalness:.3,roughness:.92});
sharedMat.add(scarMat);
let sharedCached=false;
function markShared(){
 if(window.KIT_MESH)for(const k in KIT_MESH)KIT_MESH[k].traverse(x=>{if(x.geometry)sharedGeo.add(x.geometry);[].concat(x.material||[]).forEach(m=>m&&sharedMat.add(m))});
 if(window.SHIP_MODELS)for(const n in SHIP_MODELS)SHIP_MODELS[n].traverse(x=>{if(x.geometry)sharedGeo.add(x.geometry);[].concat(x.material||[]).forEach(m=>m&&sharedMat.add(m))});
 sharedCached=true;
}
window.markShared=markShared;
function drop(o){if(!sharedCached)markShared();
 scene.remove(o.mesh);o.mesh.traverse(n=>{if(!n.isMesh)return;
 if(n.geometry&&!sharedGeo.has(n.geometry))n.geometry.dispose();
 // obstacle clones share kit/procedural materials; only dispose maps an object owns
 for(const m of [].concat(n.material||[]))if(m&&m.userData&&m.userData.own){if(m.map)m.map.dispose();m.dispose()}
});objs.splice(objs.indexOf(o),1);const i=hard.indexOf(o);if(i>=0)hard.splice(i,1)}
function row(z){
 const L=level,half=[14,11.5,9.5,8,7][L-1],c=lane(z),types=['rock','box','wood','barrel','wreck','buoy'].slice(0,2+L);
 for(const side of[-1,1])for(let n=0;n<1+(rand()<L*.18);n++){
  const t=types[rand()*types.length|0],r=K[t][0],amp=t==='buoy'?3:0;
  const x=c+side*(half+r+amp+rand()*8+n*10);if(Math.abs(x)<32)spawn(t,x,z+rand()*8,{amp,c,half})}
 if(L>=4&&rand()<.25)for(const side of[-1,1])spawn('gate',c+side*(half+3),z+18,{side,c,half});
 if(L>=3&&rand()<.12)spawn('whirl',c+(rand()<.5?-1:1)*(half+9),z+18);
}

const NP=300,pp=new Float32Array(NP*3).fill(-99),pv=[...Array(NP)].map(()=>({x:0,y:0,z:0,l:0}));
const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pp,3));
const pts=new THREE.Points(pg,new THREE.PointsMaterial({color:0xffffff,size:.45}));pts.frustumCulled=false;scene.add(pts);let pi=0;
function burst(x,z,n,v){for(let k=0;k<n;k++){const i=pi=(pi+1)%NP,a=Math.random()*6.3,q=Math.random()*v;pp.set([x,1,z],i*3);Object.assign(pv[i],{x:Math.cos(a)*q*.6,y:3+q,z:Math.sin(a)*q*.6,l:1.5})}}
const ui=document.createElement('div');document.body.append(ui);
ui.innerHTML=`<div id="flash" style="position:fixed;inset:0;pointer-events:none;box-shadow:inset 0 0 120px 50px #e8452f;opacity:0"></div>
<div id="sc" class="p" style="left:50%;transform:translateX(-50%);top:150px;white-space:nowrap;text-align:center"></div>
<div id="yard" class="p" style="left:50%;top:50%;transform:translate(-50%,-10%);width:min(440px,90vw);max-height:52vh;overflow:auto"></div>`;
function hurt(d){s.dmg=Math.min(100,s.dmg+d/P.armor);combo=1;$('flash').style.opacity=Math.min(1,d/25);s.shake=Math.min(2,d/12);if(d>15)s.stun=T+1.2}

function hullNow(){const h=window.HULL&&HULL[cfg.ship],sc=ship.scale.x||1;return h?{halfL:h.halfL*sc,halfB:h.halfB*sc,samples:h.samples}:{halfL:6*P.size,halfB:2.6*P.size*(P.wid||1),samples:[-4.5,0,5].map(z=>[z,2.6])}}
function sampleAt(smp,sc,fx,fz,rx,rz){const lx=(smp.length>2?smp[0]:0)*sc,lz=(smp.length>2?smp[1]:smp[0])*sc,w=(smp.length>2?smp[2]:smp[1])*sc;return{lx,lz,w,ax:rx*lx+fx*lz,az:rz*lx+fz*lz}}
collide=function(){
 const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw),rx=fz,rz=-fx,m=MASS*P.m,I=1e6*P.m*P.size,H=hullNow(),sc=ship.scale.x||1;
 const x1=s.x,z1=s.z,x0=s.px??x1,z0=s.pz??z1,span=Math.hypot(x1-x0,z1-z0);
 const steps=Math.min(8,Math.max(1,Math.ceil(span/Math.max(.45,H.halfB*.45))));
 const dx=(x1-x0)/steps,dz=(z1-z0)/steps;s.x=x0;s.z=z0;
 for(let st=1;st<=steps;st++){
  s.x+=dx;s.z+=dz;
  for(const o of hard.slice()){if(Math.abs(o.z-s.z)>H.halfL+o.r+4)continue;for(const smp of H.samples){
   const {lz,w,ax,az}=sampleAt(smp,sc,fx,fz,rx,rz),dx=s.x+ax-o.x,dz=s.z+az-o.z,d=Math.hypot(dx,dz),gap=o.r+w-d;
   if(gap<=0||d<.01)continue;
   const nx=dx/d,nz=dz/d,arm=az*nx-ax*nz,v=(s.vx+s.wy*az-(o.vx||0))*nx+(s.vz-s.wy*ax-(o.vz||0))*nz,om=o.om||1e8;
   if(o.t==='barrel'){burst(o.x,o.z,90,11);if(window.AUDIO)AUDIO.boom();s.vx+=nx*5/P.m;s.vz+=nz*5/P.m;s.wy+=arm*.06/P.m;hurt(22);drop(o);break}
   const k=om/(om+m);s.x+=nx*gap*k;s.z+=nz*gap*k;if(o.om){o.x-=nx*gap*(1-k);o.z-=nz*gap*(1-k)}
   if(v>=0)continue;
   const J=-1.35*v/(1/m+arm*arm/I+1/om);
   s.vx+=J*nx/m;s.vz+=J*nz/m;s.wy+=J*arm/I;if(om<1e7){o.vx-=J*nx/om;o.vz-=J*nz/om}
   if(v<-2&&T>s.safe){const hit=(v*v-4)*.2*(o.t?K[o.t][2]:1.2)*Math.min(1,.3+om/m),side=nx*fz-nz*fx<0?1:-1;
    s.safe=T+.6;hurt(hit);if(window.AUDIO)AUDIO.hit(Math.min(1.5,hit/14));burst(s.x+ax-nx*w,s.z+az-nz*w,20+hit*2|0,-v*.6);s.wr+=side*.02*-v/P.m;s.list+=side*hit*.001;
    if(lz<0)s.pull+=side*hit*.003;else s.flood+=hit*.004;
    const scar=mk(boxG,scarMat,ship,side*H.halfB/sc*.94,.45,smp.length>2?smp[1]:smp[0]);scar.scale.set(.08,.35,1.1);scars.push(scar);
    if(o.t==='wood'){drop(o);break}}
  }}
 }
 s.px=s.x;s.pz=s.z;
};

const SHIPS={'Patrol boat':[1,1,1,1,1,1],Speedboat:[.45,1.6,.8,1.5,.6,.65],'Cargo ship':[3,.7,1.3,.7,2,1.45],Yacht:[.9,1.15,.9,1.1,.9,1],'Rescue boat':[.8,1,1.1,1.6,1.1,.8],'Military vessel':[2.2,1.25,1.2,.8,1.8,1.25],'Racing boat':[.4,2,.7,1.35,.5,.7]};
const paints={Navy:0x1d3a5c,White:0xf0eee6,Red:0xb3261e,Green:0x1f6b4a,Black:0x22252a};
const cfg={ship:'Patrol boat',paint:'Navy',on:new Set()};
const flag=mk(boxG,M.barrel,ship,.8,6.3,-6);flag.scale.set(1.6,1,.05);const pole=mk(cylG,M.box,ship,0,4,-6);pole.scale.set(.06,6,.06);
const bumper=new THREE.Group();ship.add(bumper);for(const x of[-2.7,2.7])for(let z=-6;z<=2;z+=1.6){const t=mk(ringG,mat(0x111111),bumper,x,.4,z);t.scale.setScalar(.6);t.rotation.y=Math.PI/2}
const fog=new THREE.Group();ship.add(fog);for(const x of[-1,1])mk(boxG,new THREE.MeshBasicMaterial({color:0xffe9a0}),fog,x,2,5.2).scale.set(.45,.3,.3);
function apply(){const [m,pow,drag,turn,armor,size]=SHIPS[cfg.ship],u=n=>cfg.on.has(n);
 Object.assign(P,{m,pow:pow*(u('Engine')?1.2:1),drag,turn:turn*(u('Steering')?1.2:1),armor:armor*(u('Reinforced hull')?1.3:1)*(u('Bumpers')?1.15:1),size});
 ship.scale.setScalar(size);flag.visible=pole.visible=u('Flag');bumper.visible=u('Bumpers');fog.visible=u('Fog lights')}
function yard(){const b=(k,v,on)=>`<button data-a="${k}" data-v="${v}" class="${on?'on':''}">${v}</button> `;
 $('yard').innerHTML=`<b>Choose your ship</b><br>${Object.keys(SHIPS).map(n=>b('ship',n,n===cfg.ship)).join('')}
 <br>Top speed ${Math.round(43*Math.sqrt(P.pow/P.drag))} kn, turning ${Math.round(P.turn*100)}%, toughness ${Math.round(P.armor*100)}%
 <br>Paint<br>${Object.keys(paints).map(n=>b('paint',n,n===cfg.paint)).join('')}
 <br>Accessories and upgrades<br>${['Engine','Steering','Reinforced hull','Bumpers','Flag','Fog lights'].map(n=>b('on',n,cfg.on.has(n))).join('')}
 <br>Start level<br>${[1,2,3,4,5].map(n=>b('lv',n,n===startLevel)).join('')}<br><button data-a="go" data-v="" class="on">Set sail</button>`}
$('yard').onclick=e=>{const {a,v}=e.target.dataset;if(!a)return;
 if(a==='go'){paused=false;$('yard').style.display='none';e.target.blur();reset();return}
 if(a==='on')cfg.on[cfg.on.has(v)?'delete':'add'](v);else if(a==='lv')startLevel=+v;else cfg[a]=v;apply();yard()};

const oldReset=reset;
reset=function(){oldReset();s.stun=0;s.px=s.x;s.pz=s.z;score=0;combo=1;over=false;level=window.runLevel||startLevel;cseed=Math.random()*1e9|0;rand=rng(cseed);nextZ=60;objs.slice().forEach(drop)};
const oldStep=step;let lz0=0,over=false;
step=function(dt){
 if(paused){T+=dt;s.y=wave(s.x,s.z)+.3;return}
 lz0=s.z;oldStep(dt);
 if(Math.abs(s.x)>34)s.vx-=Math.sign(s.x)*(Math.abs(s.x)-34)*.5*dt;
 if(s.dmg<100&&s.z>lz0){score+=(s.z-lz0)*level*combo*.1;over=false}
 while(nextZ<s.z+230){row(nextZ);nextZ+=[52,46,40,35,30][level-1]}
 level=Math.min(5,(window.runLevel||startLevel)+Math.floor(Math.max(0,s.z)/500));
 for(const o of objs.slice()){
  if(o.z<s.z-220){drop(o);continue}
  if(!o.passed&&o.z<s.z-10){o.passed=true;if(o.half&&T>s.safe+3&&s.dmg<100){combo=Math.min(5,combo+.2);score+=10}}
  o.x+=o.vx*dt;o.z+=o.vz*dt;o.vx*=1-dt;o.vz*=1-dt;
  if(o.amp)o.x=o.x0+Math.sin(T*.8+o.ph)*o.amp;
  if(o.t==='gate')o.x=o.c+o.side*(o.half+3-6*Math.max(0,Math.sin(T*1.1)));
  if(o.t==='whirl'){const dx=o.x-s.x,dz=o.z-s.z,d=Math.hypot(dx,dz);o.mesh.rotation.y+=dt*2;if(d<20&&d>1){const k=(1-d/20)*4/Math.sqrt(P.m)*dt;s.vx+=(dx-dz)/d*k;s.vz+=(dz+dx)/d*k;s.wy+=k*.06}}
  o.mesh.position.set(o.x,wave(o.x,o.z)*(o.om<1e7?1:.2),o.z);
  const inShadow=o.z>s.z-26&&o.z<s.z+26;
  if(o.mesh._sh!==inShadow){o.mesh._sh=inShadow;o.mesh.traverse(m=>{if(m.isMesh)m.castShadow=inShadow})}
 }
 if(s.dmg>=100&&!over){over=true;if(score>best){best=score|0;try{localStorage.setItem('best',best)}catch(e){}}}
};

let ang=2.4,zoom=28,lastT=0;
addEventListener('pointermove',e=>{if(paused&&e.buttons&&e.target.tagName==='CANVAS')ang-=e.movementX*.01*((window.settings&&settings.cam)||1)});
addEventListener('wheel',e=>{if(paused&&e.target.tagName==='CANVAS')zoom=Math.max(14,Math.min(72,zoom+e.deltaY*.02*((window.settings&&settings.cam)||1)))});
const prevDraw=R.render;let scTxt='';
R.render=(sc,c)=>{const dt=Math.min(.05,T-lastT);lastT=T;
 for(let i=0;i<NP;i++){const q=pv[i];if(q.l>0){q.l-=dt;q.y-=9.81*dt;pp[i*3]+=q.x*dt;pp[i*3+1]+=q.y*dt;pp[i*3+2]+=q.z*dt}else pp[i*3+1]=-99}
 pg.attributes.position.needsUpdate=true;
 if(paused&&window.uiView!=='title'&&window.uiView!=='load'){const elev=zoom>34?zoom*.78:zoom*.38;c.position.set(s.x+Math.sin(ang)*zoom,elev,s.z+Math.cos(ang)*zoom);c.lookAt(s.x,1.2,s.z)}
 $('flash').style.opacity*=.94;
 const near=!paused&&hard.some(o=>o.z>s.z&&o.z-s.z<30&&Math.abs(o.x-s.x)<o.r+3*P.size);
 $('sc').style.display=paused?'none':'';
 const txt=`${cfg.ship}, level ${level}<br>Score ${score|0} (x${combo.toFixed(1)}), best ${best}<br>${Math.max(0,s.z)|0} m${near?'<br><b style="color:#ffb3a7">Obstacle ahead</b>':''}`;
 if(txt!==scTxt){$('sc').innerHTML=txt;scTxt=txt}
 prevDraw(sc,c)};
const yb=document.createElement('button');yb.textContent='Shipyard';$('menu').append(yb);
yb.onclick=()=>{paused=true;reset();apply();yard();$('yard').style.display='';yb.blur()};
apply();reset();yard();
