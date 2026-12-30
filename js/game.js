const $=id=>document.getElementById(id);
const R=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance'});
R.setPixelRatio(Math.min(devicePixelRatio,1.25));
document.body.prepend(R.domElement);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x9fd3e6);
scene.fog=new THREE.Fog(0x9fd3e6,90,200);
const cam=new THREE.PerspectiveCamera(62,1,.5,600);
function size(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();if(window.POST)POST.resize()}
addEventListener('resize',size);size();
scene.add(new THREE.HemisphereLight(0xffffff,0x1b5a6e,.8));
const sun=new THREE.DirectionalLight(0xfff1d0,.7);sun.position.set(40,60,20);scene.add(sun);

const G=9.81,RHO=1025,AIR=1.225,MASS=40000;
let T=0,windI=1;
const winds=[['calm',3],['breeze',10],['gale',22]];
// deep-water waves: [direction x, direction z, wavelength m, amplitude m]
const W=[[1,.3,48,.55],[-.4,1,27,.28],[.8,-.7,14,.1]].map(([x,z,L,a])=>{const n=Math.hypot(x,z),k=2*Math.PI/L;return{x:x/n*k,z:z/n*k,w:Math.sqrt(G*k),a}});
function wave(x,z){let h=0;const s=[.6,1,1.9][windI];for(const w of W)h+=w.a*s*Math.sin(w.x*x+w.z*z-w.w*T);return h}

const sunDir=new THREE.Vector3(.4,.45,.8).normalize();
const skyFn=`vec3 sky(vec3 d,vec3 sun){float h=max(d.y,0.);vec3 c=mix(vec3(.75,.88,.92),vec3(.16,.42,.75),pow(h,.5));
 float n=sin(d.x*9.+sin(d.z*7.))*sin(d.z*11.+sin(d.x*5.));c=mix(c,vec3(1.),smoothstep(.15,.8,n)*smoothstep(.03,.2,h)*.6);
 float s=max(dot(d,sun),0.);return c+vec3(1.,.85,.6)*(pow(s,600.)*3.+pow(s,8.)*.2);}`;
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{sun:{value:sunDir}},
 vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'uniform vec3 sun;varying vec3 d;'+skyFn+'void main(){gl_FragColor=vec4(sky(normalize(d),sun),1.);}'});
const dome=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),skyMat);scene.add(dome);
const es=new THREE.Scene();es.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),skyMat));
const U={T:{value:0},S:{value:1},sun:{value:sunDir},W:{value:W.map(w=>new THREE.Vector4(w.x,w.z,w.w,w.a))}};
const sea=new THREE.PlaneGeometry(600,600,128,128);sea.rotateX(-Math.PI/2);
const water=new THREE.Mesh(sea,new THREE.ShaderMaterial({uniforms:U,
vertexShader:`uniform float T,S;uniform vec4 W[3];varying vec3 p;varying vec2 g;
void main(){vec4 q=modelMatrix*vec4(position,1.);g=vec2(0.);
for(int i=0;i<3;i++){float a=W[i].w*S,f=dot(W[i].xy,q.xz)-W[i].z*T;q.y+=a*sin(f);g+=a*cos(f)*W[i].xy;}
p=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}`,
fragmentShader:`uniform float T,S;uniform vec3 sun;varying vec3 p;varying vec2 g;`+skyFn+`
void main(){vec2 r=g;float dist=length(cameraPosition-p),near=1.-smoothstep(30.,160.,dist);
for(int i=0;i<6;i++){float k=float(i),a=k*2.4,f=1.+k*.55;vec2 d=vec2(cos(a),sin(a));r+=d*cos(dot(d,p.xz)*f-T*sqrt(9.81*f))*.07*near;}
vec3 n=normalize(vec3(-r.x,1.,-r.y)),v=normalize(cameraPosition-p),m=reflect(-v,n);m.y=abs(m.y);
float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);
vec3 deep=mix(vec3(.0,.1,.17),vec3(.0,.38,.4),clamp(p.y*.4+.35,0.,1.));
vec3 c=mix(deep,sky(m,sun),fr);
c=mix(c,vec3(.9,.97,1.),smoothstep(.55,1.,p.y/(.93*S))*(.6+.4*sin(p.x*3.+sin(p.z*4.))));
gl_FragColor=vec4(mix(c,vec3(.75,.88,.92),smoothstep(110.,290.,dist)),1.);}`}));
water.frustumCulled=false;scene.add(water);

