// Physically-inspired atmospheric sky, sun, clouds, lighting presets, and IBL
(()=>{
const PRESETS = {
 clear: {
  label: 'Clear daytime',
  sunDir: [0.52, 0.56, 0.64],
  zenith: [0.08, 0.28, 0.68],
  horizon: [0.58, 0.78, 0.92],
  sunColor: 0xfff2dc,
  sunIntensity: 2.7,
  hemiSky: 0x9cd2f7,
  hemiGround: 0x164559,
  hemiIntensity: 0.72,
  fogColor: 0x96c2d8,
  fogDensity: 0.0018,
  cloudCover: 0.42,
  cloudDensity: 0.68,
  cloudLit: [1.0, 0.97, 0.92],
  cloudShade: [0.46, 0.56, 0.68],
  mie: [1.0, 0.85, 0.62],
  mieStrength: 0.42,
  exposure: 1.05,
  waterDeep: [0.008, 0.055, 0.11],
  waterShallow: [0.02, 0.22, 0.28],
  skyDark: 1.0
 },
 golden: {
  label: 'Golden hour',
  sunDir: [0.64, 0.21, 0.74],
  zenith: [0.09, 0.20, 0.48],
  horizon: [0.92, 0.58, 0.34],
  sunColor: 0xffb36b,
  sunIntensity: 2.9,
  hemiSky: 0xffcaa0,
  hemiGround: 0x1c3244,
  hemiIntensity: 0.62,
  fogColor: 0xc98b63,
  fogDensity: 0.0024,
  cloudCover: 0.48,
  cloudDensity: 0.72,
  cloudLit: [1.0, 0.74, 0.46],
  cloudShade: [0.34, 0.30, 0.40],
  mie: [1.0, 0.62, 0.28],
  mieStrength: 0.85,
  exposure: 1.02,
  waterDeep: [0.006, 0.035, 0.075],
  waterShallow: [0.03, 0.15, 0.18],
  skyDark: 0.95
 },
 sunset: {
  label: 'Sunset',
  sunDir: [0.66, 0.085, 0.75],
  zenith: [0.05, 0.09, 0.26],
  horizon: [0.88, 0.34, 0.22],
  sunColor: 0xff7742,
  sunIntensity: 2.45,
  hemiSky: 0xe6846c,
  hemiGround: 0x111d2c,
  hemiIntensity: 0.52,
  fogColor: 0x9c574e,
  fogDensity: 0.0028,
  cloudCover: 0.52,
  cloudDensity: 0.76,
  cloudLit: [1.0, 0.48, 0.26],
  cloudShade: [0.20, 0.17, 0.28],
  mie: [1.0, 0.42, 0.18],
  mieStrength: 1.05,
  exposure: 1.05,
  waterDeep: [0.004, 0.022, 0.055],
  waterShallow: [0.025, 0.10, 0.14],
  skyDark: 0.88
 },
 overcast: {
  label: 'Overcast',
  sunDir: [0.38, 0.62, 0.68],
  zenith: [0.28, 0.35, 0.42],
  horizon: [0.58, 0.65, 0.70],
  sunColor: 0xdbe6ef,
  sunIntensity: 1.35,
  hemiSky: 0xaabcc7,
  hemiGround: 0x223640,
  hemiIntensity: 0.92,
  fogColor: 0x8ea0aa,
  fogDensity: 0.0038,
  cloudCover: 0.78,
  cloudDensity: 0.92,
  cloudLit: [0.82, 0.86, 0.90],
  cloudShade: [0.42, 0.48, 0.54],
  mie: [0.78, 0.84, 0.90],
  mieStrength: 0.22,
  exposure: 1.0,
  waterDeep: [0.012, 0.045, 0.070],
  waterShallow: [0.035, 0.13, 0.15],
  skyDark: 0.82
 }
};

const SKY_GLSL = `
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
float skyFbm(vec2 p){
 float v = 0.0, a = 0.5;
 mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
 for(int i = 0; i < 4; i++){
  v += a * skyNoise(p);
  p = rot * p * 2.05;
  a *= 0.5;
 }
 return v;
}
vec3 evalSky(
 vec3 d, vec3 sunD, vec3 zenithCol, vec3 horizonCol,
 vec3 cloudLit, vec3 cloudShade, vec3 mieCol,
 float cloudCover, float cloudDensity, float mieStrength, float timeSec, float includeSun
){
 float h = clamp(d.y, 0.0, 1.0);
 float sunDot = max(dot(d, sunD), 0.0);
 // Rayleigh-style vertical gradient + horizon scatter
 float grad = pow(max(h, 1e-4), 0.42);
 vec3 col = mix(horizonCol, zenithCol, grad);
 // Warm/bright Mie scattering around the sun
 float horizonFactor = pow(max(1.0 - h, 1e-4), 2.5);
 col += mieCol * pow(max(sunDot, 1e-4), 5.0) * (0.28 + 0.72 * horizonFactor) * mieStrength;

 // Multi-octave procedural clouds projected onto sky plane
 if(d.y > 0.005){
  vec2 uv = d.xz / (d.y + 0.16);
  vec2 wind = vec2(timeSec * 0.008, timeSec * 0.003);
  float baseN = skyFbm(uv * 1.15 + wind);
  float detailN = skyFbm(uv * 2.8 - wind * 1.4 + baseN * 0.6);
  float n = mix(baseN, detailN, 0.42);
  float thresh = 1.0 - cloudCover;
  float cMask = smoothstep(thresh - 0.18, thresh + 0.24, n);
  float horizonFade = smoothstep(0.005, 0.14, d.y);
  // Sunlit cloud rim & self-shadowing
  float lightTerm = clamp(0.35 + 0.65 * pow(max(sunDot, 1e-4), 2.5) + (1.0 - detailN) * 0.35, 0.0, 1.0);
  vec3 cCol = mix(cloudShade, cloudLit, lightTerm);
  // Silver lining near sun
  cCol += mieCol * pow(max(sunDot, 1e-4), 12.0) * (1.0 - cMask * 0.4) * 0.55 * mieStrength;
  col = mix(col, cCol, cMask * horizonFade * cloudDensity);
 }

 // Below-horizon atmospheric mirror for smooth sea-sky blending
 if(d.y < 0.0){
  col = mix(horizonCol, zenithCol * 0.35, clamp(-d.y * 3.0, 0.0, 1.0));
 }

 // Crisp visible sun disc + corona (with safe pow base >= 1e-4)
 if(includeSun > 0.5){
  float disc = smoothstep(0.99935, 0.99972, sunDot);
  float corona = pow(max(sunDot, 1e-4), 180.0) * 1.4;
  float glare = pow(max(sunDot, 1e-4), 28.0) * 0.22 * mieStrength;
  vec3 sunGlow = mieCol * (corona + glare) + vec3(1.0, 0.97, 0.92) * disc * 9.0;
  col += sunGlow * smoothstep(-0.04, 0.03, d.y);
 }
 return col;
}
`;

const skyUniforms = {
 uSunDir: { value: new THREE.Vector3(0.52, 0.56, 0.64).normalize() },
 uZenith: { value: new THREE.Color(0.08, 0.28, 0.68) },
 uHorizon: { value: new THREE.Color(0.58, 0.78, 0.92) },
 uCloudLit: { value: new THREE.Color(1.0, 0.97, 0.92) },
 uCloudShade: { value: new THREE.Color(0.46, 0.56, 0.68) },
 uMie: { value: new THREE.Color(1.0, 0.85, 0.62) },
 uCloudCover: { value: 0.42 },
 uCloudDensity: { value: 0.68 },
 uMieStrength: { value: 0.42 },
 uTime: { value: 0.0 },
 uToneMap: { value: 0.0 }
};

function makeSkyMaterial(toneMapDefault) {
 return new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  uniforms: {
   uSunDir: skyUniforms.uSunDir,
   uZenith: skyUniforms.uZenith,
   uHorizon: skyUniforms.uHorizon,
   uCloudLit: skyUniforms.uCloudLit,
   uCloudShade: skyUniforms.uCloudShade,
   uMie: skyUniforms.uMie,
   uCloudCover: skyUniforms.uCloudCover,
   uCloudDensity: skyUniforms.uCloudDensity,
   uMieStrength: skyUniforms.uMieStrength,
   uTime: skyUniforms.uTime,
   uToneMap: { value: toneMapDefault }
  },
  vertexShader: `
   varying vec3 vDir;
   void main(){
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
   }
  `,
  fragmentShader: `
   uniform vec3 uSunDir, uZenith, uHorizon, uCloudLit, uCloudShade, uMie;
   uniform float uCloudCover, uCloudDensity, uMieStrength, uTime, uToneMap;
   varying vec3 vDir;
   ${SKY_GLSL}
   void main(){
    vec3 col = evalSky(
     normalize(vDir), normalize(uSunDir), uZenith, uHorizon,
     uCloudLit, uCloudShade, uMie, uCloudCover, uCloudDensity, uMieStrength, uTime, 1.0
    );
    gl_FragColor = vec4(col, 1.0);
    if(uToneMap > 0.5){
     #include <tonemapping_fragment>
     #include <encodings_fragment>
    }
   }
  `
 });
}

