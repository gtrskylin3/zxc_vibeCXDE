import {
  initOnline,
  readyToPlay,
  prepareRaid,
  starting,
  abandonRaid,
  finishRaid,
  countKill,
} from "./online.js";
import { beginRating, creditPudge, ratingResult } from "./rating.js";
import { makeGhouls } from "./ghouls.js";
import { makeSword, blink, unlockBlink, updateBlink } from "./rewards.js";
import { makeFlame } from "./flame.js";
import { abilities, razes, tickSlow } from "./abilities.js";
import { makeShadowraze } from "./shadowraze.js";
import { makeRequiem } from "./requiem.js";
import { setFear } from "./soulsFx.js";
import { makeBlood } from "./blood.js";
import { setupFullscreen } from "./fullscreen.js";
import { createTouchControls } from "./touch.js";
import {
  beginRaid,
  enemyName,
  frag,
  expire,
  gameOver,
  makeWeather,
  makeBoss,
} from "./raid.js";
import { weaponSlot, makeLoot } from "./items.js";
import { say, shot, click, soundtrack } from "./audio.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
let mobile = matchMedia("(pointer: coarse)").matches;
function inputMode(useTouch) {
  mobile = useTouch;
  document.body.classList.toggle("mobile", mobile);
}
inputMode(mobile);
beginRating();
initOnline();
if (!mobile) document.getElementById("nickname").focus();
const V = T.Vector3,
  renderer = new T.WebGLRenderer({ antialias: true, alpha: true }),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(42, innerWidth / innerHeight, 0.025, 120);
document.body.prepend(renderer.domElement);
scene.add(cam);
renderer.setSize(innerWidth, innerHeight);
const sun = new T.DirectionalLight(0xffe6cc, 2),
  rim = new T.DirectionalLight(0xff2710, 7),
  blue = new T.DirectionalLight(0x9bdcff, 4),
  ambient = new T.HemisphereLight(0xc0deff, 0xa13d28, 1);
sun.position.set(-4, 6, 3);
rim.position.set(3, 2, -3);
blue.position.set(-4, 2, -1);
scene.add(sun, rim, blue, ambient);
const loadLabel = document.getElementById("label");
function loadError(error) {
  loadLabel.textContent = "ОШИБКА ЗАГРУЗКИ";
  throw error;
}
loadLabel.textContent = "ПУДЖ…";
const base = (
  await new GLTFLoader()
    .loadAsync(window.files?.model ?? "./pudge_dota_2.glb")
    .catch(loadError)
).scene;
base.updateMatrixWorld(true);
let bounds = new T.Box3().setFromObject(base, true);
let scale = 2.8 / bounds.getSize(new V()).y;
base.scale.multiplyScalar(scale);
base.position.y -= bounds.min.y * scale;
let hero = new T.Group();
hero.add(base);
scene.add(hero);
scene.updateMatrixWorld(true);
const $ = (id) => document.getElementById(id);
const rand = Math.random,
  pi = Math.PI;
function art(w, h, draw) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"));
  return c;
}
function backdrop() {
  const sky = art(1600, 900, (c) => {
    c.fillStyle = "#160f17";
    c.fillRect(0, 0, 1600, 900);
    let g = c.createRadialGradient(1130, 390, 50, 1130, 390, 810);
    ["#ffac57", "#fc4519", "#a51a13", "#35101a", "#090b12"].forEach((v, i) =>
      g.addColorStop(i / 4, v),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 1600, 900);
    c.globalCompositeOperation = "overlay";
    for (let n = 5; n < 1200; n *= 2) {
      let noise = art(n, n, (q) => {
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) {
            q.fillStyle = rand() < 0.5 ? "white" : "black";
            q.fillRect(x, y, 1, 1);
          }
      });
      c.globalAlpha = n < 180 ? 0.24 : 0.11;
      c.drawImage(noise, 0, 0, 1600, 900);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
    for (let i = 0; i < 320; i++) {
      c.fillStyle = "#170f1666";
      c.fillRect(rand() * 1600, rand() * 800, rand() * 7, rand() * 4);
    }
    for (let [x, y, a, s] of [
      [730, -60, 0.34, 1],
      [1570, -80, 0.49, 1.6],
      [1420, -50, -0.24, 0.67],
      [820, -110, -0.63, 0.47],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.scale(s, s);
      c.strokeStyle = "#120e12e0";
      for (let j = 0; j < 40; j++) {
        c.lineWidth = 7;
        c.beginPath();
        c.roundRect(j % 2 ? -3 : -11, j * 35, j % 2 ? 6 : 22, 48, 10);
        c.stroke();
      }
      c.restore();
    }
  });
  $("sky").style.backgroundImage =
    "url(" + sky.toDataURL("image/jpeg", 0.91) + ")";
  $("sparks").style.backgroundImage =
    "url(" +
    art(1600, 900, (c) => {
      for (let i = 0; i < 380; i++) {
        let x = rand() * 1600,
          y = rand() ** 0.65 * 900,
          r = rand() ** 4 * 4 + 0.4;
        c.save();
        c.translate(x, y);
        c.rotate(0.3 + rand());
        c.fillStyle = i % 4 ? "#ff3e0b" : "#ffa63d";
        c.shadowBlur = r * 4;
        c.shadowColor = "red";
        c.globalAlpha = 0.25 + 0.7 * rand();
        c.fillRect(0, 0, r, r * (1 + rand() * 4));
        c.restore();
      }
    }).toDataURL() +
    ")";
  $("title").style.maskImage =
    "url(" +
    art(500, 500, (c) => {
      c.fillRect(0, 0, 500, 500);
      c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 9500; i++) {
        c.globalAlpha = rand() * 0.84;
        c.fillRect(
          rand() * 500,
          rand() * 500,
          rand() ** 5 * 5 + 0.6,
          rand() * 2,
        );
      }
    }).toDataURL() +
    ")";
}
backdrop();
base.position.y -= 0.22;
for (let [n, side] of [
  [24, "R"],
  [26, "L"],
]) {
  let m = base.getObjectByName("Object_" + n),
    hand = base.getObjectByName(side === "R" ? "wrist_R_08" : "wrist_L_029");
  const geo = m.geometry.clone(),
    p = geo.attributes.position,
    v = new V();
  for (let i = 0; i < p.count; i++) {
    m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
    p.setXYZ(i, ...v);
  }
  geo.computeVertexNormals();
  geo.center();
  m.visible = false;
  let w = new T.Mesh(geo, m.material);
  scene.add(w);
  w.rotation.y = pi / 2;
  w.rotation.x = n === 24 ? -0.25 : 1.2;
  w.position
    .copy(hand.getWorldPosition(new V()))
    .add(n === 24 ? new V(-0.53, -0.42, -0.18) : new V(0.45, -0.5, -0.06));
  hand.attach(w);
}
function rig(root) {
  let bones = {};
  root.traverse((b) => {
    if (!b.isBone) return;
    let q = b.parent.getWorldQuaternion(new T.Quaternion()).invert(),
      rest = b.quaternion.clone();
    bones[b.name.replace(/_0\d+$/, "")] = (x, y = 0, z = 0) =>
      b.quaternion
        .setFromEuler(new T.Euler(x, y, z))
        .premultiply(q)
        .multiply(q.clone().invert())
        .multiply(rest);
  });
  return (step, hit, lean = 0) => {
    bones.spine3(0.15 + lean + 0.14 * hit, 0.09 * step, -0.04 * step);
    bones.head(0.24, -0.08 * step);
    for (let s of [-1, 1]) {
      let side = s === 1 ? "L" : "R",
        swing = step * s;
      bones["thigh_" + side](swing * 0.52);
      bones["knee_" + side](Math.max(0, -swing) * 0.48);
      bones["bicep_" + side](
        -0.25 + 0.28 * swing - hit * 0.8,
        -s * (0.45 + hit * 0.55),
        -s * (0.58 - hit * 0.52),
      );
      bones["elbow_" + side](-0.5, -s * 0.45);
    }
  };
}
const pose = rig(base);
hero.rotation.y = -0.22;
sun.intensity = 1.6;
blue.intensity = 5;
rim.intensity = 13;
const red = new T.PointLight(0xff2406, 6, 5);
red.position.set(1.3, 1.7, 1.4);
scene.add(red);
let practice = false,
  playing = false,
  best = 0;
