// visual upgrade layered on game.js: physics and controls are untouched
R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=.85;R.outputEncoding=THREE.sRGBEncoding;
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFShadowMap;
sunDir.set(.55,.3,.78).normalize();scene.fog=new THREE.FogExp2(0x8fa3ad,.0045);
const noise=`float hs(vec2 p){return fract(sin(dot(mod(p,289.),vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return v;}`;
const sky2=noise+`vec3 sky2(vec3 d,vec3 sun){float h=max(d.y,0.),s=max(dot(d,sun),0.);
vec3 c=mix(vec3(.42,.48,.52),vec3(.07,.16,.32),pow(h,.45));c+=vec3(.5,.25,.1)*pow(s,6.)*(1.-h);
float k=fbm(d.xz/(h+.12)*1.6);c=mix(c,mix(vec3(.2,.23,.28),vec3(.95,.82,.68),pow(s,3.)*.7+k*.3),smoothstep(.42,.75,k)*smoothstep(0.,.12,h));
return c+vec3(8.,5.5,3.)*pow(s,900.);}`;
const out='\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n';
skyMat.fragmentShader=`uniform vec3 sun;varying vec3 d;${sky2}void main(){gl_FragColor=vec4(sky2(normalize(d),sun),1.);${out}}`;
skyMat.needsUpdate=true;scene.environment=new THREE.PMREMGenerator(R).fromScene(es).texture;
scene.traverse(o=>{if(o.isMesh&&o.material.color){o.material.color.convertSRGBToLinear();o.castShadow=o.receiveShadow=true}
 if(o.isHemisphereLight)o.intensity=.35});
sun.intensity=2;sun.color.set(0xffd2a0);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.radius=2;
sun.shadow.bias=-.0005;sun.shadow.normalBias=.05;Object.assign(sun.shadow.camera,{left:-18,right:18,top:18,bottom:-18,near:1,far:120});scene.add(sun.target);

// hull textures used by the later ship models
let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
function tex(base,rust){const a=document.createElement('canvas'),b=document.createElement('canvas');a.width=b.width=1024;a.height=b.height=256;
 const g=a.getContext('2d'),h=b.getContext('2d');g.fillStyle=base;g.fillRect(0,0,1024,256);h.fillStyle='#888';h.fillRect(0,0,1024,256);
 for(let i=0;i<5000;i++){g.fillStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,255'},${rnd()*.06})`;g.fillRect(rnd()*1024,rnd()*256,2+rnd()*9,2+rnd()*5)}
 for(let i=0;i<=1024;i+=64){h.fillStyle='#555';h.fillRect(i,0,2,256);g.fillStyle='#0002';g.fillRect(i,0,1,256)}
 for(let i=0;i<rust;i++){const x=rnd()*1024,y=rnd()*256,l=8+rnd()*60,q=g.createLinearGradient(0,y,0,y+l);
  q.addColorStop(0,'rgba(120,52,16,.75)');q.addColorStop(1,'rgba(150,80,30,0)');g.fillStyle=q;g.fillRect(x,y,1+rnd()*3,l);
  g.fillStyle='#4a2410';h.fillStyle='#333';for(let j=0;j<7;j++){const px=x+rnd()*8-4,py=y+rnd()*5-3;g.fillRect(px,py,2,2);h.fillRect(px,py,3,3)}}
 g.strokeStyle='#ddd8';h.strokeStyle='#333';for(let i=0;i<rust;i++){const x=rnd()*1024,y=rnd()*256,e=x+rnd()*40-20,f=y+rnd()*6;for(const c of[g,h]){c.beginPath();c.moveTo(x,y);c.lineTo(e,f);c.stroke()}}
 const map=new THREE.CanvasTexture(a),bump=new THREE.CanvasTexture(b);map.encoding=THREE.sRGBEncoding;map.anisotropy=8;
 return new THREE.MeshStandardMaterial({map,bumpMap:bump,bumpScale:.04,metalness:.35,roughness:.55,side:THREE.DoubleSide})}

// ---- searchlight with light beam ----
const spot=new THREE.SpotLight(0xdde8ff,3,90,.2,.6,1.2);spot.position.set(0,5,1.9);spot.target.position.set(0,-1,40);spot.visible=false;ship.add(spot,spot.target);
const len=40,cg=new THREE.ConeGeometry(6,len,32,1,true);cg.translate(0,-len/2,0);cg.rotateX(-Math.PI/2);
const cone=new THREE.Mesh(cg,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
 vertexShader:'varying float a;varying vec3 n,v;void main(){a=position.z/40.;vec4 m=modelViewMatrix*vec4(position,1.);v=-m.xyz;n=normalMatrix*normal;gl_Position=projectionMatrix*m;}',
 fragmentShader:'varying float a;varying vec3 n,v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),3.);gl_FragColor=vec4(.6,.7,.9,e*.16*pow(1.-clamp(a,0.,1.),2.));}'}));