// Replace dome & environment scene sky materials cleanly
cam.far = 2200;
cam.updateProjectionMatrix();

const newDomeMat = makeSkyMaterial(0.0);
const envSkyMat = makeSkyMaterial(0.0);
dome.geometry.dispose();
dome.geometry = new THREE.SphereGeometry(1200, 48, 24);
dome.material = newDomeMat;
dome.visible = true;
dome.frustumCulled = false;

es.clear();
const esDome = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), envSkyMat);
es.add(esDome);

let hemiLight = null;
scene.traverse(o => { if (o.isHemisphereLight) hemiLight = o; });
if (!hemiLight) {
 hemiLight = new THREE.HemisphereLight(0x9cd2f7, 0x164559, 0.72);
 scene.add(hemiLight);
}

const pmrem = new THREE.PMREMGenerator(R);
pmrem.compileEquirectangularShader();
let currentEnvRT = null;

function rebuildEnvMap() {
 const rt = pmrem.fromScene(es, 0.02);
 if (currentEnvRT) currentEnvRT.dispose();
 currentEnvRT = rt;
 scene.environment = rt.texture;
}

let activePreset = 'clear';
function applySkyPreset(name) {
 const key = PRESETS[name] ? name : 'clear';
 activePreset = key;
 const p = PRESETS[key];
 sunDir.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
 skyUniforms.uSunDir.value.copy(sunDir);
 skyUniforms.uZenith.value.setRGB(...p.zenith);
 skyUniforms.uHorizon.value.setRGB(...p.horizon);
 skyUniforms.uCloudLit.value.setRGB(...p.cloudLit);
 skyUniforms.uCloudShade.value.setRGB(...p.cloudShade);
 skyUniforms.uMie.value.setRGB(...p.mie);
 skyUniforms.uCloudCover.value = p.cloudCover;
 skyUniforms.uCloudDensity.value = p.cloudDensity;
 skyUniforms.uMieStrength.value = p.mieStrength;

 sun.color.setHex(p.sunColor);
 sun.intensity = p.sunIntensity;
 hemiLight.color.setHex(p.hemiSky);
 hemiLight.groundColor.setHex(p.hemiGround);
 hemiLight.intensity = p.hemiIntensity;

 scene.background = new THREE.Color(p.fogColor);
 scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
 R.toneMappingExposure = p.exposure;

 rebuildEnvMap();
 if (window.onSkyPresetChange) window.onSkyPresetChange(key, p);
}

window.SKY = {
 PRESETS,
 GLSL: SKY_GLSL,
 uniforms: skyUniforms,
 domeMat: newDomeMat,
 getPreset: () => activePreset,
 getPresetData: () => PRESETS[activePreset],
 setPreset: applySkyPreset,
 update: t => { skyUniforms.uTime.value = t; }
};

// Initialize default clear daytime sky immediately (fixes Title screen black sky!)
applySkyPreset('clear');
})();