try {
  best = +localStorage.raidBest || 0;
} catch {}
function resize() {
  let a = innerWidth / innerHeight;
  renderer.setPixelRatio(
    Math.min(
      1.5,
      devicePixelRatio,
      Math.sqrt((mobile ? 921600 : 2073600) / (innerWidth * innerHeight)),
    ) * Number($("quality").value),
  );
  renderer.setSize(innerWidth, innerHeight);
  cam.aspect = a;
  cam.clearViewOffset();
  if (!playing) {
    cam.rotation.set(0, 0, 0);
    cam.position.set(0, 1.81, 2.86);
    cam.fov = 42;
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * 0.207,
      0,
      innerWidth,
      innerHeight,
    );
  }
  cam.updateProjectionMatrix();
}
window.onresize = resize;
setupFullscreen(resize);
resize();

function menuFrame(t) {
  pose(
    0.36 + Math.sin(t * 0.001) * 0.06,
    0.02,
    -0.08 + 0.024 * Math.sin(t * 0.002),
  );
  renderer.render(scene, cam);
}
menuFrame(0);
const arena = new T.Group(),
  gun = new T.Group();
scene.add(arena);
cam.add(gun);
arena.visible = gun.visible = false;
const tex = (c) => {
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
};
const stone = tex(
  art(1024, 1024, (c) => {
    c.fillStyle = "#25232a";
    c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 8; i++)
      for (let j = -1; j < 4; j++) {
        let a = 70 + rand() * 30,
          x = j * 256 + (i % 2) * 128,
          y = i * 128;
        c.fillStyle = "rgb(" + a + "," + a + "," + (a + 6) + ")";
        c.fillRect(x + 2, y + 2, 252, 124);
        c.fillStyle = "#aaa";
        c.fillRect(x + 4, y + 2, 248, 2);
      }
    for (let n = 8; n <= 1024; n *= 4) {
      let l = art(n, n, (q) => {
        for (let x = 0; x < n; x++)
          for (let y = 0; y < n; y++) {
            q.fillStyle = rand() < 0.5 ? "white" : "black";
            q.fillRect(x, y, 1, 1);
          }
      });
      c.globalCompositeOperation = "overlay";
      c.globalAlpha = 0.185;
      c.drawImage(l, 0, 0, 1024, 1024);
    }
  }),
);
stone.wrapS = stone.wrapT = T.RepeatWrapping;
stone.anisotropy = 4;
const floorMap = stone.clone();
floorMap.repeat.set(5, 5);
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  let m = new T.Mesh(geo, mat);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}
const basic = (color) => new T.MeshBasicMaterial({ color }),
  mat = (color) => new T.MeshStandardMaterial({ color });
mesh(
  arena,
  new T.PlaneGeometry(42, 42),
  new T.MeshStandardMaterial({
    color: 0xaba7b8,
    map: floorMap,
    bumpMap: floorMap,
    bumpScale: 0.22,
  }),
  0,
  0,
  0,
).rotation.x = -pi / 2;
const wall = new T.MeshStandardMaterial({ map: stone, color: 0xb1a8b8 }),
  iron = mat(0x25212b),
  lava = basic(0xff4312),
  light = basic(0xffc24b);
