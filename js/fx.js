// Visual pipeline coordinator: shadows, volumetric searchlight, spray, planar reflections, minimap, and post-processing
R.toneMapping = THREE.ACESFilmicToneMapping;
R.toneMappingExposure = 1.05;
R.outputEncoding = THREE.sRGBEncoding;
R.shadowMap.enabled = true;
R.shadowMap.type = THREE.PCFSoftShadowMap;

scene.traverse(o => {
 if (o.isMesh && o.material && o.material.color) {
  o.material.color.convertSRGBToLinear();
  o.castShadow = o.receiveShadow = true;
 }
});

sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.04;
Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 140 });
scene.add(sun.target);

// Procedural PBR hull texture helper (used by hull materials)
let seed = 7;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
function tex(base, rust) {
 const a = document.createElement('canvas'), b = document.createElement('canvas'), rC = document.createElement('canvas');
 a.width = b.width = rC.width = 1024;
 a.height = b.height = rC.height = 256;
 const g = a.getContext('2d'), h = b.getContext('2d'), rg = rC.getContext('2d');
 g.fillStyle = base; g.fillRect(0, 0, 1024, 256);
 h.fillStyle = '#808080'; h.fillRect(0, 0, 1024, 256);
 rg.fillStyle = '#686868'; rg.fillRect(0, 0, 1024, 256);
 for (let i = 0; i < 6000; i++) {
  const dark = rnd() < 0.5;
  g.fillStyle = `rgba(${dark ? '0,0,0' : '255,255,255'},${rnd() * 0.035})`;
  const x = rnd() * 1024, y = rnd() * 256, w = 2 + rnd() * 10, ht = 2 + rnd() * 4;
  g.fillRect(x, y, w, ht);
  rg.fillStyle = `rgba(${dark ? '140,140,140' : '85,85,85'},${rnd() * 0.14})`;
  rg.fillRect(x, y, w, ht);
 }
 for (let i = 0; i <= 1024; i += 64) {
  h.fillStyle = '#5a5a5a'; h.fillRect(i, 0, 2, 256);
  g.fillStyle = '#00000018'; g.fillRect(i, 0, 1, 256);
 }
 for (let y = 64; y < 256; y += 64) {
  h.fillStyle = '#686868'; h.fillRect(0, y, 1024, 1);
 }
 for (let i = 0; i < rust; i++) {
  const x = rnd() * 1024, y = rnd() * 256, l = 8 + rnd() * 55;
  const q = g.createLinearGradient(0, y, 0, y + l);
  q.addColorStop(0, 'rgba(115,48,16,0.55)');
  q.addColorStop(1, 'rgba(140,75,28,0)');
  g.fillStyle = q; g.fillRect(x, y, 1 + rnd() * 2.5, l);
  rg.fillStyle = 'rgba(220,220,220,0.45)'; rg.fillRect(x, y, 2, l * 0.7);
  h.fillStyle = '#404040'; h.fillRect(x, y, 2, 3);
 }
 const map = new THREE.CanvasTexture(a);
 const bump = new THREE.CanvasTexture(b);
 const roughMap = new THREE.CanvasTexture(rC);
 map.encoding = THREE.sRGBEncoding;
 map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = roughMap.wrapS = roughMap.wrapT = THREE.RepeatWrapping;
 map.anisotropy = bump.anisotropy = roughMap.anisotropy = 8;
 return new THREE.MeshPhysicalMaterial({
  map, bumpMap: bump, bumpScale: 0.025, roughnessMap: roughMap,
  metalness: 0.15, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.22,
  envMapIntensity: 1.25, side: THREE.DoubleSide
 });
}

// ---- Volumetric-style searchlight beam ----
const spot = new THREE.SpotLight(0xe4eeff, 4.5, 110, 0.22, 0.65, 1.1);
spot.position.set(0, 5, 1.9);
spot.target.position.set(0, -1, 45);
spot.visible = false;
ship.add(spot, spot.target);

