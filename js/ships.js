// High-detail procedural PBR ship builders & maritime material system for 7 distinct vessels
(()=>{
const lin = c => new THREE.Color(c).convertSRGBToLinear();

// ---- Procedural PBR Material Textures ----
function makeDeckTex(isTeak) {
 const c = document.createElement('canvas'), b = document.createElement('canvas'), r = document.createElement('canvas');
 c.width = b.width = r.width = 512; c.height = b.height = r.height = 512;
 const cg = c.getContext('2d'), bg = b.getContext('2d'), rg = r.getContext('2d');
 if (isTeak) {
  cg.fillStyle = '#8b6239'; cg.fillRect(0, 0, 512, 512);
  bg.fillStyle = '#888888'; bg.fillRect(0, 0, 512, 512);
  rg.fillStyle = '#a0a0a0'; rg.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 24) {
   const shade = ((x * 37) % 19) - 9;
   cg.fillStyle = `rgb(${139 + shade},${98 + shade},${57 + shade})`;
   cg.fillRect(x + 2, 0, 21, 512);
   cg.fillStyle = '#1e1610'; cg.fillRect(x, 0, 2, 512);
   bg.fillStyle = '#404040'; bg.fillRect(x, 0, 2, 512);
   rg.fillStyle = '#d0d0d0'; rg.fillRect(x, 0, 2, 512);
  }
 } else {
  cg.fillStyle = '#4d565e'; cg.fillRect(0, 0, 512, 512);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, 512, 512);
  rg.fillStyle = '#c8c8c8'; rg.fillRect(0, 0, 512, 512);
  // Non-slip diamond/grid deck pattern
  for (let y = 0; y < 512; y += 8) {
   for (let x = 0; x < 512; x += 8) {
    if (((x + y) & 8) === 0) {
     cg.fillStyle = 'rgba(255,255,255,0.03)'; cg.fillRect(x, y, 4, 4);
     bg.fillStyle = '#9c9c9c'; bg.fillRect(x, y, 4, 4);
    }
   }
  }
 }
 const map = new THREE.CanvasTexture(c), bumpMap = new THREE.CanvasTexture(b), roughnessMap = new THREE.CanvasTexture(r);
 map.encoding = THREE.sRGBEncoding;
 [map, bumpMap, roughnessMap].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 6); t.anisotropy = 4; });
 return new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: isTeak ? 0.02 : 0.015, roughnessMap, roughness: isTeak ? 0.65 : 0.82, metalness: 0.04 });
}

const MATS = {
 white: new THREE.MeshPhysicalMaterial({ color: lin(0xf1efe9), roughness: 0.28, metalness: 0.06, clearcoat: 0.55, clearcoatRoughness: 0.18, envMapIntensity: 1.2 }),
 offWhite: new THREE.MeshStandardMaterial({ color: lin(0xdad8d0), roughness: 0.45, metalness: 0.08 }),
 dark: new THREE.MeshStandardMaterial({ color: lin(0x202428), roughness: 0.45, metalness: 0.65, envMapIntensity: 1.1 }),
 rubber: new THREE.MeshStandardMaterial({ color: lin(0x181a1c), roughness: 0.88, metalness: 0.04 }),
 steel: new THREE.MeshStandardMaterial({ color: lin(0xb8c0c6), roughness: 0.22, metalness: 0.92, envMapIntensity: 1.45 }),
 brass: new THREE.MeshStandardMaterial({ color: lin(0xc99f44), roughness: 0.25, metalness: 0.92, envMapIntensity: 1.4 }),
 carbon: new THREE.MeshStandardMaterial({ color: lin(0x1d2024), roughness: 0.32, metalness: 0.45, envMapIntensity: 1.2 }),
 glass: new THREE.MeshPhysicalMaterial({
  color: lin(0x0b2230), roughness: 0.05, metalness: 0.12,
  transparent: true, opacity: 0.56, clearcoat: 1.0, clearcoatRoughness: 0.04,
  envMapIntensity: 1.9, side: THREE.DoubleSide
 }),
 teak: makeDeckTex(true),
 nonSlip: makeDeckTex(false),
 orange: new THREE.MeshPhysicalMaterial({ color: lin(0xe85818), roughness: 0.34, metalness: 0.08, clearcoat: 0.4 }),
 red: new THREE.MeshPhysicalMaterial({ color: lin(0xc2281c), roughness: 0.38, metalness: 0.1, clearcoat: 0.35 }),
 bootRed: new THREE.MeshStandardMaterial({ color: lin(0x7d1e18), roughness: 0.62, metalness: 0.08 }),
 navalGrey: new THREE.MeshStandardMaterial({ color: lin(0x636c73), roughness: 0.52, metalness: 0.32 }),
 navalDark: new THREE.MeshStandardMaterial({ color: lin(0x464d52), roughness: 0.58, metalness: 0.35 }),
 containers: [0xb03a24, 0x1e5c86, 0x2a7548, 0xc98e1e, 0x6b7278].map(c =>
  new THREE.MeshStandardMaterial({ color: lin(c), roughness: 0.58, metalness: 0.35 })
 )
};

