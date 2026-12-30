// Seven separately modelled PBR vessels, ship-specific handling, spinning barriers, and accurate hull measurements
(()=>{
const keep = [spot, spot.target, cone, flag, pole, bumper, fog];
ship.children.slice().forEach(o => { if (!keep.includes(o)) ship.remove(o); });

const spinners = [], flashers = [], hullMats = [], stripes = [];
const { builders, MATS, B, C } = SHIPS_PBR.buildShips(hullMats, stripes, spinners, flashers);
const red = MATS.red, dark = MATS.dark;

// name: [beam factor, mount height, mount z, roll damping, braking m/s^2]
const D = {
 'Patrol boat':     [1.0, 4.2, -0.5, 1.0, 4.0],
 'Speedboat':       [0.9, 2.0, -1.0, 0.5, 5.0],
 'Cargo ship':      [1.1, 6.2, -5.2, 3.0, 1.5],
 'Yacht':           [1.0, 3.8, -1.0, 1.8, 3.0],
 'Rescue boat':     [1.0, 3.3,  0.2, 2.0, 5.5],
 'Military vessel': [1.0, 4.0,  0.0, 2.2, 2.5],
 'Racing boat':     [0.95, 1.7, 0.0, 1.2, 6.0]
};

const tyre = new THREE.TorusGeometry(0.62, 0.34, 8, 14);
bumper.children.forEach(o => { o.geometry = tyre; o.material = MATS.rubber; });

const models = {};
for (const n in builders) {
 const g = new THREE.Group();
 builders[n](g);
 ship.add(g);
 models[n] = g;
}

Object.assign(paints, { Factory: null, Orange: 0xd9661a, Gold: 0xb8943e });
cfg.paint = 'Factory';

const baseApply = apply;
apply = function() {
 const saved = cfg.paint;
 if (!paints[saved]) cfg.paint = 'White';
 baseApply();
 cfg.paint = saved;

 const [wid, y, z, damp, brake] = D[cfg.ship];
 Object.assign(P, { wid, damp, brake });
 for (const n in models) models[n].visible = (n === cfg.ship);

 // Paint ONLY hull materials (never cargo containers, glass, teak, or equipment)
 const tint = (saved === 'Factory' || (saved === 'Custom' && paints.Custom == null)) ? null : paints[saved];
 const gloss = cfg.on.has('Gloss finish');
 const matte = cfg.on.has('Matte finish');
 const metal = cfg.on.has('Metallic finish');

 for (const m of hullMats) {
  m.color.copy(lin(tint != null ? tint : m.userData.base));
  if (matte) {
   m.roughness = 0.92; m.metalness = 0.05; m.clearcoat = 0.0; m.clearcoatRoughness = 0.6;
  } else if (metal) {
   m.roughness = 0.24; m.metalness = 0.86; m.clearcoat = 0.75; m.clearcoatRoughness = 0.14;
  } else if (gloss) {
   m.roughness = 0.14; m.metalness = 0.22; m.clearcoat = 1.0; m.clearcoatRoughness = 0.06;
  } else {
   m.roughness = 0.42; m.metalness = 0.15; m.clearcoat = 0.45; m.clearcoatRoughness = 0.22;
  }
  m.needsUpdate = true;
 }

 stripes.forEach(o => { o.visible = cfg.on.has('Stripes'); });
 spot.position.set(0, y, z + 0.6);
 cone.position.copy(spot.position);
 cone.lookAt(ship.localToWorld(new THREE.Vector3(0, -1, 45)));
 cone.rotation.set(Math.atan((y + 1) / 45), 0, 0);

 const h = HULL[cfg.ship];
 if (h) {
  const b = h.halfB, L = h.halfL, cz = h.cz, deck = h.minY + h.height * 0.55;
  flag.position.set(0.28, h.maxY + 0.55, cz - L * 0.62);
  pole.position.set(0, h.maxY - h.height * 0.22, cz - L * 0.62);
  pole.scale.set(0.05, Math.max(1.1, h.height * 0.55), 0.05);
  flag.scale.set(1.05, 0.5, 0.05);
  fog.position.set(0, h.minY + h.height * 0.4, cz + L * 0.72);
  fog.children.forEach((o, i) => o.position.set((i ? 1 : -1) * b * 0.34, 0, 0));

  const stations = [-0.7, -0.35, 0, 0.35, 0.7];
  let bi = 0;
  for (const side of [-1, 1]) {
   for (const st of stations) {
    const o = bumper.children[bi++];
    if (!o) continue;
    o.visible = true;
    o.position.set(side * (b + 0.14), h.minY + h.height * 0.22, cz + st * L);
    o.rotation.y = Math.PI / 2;
   }
  }
  bumper.children.forEach((o, i) => { if (i >= bi) o.visible = false; });
  if (window.fitGear) fitGear(h);
 } else {
  flag.position.set(0.8, y + 1.9, z - 1.6);
  pole.position.set(0, y - 0.4, z - 1.6);
  fog.position.y = y > 3 ? 0.2 : -0.5;
 }
};

const baseStep = step;
step = function(dt) {
 baseStep(dt);
 if (paused) return;
 s.wr *= Math.max(0, 1 - P.damp * dt);
 s.wp *= Math.max(0, 1 - P.damp * 0.4 * dt);
 const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), vf = s.vx * fx + s.vz * fz;
 if (keys.d && vf > 0) {
  const d = Math.min(vf, P.brake * (cfg.on.has('Brakes') ? 1.4 : 1) * dt);
  s.vx -= fx * d;
  s.vz -= fz * d;
 }
 for (const o of objs) {
  if (o.t === 'spin') {
   const a = T * o.rate + o.ph;
   o.x = o.hx + Math.cos(a) * o.d;
   o.z = o.hz + Math.sin(a) * o.d;
   if (!o.d) o.mesh.rotation.y = -a;
  }
 }
};
K.spin = [1.1, 1e8, 0.9];

const baseRow = row;
row = function(z) {
 baseRow(z);
 if (level < 3 || rand() > 0.3) return;
 const half = [14, 11.5, 9.5, 8, 7][level - 1];
 const hx = lane(z + 22) + (rand() < 0.5 ? -1 : 1) * (half + 5);
 const rate = (rand() < 0.5 ? -1 : 1) * (0.4 + level * 0.08);
 const ph = rand() * 6;
 for (const d of [0, 2.3, 4.6, 6.9]) {
  const o = spawn('spin', hx, z + 22, { hx, hz: z + 22, d, rate, ph });
  if (!d) {
   B(o.mesh, red, 7.4, 0.5, 0.5, 3.7, 1.2, 0);
   C(o.mesh, dark, 1, 1.2, 2.6, 0, 1, 0);
  }
 }
};

const baseYard = yard;
yard = function() {
 baseYard();
 const y = $('yard'), narrow = innerWidth < 700;
 y.style.cssText = narrow
  ? 'left:8px;right:8px;bottom:8px;max-height:45vh;overflow:auto'
  : 'right:10px;top:10px;bottom:10px;width:330px;overflow:auto';
 const bar = (n, v) => `<div>${n} <meter max="1" value="${v}" style="float:right;width:55%"></meter></div>`;
 y.insertAdjacentHTML('afterbegin',
  `<div style="font-size:30px">${cfg.ship}</div>` +
  bar('Top speed', Math.sqrt(P.pow / P.drag) / 1.7) +
  bar('Acceleration', P.pow / 2.4) +
  bar('Turning', P.turn / 2) +
  bar('Braking', P.brake / 8.4) +
  bar('Toughness', P.armor / 3) +
  '<small>Drag the sea to rotate, scroll to zoom</small>'
 );
 const go = y.querySelector('[data-a=go]');
 go.insertAdjacentHTML('beforebegin',
  ['Stripes', 'Gloss finish', 'Brakes'].map(n => `<button data-a="on" data-v="${n}" class="${cfg.on.has(n) ? 'on' : ''}">${n}</button> `).join('') + '<br>'
 );
};

const baseDraw = R.render;
let was = null;
R.render = (sc, c) => {
 spinners.forEach(o => { o.rotation.y = T * 2.8; });
 flashers.forEach((m, i) => { m.emissiveIntensity = (Math.sin(T * 9 + i * Math.PI) > 0) ? 2.4 : 0.1; });
 if (paused !== was) {
  was = paused;
  for (const e of [$('hud'), $('menu'), ...document.querySelectorAll('.pad'), document.querySelector('body>canvas:last-of-type')]) {
   if (e && e !== R.domElement) e.style.visibility = paused ? 'hidden' : '';
  }
 }
 if (paused && window.uiView === 'yard' && innerWidth >= 700) c.setViewOffset(innerWidth, innerHeight, 170, 0, innerWidth, innerHeight);
 else if (paused && window.uiView === 'yard') c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.22, innerWidth, innerHeight);
 else if (c.view) c.clearViewOffset();
 baseDraw(sc, c);
};