const beamLen = 48;
const cg = new THREE.ConeGeometry(7.2, beamLen, 36, 1, true);
cg.translate(0, -beamLen / 2, 0);
cg.rotateX(-Math.PI / 2);
const cone = new THREE.Mesh(cg, new THREE.ShaderMaterial({
 transparent: true,
 depthWrite: false,
 side: THREE.DoubleSide,
 blending: THREE.AdditiveBlending,
 uniforms: { uTime: SKY.uniforms.uTime },
 vertexShader: `
  varying float vDist;
  varying vec3 vNorm, vView, vLocal;
  void main(){
   vDist = clamp(position.z / 48.0, 0.0, 1.0);
   vLocal = position;
   vec4 mv = modelViewMatrix * vec4(position, 1.0);
   vView = -mv.xyz;
   vNorm = normalize(normalMatrix * normal);
   gl_Position = projectionMatrix * mv;
  }
 `,
 fragmentShader: `
  uniform float uTime;
  varying float vDist;
  varying vec3 vNorm, vView, vLocal;
  void main(){
   float fres = pow(abs(dot(normalize(vNorm), normalize(vView))), 2.6);
   float axial = pow(1.0 - vDist, 1.8) * smoothstep(0.0, 0.06, vDist);
   float mist = 0.85 + 0.15 * sin(vLocal.z * 0.45 - uTime * 2.2 + vLocal.x * 0.8);
   float alpha = fres * axial * mist * 0.18;
   gl_FragColor = vec4(vec3(0.75, 0.86, 1.0) * alpha, alpha);
  }
 `
}));
cone.position.copy(spot.position);
cone.lookAt(0, -1, 45);
cone.visible = false;
ship.add(cone);

const rt = OCEAN_SYS.reflRT;
const trail = OCEAN_SYS.trail;
const oceanU = OCEAN_SYS.uniforms;

// ---- Bow & side spray particle system ----
const N = 320, sp = new Float32Array(N * 3).fill(-99), sv = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, l: 0 }));
const sg = new THREE.BufferGeometry();
sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
const spray = new THREE.Points(sg, new THREE.PointsMaterial({
 color: 0xe6f3f7, size: 0.24, transparent: true, opacity: 0.62, depthWrite: false
}));
spray.frustumCulled = false;
scene.add(spray);

// ---- Minimap (north is +z) ----
const map2 = document.createElement('canvas');
map2.width = map2.height = 260;
map2.style.cssText = 'position:fixed;top:auto;right:auto;left:10px;bottom:calc(88px + env(safe-area-inset-bottom,0px));width:min(130px,28vw);height:auto';
document.body.append(map2);
const mg = map2.getContext('2d');
function drawMap() {
 const c = Math.cos(s.yaw), sn = Math.sin(s.yaw), at = (r, f) => [130 + r, 130 - f];
 mg.clearRect(0, 0, 260, 260);
 mg.save(); mg.beginPath(); mg.arc(130, 130, 126, 0, 7); mg.fillStyle = '#08222ecc'; mg.fill(); mg.clip();
 mg.fillStyle = '#c9b98a';
 for (const o of hard) {
  const x = o.x - s.x, z = o.z - s.z;
  mg.beginPath(); mg.arc(...at((-x * c + z * sn) * 1.1, (x * sn + z * c) * 1.1), o.r * 1.1, 0, 7); mg.fill();
 }
 mg.restore();
 mg.strokeStyle = '#fff6'; mg.lineWidth = 3; mg.beginPath(); mg.arc(130, 130, 126, 0, 7); mg.stroke();
 mg.fillStyle = '#fff'; mg.font = 'bold 26px sans-serif'; mg.textAlign = 'center'; mg.textBaseline = 'middle';
 for (const [t, r, f] of [['N', sn, c], ['E', c, -sn], ['S', -sn, -c], ['W', -c, sn]]) mg.fillText(t, ...at(r * 108, f * 108));
 mg.fillStyle = '#ff5a3c';
 mg.beginPath(); mg.moveTo(130, 112); mg.lineTo(141, 144); mg.lineTo(130, 137); mg.lineTo(119, 144); mg.fill();
}

const draw = R.render.bind(R);
const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.08)];
const dir = new THREE.Vector3();
let prev = 0, si = 0, rf = 0, mapTick = 0;