function put(g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
 const o = new THREE.Mesh(geo, m);
 o.position.set(x, y, z);
 o.rotation.set(rx, ry, rz);
 o.castShadow = o.receiveShadow = true;
 g.add(o);
 return o;
}
const B = (g, m, w, h, l, x, y, z, rx, ry, rz) => put(g, new THREE.BoxGeometry(w, h, l), m, x, y, z, rx, ry, rz);
const C = (g, m, a, b, h, x, y, z, rx, ry, rz, seg = 16) => put(g, new THREE.CylinderGeometry(a, b, h, seg), m, x, y, z, rx, ry, rz);

// Smooth curved lofted hull/superstructure builder
// stations: [z, halfBeam, deckY, keelY]
function loft(g, m, st, chine = [0.82, 0.38], xOff = 0, smooth = true) {
 const P3 = [], uv = [], ix = [];
 for (let i = 0; i < st.length; i++) {
  const [z, w, d, k] = st[i];
  const cy = k + (d - k) * chine[1];
  const midY = k + (d - k) * 0.14;
  // 7-point cross-section for rounded bilge & flared topsides
  const pts = [
   [-w, d], [-w * chine[0], cy], [-w * 0.42, midY], [0, k],
   [w * 0.42, midY], [w * chine[0], cy], [w, d]
  ];
  pts.forEach(([px, py], j) => {
   P3.push(px + xOff, py, z);
   uv.push((z + 10) / 20, j / 6);
  });
 }
 for (let i = 0; i < st.length - 1; i++) {
  for (let j = 0; j < 6; j++) {
   const a = i * 7 + j, b = a + 7;
   ix.push(a, b, a + 1, b, b + 1, a + 1);
  }
 }
 // Transom & bow cap (7-point fan from vertex 0: triangles 0-1-2, 0-2-3, 0-3-4, 0-4-5, 0-5-6)
 for (const e of [0, st.length - 1]) {
  const a = e * 7;
  for (let j = 1; j < 6; j++) {
   if (e === 0) ix.push(a, a + j + 1, a + j);
   else ix.push(a, a + j, a + j + 1);
  }
 }
 // Deck cap
 for (let i = 0; i < st.length - 1; i++) {
  const a = i * 7, b = a + 7;
  ix.push(a, a + 6, b, b, a + 6, b + 6);
 }
 let geo = new THREE.BufferGeometry();
 geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3));
 geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
 geo.setIndex(ix);
 if (!smooth) geo = geo.toNonIndexed();
 geo.computeVertexNormals();
 return put(g, geo, m);
}

function rail(g, st, h = 0.55) {
 for (const side of [-1, 1]) {
  const pts = st.map(([z, w, d]) => new THREE.Vector3(side * w * 0.94, d + h, z));
  put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.032, 6), MATS.steel);
  for (const q of pts) C(g, MATS.steel, 0.03, 0.03, h, q.x, q.y - h / 2, q.z, 0, 0, 0, 8);
 }
}

function addRadar(g, x, y, z, spinners) {
 C(g, MATS.steel, 0.06, 0.09, 0.9, x, y - 0.45, z, 0, 0, 0, 10);
 const bar = B(g, MATS.white, 1.5, 0.12, 0.24, x, y, z);
 spinners.push(bar);
 return bar;
}