const batches = new Map();
function brick(material, x, y, z, w, h, d, a = 0, spike = false) {
  let g = spike ? new T.ConeGeometry(w, h, 4) : new T.BoxGeometry(w, h, d);
  g.rotateY(a);
  g.translate(x, y, z);
  if (!batches.has(material)) batches.set(material, []);
  batches.get(material).push(g);
}
const radial = tex(
  art(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.28, "#ffffff55");
    g.addColorStop(1, "#ffffff00");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  }),
);
const fire = new T.SpriteMaterial({
  map: radial,
  blending: T.AdditiveBlending,
  color: 0xff4104,
  transparent: true,
  depthWrite: false,
});
for (let i = 0; i < 4; i++) {
  let a = (i * pi) / 2;
  for (let j = -3; j <= 3; j++) {
    let x = j * 6,
      z = -21;
    function block(m, dx, y, dz, w, h, d, s) {
      let pos = new V(x + dx, y, z + dz).applyAxisAngle(new V(0, 1, 0), a);
      brick(m, ...pos, w, h, d, a, s);
      return pos;
    }
    block(wall, 0, 3, 0, 6, 6, 1);
    block(iron, 0, 6, 0, 6, 0.45, 1.5);
    block(wall, 0, 4, 0.65, 1.65, 8, 1.4);
    block(iron, 0, 7.8, 0.65, 2, 0.6, 1.9);
    block(iron, 0, 9, 0.65, 1.32, 2.4, 1, true);
    for (let k = 1; k < 6; k++) block(iron, k, 6.9, 0, 0.32, 1.6, 1, true);
    block(iron, 0, 2, 1.35, 0.8, 4, 0.45);
    block(lava, 0, 2.35, 1.59, 0.22, 3, 0.04);
    let p = block(light, 0, 3.8, 1.68, 0.34, 0.7, 0.15);
    let glow = new T.Sprite(fire);
    arena.add(glow);
    glow.position.copy(p);
    glow.scale.set(5, 7, 1);
    block(lava, 0, 0.012, 2.3, 6, 0.02, 0.1);
    block(iron, 0, 0.08, 2, 6, 0.16, 0.4);
    let h = 6 + rand() * 12;
    block(iron, 0, h / 2, -10, 5, h, 5);
    block(iron, 0, h + 4, -10, 4, 9, 5, true);
  }
}
for (let [material, parts] of batches)
  mesh(arena, mergeGeometries(parts), material);
for (let r of [6, 6.25, 17.8])
  mesh(
    arena,
    new T.RingGeometry(r, r + 0.07, 96),
    lava,
    0,
    0.014,
    0,
  ).rotation.x = -pi / 2;
const sunset = tex(
  art(16, 512, (c) => {
    let g = c.createLinearGradient(0, 0, 0, 512);
    ["#090819", "#221931", "#7a2632", "#ff5820", "#ffae60", "#591624"].forEach(
      (v, i) => g.addColorStop([0, 0.19, 0.32, 0.412, 0.48, 1][i], v),
    );
    c.fillStyle = g;
    c.fillRect(0, 0, 16, 512);
  }),
);
mesh(
  arena,
  new T.SphereGeometry(88, 40, 32),
  new T.MeshBasicMaterial({ map: sunset, side: T.BackSide, fog: false }),
);
const fog = new T.FogExp2(0x843039, 0.031);
let ash = new T.BufferGeometry(),
  pts = [];
for (let i = 0; i < 650; i++)
  pts.push(rand() * 40 - 20, rand() * 13 - 1, rand() * 40 - 20);
ash.setAttribute("position", new T.Float32BufferAttribute(pts, 3));
let embers = new T.Points(
  ash,
  new T.PointsMaterial({ color: 0xff8024, size: 0.045 }),
);
arena.add(embers);
const weather = makeWeather(arena, fog, sun, embers),
  boss = makeBoss(arena, cam, radial);
const steel = mat(0x515663),
  paint = mat(0x9c1712);
let flash = new T.Sprite(fire);
flash.position.set(0.003, 0.119, -0.674);
gun.add(flash);
let burst = new T.PointLight(0xff8a30, 0, 5);
gun.add(burst);
burst.position.set(0, 0.15, -0.75);
const knife = new T.Group();
cam.add(knife);
knife.visible = false;
loadLabel.textContent = "СНАРЯЖЕНИЕ…";
const blood = makeBlood(arena, base);
const [loot, flame, sword, ghouls, requiem] = await Promise.all([
  makeLoot(arena),
  makeFlame(arena, cam),
  makeSword(cam),
  makeGhouls(arena, cam),
  makeRequiem(arena, cam, radial),
  weaponSlot("gun", gun),
  weaponSlot("knife", knife),
]).catch(loadError);
const coils = makeShadowraze(arena, cam, tryRaze);
let dying = false;
let swordOwned = false,
  rewardTime = 0,
  weapon = 1,
  swing = 0,
  jump = 0,
  vy = 0,
  healTime = 0,
  grab = null,
  immunity = 0;