window.SHIP_MODELS = models;

// Keep GLB obstacle loading for buoys and cargo containers
function fitObstacle(root, len) {
 root.updateMatrixWorld(true);
 const b = new THREE.Box3().setFromObject(root), size = b.getSize(new THREE.Vector3());
 root.scale.multiplyScalar(len / Math.max(size.x, size.z, 0.01));
 root.updateMatrixWorld(true);
 b.setFromObject(root);
 const c = b.getCenter(new THREE.Vector3());
 root.position.x -= c.x; root.position.z -= c.z; root.position.y -= b.min.y;
 root.traverse(o => {
  if (o.isMesh) {
   o.castShadow = o.receiveShadow = true;
   if (o.material) {
    o.material = o.material.clone();
    o.material.roughness = 0.52;
    o.material.metalness = 0.25;
   }
  }
 });
 return root;
}
function loadGlb(file) {
 return new Promise((ok, no) => new THREE.GLTFLoader().load('assets/models/' + file + '.glb', g => ok(g.scene), undefined, no));
}

window.KIT_MESH = {};
window.SHIP_GLB = typeof THREE.GLTFLoader === 'undefined'
 ? Promise.reject(new Error('GLTFLoader missing'))
 : Promise.all([
  loadGlb('buoy').then(root => { window.KIT_MESH.buoy = fitObstacle(root, 2.2); }),
  loadGlb('cargo-container-a').then(root => { window.KIT_MESH.box = fitObstacle(root, 4.2); })
 ]).then(() => { measureHulls(); apply(); });

