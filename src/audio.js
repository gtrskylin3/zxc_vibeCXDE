const ctx = new AudioContext(),
  master = ctx.createGain(),
  music = ctx.createGain(),
  fx = ctx.createGain();
master.connect(ctx.destination);
music.connect(master);
fx.connect(master);
let muted = false,
  voice,
  clips = {};
const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
const data = noise.getChannelData(0);
for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
for (const file of [
  "attack",
  "hero_die",
  "enemy_die",
  "pudge_voice",
  "end_of_wave",
  "requiem",
  "shadowraze",
])
  fetch(window.files?.[file] ?? "./" + file + ".mp3")
    .then((r) => r.arrayBuffer())
    .then((a) => ctx.decodeAudioData(a))
    .then((b) => (clips[file] = b));
const $ = (id) => document.getElementById(id);
function volumes() {
  master.gain.value = muted ? 0 : 0.65;
  music.gain.value = $("music").value * 0.005;
  fx.gain.value = $("effects").value * 0.01;
}
$("music").oninput = $("effects").oninput = volumes;
$("sound").onclick = () => {
  muted = !muted;
  $("sound").classList.toggle("muted", muted);
  volumes();
};
volumes();
export function say(name) {
  if (!clips[name]) return;
  if (name !== "enemy_die") voice?.stop();
  let source = ctx.createBufferSource(),
    g = ctx.createGain();
  source.buffer = clips[name];
  source.connect(g);
  g.connect(fx);
  g.gain.value =
    name === "end_of_wave" ? 0.55 : name === "enemy_die" ? 0.65 : 0.95;
  if (name !== "enemy_die") voice = source;
  if (name !== "pudge_voice" && name !== "end_of_wave")
    source.playbackRate.value = 0.93 + Math.random() * 0.15;
  // attack.mp3 has a second transient at 4.1 s. End in the quiet gap.
  if (name === "attack") source.start(0, 0, 2);
  else source.start();
}
function sound(type, f, end, t, d, level, bus = music) {
  let src,
    g = ctx.createGain();
  if (type === "noise") {
    src = ctx.createBufferSource();
    src.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = f;
    src.connect(filter);
    filter.connect(g);
  } else {
    src = ctx.createOscillator();
    src.type = type;
    src.frequency.setValueAtTime(f, t);
    src.frequency.exponentialRampToValueAtTime(end, t + d * 0.72);
    src.connect(g);
  }
  g.connect(bus);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(level, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  src.start(t);
  src.stop(t + d);
}
export function shot() {
  let t = ctx.currentTime;
  sound("noise", 1400, 0, t, 0.29, 1.8, fx);
  sound("noise", 4600, 0, t, 0.1, 0.8, fx);
  sound("triangle", 220, 36, t, 0.24, 1.35, fx);
}
export function click(f = 750) {
  sound("noise", f, 0, ctx.currentTime, 0.135, 1, fx);
}
const mainTrack = new Audio(
  window.files?.background_music ?? "./background_music.mp3",
);
const ghoulTrack = new Audio(window.files?.ghoul_music ?? "./ghoul_music.mp3");
for (const song of [mainTrack, ghoulTrack]) {
  song.loop = true;
  ctx.createMediaElementSource(song).connect(music);
}
let track = mainTrack,
  running = false;
export function ghoulMusic(on) {
  const next = on ? ghoulTrack : mainTrack;
  if (next === track) return;
  track.pause();
  track = next;
  if (on) track.currentTime = 0;
  if (running) track.play().catch(console.warn);
}
export function soundtrack(on) {
  running = on;
  if (on) {
    ctx.resume();
    track.play().catch(console.warn);
  } else {
    track.pause();
    voice?.stop();
  }
}

let flameLoop;
export function roar(on) {
  if (on === Boolean(flameLoop)) return;
  if (!on) {
    flameLoop.stop();
    flameLoop = null;
    return;
  }
  flameLoop = ctx.createBufferSource();
  flameLoop.buffer = noise;
  flameLoop.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 720;
  flameLoop.connect(filter).connect(fx);
  flameLoop.start();
}

export function whoosh(teleport) {
  const t = ctx.currentTime;
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain();
  src.buffer = noise;
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(teleport ? 420 : 1900, t);
  filter.frequency.exponentialRampToValueAtTime(
    teleport ? 5200 : 130,
    t + 0.29,
  );
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.68, t + 0.1);
  gain.gain.linearRampToValueAtTime(0, t + 0.34);
  src.connect(filter).connect(gain).connect(fx);
  src.start(t);
  src.stop(t + 0.34);
}

let requiemClip;
export function requiemSound(on, offset = 0) {
  requiemClip?.stop();
  requiemClip = null;
  if (!on || !clips.requiem) return;
  requiemClip = ctx.createBufferSource();
  requiemClip.buffer = clips.requiem;
  requiemClip.connect(fx);
  requiemClip.start(0, offset);
}

export function razeSound() {
  if (!clips.shadowraze) return;
  const source = ctx.createBufferSource();
  source.buffer = clips.shadowraze;
  source.connect(fx);
  source.start();
}
