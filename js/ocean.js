// Optimized Gerstner ocean, analytical gradient ripples, planar reflections, SSS, and culled wakes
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

const SEA_SIZE = 1400;
const seaGeos = {};
function getSeaGeo(segs) {
 if (!seaGeos[segs]) {
  const g = new THREE.PlaneGeometry(SEA_SIZE, SEA_SIZE, segs, segs);
  g.rotateX(-Math.PI / 2);
  seaGeos[segs] = g;
 }
 return seaGeos[segs];
}
water.geometry.dispose();
let currentSegs = 128;
water.geometry = getSeaGeo(currentSegs);
water.frustumCulled = false;

const reflRT = new THREE.WebGLRenderTarget(384, 384, {
 minFilter: THREE.LinearFilter,
 magFilter: THREE.LinearFilter,
 format: THREE.RGBAFormat,
 encoding: THREE.LinearEncoding
});
const reflCam = new THREE.PerspectiveCamera();
const reflMat = new THREE.Matrix4();
const TRAIL_LEN = 16;
const trail = Array.from({ length: TRAIL_LEN }, () => new THREE.Vector3(0, 0, 0));

const oceanUniforms = {
 T: { value: 0 },
 S: { value: 1 },
 uSunDir: SKY.uniforms.uSunDir,
 uZenith: SKY.uniforms.uZenith,
 uHorizon: SKY.uniforms.uHorizon,
 uMie: SKY.uniforms.uMie,
 uMieStrength: SKY.uniforms.uMieStrength,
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
 uTrailBox: { value: new THREE.Vector4(1e6, 1e6, -1e6, -1e6) },
 uShip: { value: new THREE.Vector4(0, 0, 0, 0) },
 uShipDim: { value: new THREE.Vector3(2.5, 8.5, 0) },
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
  uniform float T, S, uHasRefl, uFogDens, uWaterQ, uToneMap, uMieStrength;
  uniform vec3 uSunDir, uZenith, uHorizon, uMie;
  uniform vec3 uDeepCol, uShallowCol, uFogCol, uShipDim;
  uniform vec4 uShip, uTrailBox;
  uniform vec3 uTrail[${TRAIL_LEN}];
  uniform sampler2D uRefl;
  uniform mat4 uTM;

  varying vec3 vWorldPos;
  varying vec2 vGrad;
  varying float vCrest;

  float skyHash(vec2 p){
   p = mod(p, 289.0);
   return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }
  float skyNoise(vec2 p){
   vec2 i = floor(p), f = fract(p);
   vec2 u = f * f * (3.0 - 2.0 * f);
   return mix(
    mix(skyHash(i), skyHash(i + vec2(1.0, 0.0)), u.x),
    mix(skyHash(i + vec2(0.0, 1.0)), skyHash(i + vec2(1.0, 1.0)), u.x),
    u.y
   );
  }
  // Analytical 2D value-noise gradient (avoids 3-tap finite differences)
  vec2 noiseGrad(vec2 p){
   vec2 i = floor(p), f = fract(p);
   vec2 u = f * f * (3.0 - 2.0 * f);
   vec2 du = 6.0 * f * (1.0 - f);
   float a = skyHash(i);
   float b = skyHash(i + vec2(1.0, 0.0));
   float c = skyHash(i + vec2(0.0, 1.0));
   float d = skyHash(i + vec2(1.0, 1.0));
   return vec2(
    (b - a) + (a - b - c + d) * u.y,
    (c - a) + (a - b - c + d) * u.x
   ) * du;
  }
  // Lightweight sky reflection gradient (attenuated for realistic maritime water contrast)
  vec3 fastSkyRefl(vec3 d, vec3 sunD){
   float h = clamp(d.y, 0.0, 1.0);
   float sunDot = max(dot(d, sunD), 0.0);
   vec3 col = mix(uHorizon * 0.62, uZenith * 0.85, pow(max(h, 1e-4), 0.48));
   float horizonFactor = pow(max(1.0 - h, 1e-4), 2.5);
   col += uMie * pow(max(sunDot, 1e-4), 6.0) * (0.22 + 0.58 * horizonFactor) * uMieStrength;
   return col;
  }

  void main(){
   vec3 toCam = cameraPosition - vWorldPos;
   float dist = length(toCam);
   vec3 V = toCam / max(dist, 1e-4);
   vec3 sunD = normalize(uSunDir);

   // Distance-culled analytical ripple normals (skip detail completely when dist > 140)
   vec2 rGrad = vGrad;
   if(dist < 140.0){
    float detailFade = 1.0 - smoothstep(28.0, 140.0, dist);
    vec2 p1 = vWorldPos.xz * 0.34 + vec2(T * 0.24, T * 0.12);
    vec2 g = noiseGrad(p1) * 0.24;
    if(uWaterQ > 0.6 && dist < 60.0){
     vec2 p2 = vWorldPos.xz * 0.92 - vec2(T * 0.18, T * 0.42);
     g += noiseGrad(p2) * 0.22 * (1.0 - smoothstep(20.0, 60.0, dist));
    }
    rGrad += g * detailFade * clamp(uWaterQ, 0.4, 1.3);
   }
   vec3 N = normalize(vec3(-rGrad.x, 1.0, -rGrad.y));

   vec3 R = reflect(-V, N);
   R.y = max(R.y, 0.02);

   float NdotV = max(dot(N, V), 0.0);
   float fresnel = 0.02 + 0.76 * pow(max(1.0 - NdotV, 1e-4), 5.0);

   float backLight = pow(max(dot(V, -sunD), 1e-4), 3.0);
   float crestFactor = clamp(vCrest * 0.75 + 0.35, 0.0, 1.0);
   float sss = crestFactor * (0.32 + 0.68 * backLight) * clamp(dot(N, sunD) * 0.5 + 0.5, 0.0, 1.0);
   vec3 waterBody = mix(uDeepCol * 0.75, uShallowCol * 0.9, clamp(sss, 0.0, 1.0));

   vec3 skyRefl = fastSkyRefl(R, sunD);
   vec3 reflCol = skyRefl;
   if(uHasRefl > 0.5){
    vec4 projQ = uTM * vec4(vWorldPos.x, 0.0, vWorldPos.z, 1.0);
    if(projQ.w > 0.05){
     vec4 distorted = projQ + vec4(N.xz * projQ.w * 0.065, 0.0, 0.0);
     vec3 planar = texture2DProj(uRefl, distorted).rgb * 0.68;
     vec2 ndc = distorted.xy / distorted.w;
     float edge = smoothstep(0.0, 0.08, ndc.x) * smoothstep(1.0, 0.92, ndc.x)
                * smoothstep(0.0, 0.08, ndc.y) * smoothstep(1.0, 0.92, ndc.y);
     reflCol = mix(skyRefl, planar, edge * 0.85);
    }
   }

   float sunSpec = pow(max(dot(R, sunD), 1e-4), 520.0) * 14.0
                 + pow(max(dot(R, sunD), 1e-4), 48.0) * 0.24 * uMieStrength;
   vec3 specCol = uMie * sunSpec;

   // Crest whitecaps + ship wake (culled beyond 140m or outside trail bounding box)
   float foam = smoothstep(0.62, 1.05, vCrest / max(0.85 * S, 0.1)) * 0.55;
   if(dist < 140.0){
    vec2 rel = vWorldPos.xz - uShip.xy;
    vec2 fwd = vec2(sin(uShip.z), cos(uShip.z));
    vec2 right = vec2(fwd.y, -fwd.x);
    float along = dot(rel, fwd);
    float across = dot(rel, right);
    float halfB = max(uShipDim.x, 1.0);
    float halfL = max(uShipDim.y, 4.0);
    float hullDist = length(vec2(across / (halfB * 1.15), (along - 0.5) / (halfL * 1.05)));
    foam += (1.0 - smoothstep(0.0, 0.42, abs(hullDist - 1.0))) * (0.22 + min(uShip.w, 25.0) * 0.03);

    if(along < -halfL * 0.5 && uShip.w > 1.5){
     float backD = -along - halfL * 0.5;
     float wakeCone = abs(abs(across) - (halfB * 0.75 + backD * 0.28));
     float vWake = (1.0 - smoothstep(0.0, 1.6 + backD * 0.06, wakeCone)) * exp(-backD * 0.045);
     float propWash = (1.0 - smoothstep(0.0, halfB * 0.9 + backD * 0.08, abs(across))) * exp(-backD * 0.06);
     foam += (vWake * 0.45 + propWash * 0.65) * clamp(uShip.w / 14.0, 0.0, 1.2);
    }

    if(vWorldPos.x >= uTrailBox.x && vWorldPos.x <= uTrailBox.z && vWorldPos.z >= uTrailBox.y && vWorldPos.z <= uTrailBox.w){
     for(int i = 0; i < ${TRAIL_LEN - 1}; i++){
      float age = uTrail[i].z;
      if(age > 0.0 && age < 6.0){
       vec2 a = uTrail[i].xy;
       vec2 b = uTrail[i+1].xy;
       vec2 ab = b - a;
       float abLen2 = dot(ab, ab);
       float seg = clamp(dot(vWorldPos.xz - a, ab) / max(abLen2, 0.01), 0.0, 1.0) * step(0.001, uTrail[i+1].z);
       float dTrail = length(vWorldPos.xz - mix(a, b, seg));
       float wTrail = halfB * 0.65 + age * 1.15;
       foam += (1.0 - smoothstep(wTrail * 0.3, wTrail, dTrail)) * (1.0 - age / 6.0) * 0.35;
      }
     }
    }
   }

   if(foam > 0.01){
    float foamTex = skyNoise(vWorldPos.xz * 1.45 + vec2(T * 0.3, T * 0.2));
    foam = clamp(foam * smoothstep(0.25, 0.72, foamTex + foam * 0.35), 0.0, 0.92);
   }

   vec3 col = mix(waterBody, reflCol, fresnel) + specCol * (1.0 - foam * 0.7);
   vec3 foamCol = mix(vec3(0.62, 0.72, 0.78), vec3(0.95, 0.98, 1.0), clamp(dot(N, sunD) * 0.5 + 0.5, 0.0, 1.0)) * (uMie * 0.25 + 0.75);
   col = mix(col, foamCol, foam);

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
 get segs() { return currentSegs; },
 setSeaDetail(segs) {
  if (currentSegs === segs) return;
  currentSegs = segs;
  water.geometry = getSeaGeo(segs);
 },
 resetTrail: () => {
  trail.forEach(t => t.set(0, 0, 0));
  oceanUniforms.uTrailBox.value.set(1e6, 1e6, -1e6, -1e6);
 },
 setReflSize: sz => reflRT.setSize(sz, sz)
};
})();