window.HULL = {};
function localBox(g) {
 const b = new THREE.Box3(), v = new THREE.Vector3();
 g.updateMatrixWorld(true);
 g.traverse(o => {
  if (!o.isMesh || !o.geometry) return;
  const p = o.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
   v.fromBufferAttribute(p, i);
   o.localToWorld(v);
   ship.worldToLocal(v);
   b.expandByPoint(v);
  }
 });
 return b;
}

function measureHulls() {
 const pos = ship.position.clone(), rot = ship.rotation.clone(), scl = ship.scale.clone();
 ship.position.set(0, 0, 0); ship.rotation.set(0, 0, 0); ship.scale.set(1, 1, 1); ship.updateMatrixWorld(true);
 for (const n in models) {
  const b = localBox(models[n]), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
  const halfL = Math.max(0.8, sz.z / 2);
  const halfB = Math.max(0.5, sz.x / 2);
  // Per-ship draft tuning so small/fast vessels sit cleanly at the waterline
  const isSmall = (n === 'Speedboat' || n === 'Racing boat' || n === 'Rescue boat');
  const draft = isSmall ? Math.min(0.95, Math.max(0.35, -b.min.y + 0.35)) : Math.min(1.65, Math.max(0.55, -b.min.y + 0.45));
  const probes = [];
  for (const x of [-0.72, 0.72]) for (const z of [-0.78, -0.28, 0.28, 0.78]) probes.push([x * halfB, c.z + z * halfL]);
  // Racing catamaran uses wider outer-sponson collision samples
  const sampleBeam = (n === 'Racing boat') ? halfB * 0.96 : halfB * 0.88;
  const samples = [];
  for (const z of [-0.82, -0.45, 0, 0.45, 0.82]) samples.push([c.z + z * halfL, sampleBeam]);
  const area = isSmall ? Math.max(3.6, sz.x * sz.z / 6.2) : Math.max(2.6, sz.x * sz.z / 7.8);
  HULL[n] = { halfL, halfB, height: sz.y, draft, area, probes, samples, cx: c.x, cz: c.z, minY: b.min.y, maxY: b.max.y, beam: sz.x, length: sz.z };
 }
 ship.position.copy(pos); ship.rotation.copy(rot); ship.scale.copy(scl); ship.updateMatrixWorld(true);
}
measureHulls();

window.fitGear = null;
const dbg = new THREE.Group(); ship.add(dbg); dbg.visible = false;
const boxHelp = new THREE.Box3Helper(new THREE.Box3(), 0x39d0ff); dbg.add(boxHelp);
const probeMarks = [], sampleMarks = [];
function syncDebug() {
 const on = window.hullDebug || /[?&]debug=1/.test(location.search);
 dbg.visible = !!on;
 if (!on || !HULL[cfg.ship]) return;
 const h = HULL[cfg.ship];
 boxHelp.box.min.set(h.cx - h.halfB, h.minY, h.cz - h.halfL);
 boxHelp.box.max.set(h.cx + h.halfB, h.maxY, h.cz + h.halfL);
 while (probeMarks.length < h.probes.length) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5533 }));
  dbg.add(m); probeMarks.push(m);
 }
 probeMarks.forEach((m, i) => {
  m.visible = i < h.probes.length;
  if (m.visible) m.position.set(h.probes[i][0], h.minY + h.draft, h.probes[i][1]);
 });
 while (sampleMarks.length < h.samples.length) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x44ff88, wireframe: true, transparent: true, opacity: 0.55 }));
  dbg.add(m); sampleMarks.push(m);
 }
 sampleMarks.forEach((m, i) => {
  m.visible = i < h.samples.length;
  if (m.visible) { m.position.set(0, h.minY + h.height * 0.28, h.samples[i][0]); m.scale.setScalar(h.samples[i][1]); }
 });
}
addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat) window.hullDebug = !window.hullDebug; });
const prevDbg = R.render;
R.render = (sc, c) => { syncDebug(); prevDbg(sc, c); };

apply();
yard();
})();