R.render = (sc, c) => {
 const dt = Math.min(0.05, T - prev), v = Math.hypot(s.vx, s.vz), fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
 prev = T;

 SKY.update(T);

 const snap = 48 / (sun.shadow.mapSize.x || 1024);
 const sx = Math.round(ship.position.x / snap) * snap;
 const sz = Math.round(ship.position.z / snap) * snap;
 sun.position.copy(sunDir).multiplyScalar(70).add(new THREE.Vector3(sx, 0, sz));
 sun.target.position.set(sx, 0, sz);
 sun.target.updateMatrixWorld();

 trail.forEach(t => { if (t.z > 0) t.z += dt; });
 const hData = window.HULL && HULL[cfg && cfg.ship];
 const scShip = (ship.scale && ship.scale.x) || 1;
 const halfB = hData ? hData.halfB * scShip : 2.5;
 const halfL = hData ? hData.halfL * scShip : 8.5;
 if (v > 1.8 && Math.hypot(s.x - fx * halfL * 0.85 - trail[0].x, s.z - fz * halfL * 0.85 - trail[0].y) > 3.8) {
  trail.pop();
  trail.unshift(new THREE.Vector3(s.x - fx * halfL * 0.85, s.z - fz * halfL * 0.85, 0.01));
 }
 let minX = 1e6, minZ = 1e6, maxX = -1e6, maxZ = -1e6;
 for (let i = 0; i < trail.length; i++) {
  const pt = trail[i];
  if (pt.z > 0 && pt.z < 6) {
   if (pt.x < minX) minX = pt.x;
   if (pt.x > maxX) maxX = pt.x;
   if (pt.y < minZ) minZ = pt.y;
   if (pt.y > maxZ) maxZ = pt.y;
  }
 }
 if (minX <= maxX) oceanU.uTrailBox.value.set(minX - 10, minZ - 10, maxX + 10, maxZ + 10);
 else oceanU.uTrailBox.value.set(1e6, 1e6, -1e6, -1e6);

 const wq = (window.settings && settings.water) || 1;
 oceanU.T.value = T;
 oceanU.S.value = [0.55, 1.0, 1.85][windI];
 oceanU.uWaterQ.value = wq;
 oceanU.uShip.value.set(s.x, s.z, s.yaw, v);
 oceanU.uShipDim.value.set(halfB, halfL, s.rud || 0);

 for (let i = 0; i < N; i++) {
  const q = sv[i];
  if (q.l > 0) {
   q.l -= dt;
   q.y -= 9.81 * dt;
   sp[i * 3] += q.x * dt;
   sp[i * 3 + 1] += q.y * dt;
   sp[i * 3 + 2] += q.z * dt;
  } else sp[i * 3 + 1] = -99;
 }
 const gfxEarly = (window.settings && settings.gfx) || 'high';
 const spawnCount = gfxEarly === 'low' ? 0 : Math.min(8 * wq, v * 0.42 * wq);
 for (let k = 0; k < spawnCount && dt > 0; k++) {
  const i = si = (si + 1) % N;
  const side = Math.random() < 0.5 ? 1 : -1;
  const along = halfL * (0.35 + Math.random() * 0.45);
  const px = s.x + fx * along + fz * side * halfB * 0.88;
  const pz = s.z + fz * along - fx * side * halfB * 0.88;
  sp.set([px, wave(px, pz) + 0.15, pz], i * 3);
  Object.assign(sv[i], {
   x: s.vx * 0.45 + fz * side * (1.2 + Math.random() * 3.2),
   y: 0.9 + Math.random() * v * 0.16,
   z: s.vz * 0.45 - fx * side * (1.2 + Math.random() * 3.2),
   l: 0.85 + Math.random() * 0.35
  });
 }
 sg.attributes.position.needsUpdate = true;

 const gfx = gfxEarly;
 const reflVal = window.settings ? settings.refl : 1;
 const useRefl = reflVal > 0 && gfx !== 'low';
 oceanU.uHasRefl.value = useRefl ? 1.0 : 0.0;

 const every = gfx === 'medium' ? 3 : (reflVal <= 0.4 ? 4 : 2);
 if (useRefl && (rf++ % every) === 0) {
  const mc = OCEAN_SYS.reflCam;
  mc.copy(c);
  mc.position.y = -c.position.y;
  c.getWorldDirection(dir);
  dir.y = -dir.y;
  mc.up.set(0, 1, 0);
  mc.lookAt(dir.add(mc.position));
  mc.updateMatrixWorld();
  OCEAN_SYS.reflMat.set(
   0.5, 0, 0, 0.5,
   0, 0.5, 0, 0.5,
   0, 0, 0.5, 0.5,
   0, 0, 0, 1
  ).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);

  const prevTM = R.toneMapping, prevEnc = R.outputEncoding;
  SKY.domeMat.uniforms.uToneMap.value = 0.0;
  R.toneMapping = THREE.NoToneMapping;
  R.outputEncoding = THREE.LinearEncoding;

  water.visible = spray.visible = cone.visible = false;
  R.clippingPlanes = clip;
  R.setRenderTarget(rt);
  R.clear();
  draw(sc, mc);
  R.setRenderTarget(null);
  R.clippingPlanes = [];
  water.visible = spray.visible = true;

  R.toneMapping = prevTM;
  R.outputEncoding = prevEnc;
 }

 cone.visible = spot.visible;
 POST.render(draw, sc, c);
 if (window.AUDIO) AUDIO.updateEngine(s.thr, v, keys.b && s.thr > 0, paused);
 if ((mapTick++ & 1) === 0) drawMap();
};

const lb = document.createElement('button');
lb.textContent = 'Searchlight';
$('reset').addEventListener('click', () => OCEAN_SYS.resetTrail());
$('menu').append(lb);
function lamp() { spot.visible = !spot.visible; lb.blur(); }
lb.onclick = lamp;
addEventListener('keydown', e => { if (e.code === 'KeyL' && !e.repeat) lamp(); });