function buildShips(hullMats, stripes, spinners, flashers) {
 function makeHull(g, color, wear, st, chine, xOff = 0) {
  const m = tex('#e8e8e4', wear);
  m.userData.base = color;
  m.userData.isHull = true;
  hullMats.push(m);
  loft(g, m, st, chine, xOff, true);
  // Accent stripe along sheer
  const band = st.slice(0, -1).map(([z, w, d]) => [z, w * 1.012, d - 0.10, d - 0.34]);
  const sm = new THREE.MeshPhysicalMaterial({ color: lin(0xe8b21e), metalness: 0.4, roughness: 0.25, clearcoat: 0.6 });
  stripes.push(loft(g, sm, band, [1, 0], xOff, true));
 }

 const builders = {
  // A. SPEEDBOAT: sleek recreational V-hull runabout
  Speedboat(g) {
   const st = [[-6.5, 1.85, 0.85, -0.35], [-2.5, 2.05, 0.92, -0.62], [2.0, 1.85, 1.05, -0.58], [5.6, 1.05, 1.18, -0.25], [8.2, 0.03, 1.32, 0.48]];
   makeHull(g, 0xb82222, 6, st, [0.88, 0.32]);
   // Teak foredeck & cockpit sole
   loft(g, MATS.teak, [[-5.8, 1.4, 0.88, 0.84], [-1.5, 1.5, 0.94, 0.90], [2.2, 1.4, 1.06, 1.02], [5.2, 0.8, 1.19, 1.15]], [0.95, 0.5], 0, false);
   // Sculpted deck coaming & cabin fairing
   loft(g, MATS.white, [[-1.0, 1.55, 1.38, 0.92], [2.0, 1.45, 1.34, 1.02], [5.4, 0.75, 1.24, 1.15]], [0.85, 0.4]);
   // Wrap-around tinted windscreen + anodized frame
   loft(g, MATS.glass, [[-1.3, 1.48, 1.85, 1.32], [0.2, 1.44, 1.88, 1.32], [1.6, 1.20, 1.68, 1.30]], [0.95, 0.2]);
   // Dual sport bucket seats & helm console
   for (const x of [-0.62, 0.62]) {
    B(g, MATS.white, 0.65, 0.75, 0.62, x, 1.28, -2.0);
    B(g, MATS.dark, 0.56, 0.55, 0.16, x, 1.45, -2.26);
   }
   B(g, MATS.dark, 0.75, 0.55, 0.65, 0.62, 1.25, -0.8); // helm console
   put(g, new THREE.TorusGeometry(0.22, 0.03, 8, 18), MATS.steel, 0.62, 1.45, -1.12, 0.4); // steering wheel
   // Aft sunpad
   B(g, MATS.white, 2.8, 0.35, 1.8, 0, 1.05, -4.6);
   // Twin outboard engines with cowlings & stainless props
   for (const x of [-0.68, 0.68]) {
    B(g, MATS.dark, 0.56, 0.95, 0.88, x, 1.05, -6.95);
    B(g, MATS.red, 0.58, 0.18, 0.86, x, 1.42, -6.95);
    C(g, MATS.steel, 0.14, 0.18, 0.95, x, 0.25, -7.05);
    C(g, MATS.steel, 0.22, 0.22, 0.15, x, -0.15, -7.25, Math.PI / 2);
   }
  },

  // B. PATROL BOAT: reinforced maritime cutter
  'Patrol boat'(g) {
   const st = [[-7.0, 2.25, 1.15, -0.55], [-2.0, 2.45, 1.18, -1.05], [3.0, 2.25, 1.42, -1.0], [6.5, 1.35, 1.85, -0.5], [9.0, 0.05, 2.15, 0.6]];
   makeHull(g, 0x3b4d5e, 45, st, [0.85, 0.35]);
   loft(g, MATS.nonSlip, [[-6.5, 2.0, 1.18, 1.14], [2.5, 2.0, 1.44, 1.40], [6.0, 1.1, 1.86, 1.82]], [0.95, 0.5], 0, false);
   rail(g, st.slice(1), 0.55);
   // Heavy rubber fender collar
   const fPts = st.map(([z, w, d]) => new THREE.Vector3(-w * 1.02, d - 0.15, z)).concat(
    st.slice().reverse().map(([z, w, d]) => new THREE.Vector3(w * 1.02, d - 0.15, z))
   );
   put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fPts), 64, 0.18, 8), MATS.rubber);
   // Armored bridge cabin
   B(g, MATS.white, 3.1, 1.65, 4.4, 0, 2.05, -0.8);
   B(g, MATS.glass, 3.16, 0.58, 4.46, 0, 2.42, -0.8);
   B(g, MATS.white, 3.45, 0.18, 4.85, 0, 2.96, -0.8);
   // Mast, radar, twin whip antennas
   addRadar(g, 0, 4.4, -1.2, spinners);
   for (const x of [-1.0, 1.0]) C(g, MATS.dark, 0.025, 0.035, 2.8, x, 4.3, -2.6, 0, 0, 0, 8);
   // Forward deck equipment mount
   C(g, MATS.dark, 0.62, 0.72, 0.48, 0, 1.85, 4.5);
   C(g, MATS.steel, 0.08, 0.1, 1.85, 0, 2.15, 5.4, Math.PI / 2);
  },

  // C. CARGO SHIP: industrial container freighter
  'Cargo ship'(g) {
   const st = [[-9.0, 2.6, 2.05, -0.75], [-6.5, 3.1, 2.05, -1.45], [5.2, 3.1, 2.05, -1.45], [8.2, 2.2, 2.45, -1.05], [10.2, 0.25, 2.85, 0.1]];
   makeHull(g, 0x22364a, 140, st, [0.96, 0.18]);
   // Red anti-fouling lower boot-top
   loft(g, MATS.bootRed, [[-8.9, 2.62, 0.2, -0.76], [-6.5, 3.12, 0.2, -1.46], [5.2, 3.12, 0.2, -1.46], [8.1, 2.22, 0.2, -1.06]], [0.96, 0.18]);
   // Industrial non-slip cargo deck
   B(g, MATS.nonSlip, 5.8, 0.14, 14.5, 0, 2.08, 0.2);
   rail(g, st.slice(0, 4), 0.5);
   // Multi-colored cargo containers (NEVER in hullMats!)
   let n = 0;
   for (let z = -2.4; z < 6.2; z += 2.75) {
    for (const x of [-1.6, 0, 1.6]) {
     const stackH = 1 + ((n * 7) % 3);
     for (let h = 0; h < stackH; h++, n++) {
      const cMat = MATS.containers[(n * 3) % MATS.containers.length];
      const y = 2.72 + h * 1.16;
      B(g, cMat, 1.44, 1.1, 2.52, x, y, z);
      for (const rib of [-0.85, 0, 0.85]) B(g, MATS.dark, 1.47, 1.02, 0.06, x, y, z + rib);
     }
    }
   }
   // Tall aft bridge superstructure + bridge wings
   B(g, MATS.white, 4.9, 3.8, 2.6, 0, 4.0, -6.2);
   for (const y of [3.25, 4.35, 5.35]) B(g, MATS.glass, 4.96, 0.42, 2.66, 0, y, -6.2);
   B(g, MATS.white, 6.4, 0.22, 1.45, 0, 5.95, -6.0);
   // Funnel + exhaust pipes
   C(g, MATS.red, 0.55, 0.68, 2.1, 0, 6.9, -7.2);
   C(g, MATS.dark, 0.56, 0.56, 0.45, 0, 7.9, -7.2);
   addRadar(g, 0, 7.6, -5.8, spinners);
  },

  // D. YACHT: luxury tri-deck motor yacht
  Yacht(g) {
   const st = [[-7.5, 2.2, 0.95, -0.55], [-3.0, 2.55, 1.18, -0.98], [2.5, 2.35, 1.48, -0.95], [6.5, 1.35, 1.88, -0.48], [9.4, 0.03, 2.25, 0.65]];
   makeHull(g, 0xf3f1eb, 2, st, [0.82, 0.44]);
   rail(g, st.slice(1), 0.52);
   // Teak aft deck & swim platform
   B(g, MATS.teak, 4.1, 0.12, 4.2, 0, 1.05, -5.2);
   // Sweeping hullside panoramic tinted windows
   for (const side of [-1, 1]) B(g, MATS.glass, 0.08, 0.36, 4.6, side * 2.42, 0.95, -0.2);
   // Main deck superstructure & wraparound tinted glass
   loft(g, MATS.white, [[-3.8, 2.05, 2.48, 1.05], [1.2, 1.95, 2.48, 1.25], [5.2, 0.55, 1.82, 1.45]], [0.9, 0.4]);
   loft(g, MATS.glass, [[-3.6, 2.09, 2.18, 1.55], [1.2, 1.99, 2.18, 1.68], [3.8, 1.08, 1.96, 1.68]], [1, 0]);
   // Upper flybridge deck
   loft(g, MATS.white, [[-3.2, 1.55, 3.55, 2.48], [0.2, 1.45, 3.55, 2.48], [2.6, 0.45, 2.75, 2.48]], [0.9, 0.4]);
   loft(g, MATS.glass, [[-3.0, 1.59, 3.22, 2.78], [0.2, 1.49, 3.22, 2.78], [1.5, 0.92, 3.02, 2.78]], [1, 0]);
   // Radar arch & mast
   put(g, new THREE.TorusGeometry(1.45, 0.14, 10, 28, Math.PI), MATS.white, 0, 3.55, -2.5);
   addRadar(g, 0, 5.4, -2.5, spinners);
   // Aft sun loungers
   for (const x of [-0.85, 0.85]) B(g, MATS.offWhite, 0.65, 0.22, 1.65, x, 1.25, -5.3);
  },

  // E. RESCUE BOAT: high-visibility offshore SAR RIB
  'Rescue boat'(g) {
   const st = [[-6.2, 1.85, 0.85, -0.45], [0.0, 2.05, 0.92, -0.78], [5.0, 1.65, 1.08, -0.65], [8.2, 0.12, 1.28, 0.35]];
   makeHull(g, 0x1f303d, 20, st, [0.88, 0.32]);
   // Heavy-duty orange inflatable sponson collar
   const p = st.map(([z, w, d]) => [-w, d, z]).concat(st.slice().reverse().map(([z, w, d]) => [w, d, z])).map(a => new THREE.Vector3(...a));
   put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 84, 0.56, 12), MATS.orange);
   // Self-righting wheelhouse
   B(g, MATS.white, 2.1, 1.95, 2.4, 0, 1.9, 0.1);
   B(g, MATS.glass, 2.16, 0.68, 2.46, 0, 2.4, 0.1);
   B(g, MATS.orange, 2.35, 0.22, 2.65, 0, 2.98, 0.1);
   // Aft rescue A-frame, lifebuoys, twin jet drives
   for (const x of [-1.4, 1.4]) {
    B(g, MATS.steel, 0.16, 2.75, 0.16, x, 2.2, -4.0);
    put(g, new THREE.TorusGeometry(0.45, 0.14, 10, 20), MATS.red, x * 0.78, 2.0, -1.2, 0, Math.PI / 2);
    C(g, MATS.dark, 0.28, 0.35, 0.9, x * 0.45, 0.75, -6.4, Math.PI / 2);
   }
   B(g, MATS.steel, 3.0, 0.16, 0.16, 0, 3.55, -4.0);
   addRadar(g, 0, 4.35, -0.3, spinners);
   // Red/blue emergency lightbar
   for (const [x, c] of [[-0.68, 0xff1500], [0.68, 0x1055ff]]) {
    const fm = new THREE.MeshStandardMaterial({ color: lin(c), roughness: 0.2, metalness: 0.1, emissive: lin(c), emissiveIntensity: 1.5 });
    flashers.push(fm);
    B(g, fm, 0.52, 0.28, 0.38, x, 3.24, 0.7);
   }
   // Forward rescue gear locker
   B(g, MATS.red, 1.05, 0.48, 1.05, 0, 1.18, 3.6);
  },

  // F. MILITARY VESSEL: stealth-faceted naval corvette
  'Military vessel'(g) {
   const st = [[-7.8, 2.25, 1.45, -0.78], [-3.0, 2.55, 1.45, -1.28], [3.2, 2.25, 1.68, -1.28], [7.2, 1.05, 2.18, -0.85], [9.8, 0.03, 2.6, 0.22]];
   makeHull(g, 0x626b72, 35, st, [0.72, 0.42]);
   B(g, MATS.nonSlip, 4.2, 0.1, 12.0, 0, 1.46, -0.5);
   rail(g, st.slice(0, 3), 0.45);
   // Stealth-angled main superstructure & armored bridge glass
   loft(g, MATS.navalGrey, [[-3.2, 1.95, 3.25, 1.42], [0.0, 1.85, 3.25, 1.5], [2.2, 0.95, 2.75, 1.6]], [1.14, 0.06], 0, false);
   B(g, MATS.glass, 2.25, 0.34, 0.14, 0, 2.82, 1.82);
   // Integrated stealth mast + radar arrays
   loft(g, MATS.navalDark, [[-1.9, 0.92, 6.1, 3.15], [-0.6, 0.82, 6.1, 3.15], [0.3, 0.32, 5.1, 3.15]], [1.18, 0.12], 0, false);
   for (const x of [-1, 1]) B(g, MATS.dark, 0.12, 1.0, 0.82, x * 0.78, 4.8, -1.0, 0, 0, x * 0.2);
   addRadar(g, 0, 7.35, -1.1, spinners);
   // Forward stealth deck turret
   C(g, MATS.navalGrey, 0.78, 0.98, 0.68, 0, 2.2, 4.8);
   B(g, MATS.navalGrey, 1.08, 0.58, 1.25, 0, 2.58, 4.8);
   C(g, MATS.dark, 0.09, 0.11, 3.0, 0, 2.68, 6.6, Math.PI / 2);
   // Missile canisters
   for (const x of [-1.1, 1.1]) for (let i = 0; i < 3; i++) B(g, MATS.dark, 0.48, 0.48, 1.8, x, 2.02 + i * 0.02, -4.3 + (x > 0 ? 0.2 : 0), -0.25);
   // Helipad markings on aft deck
   put(g, new THREE.RingGeometry(1.12, 1.38, 32), MATS.white, 0, 1.52, -6.1, -Math.PI / 2);
  },

  // G. RACING BOAT: twin-hull offshore racing catamaran
  'Racing boat'(g) {
   // Twin sponsons
   for (const x of [-1.5, 1.5]) {
    makeHull(g, 0x104cc4, 2, [[-7.0, 0.78, 0.65, -0.42], [0.0, 0.82, 0.75, -0.52], [5.0, 0.62, 0.70, -0.35], [9.0, 0.03, 0.60, 0.28]], [0.88, 0.35], x);
    C(g, MATS.steel, 0.28, 0.34, 1.65, x, 0.58, -7.5, Math.PI / 2);
    C(g, MATS.brass, 0.22, 0.22, 0.12, x, 0.52, -8.35, Math.PI / 2);
   }
   // Central aerodynamic tunnel wing
   loft(g, MATS.white, [[-6.2, 1.55, 0.82, 0.38], [0.0, 1.45, 0.82, 0.38], [5.2, 0.45, 0.66, 0.44]]);
   // Fighter-style tinted cockpit canopy
   const dome = put(g, new THREE.SphereGeometry(1, 24, 14), MATS.glass, 0, 0.88, 0);
   dome.scale.set(0.88, 0.78, 2.45);
   // Carbon-fiber rear wing & pylons
   B(g, MATS.carbon, 4.5, 0.14, 1.15, 0, 2.42, -6.3, 0.14);
   for (const x of [-1.6, 1.6]) B(g, MATS.carbon, 0.12, 1.75, 0.72, x, 1.55, -6.2, -0.28);
   // Dorsal air intake fin
   B(g, MATS.dark, 0.12, 1.15, 2.1, 0, 1.62, -2.8, -0.48);
  }
 };

 return { builders, MATS, B, C, put };
}

window.SHIPS_PBR = { buildShips, MATS };
})();