function cycle(step) {
  let slot = weapon;
  do {
    slot = ((slot - 1 + step + 4) % 4) + 1;
  } while ((slot === 3 && !flame.owned) || (slot === 4 && !swordOwned));
  equip(slot);
}
function equip(slot) {
  if (
    grab ||
    weapon === slot ||
    (slot === 3 && !flame.owned) ||
    (slot === 4 && !swordOwned)
  )
    return;
  sword.cancel();
  weapon = slot;
  aim = false;
  controls.sync(aim, weapon !== 1);
  reload = kick = swing = 0;
  cooldown = Math.max(0.16, cooldown);
  click(940);
}
window.onwheel = (e) => {
  if (playing && e.deltaY) cycle(Math.sign(e.deltaY));
};
const chain = new T.InstancedMesh(
  new T.TorusGeometry(0.065, 0.017, 5, 10),
  steel,
  160,
);
chain.frustumCulled = false;
chain.visible = false;
arena.add(chain);
const barb = mesh(
  arena,
  new T.TorusGeometry(0.18, 0.044, 8, 18, pi * 1.6),
  paint,
);
barb.visible = false;
const splash = art(960, 540, (c) => {
  for (let i = 0; i < 130; i++) {
    let x = rand() * 960,
      y = rand() * 540;
    if (Math.hypot((x - 480) / 480, (y - 270) / 270) < 0.63) continue;
    c.fillStyle = "rgba(119,0,4," + (0.28 + rand() * 0.63) + ")";
    c.beginPath();
    c.ellipse(x, y, rand() * 12 + 1, rand() * 23 + 2, 0.2, 0, pi * 2);
    c.fill();
  }
}).toDataURL();
function release() {
  grab = null;
  chain.visible = barb.visible = false;
  $("blood").classList.remove("grabbed");
  $("blood").style.backgroundImage = "";
  $("stun").textContent = "";
}
function casting() {
  return requiem.casting || coils.casting;
}
function interruptCast() {
  requiem.interrupt();
  coils.interrupt();
}
function hook(e) {
  interruptCast();
  say("pudge_voice");
  shout = Math.max(shout, 3);
  e.hooker = false;
  const origin = cam.position.clone().setY(1.65);
  const target = e.p
    .clone()
    .lerp(
      origin,
      (e.elite ? 3.4 : 1.65) / e.p.distanceTo(origin.clone().setY(0)),
    )
    .setY(1.65);
  grab = { e, origin, target, time: 0, hits: 0 };
  aim = false;
  controls.sync(false, weapon !== 1);
  reload = jump = vy = swing = 0;
  click(430);
}
function pull(dt) {
  const g = grab;
  g.time += dt;
  const { e, time, origin, target } = g;
  const arm = e.p.clone().setY(1.65);
  const look = arm.clone().sub(origin);
  yaw = Math.atan2(-look.x, -look.z);
  pitch = e.elite ? 0.38 : 0.07;
  cam.position.lerpVectors(
    origin,
    target,
    T.MathUtils.smoothstep(time, 0.22, 0.62),
  );
  const tip = arm.clone().lerp(cam.position, Math.min(1, time / 0.22) * 0.86);
  tip.y -= 0.27;
  const span = tip.clone().sub(arm);
  const link = new T.Object3D();
  chain.visible = barb.visible = time < 0.62;
  barb.position.copy(tip);
  barb.rotation.y = yaw;
  chain.count = Math.min(
    chain.instanceMatrix.count,
    Math.ceil(span.length() / 0.106),
  );
  for (let i = 0; i < chain.count; i++) {
    link.position.copy(arm).addScaledVector(span, i / chain.count);
    link.rotation.set(i % 2 ? 1.35 : 0, yaw + pi / 2, 0, "YXZ");
    link.updateMatrix();
    chain.setMatrixAt(i, link.matrix);
  }
  chain.instanceMatrix.needsUpdate = true;
  if (time < 0.62) {
    $("stun").textContent = "ХУК!";
    return;
  }
  const elapsed = time - 0.62;
  if (!g.hits) {
    $("blood").style.backgroundImage = "url(" + splash + ")";
    $("blood").classList.add("grabbed");
  }
  $("stun").textContent =
    "ОГЛУШЕНИЕ  ·  " + Math.max(0, 3 - elapsed).toFixed(1) + " С";
  if (elapsed >= g.hits * 0.5 && g.hits < 6) {
    g.hits++;
    if (e.elite) boss.drain(e);
    hurt = 0.55;
    hp = Math.max(0, hp - 4 - Math.floor(wave / 4));
    click(130);
    if (!hp) {
      stop(true);
      return;
    }
  }
  if (elapsed >= 3) {
    release();
    immunity = 4;
    e.attack = 0.8;
  }
}

let keys = {},
  actors = [],
  wave,
  kills = 0,
  hp,
  maxHp,
  ammo,
  left,
  spawnIn,
  rest,
  reload,
  cooldown,
  kick,
  hurt,
  marker,
  shout,
  yaw,
  pitch,
  fireHeld,
  aim = false,
  zoom,
  paused = false,
  clock = 0,
  notice = 0;
