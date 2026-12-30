// Unified single-pipeline cinematic post-processing: HDR -> Bloom -> ACES Filmic -> Color Grading -> sRGB
(()=>{
const isWebGL2 = R.capabilities.isWebGL2;
const rtType = isWebGL2 ? THREE.HalfFloatType : THREE.UnsignedByteType;

const hdrRT = new THREE.WebGLRenderTarget(innerWidth, innerHeight, {
 minFilter: THREE.LinearFilter,
 magFilter: THREE.LinearFilter,
 format: THREE.RGBAFormat,
 type: rtType,
 depthBuffer: true,
 stencilBuffer: false
});

const bloomRT1 = new THREE.WebGLRenderTarget(Math.max(1, innerWidth >> 2), Math.max(1, innerHeight >> 2), {
 minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: rtType
});
const bloomRT2 = new THREE.WebGLRenderTarget(Math.max(1, innerWidth >> 2), Math.max(1, innerHeight >> 2), {
 minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: rtType
});

const postScene = new THREE.Scene();
const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quadGeo = new THREE.PlaneGeometry(2, 2);

const brightMat = new THREE.ShaderMaterial({
 depthTest: false, depthWrite: false,
 uniforms: { tDiffuse: { value: hdrRT.texture }, uThresh: { value: 1.15 } },
 vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.0);}`,
 fragmentShader: `
  uniform sampler2D tDiffuse; uniform float uThresh; varying vec2 vUv;
  void main(){
   vec3 c = texture2D(tDiffuse, vUv).rgb;
   float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
   float w = smoothstep(uThresh, uThresh + 0.8, lum);
   gl_FragColor = vec4(c * w, 1.0);
  }
 `
});

const blurMat = new THREE.ShaderMaterial({
 depthTest: false, depthWrite: false,
 uniforms: { tDiffuse: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } },
 vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.0);}`,
 fragmentShader: `
  uniform sampler2D tDiffuse; uniform vec2 uDir; varying vec2 vUv;
  void main(){
   vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.227027;
   vec2 off1 = uDir * 1.384615;
   vec2 off2 = uDir * 3.230769;
   sum += (texture2D(tDiffuse, vUv + off1).rgb + texture2D(tDiffuse, vUv - off1).rgb) * 0.316216;
   sum += (texture2D(tDiffuse, vUv + off2).rgb + texture2D(tDiffuse, vUv - off2).rgb) * 0.070270;
   gl_FragColor = vec4(sum, 1.0);
  }
 `
});

const compMat = new THREE.ShaderMaterial({
 depthTest: false, depthWrite: false,
 uniforms: {
  tDiffuse: { value: hdrRT.texture },
  tBloom: { value: bloomRT1.texture },
  uExposure: { value: 1.05 },
  uBloom: { value: 0.28 },
  uVignette: { value: 0.22 },
  uSaturation: { value: 1.08 },
  uContrast: { value: 1.04 }
 },
 vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position,1.0);}`,
 fragmentShader: `
  uniform sampler2D tDiffuse, tBloom;
  uniform float uExposure, uBloom, uVignette, uSaturation, uContrast;
  varying vec2 vUv;

  vec3 aces(vec3 x){
   const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
   return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
  }

  void main(){
   vec3 hdr = texture2D(tDiffuse, vUv).rgb;
   vec3 bloom = texture2D(tBloom, vUv).rgb;
   vec3 col = (hdr + bloom * uBloom) * uExposure;

   // ACES Filmic tone mapping
   col = aces(col);

   // Subtle contrast & saturation grading
   float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
   col = mix(vec3(lum), col, uSaturation);
   col = clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);

   // Subtle cinematic vignette
   vec2 d = vUv - 0.5;
   col *= 1.0 - dot(d, d) * uVignette;

   // Linear to sRGB
   col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
   gl_FragColor = vec4(col, 1.0);
  }
 `
});

const quad = new THREE.Mesh(quadGeo, compMat);
postScene.add(quad);

function resize() {
 const pr = R.getPixelRatio();
 const w = Math.max(1, Math.floor(innerWidth * pr));
 const h = Math.max(1, Math.floor(innerHeight * pr));
 hdrRT.setSize(w, h);
 const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2);
 bloomRT1.setSize(bw, bh);
 bloomRT2.setSize(bw, bh);
}
addEventListener('resize', resize);
resize();

window.POST = {
 resize,
 render(drawFn, sc, c) {
  const gfx = (window.settings && settings.gfx) || 'high';
  if (gfx === 'low' || !isWebGL2) {
   SKY.domeMat.uniforms.uToneMap.value = 1.0;
   OCEAN_SYS.uniforms.uToneMap.value = 1.0;
   R.toneMapping = THREE.ACESFilmicToneMapping;
   R.outputEncoding = THREE.sRGBEncoding;
   R.setRenderTarget(null);
   drawFn(sc, c);
   return;
  }

  SKY.domeMat.uniforms.uToneMap.value = 0.0;
  OCEAN_SYS.uniforms.uToneMap.value = 0.0;
  R.toneMapping = THREE.NoToneMapping;
  R.outputEncoding = THREE.LinearEncoding;

  // 1. Render main scene to linear HDR target
  R.setRenderTarget(hdrRT);
  R.clear();
  drawFn(sc, c);

  // 2. Bloom pass (medium/high/ultra)
  const useBloom = gfx !== 'low';
  if (useBloom) {
   const prevShadow = R.shadowMap.enabled;
   R.shadowMap.enabled = false;
   quad.material = brightMat;
   R.setRenderTarget(bloomRT1);
   drawFn(postScene, postCam);

   const bw = bloomRT1.width, bh = bloomRT1.height;
   quad.material = blurMat;
   blurMat.uniforms.tDiffuse.value = bloomRT1.texture;
   blurMat.uniforms.uDir.value.set(1.0 / bw, 0.0);
   R.setRenderTarget(bloomRT2);
   drawFn(postScene, postCam);

   blurMat.uniforms.tDiffuse.value = bloomRT2.texture;
   blurMat.uniforms.uDir.value.set(0.0, 1.0 / bh);
   R.setRenderTarget(bloomRT1);
   drawFn(postScene, postCam);
   R.shadowMap.enabled = prevShadow;
  }

  // 3. Final composite to screen
  quad.material = compMat;
  compMat.uniforms.uExposure.value = R.toneMappingExposure || 1.05;
  compMat.uniforms.uBloom.value = gfx === 'ultra' ? 0.34 : gfx === 'high' ? 0.28 : 0.18;
  compMat.uniforms.uVignette.value = gfx === 'ultra' ? 0.24 : 0.18;
  R.setRenderTarget(null);
  drawFn(postScene, postCam);
 }
};
})();