cone.position.copy(spot.position);cone.lookAt(0,-1,40);cone.visible=false;ship.add(cone);

// ---- ocean: reflection, ripples, foam, wake ----
const rt=new THREE.WebGLRenderTarget(384,384),mc=new THREE.PerspectiveCamera(),tm=new THREE.Matrix4();
const trail=Array.from({length:24},()=>new THREE.Vector3(0,0,0));
Object.assign(U,{refl:{value:rt.texture},tm:{value:tm},trail:{value:trail},ship:{value:new THREE.Vector4()},sun:{value:sunDir}});
water.material.fragmentShader=`uniform float T,S;uniform vec3 sun,trail[24];uniform vec4 ship;uniform sampler2D refl;uniform mat4 tm;varying vec3 p;varying vec2 g;
${sky2}
float ht(vec2 q){vec2 w=vec2(fbm(q*.07+T*.03),fbm(q*.07-T*.02))*3.;
 return fbm((q+w)*.22+vec2(T*.25,T*.1))*.9+fbm((q-w)*.8-vec2(T*.2,T*.5))*.25+ns(q*3.+T*1.3)*.035;}
void main(){float dist=length(cameraPosition-p),e=.12+dist*.004,h=ht(p.xz);
vec2 r=g+vec2(ht(p.xz+vec2(e,0))-h,ht(p.xz+vec2(0,e))-h)/e*(1.-.75*smoothstep(30.,220.,dist));
vec3 n=normalize(vec3(-r.x,1.,-r.y)),v=normalize(cameraPosition-p),m=reflect(-v,n);m.y=abs(m.y);
float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);
vec3 body=mix(vec3(.002,.018,.028),vec3(.01,.11,.11),clamp(p.y*.5+.3+pow(max(dot(v,-sun),0.),2.),0.,1.));
vec4 q=tm*vec4(p.x,0.,p.z,1.);vec3 rc=texture2DProj(refl,q+vec4(n.xz*q.w*.07,0.,0.)).rgb;
float f=smoothstep(.62,1.,p.y/(.93*S))*.6;
for(int i=0;i<23;i++){float age=trail[i].z;if(age>0.){float w=1.5+age*1.2;f+=(1.-smoothstep(w*.4,w,length(p.xz-mix(trail[i].xy,trail[i+1].xy,clamp(dot(p.xz-trail[i].xy,trail[i+1].xy-trail[i].xy)/max(dot(trail[i+1].xy-trail[i].xy,trail[i+1].xy-trail[i].xy),.01),0.,1.)*step(.001,trail[i+1].z)))))*max(0.,1.-age/6.)*.3;}}
vec2 d=p.xz-ship.xy,fw=vec2(sin(ship.z),cos(ship.z));float al=dot(d,fw)-1.,ac=dot(d,vec2(fw.y,-fw.x));
f+=(1.-smoothstep(.0,.5,abs(length(vec2(ac/2.7,al/8.6))-1.08)))*(.15+ship.w*.05);
f=clamp(f,0.,1.)*smoothstep(.3,.7,fbm(p.xz*1.7+T*.4)+f*.3);
vec3 c=body*(1.-fr)+vec3(9.,6.,3.5)*pow(max(dot(m,sun),0.),500.);
c=mix(c,vec3(.55,.6,.62),f);
gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
gl_FragColor.rgb=mix(gl_FragColor.rgb,rc,fr*(1.-f));
gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.27,.33,.37),1.-exp(-dist*dist*.000025));
#include <encodings_fragment>
}`;water.material.needsUpdate=true;

const N=240,sp=new Float32Array(N*3).fill(-99),sv=Array.from({length:N},()=>({x:0,y:0,z:0,l:0}));
const sg=new THREE.BufferGeometry();sg.setAttribute('position',new THREE.BufferAttribute(sp,3));
const spray=new THREE.Points(sg,new THREE.PointsMaterial({color:0xcfdde0,size:.18,transparent:true,opacity:.6,depthWrite:false}));spray.frustumCulled=false;scene.add(spray);

