// seven separately modelled vessels, ship-specific handling, spinning barriers
(() => {
  const keep = [spot, spot.target, cone, flag, pole, bumper, fog];
  ship.children.slice().forEach(o => { if (!keep.includes(o)) ship.remove(o) });
  const std = (c, m = .3, r = .45, extra) => new THREE.MeshStandardMaterial({ color: lin(c), metalness: m, roughness: r, ...extra });
  const white = std(0xe9e7df), dark = std(0x25292d, .6, .5), glass = std(0x07151f, .9, .06), steel = std(0x8a9094, .9, .35),
    red = std(0xc02a1d), orange = std(0xe8641a), wood = std(0x8a6038, 0, .7), gold = std(0xc8a24a, .9, .3);
  const spinners = [], flashers = [], hullMats = [], stripes = [];
  function put(g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) { const o = mk(geo, m, g, x, y, z); o.rotation.set(rx, ry, rz); return o }
  const B = (g, m, w, h, l, x, y, z, rx, ry, rz) => put(g, box(w, h, l), m, x, y, z, rx, ry, rz);
  const C = (g, m, a, b, h, x, y, z, rx, ry, rz) => put(g, new THREE.CylinderGeometry(a, b, h, 14), m, x, y, z, rx, ry, rz);
  // loft: stations are [z, half beam, deck height, keel depth]; chine shapes the section
  function loft(g, m, st, chine = [.85, .35], x = 0) {
    const P3 = [], uv = [], ix = [];
    for (const [z, w, d, k] of st) {
      const cy = k + (d - k) * chine[1];
      [[-w, d], [-w * chine[0], cy], [0, k], [w * chine[0], cy], [w, d], [-w, d]].forEach(([px, py], j) => { P3.push(px + x, py, z); uv.push((z + 8) / 17, j / 5) })
    }
    for (let i = 0; i < st.length - 1; i++)for (let j = 0; j < 5; j++) { const a = i * 6 + j, b = a + 6; ix.push(a, b, a + 1, b, b + 1, a + 1) }
    for (const e of [0, st.length - 1]) { const a = e * 6; for (let j = 1; j < 4; j++)ix.push(a, a + j, a + j + 1) }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P3, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(ix);
    const flat = geo.toNonIndexed(); flat.computeVertexNormals(); return put(g, flat, m, 0, 0, 0)
  }
  function rail(g, st, h = .6) {
    for (const s of [-1, 1]) {
      const p = st.map(([z, w, d]) => new THREE.Vector3(s * w * .94, d + h, z));
      put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 50, .035, 5), steel, 0, 0, 0);
      for (const q of p) C(g, steel, .035, .035, h, q.x, q.y - h / 2, q.z)
    }
  }
  function radar(g, x, y, z) { C(g, steel, .06, .1, 1.2, x, y - .6, z); spinners.push(B(g, white, 1.6, .15, .3, x, y, z)) }
  function hull(g, color, wear, st, chine, x) {
    const m = tex('#dcdcd8', wear); m.userData.base = color; hullMats.push(m); loft(g, m, st, chine, x);
    const band = st.slice(0, -1).map(([z, w, d]) => [z, w * 1.015, d - .12, d - .42]), sm = std(0xe8b21e, .5, .3);
    stripes.push(loft(g, sm, band, [1, 0], x))
  }
  const F = {};
  F.Speedboat = g => {
    const st = [[-7, 2, .8, -.4], [-3, 2.2, .85, -.7], [2, 2, .95, -.7], [6, 1.2, 1.05, -.4], [9, .02, 1.2, .5]];
    hull(g, 0xc51f1f, 15, st, [.92, .25]);
    loft(g, white, [[-1, 1.4, 1.5, .85], [2, 1.3, 1.4, .9], [5.5, .4, 1.15, 1]]);
    B(g, glass, 2.6, 1, .1, 0, 1.8, -.8, -.7); for (const x of [-.7, .7]) {
      B(g, dark, .8, .9, .8, x, 1.2, -3)
      B(g, dark, .8, 1.2, 1.1, x * 1.4, .9, -7.4); B(g, steel, .2, 1.2, .25, x * 1.4, -.2, -7.5)
    }
  };
  F['Patrol boat'] = g => {
    const st = [[-7, 2.3, 1.1, -.6], [-2, 2.5, 1.1, -1.1], [3, 2.3, 1.35, -1.1], [6.5, 1.4, 1.8, -.6], [9, .05, 2.1, .6]];
    hull(g, 0x5d6f7e, 70, st); rail(g, st); B(g, white, 3.2, 1.7, 4.5, 0, 2, -1); B(g, glass, 3.25, .55, 4.55, 0, 2.4, -1); B(g, white, 3.5, .18, 4.8, 0, 2.95, -1);
    radar(g, 0, 4.8, -1.5); for (const x of [-1, 1]) C(g, dark, .03, .03, 3, x, 4.4, -3);
    C(g, dark, .7, .8, .5, 0, 1.8, 4.4); C(g, dark, .1, .1, 2, 0, 2.2, 5.3, Math.PI / 2);
    for (const x of [-2.55, 2.55]) for (const z of [-5, -2, 1]) put(g, new THREE.TorusGeometry(.4, .17, 8, 14), dark, x, .6, z, 0, Math.PI / 2)
  };
  F['Cargo ship'] = g => {
    const st = [[-7.5, 2.4, 2, -.8], [-6, 2.8, 2, -1.4], [5, 2.8, 2, -1.4], [7.5, 2.2, 2.3, -1.1], [9, .3, 2.6, 0]];
    hull(g, 0x26384a, 200, st, [1, .15]); B(g, dark, 5.2, .12, 12, 0, 2.05, .3); rail(g, st, .5);
    const cs = [0xa83a22, 0x1f5f8a, 0x2f7a4a, 0xc69321, 0x8a8f94].map(c => std(c, .5, .55)); let n = 0;
    for (let z = -2.2; z < 6; z += 2.7)for (const x of [-1.5, 0, 1.5]) for (let h = 0; h < 1 + (n * 7 % 3); h++, n++) {
      B(g, cs[(n * 3) % 5], 1.4, 1.1, 2.5, x, 2.7 + h * 1.15, z);
      for (const q of [-.8, 0, .8]) B(g, dark, 1.43, 1, .05, x, 2.7 + h * 1.15, z + q)
    }
    B(g, white, 4.6, 3.6, 2.4, 0, 3.9, -5.3); for (const y of [3.2, 4.3, 5.2]) B(g, glass, 4.65, .4, 2.45, 0, y, -5.3); B(g, white, 5.8, .2, 1.4, 0, 5.8, -5);
    C(g, red, .5, .6, 2, 0, 6.8, -6); radar(g, 0, 7.4, -4.8)
  };
  F.Yacht = g => {
    const st = [[-7, 2.1, .9, -.6], [-3, 2.45, 1.1, -1], [2, 2.3, 1.4, -1], [6, 1.3, 1.8, -.5], [9, .03, 2.15, .7]];
    hull(g, 0xf4f2ec, 4, st, [.8, .45]); rail(g, st, .5); B(g, wood, 4, .12, 4, 0, 1.1, -5);
    loft(g, white, [[-3.5, 2, 2.4, 1], [1, 1.9, 2.4, 1.2], [5, .5, 1.75, 1.4]]); loft(g, glass, [[-3.4, 2.03, 2.1, 1.6], [1, 1.93, 2.1, 1.7], [3.6, 1.05, 1.9, 1.7]], [1, 0]);
    loft(g, white, [[-3, 1.5, 3.5, 2.4], [0, 1.4, 3.5, 2.4], [2.5, .4, 2.7, 2.4]]); loft(g, glass, [[-2.9, 1.53, 3.15, 2.75], [0, 1.43, 3.15, 2.75], [1.3, .9, 2.95, 2.75]], [1, 0]);
    put(g, new THREE.TorusGeometry(1.4, .13, 8, 24, Math.PI), white, 0, 3.5, -2.4); radar(g, 0, 5.3, -2.4);
    for (const x of [-.8, .8]) B(g, std(0x1f6f9a, 0, .8), .6, .2, 1.6, x, 1.3, -5)
  };
  F['Rescue boat'] = g => {
    const st = [[-6, 1.8, .8, -.5], [0, 2, .85, -.8], [5, 1.6, 1, -.7], [8, .1, 1.2, .3]];
    hull(g, 0x20303c, 30, st, [.9, .3]);
    const p = [...st.map(([z, w, d]) => [-w, d, z]), ...st.slice().reverse().map(([z, w, d]) => [w, d, z])].map(a => new THREE.Vector3(...a));
    put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 80, .55, 10), orange, 0, 0, 0);
    B(g, white, 2, 2, 2.2, 0, 1.9, 0); B(g, glass, 2.05, .65, 2.25, 0, 2.4, 0); B(g, orange, 2.2, .2, 2.4, 0, 3, 0);
    for (const x of [-1.4, 1.4]) {
      B(g, steel, .15, 2.8, .15, x, 2.2, -4); put(g, new THREE.TorusGeometry(.45, .14, 8, 18), red, x * .75, 2, -1.2, 0, Math.PI / 2)
      B(g, dark, .7, 1.1, .9, x * .5, 1, -6.4)
    }
    B(g, steel, 3, .15, .15, 0, 3.6, -4); radar(g, 0, 4.4, -.3);
    for (const [x, c] of [[-.7, 0xff1500], [.7, 0x1050ff]]) { const m = std(c, 0, .3, { emissive: lin(c) }); flashers.push(m); B(g, m, .5, .3, .4, x, 3.25, .6) }
    B(g, red, 1, .5, 1, 0, 1.2, 3.5)
  };
  F['Military vessel'] = g => {
    const st = [[-7.5, 2.2, 1.4, -.8], [-3, 2.5, 1.4, -1.3], [3, 2.2, 1.6, -1.3], [7, 1, 2.1, -.9], [9.5, .02, 2.5, .2]];
    hull(g, 0x6b7378, 45, st, [.7, .4]); rail(g, st.slice(0, 3), .45);
    loft(g, std(0x747c80, .6, .55), [[-3, 1.9, 3.2, 1.4], [0, 1.8, 3.2, 1.5], [2, .9, 2.7, 1.6]], [1.15, .05]); B(g, glass, 2.2, .35, .1, 0, 2.8, 1.75, 0, 0, 0);
    loft(g, std(0x596064, .6, .5), [[-1.8, .9, 6, 3.1], [-.6, .8, 6, 3.1], [.2, .3, 5, 3.1]], [1.2, .1]);
    for (const x of [-1, 1]) B(g, dark, .1, 1, .8, x * .75, 4.8, -1, 0, 0, x * .2); radar(g, 0, 7.3, -1.2);
    C(g, steel, .8, 1, .7, 0, 2.2, 4.8); B(g, steel, 1.1, .6, 1.2, 0, 2.6, 4.8); C(g, dark, .1, .1, 3, 0, 2.7, 6.6, Math.PI / 2);
    for (const x of [-1.1, 1.1]) for (let i = 0; i < 3; i++)B(g, dark, .5, .5, 1.8, x, 2 + i * .02, -4.3 + i * .01 + (x > 0 ? .2 : 0), -.25);
    put(g, new THREE.RingGeometry(1.1, 1.35, 28), white, 0, 1.46, -6, -Math.PI / 2)
  };
  F['Racing boat'] = g => {
    for (const x of [-1.45, 1.45]) {
      hull(g, 0x0f4cc4, 5, [[-7, .75, .6, -.5], [0, .8, .7, -.6], [5, .6, .65, -.4], [9, .02, .55, .3]], [.9, .3], x);
      C(g, steel, .28, .34, 1.6, x, .55, -7.5, Math.PI / 2); C(g, dark, .2, .2, .1, x, .55, -8.32, Math.PI / 2)
    }
    loft(g, white, [[-6, 1.5, .75, .3], [0, 1.4, .75, .3], [5, .4, .6, .4]]);
    const dome = put(g, new THREE.SphereGeometry(1, 20, 12), glass, 0, .8, 0); dome.scale.set(.9, .8, 2.4);
    B(g, gold, 4.4, .12, 1.1, 0, 2.4, -6.3, .15); for (const x of [-1.6, 1.6]) B(g, dark, .12, 1.8, .7, x, 1.5, -6.2, -.3);
    B(g, dark, .1, 1.2, 2, 0, 1.6, -2.8, -.5)
  };
  // name: [beam factor, mount height, mount z, roll damping, braking m/s²]
  const D = {
    'Patrol boat': [1, 4.2, -.5, 1, 4], Speedboat: [.9, 2, -1, .5, 5], 'Cargo ship': [1.1, 6.1, -4.6, 3, 1.5], Yacht: [1, 3.7, -1, 1.8, 3],
    'Rescue boat': [1, 3.3, .2, 2, 5.5], 'Military vessel': [1, 4, 0, 2.2, 2.5], 'Racing boat': [.9, 1.7, 0, 1.2, 6]
  };
  const tyre = new THREE.TorusGeometry(.62, .34, 8, 14); bumper.children.forEach(o => o.geometry = tyre);
  const models = {}; for (const n in F) { const g = new THREE.Group(); F[n](g); g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.attributes.position.count < 48) o.castShadow = false }); ship.add(g); models[n] = g }
  Object.assign(paints, { Factory: null, Orange: 0xd9661a, Gold: 0xb8943e }); cfg.paint = 'Factory';
  const baseApply = apply;
  apply = function () {
    const saved = cfg.paint; if (!paints[saved]) cfg.paint = 'White'; baseApply(); cfg.paint = saved;
    const [wid, y, z, damp, brake] = D[cfg.ship]; Object.assign(P, { wid, damp, brake });
    for (const n in models) models[n].visible = n === cfg.ship;
    for (const m of hullMats) { m.color.copy(lin(paints[saved] || m.userData.base)); const gl = cfg.on.has('Gloss finish'); m.roughness = gl ? .18 : .55; m.metalness = gl ? .6 : .3 }
    stripes.forEach(o => o.visible = cfg.on.has('Stripes'));
    spot.position.set(0, y, z + .6); cone.position.copy(spot.position); cone.lookAt(ship.localToWorld(new THREE.Vector3(0, -1, 40)));
    cone.rotation.set(Math.atan((y + 1) / 40), 0, 0); flag.position.set(.8, y + 1.9, z - 1.6); pole.position.set(0, y - .4, z - 1.6);
    fog.position.y = y > 3 ? .2 : -.5; const bx = { 'Patrol boat': 2.45, Speedboat: 2.1, 'Cargo ship': 2.85, Yacht: 2.35, 'Rescue boat': 2.45, 'Military vessel': 2.42, 'Racing boat': 2.2 }[cfg.ship];
    bumper.children.forEach(o => o.position.x = Math.sign(o.position.x) * bx)
  };
  const baseStep = step;
  step = function (dt) {
    baseStep(dt); if (paused) return;
    s.wr *= Math.max(0, 1 - P.damp * dt); s.wp *= Math.max(0, 1 - P.damp * .4 * dt);
    const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), vf = s.vx * fx + s.vz * fz;
    if (keys.d && vf > 0) { const d = Math.min(vf, P.brake * (cfg.on.has('Brakes') ? 1.4 : 1) * dt); s.vx -= fx * d; s.vz -= fz * d }
    for (const o of objs) if (o.t === 'spin') { const a = T * o.rate + o.ph; o.x = o.hx + Math.cos(a) * o.d; o.z = o.hz + Math.sin(a) * o.d; if (!o.d) o.mesh.rotation.y = -a }
  };
  K.spin = [1.1, 1e8, .9];
  const baseRow = row;
  row = function (z) {
    baseRow(z); if (level < 3 || rand() > .3) return;
    const half = [14, 11.5, 9.5, 8, 7][level - 1], hx = lane(z + 22) + (rand() < .5 ? -1 : 1) * (half + 5), rate = (rand() < .5 ? -1 : 1) * (.4 + level * .08), ph = rand() * 6;
    for (const d of [0, 2.3, 4.6, 6.9]) {
      const o = spawn('spin', hx, z + 22, { hx, hz: z + 22, d, rate, ph });
      if (!d) { B(o.mesh, red, 7.4, .5, .5, 3.7, 1.2, 0); C(o.mesh, dark, 1, 1.2, 2.6, 0, 1, 0) }
    }
  };
  // shipyard: side panel, stat bars, extra options
  const baseYard = yard;
  yard = function () {
    baseYard(); const y = $('yard'), narrow = innerWidth < 700;
    y.style.cssText = narrow ? 'left:8px;right:8px;bottom:8px;max-height:45vh;overflow:auto' : 'right:10px;top:10px;bottom:10px;width:330px;overflow:auto';
    const bar = (n, v) => `<div>${n} <meter max="1" value="${v}" style="float:right;width:55%"></meter></div>`;
    y.insertAdjacentHTML('afterbegin', `<div style="font-size:30px">${cfg.ship}</div>` + bar('Top speed', Math.sqrt(P.pow / P.drag) / 1.7) + bar('Acceleration', P.pow / 2.4) + bar('Turning', P.turn / 2) + bar('Braking', P.brake / 8.4) + bar('Toughness', P.armor / 3) + '<small>Drag the sea to rotate, scroll to zoom</small>');
    const go = y.querySelector('[data-a=go]'); go.insertAdjacentHTML('beforebegin', ['Stripes', 'Gloss finish', 'Brakes'].map(n => `<button data-a="on" data-v="${n}" class="${cfg.on.has(n) ? 'on' : ''}">${n}</button> `).join('') + '<br>')
  };
  const baseDraw = R.render; let was = null;
  R.render = (sc, c) => {
    spinners.forEach(o => o.rotation.y = T * 2.5); flashers.forEach((m, i) => m.emissiveIntensity = (Math.sin(T * 9 + i * Math.PI) > 0) ? 2 : 0);
    if (paused !== was) { was = paused; for (const e of [$('hud'), $('menu'), ...document.querySelectorAll('.pad'), document.querySelector('body>canvas:last-of-type')]) if (e && e !== R.domElement) e.style.visibility = paused ? 'hidden' : '' }
    if (paused && window.uiView === 'yard' && innerWidth >= 700) c.setViewOffset(innerWidth, innerHeight, 170, 0, innerWidth, innerHeight);
    else if (paused && window.uiView === 'yard') c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * .22, innerWidth, innerHeight); else if (c.view) c.clearViewOffset();
    baseDraw(sc, c)
  };
  apply(); yard(); window.SHIP_MODELS = models;
  const KIT = { 'Speedboat': 'boat-speed-a', 'Patrol boat': 'boat-tug-a', 'Cargo ship': 'ship-cargo-a', Yacht: 'boat-house-a', 'Rescue boat': 'boat-speed-j', 'Military vessel': 'boat-tug-b', 'Racing boat': 'boat-speed-d' };
  function cloneMats(mat) { return Array.isArray(mat) ? mat.map(m => m && m.clone()) : mat && mat.clone() }
  function fit(root, len) { root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()); root.scale.multiplyScalar(len / Math.max(size.x, size.z, 0.01)); root.updateMatrixWorld(true); box.setFromObject(root); const c = box.getCenter(new THREE.Vector3()); root.position.x -= c.x; root.position.z -= c.z; root.position.y -= box.min.y; root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material) o.material = cloneMats(o.material) } }); return root }
  function loadGlb(file) { return new Promise((ok, no) => new THREE.GLTFLoader().load('assets/models/' + file + '.glb', g => ok(g.scene), undefined, no)) }
  function dropFallback(g) { g.traverse(o => { if (o.geometry) o.geometry.dispose() }); g.clear() }
  window.KIT_MESH = {};
  window.SHIP_LOAD = { done: 0, total: Object.keys(KIT).length + 2, failed: [] };
  const bumpLoad = (name, err) => { window.SHIP_LOAD.done++; if (err) { window.SHIP_LOAD.failed.push(name); console.warn('GLB failed:', name, err) } };
  const jobs = [];
  if (typeof THREE.GLTFLoader === 'undefined') {
    bumpLoad('GLTFLoader', new Error('GLTFLoader missing'));
    window.SHIP_GLB = Promise.resolve();
  } else {
    for (const n of Object.keys(KIT)) jobs.push(loadGlb(KIT[n]).then(root => {
      if (models[n].userData.glb) { bumpLoad(n); return }
      const g = models[n]; dropFallback(g); g.add(fit(root, n === 'Cargo ship' ? 18 : 14)); g.userData.glb = 1; bumpLoad(n);
    }).catch(err => bumpLoad(n, err)));
    jobs.push(loadGlb('buoy').then(root => { if (!window.KIT_MESH.buoy) window.KIT_MESH.buoy = fit(root, 2.2); bumpLoad('buoy') }).catch(err => bumpLoad('buoy', err)));
    jobs.push(loadGlb('cargo-container-a').then(root => { if (!window.KIT_MESH.box) window.KIT_MESH.box = fit(root, 4.2); bumpLoad('cargo-container-a') }).catch(err => bumpLoad('cargo-container-a', err)));
    window.SHIP_GLB = Promise.all(jobs).then(() => { measureHulls(); apply(); if (window.markShared) markShared(); });
  }
  window.HULL = {};
  function localBox(g) { const b = new THREE.Box3(), v = new THREE.Vector3(); g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh || !o.geometry) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); o.localToWorld(v); ship.worldToLocal(v); b.expandByPoint(v) } }); return b }
  function measureHulls() {
    const pos = ship.position.clone(), rot = ship.rotation.clone(), scl = ship.scale.clone();
    ship.position.set(0, 0, 0); ship.rotation.set(0, 0, 0); ship.scale.set(1, 1, 1); ship.updateMatrixWorld(true);
    for (const n in models) {
      const b = localBox(models[n]), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
      const halfL = Math.max(.8, sz.z / 2), halfB = Math.max(.5, sz.x / 2);
      const isSmall = n === 'Speedboat' || n === 'Racing boat' || n === 'Rescue boat';
      const draft = isSmall ? Math.min(.95, Math.max(.35, sz.y * .14)) : Math.min(1.65, Math.max(.55, sz.y * .16));
      const twin = n === 'Racing boat' && !models[n].userData.glb;
      const probes = [];
      for (const x of (twin ? [-.62, .62] : [-.7, .7])) for (const z of [-.78, -.28, .28, .78]) probes.push([x * halfB, c.z + z * halfL]);
      const samples = [];
      if (twin) {
        const r = Math.max(.42, halfB * .36), sx = halfB * .62;
        for (const z of [-.82, -.45, 0, .45, .82]) { samples.push([-sx, c.z + z * halfL, r]); samples.push([sx, c.z + z * halfL, r]) }
      } else for (const z of [-.82, -.45, 0, .45, .82]) samples.push([c.z + z * halfL, halfB * .88]);
      const area = isSmall ? Math.max(3.2, sz.x * sz.z / 6.4) : Math.max(2.4, sz.x * sz.z / 7.6);
      HULL[n] = { halfL, halfB, height: sz.y, draft, area, probes, samples, cx: c.x, cz: c.z, minY: b.min.y, maxY: b.max.y, beam: sz.x, length: sz.z }
    }
    ship.position.copy(pos); ship.rotation.copy(rot); ship.scale.copy(scl); ship.updateMatrixWorld(true)
  }
  measureHulls();
  const paintCache = {};
  function paintMap(mat, hex, shipName) {
    if (!mat) return;
    const img = mat.map && mat.map.image, src = mat.userData.src || img; if (!src || !src.width) { mat.color.set(hex == null ? 0xffffff : lin(hex)); mat.needsUpdate = true; return }
    if (!mat.userData.src) mat.userData.src = src; if (!mat.userData.baseMap) mat.userData.baseMap = mat.map;
    if (hex == null) { mat.map = mat.userData.baseMap; mat.color.set(0xffffff); mat.needsUpdate = true; return }
    const key = shipName + ':' + hex + ':' + src.width + 'x' + src.height; if (!paintCache[key]) {
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d'); g.drawImage(src, 0, 0);
      const im = g.getImageData(0, 0, c.width, c.height), d = im.data, pr = (hex >> 16) & 255, pg = (hex >> 8) & 255, pb = hex & 255;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], gv = d[i + 1], b = d[i + 2], mx = Math.max(r, gv, b), mn = Math.min(r, gv, b);
        const sat = mx > 0 ? (mx - mn) / mx : 0;
        // Preserve dark trim/tires, near-white cabins, light-blue windows, and Cargo container accents
        if (mx < 55) continue;
        if (mn > 185 && (mx - mn) < 42) continue;
        if (b > r + 25 && b > 190 && (mx - mn) < 110) continue;
        if (shipName === 'Cargo ship' && sat > 0.45) continue;
        if (gv > r + 35 && gv > b + 20) continue;
        d[i] = Math.min(255, r * pr / 210 + 18); d[i + 1] = Math.min(255, gv * pg / 210 + 18); d[i + 2] = Math.min(255, b * pb / 210 + 18);
      }
      g.putImageData(im, 0, 0); const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.flipY = mat.userData.baseMap.flipY; tex.needsUpdate = true; paintCache[key] = tex
    }
    mat.map = paintCache[key]; mat.color.set(0xffffff); mat.needsUpdate = true
  }
  function paintMesh(o, hex, shipName, gloss, matte, metal) {
    for (const m of [].concat(o.material || [])) {
      if (!m) continue;
      paintMap(m, hex, shipName);
      m.roughness = matte ? .94 : metal ? .22 : gloss ? .12 : .62; m.metalness = metal ? .88 : gloss ? .35 : .06; m.needsUpdate = true
    }
  }
  const stripeMat = new THREE.MeshStandardMaterial({ color: lin(0xf0c14d), metalness: .15, roughness: .35 });
  const stripeL = mk(boxG, stripeMat, ship), stripeR = mk(boxG, stripeMat, ship);
  const hullApply = apply;
  apply = function () {
    hullApply();
    const h = HULL[cfg.ship], tint = cfg.paint === 'Factory' || (cfg.paint === 'Custom' && paints.Custom == null) ? null : paints[cfg.paint];
    if (models[cfg.ship] && models[cfg.ship].userData.glb) {
      const gloss = cfg.on.has('Gloss finish'), matte = cfg.on.has('Matte finish'), metal = cfg.on.has('Metallic finish');
      models[cfg.ship].traverse(o => { if (o.isMesh) paintMesh(o, tint, cfg.ship, gloss, matte, metal) });
    }
    if (h) {
      stripeL.visible = stripeR.visible = cfg.on.has('Stripes');
      for (const [m, side] of [[stripeL, -1], [stripeR, 1]]) { m.scale.set(.07, Math.max(.12, h.height * .08), h.halfL * 1.55); m.position.set(side * (h.halfB + .04), h.minY + h.height * .32, h.cz) }
      const y = h.maxY, z = h.cz, b = h.halfB, L = h.halfL, deck = h.minY + h.height * .55;
      flag.position.set(.28, y + .55, z - L * .62); pole.position.set(0, y - h.height * .22, z - L * .62); pole.scale.set(.05, Math.max(1.1, h.height * .55), .05); flag.scale.set(1.05, .5, .05);
      fog.position.set(0, h.minY + h.height * .4, z + L * .7); fog.children.forEach((o, i) => o.position.set((i ? 1 : -1) * b * .32, 0, 0));
      const stations = [-.7, -.35, 0, .35, .7]; let bi = 0;
      for (const side of [-1, 1]) for (const st of stations) { const o = bumper.children[bi++]; if (!o) continue; o.visible = true; o.position.set(side * (b + .18), h.minY + h.height * .2, z + st * L); o.rotation.y = Math.PI / 2 }
      bumper.children.forEach((o, i) => { if (i >= bi) o.visible = false });
      if (window.fitGear) fitGear(h); else { spot.position.set(0, deck, z + L * .15) }
    }
  };
  window.fitGear = null;
  const dbg = new THREE.Group(); ship.add(dbg); dbg.visible = false;
  const boxHelp = new THREE.Box3Helper(new THREE.Box3(), 0x39d0ff); dbg.add(boxHelp);
  const probeMarks = [], sampleMarks = [];
  function syncDebug() {
    const on = window.hullDebug || /[?&]debug=1/.test(location.search); dbg.visible = !!on; if (!on || !HULL[cfg.ship]) return;
    const h = HULL[cfg.ship]; boxHelp.box.min.set(h.cx - h.halfB, h.minY, h.cz - h.halfL); boxHelp.box.max.set(h.cx + h.halfB, h.maxY, h.cz + h.halfL);
    while (probeMarks.length < h.probes.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff5533 })); dbg.add(m); probeMarks.push(m) }
    probeMarks.forEach((m, i) => { m.visible = i < h.probes.length; if (m.visible) m.position.set(h.probes[i][0], h.minY + h.draft, h.probes[i][1]) });
    while (sampleMarks.length < h.samples.length) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0x44ff88, wireframe: true, transparent: true, opacity: .55 })); dbg.add(m); sampleMarks.push(m) }
    sampleMarks.forEach((m, i) => { m.visible = i < h.samples.length; if (m.visible) { const sm = h.samples[i], x = sm.length > 2 ? sm[0] : 0, z = sm.length > 2 ? sm[1] : sm[0], r = sm.length > 2 ? sm[2] : sm[1]; m.position.set(x, h.minY + h.height * .28, z); m.scale.setScalar(r) } })
  }
  addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat) { window.hullDebug = !window.hullDebug } });
  const prevDbg = R.render; R.render = (sc, c) => { syncDebug(); prevDbg(sc, c) };
})();
