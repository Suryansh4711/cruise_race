// Realistic Gerstner ocean, domain-warped normals, planar reflections, SSS, and dynamic wakes
(()=>{
// 4-wave directional spectrum: [dirX, dirZ, wavelength, amplitude, steepness]
const WAVE_SPECS = [
 [ 0.92,  0.38, 52.0, 0.52, 0.42],
 [-0.42,  0.91, 29.0, 0.28, 0.38],
 [ 0.76, -0.65, 16.0, 0.12, 0.32],
 [-0.85, -0.52,  8.5, 0.05, 0.25]
].map(([dx, dz, L, a, q]) => {
 const n = Math.hypot(dx, dz), k = 2 * Math.PI / L;
 return { x: dx / n * k, z: dz / n * k, w: Math.sqrt(G * k), a, q };
});

// Keep CPU buoyancy in sync with visual wave height
window.wave = function(x, z) {
 const s = [0.55, 1.0, 1.85][windI];
 let rx = x, rz = z;
 for (let it = 0; it < 2; it++) {
  let dx = 0, dz = 0;
  for (const w of WAVE_SPECS) {
   const a = w.a * s, kmag = Math.max(Math.hypot(w.x, w.z), 1e-4);
   const phase = w.x * rx + w.z * rz - w.w * T, c = Math.cos(phase), qa = w.q * a;
   dx += qa * (w.x / kmag) * c * 0.45;
   dz += qa * (w.z / kmag) * c * 0.45;
  }
  rx = x - dx; rz = z - dz;
 }
 let h = 0;
 for (const w of WAVE_SPECS) h += w.a * s * Math.sin(w.x * rx + w.z * rz - w.w * T);
 return h;
};

// Upgrade sea geometry to cover horizon cleanly
water.geometry.dispose();
const SEA_SIZE = 1400, SEA_SEGS = 192;
const seaGeo = new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE, SEA_SEGS, SEA_SEGS);
seaGeo.rotateX(-Math.PI / 2);
water.geometry = seaGeo;
water.frustumCulled = false;

const reflRT = new THREE.WebGLRenderTarget(512, 512, {
 minFilter: THREE.LinearFilter,
 magFilter: THREE.LinearFilter,
 format: THREE.RGBAFormat
});
const reflCam = new THREE.PerspectiveCamera();
const reflMat = new THREE.Matrix4();
const trail = Array.from({ length: 28 }, () => new THREE.Vector3(0, 0, 0));

const oceanUniforms = {
 T: { value: 0 },
 S: { value: 1 },
 uSunDir: SKY.uniforms.uSunDir,
 uZenith: SKY.uniforms.uZenith,
 uHorizon: SKY.uniforms.uHorizon,
 uCloudLit: SKY.uniforms.uCloudLit,
 uCloudShade: SKY.uniforms.uCloudShade,
 uMie: SKY.uniforms.uMie,
 uCloudCover: SKY.uniforms.uCloudCover,
 uCloudDensity: SKY.uniforms.uCloudDensity,
 uMieStrength: SKY.uniforms.uMieStrength,
 uTime: SKY.uniforms.uTime,
 uDeepCol: { value: new THREE.Color(0.008, 0.055, 0.11) },
 uShallowCol: { value: new THREE.Color(0.02, 0.22, 0.28) },
 uFogCol: { value: new THREE.Color(0x96c2d8) },
 uFogDens: { value: 0.0018 },
 uW: { value: WAVE_SPECS.map(w => new THREE.Vector4(w.x, w.z, w.w, w.a)) },
 uQ: { value: WAVE_SPECS.map(w => w.q) },
 uRefl: { value: reflRT.texture },
 uHasRefl: { value: 1.0 },
 uTM: { value: reflMat },
 uTrail: { value: trail },
 uShip: { value: new THREE.Vector4(0, 0, 0, 0) },
 uShipDim: { value: new THREE.Vector3(2.5, 8.5, 0) }, // halfB, halfL, rud
 uWaterQ: { value: 1.0 },
 uToneMap: { value: 0.0 }
};

water.material.dispose();
water.material = new THREE.ShaderMaterial({
 uniforms: oceanUniforms,
 fog: false,
 vertexShader: `
  uniform float T, S;
  uniform vec4 uW[4];
  uniform float uQ[4];
  varying vec3 vWorldPos;
  varying vec2 vGrad;
  varying float vCrest;

  void main(){
   vec4 q = modelMatrix * vec4(position, 1.0);
   vec3 disp = vec3(0.0);
   vec2 grad = vec2(0.0);
   float crest = 0.0;

   for(int i = 0; i < 4; i++){
    vec2 k = uW[i].xy;
    float w = uW[i].z;
    float a = uW[i].w * S;
    float kmag = max(length(k), 1e-4);
    vec2 dir = k / kmag;
    float phase = dot(k, q.xz) - w * T;
    float s = sin(phase);
    float c = cos(phase);
    float qa = uQ[i] * a;
    disp.x += qa * dir.x * c * 0.45;
    disp.z += qa * dir.y * c * 0.45;
    disp.y += a * s;
    grad += a * c * k;
    crest += s * a;
   }

   q.xyz += disp;
   vWorldPos = q.xyz;
   vGrad = grad;
   vCrest = crest;
   gl_Position = projectionMatrix * viewMatrix * q;
  }
 `,
 fragmentShader: `
  uniform float T, S, uHasRefl, uFogDens, uWaterQ, uToneMap;
  uniform float uCloudCover, uCloudDensity, uMieStrength, uTime;
  uniform vec3 uSunDir, uZenith, uHorizon, uCloudLit, uCloudShade, uMie;
  uniform vec3 uDeepCol, uShallowCol, uFogCol, uShipDim;
  uniform vec4 uShip;
  uniform vec3 uTrail[28];
  uniform sampler2D uRefl;
  uniform mat4 uTM;

  varying vec3 vWorldPos;
  varying vec2 vGrad;
  varying float vCrest;

  ${SKY.GLSL}

  float waveRipple(vec2 p, float octaves){
   vec2 warp = vec2(
    skyNoise(p * 0.09 + vec2(T * 0.04, -T * 0.02)),
    skyNoise(p * 0.09 + vec2(-T * 0.03, T * 0.05) + 17.3)
   ) * 2.2;
   float h = skyNoise((p + warp) * 0.28 + vec2(T * 0.24, T * 0.12)) * 0.72;
   if(octaves > 0.6){
    h += skyNoise((p - warp * 0.7) * 0.82 - vec2(T * 0.18, T * 0.42)) * 0.26;
   }
   if(octaves > 1.0){
    h += skyNoise(p * 2.35 + vec2(T * 0.55, -T * 0.38)) * 0.08;
   }
   return h;
  }

  void main(){
   vec3 toCam = cameraPosition - vWorldPos;
   float dist = length(toCam);
   vec3 V = toCam / max(dist, 1e-4);
   vec3 sunD = normalize(uSunDir);

   // Distance-attenuated procedural normal perturbation
   float detailFade = 1.0 - smoothstep(25.0, 260.0, dist);
   float eps = 0.14 + dist * 0.004;
   float h0 = waveRipple(vWorldPos.xz, uWaterQ);
   float hx = waveRipple(vWorldPos.xz + vec2(eps, 0.0), uWaterQ);
   float hz = waveRipple(vWorldPos.xz + vec2(0.0, eps), uWaterQ);
   float bumpAmp = 0.55 * detailFade * clamp(uWaterQ, 0.4, 1.3);
   vec2 rGrad = vGrad + vec2(hx - h0, hz - h0) / eps * bumpAmp;
   vec3 N = normalize(vec3(-rGrad.x, 1.0, -rGrad.y));

   vec3 R = reflect(-V, N);
   R.y = max(R.y, 0.02);

   // Schlick Fresnel
   float NdotV = max(dot(N, V), 0.0);
   float fresnel = 0.02 + 0.98 * pow(max(1.0 - NdotV, 1e-4), 5.0);

   // Subsurface scattering + depth-based water absorption
   float backLight = pow(max(dot(V, -sunD), 1e-4), 3.0);
   float crestFactor = clamp(vCrest * 0.75 + 0.4, 0.0, 1.0);
   float sss = crestFactor * (0.35 + 0.65 * backLight) * clamp(dot(N, sunD) * 0.5 + 0.5, 0.0, 1.0);
   vec3 waterBody = mix(uDeepCol, uShallowCol, clamp(sss, 0.0, 1.0));

   // Sky reflection (analytical) + planar reflection (ships, obstacles, sky)
   vec3 skyRefl = evalSky(
    R, sunD, uZenith, uHorizon,
    uCloudLit, uCloudShade, uMie,
    uCloudCover, uCloudDensity, uMieStrength, uTime, 0.0
   );

   vec3 reflCol = skyRefl;
   if(uHasRefl > 0.5){
    vec4 projQ = uTM * vec4(vWorldPos.x, 0.0, vWorldPos.z, 1.0);
    if(projQ.w > 0.05){
     vec4 distorted = projQ + vec4(N.xz * projQ.w * 0.065, 0.0, 0.0);
     vec3 planar = texture2DProj(uRefl, distorted).rgb;
     // Blend planar reflection cleanly; avoid dark edge clipping
     vec2 ndc = distorted.xy / distorted.w;
     float edge = smoothstep(0.0, 0.08, ndc.x) * smoothstep(1.0, 0.92, ndc.x)
                * smoothstep(0.0, 0.08, ndc.y) * smoothstep(1.0, 0.92, ndc.y);
     reflCol = mix(skyRefl, planar, edge * 0.88);
    }
   }

   // Sun specular glints on water
   float sunSpec = pow(max(dot(R, sunD), 1e-4), 480.0) * 14.0
                 + pow(max(dot(R, sunD), 1e-4), 38.0) * 0.38 * uMieStrength;
   vec3 specCol = uMie * sunSpec;

   // Foam: wave crests + ship hull contact + dynamic V-wake trail
   float foam = smoothstep(0.62, 1.05, vCrest / max(0.85 * S, 0.1)) * 0.55;

   // Ship hull contact & bow/stern wake
   vec2 rel = vWorldPos.xz - uShip.xy;
   vec2 fwd = vec2(sin(uShip.z), cos(uShip.z));
   vec2 right = vec2(fwd.y, -fwd.x);
   float along = dot(rel, fwd);
   float across = dot(rel, right);
   float halfB = max(uShipDim.x, 1.0);
   float halfL = max(uShipDim.y, 4.0);
   float hullDist = length(vec2(across / (halfB * 1.15), (along - 0.5) / (halfL * 1.05)));
   float hullRing = (1.0 - smoothstep(0.0, 0.42, abs(hullDist - 1.0))) * (0.22 + min(uShip.w, 25.0) * 0.03);
   foam += hullRing;

   // Kelvin V-wake & propeller wash behind stern
   if(along < -halfL * 0.5 && uShip.w > 1.5){
    float backD = -along - halfL * 0.5;
    float wakeCone = abs(abs(across) - (halfB * 0.75 + backD * 0.28));
    float vWake = (1.0 - smoothstep(0.0, 1.6 + backD * 0.06, wakeCone)) * exp(-backD * 0.045);
    float propWash = (1.0 - smoothstep(0.0, halfB * 0.9 + backD * 0.08, abs(across))) * exp(-backD * 0.06);
    float spdFactor = clamp(uShip.w / 14.0, 0.0, 1.2);
    foam += (vWake * 0.45 + propWash * 0.65) * spdFactor;
   }

   // Persistent wake trail segments
   for(int i = 0; i < 27; i++){
    float age = uTrail[i].z;
    if(age > 0.0 && age < 6.0){
     vec2 a = uTrail[i].xy;
     vec2 b = uTrail[i+1].xy;
     vec2 ab = b - a;
     float abLen2 = dot(ab, ab);
     float seg = clamp(dot(vWorldPos.xz - a, ab) / max(abLen2, 0.01), 0.0, 1.0) * step(0.001, uTrail[i+1].z);
     float dTrail = length(vWorldPos.xz - mix(a, b, seg));
     float wTrail = halfB * 0.65 + age * 1.15;
     foam += (1.0 - smoothstep(wTrail * 0.3, wTrail, dTrail)) * (1.0 - age / 6.0) * 0.32;
    }
   }

   float foamTex = skyFbm(vWorldPos.xz * 1.45 + vec2(T * 0.3, T * 0.2));
   foam = clamp(foam * smoothstep(0.25, 0.72, foamTex + foam * 0.35), 0.0, 0.92);

   vec3 col = mix(waterBody, reflCol, fresnel) + specCol * (1.0 - foam * 0.7);
   vec3 foamCol = mix(vec3(0.62, 0.72, 0.78), vec3(0.95, 0.98, 1.0), clamp(dot(N, sunD) * 0.5 + 0.5, 0.0, 1.0)) * (uMie * 0.25 + 0.75);
   col = mix(col, foamCol, foam);

   // Distance atmospheric fog blending smoothly into sky horizon
   float fogFactor = 1.0 - exp(-dist * dist * uFogDens * uFogDens * 1.15);
   col = mix(col, uHorizon, clamp(fogFactor, 0.0, 1.0));

   gl_FragColor = vec4(col, 1.0);
   if(uToneMap > 0.5){
    #include <tonemapping_fragment>
    #include <encodings_fragment>
   }
  }
 `
});

// Sync ocean colors when sky preset changes
window.onSkyPresetChange = (key, p) => {
 oceanUniforms.uDeepCol.value.setRGB(...p.waterDeep);
 oceanUniforms.uShallowCol.value.setRGB(...p.waterShallow);
 oceanUniforms.uFogCol.value.setHex(p.fogColor);
 oceanUniforms.uFogDens.value = p.fogDensity;
};
window.onSkyPresetChange(SKY.getPreset(), SKY.getPresetData());

window.OCEAN_SYS = {
 uniforms: oceanUniforms,
 reflRT,
 reflCam,
 reflMat,
 trail,
 resetTrail: () => trail.forEach(t => t.set(0, 0, 0)),
 setReflSize: sz => reflRT.setSize(sz, sz)
};
})();