// ---- minimap (north is +z) ----
const map2=document.createElement('canvas');map2.width=map2.height=260;
map2.style.cssText='position:fixed;top:auto;right:auto;left:10px;bottom:calc(88px + env(safe-area-inset-bottom,0px));width:min(130px,28vw);height:auto';
document.body.append(map2);const mg=map2.getContext('2d');
function drawMap(){const c=Math.cos(s.yaw),sn=Math.sin(s.yaw),at=(r,f)=>[130+r,130-f];
 mg.clearRect(0,0,260,260);mg.save();mg.beginPath();mg.arc(130,130,126,0,7);mg.fillStyle='#08222ecc';mg.fill();mg.clip();
 mg.fillStyle='#c9b98a';for(const o of hard){const x=o.x-s.x,z=o.z-s.z;mg.beginPath();mg.arc(...at((-x*c+z*sn)*1.1,(x*sn+z*c)*1.1),o.r*1.1,0,7);mg.fill()}
 mg.restore();mg.strokeStyle='#fff6';mg.lineWidth=3;mg.beginPath();mg.arc(130,130,126,0,7);mg.stroke();
 mg.fillStyle='#fff';mg.font='bold 26px sans-serif';mg.textAlign='center';mg.textBaseline='middle';
 for(const [t,r,f] of[['N',sn,c],['E',c,-sn],['S',-sn,-c],['W',-c,sn]])mg.fillText(t,...at(r*108,f*108));
 mg.fillStyle='#ff5a3c';mg.beginPath();mg.moveTo(130,112);mg.lineTo(141,144);mg.lineTo(130,137);mg.lineTo(119,144);mg.fill()}

const draw=R.render.bind(R),clip=[new THREE.Plane(new THREE.Vector3(0,1,0),.1)],dir=new THREE.Vector3();
let prev=0,si=0,rf=0,mapTick=0;
R.render=(sc,c)=>{const dt=Math.min(.05,T-prev),v=Math.hypot(s.vx,s.vz),fx=Math.sin(s.yaw),fz=Math.cos(s.yaw);prev=T;
 sun.position.copy(sunDir).multiplyScalar(60).add(ship.position);sun.target.position.copy(ship.position);
 trail.forEach(t=>{if(t.z>0)t.z+=dt});if(v>2&&Math.hypot(s.x-fx*7-trail[0].x,s.z-fz*7-trail[0].y)>3){trail.pop();trail.unshift(new THREE.Vector3(s.x-fx*7,s.z-fz*7,.01));U.trail.value=trail}
 U.ship.value.set(s.x,s.z,s.yaw,v);
 for(let i=0;i<N;i++){const q=sv[i];if(q.l>0){q.l-=dt;q.y-=9.81*dt;sp[i*3]+=q.x*dt;sp[i*3+1]+=q.y*dt;sp[i*3+2]+=q.z*dt}else sp[i*3+1]=-99}
 const wq=(window.settings&&settings.water)||1;
 for(let k=0;k<Math.min(6*wq,v*.35*wq)&&dt>0;k++){const i=si=(si+1)%N,a=Math.random()<.5?1:-1,o=4+Math.random()*3;
  sp.set([s.x+fx*o+fz*a*2,wave(s.x+fx*o,s.z+fz*o)+.2,s.z+fz*o-fx*a*2],i*3);
  Object.assign(sv[i],{x:s.vx*.5+fz*a*(1+Math.random()*3),y:1+Math.random()*v*.18,z:s.vz*.5-fx*a*(1+Math.random()*3),l:1})}
 sg.attributes.position.needsUpdate=true;
 // planar reflection: camera mirrored in the sea surface; refresh every other frame
 const every=(window.settings&&settings.refl>=1.4)?1:(window.settings&&settings.refl<=.4)?4:2;
 if(window.settings&&settings.refl===0){water.visible=true}
 else if((rf++%every)===0){
  mc.copy(c);mc.position.y=-c.position.y;c.getWorldDirection(dir);dir.y=-dir.y;mc.up.set(0,1,0);mc.lookAt(dir.add(mc.position));mc.updateMatrixWorld();
  tm.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
  water.visible=spray.visible=cone.visible=false;R.clippingPlanes=clip;R.setRenderTarget(rt);draw(sc,mc);
  R.setRenderTarget(null);R.clippingPlanes=[];water.visible=spray.visible=true}
 else water.visible=true;
 cone.visible=spot.visible;draw(sc,c);if((mapTick++&1)===0)drawMap()};
const lb=document.createElement('button');lb.textContent='Searchlight';$('reset').addEventListener('click',()=>trail.forEach(t=>t.set(0,0,0)));$('menu').append(lb);
function lamp(){spot.visible=!spot.visible;lb.blur()}
lb.onclick=lamp;addEventListener('keydown',e=>{if(e.code==='KeyL'&&!e.repeat)lamp()});
