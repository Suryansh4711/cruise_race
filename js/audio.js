// Zero-dependency procedural Web Audio API sound engine: engine, collisions, splashes, UI clicks, and ambient pad
(()=>{
const AC = window.AudioContext || window.webkitAudioContext;
let ctx = null, masterG = null, musicG = null, engineG = null, fxG = null;
let engOsc1 = null, engOsc2 = null, engFilt = null, engOut = null;
let noiseBuf = null, padStarted = false, unlocked = false;

function makeNoiseBuffer(ac) {
 const len = ac.sampleRate * 2;
 const buf = ac.createBuffer(1, len, ac.sampleRate);
 const d = buf.getChannelData(0);
 for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
 return buf;
}

function init() {
 if (ctx || !AC) return;
 ctx = new AC();
 masterG = ctx.createGain();
 musicG = ctx.createGain();
 engineG = ctx.createGain();
 fxG = ctx.createGain();

 musicG.connect(masterG);
 engineG.connect(masterG);
 fxG.connect(masterG);
 masterG.connect(ctx.destination);

 noiseBuf = makeNoiseBuffer(ctx);

 // Engine synthesizer: sawtooth + triangle sub -> lowpass -> engine gain
 engOsc1 = ctx.createOscillator();
 engOsc2 = ctx.createOscillator();
 engOsc1.type = 'sawtooth';
 engOsc2.type = 'triangle';
 engOsc1.frequency.value = 48;
 engOsc2.frequency.value = 24;

 const subG = ctx.createGain();
 subG.gain.value = 0.65;
 engFilt = ctx.createBiquadFilter();
 engFilt.type = 'lowpass';
 engFilt.frequency.value = 160;
 engFilt.Q.value = 1.4;

 engOut = ctx.createGain();
 engOut.gain.value = 0.0;

 engOsc1.connect(engFilt);
 engOsc2.connect(subG);
 subG.connect(engFilt);
 engFilt.connect(engOut);
 engOut.connect(engineG);
 engOsc1.start();
 engOsc2.start();

 startPad();
 applySettings(window.settings || {});
}

function startPad() {
 if (!ctx || padStarted) return;
 padStarted = true;
 const notes = [130.81, 196.0, 293.66, 329.63]; // C3, G3, D4, E4
 const padFilt = ctx.createBiquadFilter();
 padFilt.type = 'lowpass';
 padFilt.frequency.value = 380;
 const padGain = ctx.createGain();
 padGain.gain.value = 0.09;
 padFilt.connect(padGain);
 padGain.connect(musicG);

 notes.forEach((f, idx) => {
  const o = ctx.createOscillator();
  o.type = idx < 2 ? 'sine' : 'triangle';
  o.frequency.value = f;
  o.detune.value = (idx % 2 ? 4 : -4);
  const g = ctx.createGain();
  g.gain.value = idx < 2 ? 0.32 : 0.16;
  o.connect(g);
  g.connect(padFilt);
  o.start();
 });

 // Slow LFO filter sweep
 const lfo = ctx.createOscillator();
 lfo.frequency.value = 0.08;
 const lfoG = ctx.createGain();
 lfoG.gain.value = 140;
 lfo.connect(lfoG);
 lfoG.connect(padFilt.frequency);
 lfo.start();
}

function unlock() {
 if (!ctx) init();
 if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
 unlocked = true;
}

function applySettings(S) {
 if (!ctx) return;
 const now = ctx.currentTime;
 const m = Math.max(0, Math.min(1, S.master ?? 1));
 masterG.gain.setTargetAtTime(m, now, 0.04);
 musicG.gain.setTargetAtTime(Math.max(0, Math.min(1, S.music ?? 0.6)), now, 0.06);
 engineG.gain.setTargetAtTime(Math.max(0, Math.min(1, S.engine ?? 0.7)), now, 0.05);
 fxG.gain.setTargetAtTime(Math.max(0, Math.min(1, S.fx ?? 0.8)), now, 0.04);
}

function updateEngine(thr, speed, boost, isPaused) {
 if (!ctx || !unlocked || ctx.state !== 'running') return;
 const now = ctx.currentTime;
 if (isPaused) {
  engOut.gain.setTargetAtTime(0.0, now, 0.08);
  return;
 }
 const t = Math.min(1.2, Math.abs(thr));
 const spd = Math.min(1.0, speed / 26);
 const b = boost ? 1.22 : 1.0;
 const freq = (44 + t * 48 + spd * 34) * b;
 engOsc1.frequency.setTargetAtTime(freq, now, 0.06);
 engOsc2.frequency.setTargetAtTime(freq * 0.5, now, 0.06);
 engFilt.frequency.setTargetAtTime((150 + t * 320 + spd * 220) * b, now, 0.06);
 engOut.gain.setTargetAtTime(0.045 + t * 0.11 + (boost ? 0.04 : 0), now, 0.06);
}

function hit(intensity = 1) {
 if (!ctx || ctx.state !== 'running') return;
 const now = ctx.currentTime;
 const k = Math.max(0.25, Math.min(1.5, intensity));

 // Low hull thud
 const o = ctx.createOscillator(), g = ctx.createGain();
 o.type = 'sine';
 o.frequency.setValueAtTime(115, now);
 o.frequency.exponentialRampToValueAtTime(32, now + 0.22);
 g.gain.setValueAtTime(0.32 * k, now);
 g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
 o.connect(g); g.connect(fxG);
 o.start(now); o.stop(now + 0.25);

 // Splash burst
 splash(k * 0.8);
}

function boom() {
 if (!ctx || ctx.state !== 'running') return;
 const now = ctx.currentTime;
 const o = ctx.createOscillator(), g = ctx.createGain();
 o.type = 'triangle';
 o.frequency.setValueAtTime(88, now);
 o.frequency.exponentialRampToValueAtTime(22, now + 0.45);
 g.gain.setValueAtTime(0.45, now);
 g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
 o.connect(g); g.connect(fxG);
 o.start(now); o.stop(now + 0.5);

 if (noiseBuf) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(950, now); f.frequency.exponentialRampToValueAtTime(180, now + 0.45);
  const ng = ctx.createGain(); ng.gain.setValueAtTime(0.36, now); ng.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
  src.connect(f); f.connect(ng); ng.connect(fxG);
  src.start(now); src.stop(now + 0.48);
 }
}

function splash(intensity = 0.6) {
 if (!ctx || !noiseBuf || ctx.state !== 'running') return;
 const now = ctx.currentTime;
 const k = Math.max(0.15, Math.min(1.2, intensity));
 const src = ctx.createBufferSource(); src.buffer = noiseBuf;
 const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 680; f.Q.value = 0.9;
 const g = ctx.createGain(); g.gain.setValueAtTime(0.18 * k, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
 src.connect(f); f.connect(g); g.connect(fxG);
 src.start(now); src.stop(now + 0.3);
}

function click() {
 if (!ctx || ctx.state !== 'running') return;
 const now = ctx.currentTime;
 const o = ctx.createOscillator(), g = ctx.createGain();
 o.type = 'triangle';
 o.frequency.setValueAtTime(720, now);
 o.frequency.exponentialRampToValueAtTime(420, now + 0.035);
 g.gain.setValueAtTime(0.1, now);
 g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
 o.connect(g); g.connect(fxG);
 o.start(now); o.stop(now + 0.045);
}

window.AUDIO = { unlock, apply: applySettings, updateEngine, hit, boom, splash, click };
})();
