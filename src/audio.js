const ctx = new AudioContext(),
  master = ctx.createGain(),
  music = ctx.createGain(),
  fx = ctx.createGain();
master.connect(ctx.destination);
music.connect(master);
fx.connect(master);
let muted = false,
  beat = 0,
  next = 0,
  timer,
  voice,
  clips = {};
const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
const data = noise.getChannelData(0);
for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
for (const file of ["attack", "hero_die", "enemy_die"])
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
  g.gain.value = name === "enemy_die" ? 0.65 : 0.95;
  if (name !== "enemy_die") voice = source;
  source.playbackRate.value = 0.93 + Math.random() * 0.15;
  source.start();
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
function tick() {
  if (next < ctx.currentTime) next = ctx.currentTime;
  while (next < ctx.currentTime + 0.14) {
    const n = beat % 16,
      bar = Math.floor(beat / 16) % 8,
      t = next,
      root = [46.25, 46.25, 55, 49, 46.25, 41.2, 55, 49][bar];
    if ([0, 6, 10, 13].includes(n)) {
      sound("sine", 175, 36, t, 0.31, 1.25);
      sound("triangle", root * 1.08, root, t + 0.026, 0.61, 0.89);
      sound("sawtooth", root, root, t + 0.03, 0.46, 0.17);
    }
    if (n % 8 === 4) {
      sound("noise", 1800, 0, t, 0.26, 0.95);
      sound("sine", 255, 146, t, 0.16, 0.48);
    }
    if (n % 2 === 0 || n > 12)
      sound("noise", 9200, 0, t, n === 10 ? 0.23 : 0.078, 0.34);
    let note = [
      0,
      null,
      null,
      12,
      null,
      7,
      3,
      null,
      0,
      null,
      15,
      null,
      null,
      7,
      null,
      bar % 2 ? 1 : null,
    ][n];
    if (note !== null) {
      let f = root * 8 * 2 ** (note / 12);
      for (let delay of [0, 0.345])
        for (let ratio of [1, 1.485])
          sound(
            "square",
            f * ratio,
            f * ratio,
            t + delay,
            0.24,
            delay ? 0.022 : 0.093,
          );
    }
    beat++;
    next += 60 / 132 / 4;
  }
}
export function soundtrack(on) {
  clearInterval(timer);
  if (on) {
    ctx.resume();
    next = ctx.currentTime;
    tick();
    timer = setInterval(tick, 55);
  } else voice?.stop();
}