function mesh(geo,color,x,y,z,parent){const m=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color,metalness:0,roughness:.95,flatShading:true}));m.position.set(x,y,z);parent.add(m);return m}
const box=(a,b,c)=>new THREE.BoxGeometry(a,b,c);
const ship=new THREE.Group();ship.rotation.order='YXZ';ship.name='ship';scene.add(ship);
const hard=[],scars=[],smoke=[];
let smokePts=null,smokePos=null,smokeMat=null;
{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),gr=g.createRadialGradient(32,32,2,32,32,30);
gr.addColorStop(0,'rgba(255,255,255,0.95)');gr.addColorStop(0.45,'rgba(220,220,220,0.65)');gr.addColorStop(1,'rgba(255,255,255,0)');
g.fillStyle=gr;g.fillRect(0,0,64,64);const stex=new THREE.CanvasTexture(c);
const SN=18;smokePos=new Float32Array(SN*3).fill(-999);
const sgeo=new THREE.BufferGeometry();sgeo.setAttribute('position',new THREE.BufferAttribute(smokePos,3));
smokeMat=new THREE.PointsMaterial({map:stex,color:0x1b1e22,size:6.5,sizeAttenuation:true,transparent:true,opacity:0.82,depthWrite:false});
smokePts=new THREE.Points(sgeo,smokeMat);smokePts.frustumCulled=false;smokePts.visible=false;scene.add(smokePts);
for(let i=0;i<SN;i++)smoke.push({i})}
function collide(){}