const shadow = new T.MeshBasicMaterial({
  map: radial,
  transparent: true,
  color: 0x000000,
  opacity: 0.96,
  depthWrite: false,
});
const disc = new T.PlaneGeometry(4.4, 3.8);
updateBest();
function makeEnemy() {
  let body = clone(base),
    root = new T.Group();
  root.add(body);
  arena.add(root);
  root.updateMatrixWorld(true);
  const shade = mesh(root, disc, shadow, 0, 0.03, 0);
  shade.rotation.x = -pi / 2;
  let pose = rig(body);
  return {
    root,
    body,
    pose,
    shade,
    p: root.position,
    head: body.getObjectByName("head_020"),
  };
}
function spawn() {
  let e = actors.find((a) => !a.ghoul && !a.root.visible);
  if (!e) {
    e = makeEnemy();
    actors.push(e);
  }
  const elite = wave % 5 === 0;
  let angle = elite || (wave === 1 && left === 5) ? 0 : rand() * 1.9 - 0.95;
  for (let i = 0; i < 10; i++) {
    e.p
      .set(-Math.sin(yaw + angle) * 17, 0, -Math.cos(yaw + angle) * 17)
      .add(cam.position);
    e.p.y = 0;
    e.p.clampScalar(-18, 18);
    if (
      e.p.distanceTo(cam.position) > 9 &&
      !actors.some((b) => b !== e && b.root.visible && b.p.distanceTo(e.p) < 3)
    )
      break;
    angle += 1.55;
  }
  e.body.visible = true;
  e.invulnerable = false;
  e.root.visible = true;
  e.root.rotation.set(0, 0, 0);
  e.root.scale.setScalar(elite ? 2.45 : 1);
  e.body.position.y = base.position.y;
  e.shade.visible = !elite;
  Object.assign(e, {
    elite,
    spawnId: Symbol(),
    raze: null,
    name: enemyName(),
    damage: 28 + wave,
    hp: elite ? 54 + wave * 4 : 3 + Math.floor((wave - 1) / 3),
    dead: 0,
    speed: 2.62 + Math.min(3.6, wave * 0.26) + rand() * 0.5,
    hooker: rand() < 0.05,
    attack: 0.55,
    step: 0,
    stagger: 0,
  });
  if (elite) boss.start(e);
  left--;
  spawnIn = Math.max(0.56, 2 - wave * 0.13);
  if ($("spawnVoice").checked && shout <= 0) {
    say("attack");
    shout = 9;
  }
}
function message(s, t) {
  $("notice").textContent = s;
  notice = t;
}
function healthLimit(level) {
  return Math.min(
    Number.MAX_SAFE_INTEGER,
    Math.round(100 * 1.25 ** Math.floor(level / 20)),
  );
}
function nextWave() {
  wave++;
  const limit = healthLimit(wave);
  if (limit > maxHp) {
    const bonus = limit - maxHp;
    hp += bonus;
    maxHp = limit;
    healTime = 2.5;
    $("heal").textContent = "✚ +" + bonus + " HP • МАКСИМУМ " + maxHp;
  }
  requiem.wave(wave);
  weather.set(wave);
  left = wave % 5 === 0 ? 1 : 3 + wave * 2;
  spawnIn = 0.2;
  rest = 0;
  message((wave % 5 === 0 ? "БОСС • ВОЛНА " : "ВОЛНА ") + wave, 1.35);
}
function updateBest() {
  if (practice) return;
  best = Math.max(best, kills);
  try {
    localStorage.raidBest = best;
  } catch {}
  let n = best % 100;
  $("best").textContent =
    best +
    " " +
    (n > 10 && n < 20
      ? "УБИЙСТВ"
      : n % 10 === 1
        ? "УБИЙСТВО"
        : n % 10 >= 2 && n % 10 <= 4
          ? "УБИЙСТВА"
          : "УБИЙСТВ");
}
function start(target = null) {
  if (!paused || target !== null) {
    if (!beginRaid()) return;
    practice = target !== null;
    if (practice) abandonRaid();
    beginRating();
    boss.reset();
    $("nickname").blur();
    for (let a of actors) a.root.visible = false;
    release();
    loot.clear();
    weapon = 1;
    flame.reset(target > 10);
    wave = (target ?? 1) - 1;
    abilities.reset(wave);
    coils.reset();
    unlockBlink(target > 15);
    swordOwned = target > 20;
    sword.cancel();
    rewardTime = 0;
    $("reward").textContent = "";
    blood.clear();
    $("pickup").textContent = "";
    immunity = jump = vy = swing = healTime = 0;
    $("heal").textContent = "";
    requiem.reset(wave, actors);
    hp = maxHp = healthLimit(wave);
    ammo = 30;
    kills =
      yaw =
      pitch =
      kick =
      cooldown =
      reload =
      marker =
      hurt =
      shout =
      zoom =
        0;
    cam.position.set(0, 1.65, 4);
    nextWave();
  }
  paused = false;
  playing = true;
  document.body.classList.add("playing");
  $("hud").hidden = false;
  hero.visible = red.visible = false;
  arena.visible = gun.visible = true;
  scene.fog = fog;
  sun.intensity = 2.1;
  rim.intensity = 3;
  blue.intensity = 1.5;
  ambient.intensity = 1.7;
  resize();
  soundtrack(true);
  controls.sync(aim, weapon !== 1);
  if (!mobile)
    renderer.domElement
      .requestPointerLock?.()
      ?.catch(() => message("Для обзора двигайте мышью", 2));
}
function stop(dead = false) {
  if (!playing) return;
  if (dying) {
    dead = true;
    dying = false;
    document.body.classList.remove("dying");
  } else if (dead && requiem.souls) {
    dying = true;
    coils.interrupt();
    release();
    controls.reset();
    aim = fireHeld = knife.visible = gun.visible = false;
    flame.hide();
    sword.cancel();
    $("life").textContent = "✚ 0";
    document.body.classList.add("dying");
    requiem.release(yaw, true);
    return;
  }
  if (!dead) interruptCast();
  playing = false;
  knife.visible = false;
  flame.hide();
  sword.cancel();
  paused = !dead;
  $("identity").hidden = paused;
  $("modeSwitch").hidden = paused;
  controls.reset();
  keys = {};
  aim = fireHeld = false;
  if (document.pointerLockElement) document.exitPointerLock();
  document.body.classList.remove("playing");
  $("hud").hidden = true;
  hero.visible = red.visible = true;
  arena.visible = gun.visible = false;
  scene.fog = null;
  sun.intensity = 1.6;
  rim.intensity = 13;
  blue.intensity = 5;
  ambient.intensity = 1;
  $("label").textContent = dead ? "ЕЩЁ РАЗ" : "ПРОДОЛЖИТЬ";
  document.querySelector(".tag").innerHTML =
    "<i></i><i></i><i></i>" +
    (dead ? "ПОРАЖЕНИЕ" : "ПАУЗА") +
    " · ВОЛНА " +
    wave +
    " · УБИТО " +
    kills;
  updateBest();
  resize();
  soundtrack(false);
  if (dead) {
    say("hero_die");
    gameOver(wave, kills);
    $("ratingResult").textContent = ratingResult(practice);
    if (!practice) finishRaid(wave);
  }
}
$("play").onpointerdown = (e) => {
  mobile = e.pointerType !== "mouse";
};
$("nickname").onpointerdown = (e) => inputMode(e.pointerType !== "mouse");
function requestRaid() {
  if (paused) start();
  else prepareRaid(() => start());
}
$("play").onclick = () => {
  inputMode(mobile);
  requestRaid();
};
$("nickname").onkeydown = (e) => {
  if (e.key === "Enter" && !$("play").disabled) {
    e.stopPropagation();
    requestRaid();
  }
};
$("options").onclick = () => $("settings").showModal();
$("close").onclick = () => $("settings").close();
$("quality").onchange = resize;
document.onpointerlockchange = () => {
  if (!document.pointerLockElement) stop();
};
window.onblur = () => stop();
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
function look(dx, dy, scale = 1) {
  if (!playing || dying || grab) return;
  let speed = Number($("sense").value) * 0.00005 * (aim ? 0.58 : 1);
  yaw -= dx * speed * scale;
  pitch = T.MathUtils.clamp(pitch - dy * speed * scale, -1.34, 1.34);
}
window.onmousemove = (e) => {
  if (!mobile) look(e.movementX, e.movementY);
};
window.onmousedown = (e) => {
  if (mobile) return;
  if (playing) {
    if (e.button === 0) fireHeld = true;
    if (e.button === 2 && weapon === 1 && !grab) aim = true;
  }
};
window.onmouseup = (e) => {
  if (mobile) return;
  if (e.button === 0) fireHeld = false;
  if (e.button === 2) aim = false;
};
window.oncontextmenu = (e) => e.preventDefault();
function loadGun() {
  if (weapon === 1 && !grab && !reload && ammo < 30) {
    reload = 1.55;
    click();
  }
}
function tryJump() {
  if (!grab && !casting() && !jump && !vy) vy = 6.9;
}
const controls = createTouchControls({
  look: (dx, dy) => look(dx, dy, 1050 / Math.min(innerWidth, innerHeight)),
  pause: () => stop(),
  jump: tryJump,
  reload: loadGun,
  swap: () => cycle(1),
  aim: () => {
    if (!grab && weapon === 1) {
      aim = !aim;
      controls.sync(aim, weapon !== 1);
    }
  },
});
function tryBlink() {
  if (playing && !dying && !grab && !casting()) blink(cam.position, yaw);
}
$("blink").onpointerdown = (e) => {
  e.preventDefault();
  tryBlink();
};
function beginCast() {
  aim = false;
  controls.sync(false, weapon !== 1);
  sword.cancel();
}
function tryRaze(raze) {
  if (!playing || dying || grab || casting()) return;
  if (!abilities.level) {
    message("КОЙЛЫ • ПОБЕДИ БОССА 5-Й ВОЛНЫ", 1.3);
    return;
  }
  if (coils.start(raze)) beginCast();
}
function tryRequiem() {
  if (!playing || dying || grab || casting()) return;
  if (!requiem.souls) {
    message("1 ДУША ЗА 10 ПУДЖЕЙ", 1.3);
    return;
  }
  if (requiem.cast()) beginCast();
}
$("requiem").onpointerdown = (e) => {
  e.preventDefault();
  tryRequiem();
};
const panel = $("wavePanel");
const waveInput = $("targetWave");
$("cancelJump").onclick = () => panel.close();
$("jumpForm").onsubmit = (e) => {
  e.preventDefault();
  const target = waveInput.valueAsNumber;
  if (!Number.isSafeInteger(target) || target < 1) return;
  panel.close();
  if (!$("nickname").value.trim()) $("nickname").value = "Игрок";
  start(target);
};
window.onkeydown = (e) => {
  if (dying) return;
  if (e.ctrlKey && e.shiftKey && e.code === "F8") {
    e.preventDefault();
    if (
      starting() ||
      e.repeat ||
      $("ranks").open ||
      $("death").open ||
      panel.open
    )
      return;
    $("settings").close();
    if (playing) stop();
    waveInput.value = paused ? wave : 1;
    panel.showModal();
    waveInput.select();
    return;
  }
  if (!playing) return;
  keys[e.code] = 1;
  if (e.code === "Escape") stop();
  if (e.code === "Digit1") equip(1);
  if (e.code === "Digit2") equip(2);
  if (e.code === "Digit3") equip(3);
  if (e.code === "Digit4") equip(4);
  if (e.code === "KeyF" && !e.repeat) tryRequiem();
  if (e.code === "KeyV" && !e.repeat) tryBlink();
  if (!e.repeat) {
    const raze = razes.find((r) => r.key === e.code);
    if (raze) tryRaze(raze);
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) tryJump();
  }
  if (e.code === "KeyR") loadGun();
};
window.onkeyup = (e) => (keys[e.code] = 0);
function shoot() {
  const melee = weapon === 2;
  if (melee) {
    swing = 0.41;
    cooldown = 0.47;
    click(2500);
  } else {
    if (!ammo) {
      loadGun();
      return;
    }
    shot();
    ammo--;
    cooldown = 0.109;
    kick = 1;
  }
  let ray = new T.Ray(cam.position, cam.getWorldDirection(new V())),
    point = new V(),
    dist = melee ? 2.45 : 50,
    victim,
    headshot = false;
  for (let e of actors) {
    if (!e.root.visible || e.dead || e.invulnerable) continue;
    const size = e.root.scale.x;
    let head = e.head.getWorldPosition(new V());
    for (let [center, radius, headHit] of [
      [head, 0.37, true],
      [e.p.clone().setY(e.p.y + 1.45 * size), 0.86, false],
      [e.p.clone().setY(e.p.y + 0.68 * size), 0.62, false],
    ]) {
      let p = ray.intersectSphere(
        new T.Sphere(center, radius * size + (melee ? 0.29 : 0)),
        new V(),
      );
      if (p && cam.position.distanceTo(p) < dist) {
        victim = e;
        point.copy(p);
        dist = cam.position.distanceTo(p);
        headshot = headHit;
      }
    }
  }
  if (!victim) return;
  hit(victim, melee ? 5 : headshot ? 4 : 1, point, headshot, true);
}
function hit(victim, damage, point, headshot, spray, source = weapon) {
  if (victim.invulnerable) return;
  if (victim.fear && (source === 3 || source === 5 || source === 6))
    damage *= 1 + victim.vulnerability;
  const dealt = Math.min(victim.hp, damage);
  victim.hp -= damage;
  if (
    !dying &&
    victim.elite &&
    !victim.summoned &&
    victim.hp <= victim.maxHp / 2
  ) {
    setFear(victim, 0);
    boss.summon(victim);
  }
  if (victim.hp < 1e-8) victim.hp = 0;
  victim.stagger = 0.13;
  marker = 0.14;
  $("cross").style.color = headshot ? "#ff3e1c" : "#fff";
  if (spray) blood.spray(point, 8, 1);
  if (victim.hp <= 0) {
    setFear(victim, 0);
    if (victim.ghoul) blood.spray(point, 42, 1);
    else blood.shatter(victim);
    victim.root.visible = false;
    victim.dead = true;
    if (victim.shade) victim.shade.visible = false;
    // The ranked run ends on the lethal hit, before the death burst.
    if (dying) return dealt;
    frag(victim.name, source, headshot, jump > 0, clock);
    if (!victim.ghoul && requiem.credit() && requiem.souls === 1) {
      rewardTime = 4;
      $("reward").textContent = mobile
        ? "РЕКВИЕМ • НАЖМИ НА ИКОНКУ"
        : "РЕКВИЕМ ДУШ • НАЖМИ F";
    }
    if (victim.elite && wave === 25) requiem.drop(victim.p);
    if (victim.elite) {
      boss.reset();
      abilities.defeatBoss(wave);
      coils.unlock();
      if (wave === 5 || wave >= 30) {
        rewardTime = 4;
        $("reward").textContent =
          wave === 5
            ? mobile
              ? "КОЙЛЫ • БЛИЖНИЙ, СРЕДНИЙ, ДАЛЬНИЙ"
              : "КОЙЛЫ • Z / X / C"
            : "ПЕРЕЗАРЯДКА СПОСОБНОСТЕЙ −10%";
      }
    }
    if (victim.elite && wave === 10) {
      flame.drop(victim.p);
      $("pickup").textContent = "ОГНЕМЁТ • ПОДОЙДИ К ОРАНЖЕВОМУ КОЛЬЦУ";
    }
    if (victim.elite && (wave === 15 || wave === 20)) {
      rewardTime = 4;
      if (wave === 15) {
        unlockBlink(true);
        $("reward").textContent = mobile
          ? "БЛИНК • НАЖМИ НА КИНЖАЛ"
          : "БЛИНК • НАЖМИ V";
      } else {
        swordOwned = true;
        equip(4);
        $("reward").textContent = "МЕЧ БЕРСЕРКА • ОТКРЫТ";
      }
    }
    if (rand() < 0.3) loot.drop(victim.p);
    kills++;
    if (!practice && !victim.ghoul) {
      countKill(victim.elite);
      creditPudge(victim.elite);
    }
    say("enemy_die");
    $("cross").style.color = "#ff3020";
  }
  return dealt;
}
function soulHit(e, damage, back) {
  if (grab?.e === e) release();
  if (e.elite && !dying) boss.interrupt(e);
  const point = e.p.clone().setY(e.p.y + 1.25 * e.root.scale.x);
  const dealt = hit(e, damage, point, false, !e.fear, 5);
  if (back && !dying && hp < maxHp) {
    hp = Math.min(maxHp, hp + dealt);
    healTime = 0.85;
    $("heal").textContent = "✚ РЕКВИЕМ ДУШ";
  }
}
function tick(dt) {
  clock += dt;
  if (dying) {
    requiem.update(dt, yaw, actors, soulHit);
    for (const e of actors) if (e.root.visible) requiem.flee(e, dt);
    ghouls.sync();
    blood.update(dt);
    renderer.render(scene, cam);
    if (!requiem.active) stop(true);
    return;
  }
  expire(clock);
  abilities.tick(dt);
  for (const e of actors) if (e.root.visible) tickSlow(e, dt);
  updateBlink();
  requiem.update(dt, yaw, actors, soulHit);
  coils.update(dt, yaw, actors, hit);
  if (rewardTime > 0 && (rewardTime -= dt) <= 0) $("reward").textContent = "";
  weather.update(clock);
  immunity -= dt;
  healTime -= dt;
  swing = Math.max(0, swing - dt);
  if (grab) {
    pull(dt);
    if (!playing || dying) return;
  }
  if (healTime <= 0) $("heal").textContent = "";
  notice -= dt;
  hurt -= dt;
  marker -= dt;
  cooldown -= dt;
  spawnIn -= dt;
  shout -= dt;
  kick = Math.max(0, kick - dt * 9);
  if (reload > 0) {
    reload = Math.max(0, reload - dt);
    if (!reload) {
      ammo = 30;
      click(1400);
    }
  }
  let move = new V(
    (keys.KeyD || 0) - (keys.KeyA || 0) + controls.x,
    0,
    (keys.KeyS || 0) - (keys.KeyW || 0) + controls.z,
  )
    .clampLength(0, 1)
    .applyAxisAngle(new V(0, 1, 0), yaw);
  if (grab || casting()) move.setScalar(0);
  cam.position
    .addScaledVector(move, dt * (aim ? 2.8 : 5.7))
    .clampScalar(-18, 18);
  let walk = move.length() * Math.sin(clock * 12);
  vy -= 18 * dt;
  jump = Math.max(0, jump + vy * dt);
  if (!jump) vy = 0;
  cam.position.y = 1.65 + jump + walk * 0.028;
  if (requiem.collect(clock, !grab)) {
    rewardTime = 4;
    $("reward").textContent = "АГАНИМ • ЛЕЧЕНИЕ ДУШАМИ • ВРЕМЯ КАСТА −55%";
    click(1800);
  }
  if (flame.collect(clock, !grab)) {
    equip(3);
    $("pickup").textContent = "";
    message("ОГНЕМЁТ ПОЛУЧЕН", 1.3);
  }
  const gain = loot.update(cam, clock, hp, maxHp, !grab);
  if (gain) {
    hp += gain;
    healTime = 1.1;
    $("heal").textContent = "✚ +" + Math.round(gain) + " HP";
    click(1800);
  }
  cam.rotation.set(
    pitch + kick * 0.017,
    yaw,
    grab ? 0.036 * Math.sin(clock * 31) : 0,
    "YXZ",
  );
  zoom = T.MathUtils.lerp(zoom, aim && !reload ? 1 : 0, Math.min(1, dt * 13));
  const portrait = mobile && cam.aspect < 1;
  cam.fov = (portrait ? 90 : 75) - zoom * 24;
  cam.updateProjectionMatrix();
  const firing =
    (fireHeld || controls.firing || controls.tap) &&
    !grab &&
    !casting() &&
    !reload &&
    cooldown <= 0;
  flame.update(dt, clock, weapon === 3, firing, portrait, walk, actors, hit);
  if (weapon <= 2 && firing) shoot();
  if (weapon === 4) {
    if (grab || casting()) sword.cancel();
    else sword.update(dt, walk, portrait, firing, actors, yaw, hit);
  }
  controls.tap = false;
  gun.visible = weapon === 1;
  knife.visible = weapon === 2;
  const slash = Math.sin((swing * pi) / 0.41);
  knife.position.set(
    (portrait ? 0.18 : 0.28) - 0.52 * slash,
    -0.211 + walk * 0.012 + 0.13 * slash,
    -0.56 - 0.21 * slash,
  );
  knife.rotation.set(
    0.79 - 0.59 * slash,
    0.32 + 0.91 * slash,
    -0.63 + slash * 1.7,
  );
  let dip = Math.sin((reload * pi) / 1.55);
  gun.position.set(
    ((portrait ? 0.15 : 0.245) + walk * 0.009) * (1 - zoom),
    -0.238 + zoom * 0.061 - dip * 0.23,
    -0.52 + kick * 0.048,
  );
  gun.rotation.set(kick * 0.05 + dip * 0.47, 0.11 * (1 - zoom), dip * 0.87);
  flash.visible = kick > 0.56;
  flash.scale.setScalar(0.38 + rand() * 0.26);
  burst.intensity = kick * 3;
  embers.position.y = Math.sin(clock * 0.58);
  blood.update(dt);
  let alive = actors.filter((e) => e.root.visible && !e.dead);
  if (left && spawnIn <= 0 && alive.length < 10) spawn();
  else if (!left && !alive.length && !rest) {
    rest = 5;
    say("end_of_wave");

    ammo = 30;
    reload = 0;
    updateBest();
  }
  if (rest > 0) {
    rest -= dt;
    message("ВОЛНА " + (wave + 1) + " ЧЕРЕЗ " + Math.ceil(rest), 0.1);
    if (rest <= 0) nextWave();
  }
  for (let e of actors) {
    if (!e.root.visible) continue;
    if (requiem.flee(e, dt)) {
      if (e.elite) $("bossHP").value = e.hp;
      continue;
    }
    if (e.elite && grab?.e === e) continue;
    if (e.elite || e.ghoul) {
      const damage = e.ghoul
        ? ghouls.update(e, dt, wave)
        : boss.update(e, dt, ghouls, actors, wave, yaw, hook);
      if (damage) {
        hp = Math.max(0, hp - damage);
        hurt = 0.55;
        click(145);
        if (!hp) {
          stop(true);
          return;
        }
      }
      continue;
    }
    let dir = cam.position.clone().sub(e.p).setY(0),
      d = dir.length();
    dir.normalize();
    e.root.rotation.y = Math.atan2(dir.x, dir.z);
    e.stagger = Math.max(0, e.stagger - dt);
    if (!grab && immunity <= 0 && e.hooker && d < 10 && d > 3) hook(e);
    if (grab?.e === e) {
      e.pose(0, 0.82 + 0.16 * Math.sin(clock * 19), 0.14);
      continue;
    }
    if (d > 1.85) {
      const stride = dt * e.speed * (e.raze?.speed ?? 1);
      e.p.addScaledVector(dir, stride * (e.stagger ? 0.24 : 1));
      e.step += stride * 3;
      e.attack = 0.55;
    } else {
      if (!grab) e.attack -= dt;
      if (e.attack <= 0) {
        hp = Math.max(0, hp - 14 - (wave - 1) * 2);
        hurt = 0.55;
        e.attack = 1.22;
        click(180);
        if (hp === 0) {
          stop(true);
          return;
        }
      }
      if (!grab && d < 1.46)
        cam.position.addScaledVector(dir, 1.46 - d).clampScalar(-18, 18);
    }
    for (let b of alive)
      if (b !== e) {
        let delta = e.p.clone().sub(b.p),
          length = delta.length();
        if (length < 2.1)
          e.p.addScaledVector(delta.normalize(), dt * (2.1 - length) * 3);
      }
    e.p.clampScalar(-18.3, 18.3);
    let step = Math.sin(e.step);
    e.body.position.y = base.position.y + 0.085 * Math.abs(step);
    e.pose(
      step,
      d <= 1.85 ? Math.max(0, 1 - Math.abs(e.attack - 0.15) * 3) : 0,
      -e.stagger * 2,
    );
  }
  ghouls.sync();
  $("notice").textContent = notice > 0 ? $("notice").textContent : "";
  $("cross").textContent = marker > 0 ? "×" : "+";
  if (marker <= 0) $("cross").style.color = "white";
  $("stats").textContent =
    "ВОЛНА " +
    wave +
    "　 •　 ОСТАЛОСЬ " +
    (left +
      actors.filter((e) => e.root.visible && e.body.visible && !e.dead)
        .length) +
    "　 •　 УБИТО " +
    kills;
  $("life").innerHTML =
    "<em>✚</em> " + Math.ceil(hp) + (maxHp > 100 ? " / " + maxHp : "");
  $("ammo").textContent =
    weapon === 4
      ? "4 / БЕРСЕРК"
      : weapon === 3
        ? flame.hud
        : weapon === 2
          ? "2  /  КАТАНА"
          : reload
            ? "ПЕРЕЗАРЯДКА"
            : ammo + " / 30";
  $("blood").style.opacity = Math.max(
    grab?.time >= 0.62 ? 0.84 : 0,
    hurt * 1.7,
    hp < maxHp * 0.3 ? 0.34 : 0,
  );
  renderer.render(scene, cam);
}
readyToPlay();
$("label").textContent = "НАЧАТЬ РЕЙД";
let previous = performance.now();
function frame(t) {
  let dt = Math.min(0.09, (t - previous) / 1000);
  previous = t;
  if (playing) tick(dt);
  else if (!document.hidden && !$("death").open) menuFrame(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