const P={m:1,pow:1,drag:1,turn:1,armor:1,size:1};
let s;
function reset(){s={x:0,y:.3,z:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,roll:0,wy:0,wp:0,wr:0,rud:0,thr:0,dmg:0,safe:0,shake:0,list:0,pull:0,flood:0,sink:0,px:0,pz:0};scars.splice(0).forEach(m=>ship.remove(m))}
reset();
const keys={},map={ArrowUp:'u',KeyW:'u',ArrowDown:'d',KeyS:'d',ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r',Space:'b'};
const key=v=>e=>{if(map[e.code]){keys[map[e.code]]=v;e.preventDefault()}};
addEventListener('keydown',key(1));addEventListener('keyup',key(0));
addEventListener('blur',()=>{for(const k in keys)keys[k]=0});
document.querySelectorAll('[data-k]').forEach(b=>{const set=v=>()=>{keys[b.dataset.k]=v;b.classList.toggle('on',!!v)};
 b.onpointerdown=set(1);b.onpointerup=b.onpointercancel=b.onpointerleave=set(0)});
$('wind').onclick=()=>{windI=(windI+1)%3;$('wind').textContent='Wind: '+winds[windI][0];$('wind').blur()};
$('reset').onclick=()=>{reset();$('reset').blur()};

function step(dt){
 T+=dt;
 if(s.dmg>=100)s.sink+=dt;
 const want=s.dmg>=100?0:(keys.u?1:0)-(keys.d?.5:0);
 s.thr+=(want-s.thr)*Math.min(1,dt*4);
 s.rud+=((keys.l?1:0)-(keys.r?1:0)-s.rud)*Math.min(1,dt*6*((window.settings&&settings.steer)||1));
 const fx=Math.sin(s.yaw),fz=Math.cos(s.yaw),rx=fz,rz=-fx;
 // gravity, then buoyancy at hull probes sized to the loaded model
 let Fy=-MASS*G,tp=0,tr=0,wet=0;
 const hull=window.HULL&&HULL[cfg&&cfg.ship],sc=(ship.scale&&ship.scale.x)||1;
 const probes=hull?hull.probes:[[-2,-6],[2,-6],[-2,-2],[2,-2],[-2,2],[2,2],[-2,6],[2,6]];
 const draft=hull?hull.draft*sc:1,area=hull?hull.area*sc*sc:7,n=probes.length;
 for(const [lx0,lz0] of probes){
  const lx=lx0*sc,lz=lz0*sc;
  const py=s.y-draft-lz*Math.sin(s.pitch)+lx*Math.sin(s.roll);
  const d=Math.min(2.4,wave(s.x+rx*lx+fx*lz,s.z+rz*lx+fz*lz)-py);
  if(d<=0)continue;
  wet+=1/n;
  const F=RHO*G*area*d*Math.max(.15,1-s.sink*.12)*(lz>0?1-Math.min(.2,s.flood):1)-13000*(s.vy-lz*s.wp+lx*s.wr);
  Fy+=F;tp-=lz*F;tr+=lx*F;
 }
 const vf=s.vx*fx+s.vz*fz,vs=s.vx*rx+s.vz*rz;
 const thrust=s.thr*130000*P.pow*(T<s.stun?.45:1)*(keys.b&&s.thr>0?1.5:1)*wet*(1-s.dmg/200);
 const Ff=thrust-270*P.drag*vf*Math.abs(vf)*wet-600*vf*wet;
 const Fs=-(5600*vs*Math.abs(vs)+20000*vs)*wet;
 // air drag uses speed relative to the wind, which blows toward +x
 const wx=winds[windI][1],ax=wx-s.vx,az=-s.vz;
 const af=ax*fx+az*fz,as=ax*rx+az*rz;
 const Af=.5*AIR*.9*15*af*Math.abs(af),As=.5*AIR*.9*50*as*Math.abs(as);
 const Fx=fx*(Ff+Af/P.m)+rx*(Fs+As/P.m),Fz=fz*(Ff+Af/P.m)+rz*(Fs+As/P.m);
 const flow=vf+3*s.thr;
 const ty=1650*P.turn*(s.rud*(T<s.stun?.3:1)+s.pull)*Math.max(-400,Math.min(400,flow*Math.abs(flow)))*wet-(1200000+600000*Math.abs(s.wy))*s.wy;
 tr+=.7*Fs-2*As-60000*s.wr+s.list*1500000;
 s.vx+=Fx/MASS*dt;s.vz+=Fz/MASS*dt;s.vy+=Fy/MASS*dt;
 s.wy+=ty/1e6*dt;s.wp+=(tp-150000*s.wp)/853000*dt;s.wr+=tr/150000*dt;
 s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
 s.yaw+=s.wy*dt;s.pitch+=s.wp*dt;s.roll+=s.wr*dt;
 collide();
}

const look=new THREE.Vector3(),want=new THREE.Vector3();
let last=performance.now(),acc=0,first=true,hudSpd='',hudInfo='',hudMsg='',camRoll=0;
function frame(now){
 const dtFrame=Math.min(.1,(now-last)/1000);acc+=dtFrame;last=now;
 while(acc>=1/120){step(1/120);acc-=1/120}
 ship.position.set(s.x,s.y,s.z);ship.rotation.set(s.pitch,s.yaw,s.roll);
 const segs=(window.OCEAN_SYS&&OCEAN_SYS.segs)||128,c=1400/segs,ox=Math.round(s.x/c)*c,oz=Math.round(s.z/c)*c;
 water.position.set(ox,0,oz);
 U.T.value=T;U.S.value=[.6,1,1.9][windI];
 const spdNow=Math.hypot(s.vx,s.vz),scNow=Math.max(.85,(ship.scale&&ship.scale.x)||1);
 const camDist=(24+Math.min(7,spdNow*.22))*scNow,camH=(9.5+Math.min(2.5,spdNow*.08))*scNow;
 want.set(s.x-Math.sin(s.yaw)*camDist,camH,s.z-Math.cos(s.yaw)*camDist);
 if(first){cam.position.copy(want);first=false}else cam.position.lerp(want,Math.min(.35,.12*((window.settings&&settings.cam)||1)));
 dome.position.copy(cam.position);s.shake*=.9;cam.position.y+=Math.sin(T*60)*s.shake*.5;
 // Speed-reactive FOV (62 idle -> 70 boost)
 const wantFov=(window.uiView==='play')?(62+Math.min(8,spdNow*.24+(keys.b&&s.thr>0?2.4:0))):62;
 if(Math.abs(cam.fov-wantFov)>.05){cam.fov+=(wantFov-cam.fov)*Math.min(1,dtFrame*5);cam.updateProjectionMatrix()}
 const showSmoke=s.dmg>35&&s.sink<6;
 if(smokePts){smokePts.visible=showSmoke;if(showSmoke){for(let i=0;i<smoke.length;i++){const t=(T*.55+i/smoke.length)%1;smokePos[i*3]=s.x-Math.sin(s.yaw)*2.5+t*winds[windI][1]*.45+Math.sin(T*2.3+i)*.45;smokePos[i*3+1]=s.y+2.6+t*8.0;smokePos[i*3+2]=s.z-Math.cos(s.yaw)*2.5+Math.cos(T*1.9+i)*.45}smokePts.geometry.attributes.position.needsUpdate=true}}
 $('dmg').value=s.dmg;
 const msg=s.dmg>=100?'Ship sunk. Press Restart.':'';if(msg!==hudMsg){$('msg').textContent=msg;hudMsg=msg}
 look.set(s.x+Math.sin(s.yaw)*9,2.2*scNow,s.z+Math.cos(s.yaw)*9);cam.lookAt(look);
 // Subtle camera bank/roll when turning at speed
 const wantRoll=(window.uiView==='play')?(-s.rud*Math.min(1,spdNow/18)*.045):0;
 camRoll+=(wantRoll-camRoll)*Math.min(1,dtFrame*6);
 if(Math.abs(camRoll)>1e-4)cam.rotateZ(camRoll);
 const spd=(Math.hypot(s.vx,s.vz)*1.944).toFixed(1)+' knots';if(spd!==hudSpd){$('spd').textContent=spd;hudSpd=spd}
 const info='Engine '+Math.round(s.thr*100)+'%, wind '+winds[windI][1]+' m/s';if(info!==hudInfo){$('info').textContent=info;hudInfo=info}
 R.render(scene,cam);
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
