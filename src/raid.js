import * as T from "three";
import { ghoulMusic } from "./audio.js";

const $ = (id) => document.getElementById(id);
const names = [
  "ДИМА МАЛИНА",
  "ПАПА МИШИ",
  // Исходный список
  "GolovachLena",
  "GreyShark",
  "Stray228",
  "zxcursed",
  "ALOHADANCE",
  "YatoroGod",
  "Zitrax",
  "SaneKing",
  "Goffren",
  "Серега Пират",
  "Папич",
  "Azazin Kreet",
  "s1mple",
  "donk666",
  "m0NESY",
  "kyousuke",
  "СТАРЫЙ БОГ",
  "not me",
  "rue",
  "Stariy_bog",
  "avice",
  "lizok SSK",
  "AndreyIMMERSION",
  "Papich",
  "Arthas",
  "Rostislav_999",
  "Nix",
  "iLTW",
  "Koma",
  "serega_pirat",
  "VovaPain",
  "zxcursed",
  "shadowraze",
  "akumaqqe",
  "Meeponegeroi",
  "Cooman",
  "Daxak",
  "Dendi",
  "Solo",
  "RAMZES666",
  "No[o]ne",
  "RodjER",
  "Iceberg",
  "ALWAYSWANNAFLY",
  "Illidan",
  "Collapse",
  "Miposhka",
  "Mira",
  "TORONTOTOKYO",
  "Larl",
  "gpk",
  "Nightfall",
  "Save-",
  "Pure",
  "kiyotaka",
  "Malr1ne",
  "Satanic",
  "Watson",
  "Akinak1337",
  "Miracle",
  "WitchBlvde",
  "Горный житель",
  "Крип криочек",
  "Mid Or Feed",
  "ZXC GHOUL",
  "1000-7?",
  "ГЕЙ",
  "psych0dead",
];

export function enemyName() {
  return names[Math.floor(Math.random() * names.length)];
}
const icons = {
  raze: "M4 19L19 15 13 3 25 14 29 0 33 14 46 3 40 15 55 19Z",
  sword: "M0 12h12V7h3v2L51 1l7 3-5 5-37 7v3h-3v-4L1 18z",
  flame:
    "M1 7h6V4h12v3h18v5H19v6h-5v-6h-4l-3 5H3l2-5H1zM39 10Q44 2 53 3l-3 3 8 3-7 2 4 5Q44 17 39 10z",
  gun: "M1 8h5v-2h10V3h9v3h15v2h17v3H40v2H29v5H18v-6h-4l-3 6H7l2-7H6v3H1z",
  knife: "M1 16l12-3-1-4 3-1 1 4Q38 8 57 1Q49 10 17 15l1 4-3 1-1-4-12 3z",
  head: "M8 19v-5A8 8 0 1 1 20 9l2 4h-3v5h-6v2zM5 5l2 2-1 3 3-1 3 2-1-4 2-2-4 1-2-3zM14 5h10v2H14z",
};
let player = "";
const feed = $("feed");
try {
  $("nickname").value = localStorage.raidNick || "";
} catch {}
export function beginRaid() {
  player = $("nickname").value.trim();
  if (!player) {
    $("nickname").focus();
    $("nickname").reportValidity();
    return false;
  }
  try {
    localStorage.raidNick = player;
  } catch {}
  feed.replaceChildren();
  return true;
}
export function frag(name, weapon, head, jump, clock) {
  const row = document.createElement("div");
  row.dataset.expires = clock + 4.5;
  const icon = (path, w) =>
    '<svg viewBox="0 0 ' +
    w +
    ' 20" width="' +
    w +
    '" aria-hidden="true"><path fill-rule="evenodd" d="' +
    path +
    '"/></svg>';
  row.innerHTML =
    "<span></span>" +
    icon(
      weapon === 6
        ? icons.raze
        : weapon === 5
          ? "M27 19Q5 14 2 1L21 11 15 0 28 11 30 1 32 11 45 0 39 11 58 1Q55 14 33 19L30 14z"
          : weapon === 4
            ? icons.sword
            : weapon === 3
              ? icons.flame
              : weapon === 2
                ? icons.knife
                : icons.gun,
      58,
    ) +
    (head ? icon(icons.head, 25) : "") +
    "<span></span>";
  row.firstChild.textContent = player;
  row.lastChild.textContent = name;
  if (jump) row.dataset.jump = "УБИЙСТВО В ПРЫЖКЕ";
  feed.prepend(row);
  if (feed.children.length > 4) feed.lastChild.remove();
}
export function expire(clock) {
  while (feed.lastChild && Number(feed.lastChild.dataset.expires) <= clock)
    feed.lastChild.remove();
}
export function gameOver(wave, kills) {
  $("result").textContent =
    player + "   •   ВОЛНА " + wave + "   •   УБИТО " + kills;
  $("death").showModal();
}
$("death").oncancel = (e) => e.preventDefault();
$("back").onclick = () => {
  $("death").close();
  $("label").textContent = "НАЧАТЬ РЕЙД";
  document.querySelector(".tag").innerHTML =
    "<i></i><i></i><i></i>ОБОРОНА ОТ ВОЛН";
  if (!document.body.classList.contains("mobile")) $("nickname").focus();
};

export function makeWeather(arena, fog, sun, embers) {
  // One static buffer. Only the time uniform changes while rain falls.
  const lines = new Float32Array(1800 * 6);
  for (let i = 0; i < lines.length; i += 6) {
    const x = Math.random() * 40 - 20,
      y = Math.random() * 16,
      z = Math.random() * 40 - 20;
    lines.set([x, y, z, x, y, z], i);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(lines, 3));
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 } },
    vertexShader: `uniform float time;
  void main(){
   vec3 p=position;
   p.y=mod(p.y-time*16.,16.);
   p.x+=p.y*.11;
   if(gl_VertexID%2==1)p+=vec3(.045,.41,0.);
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`,
    fragmentShader: `void main(){gl_FragColor=vec4(.76,.87,1.,.34);}`,
  });
  const rain = new T.LineSegments(geo, material);
  arena.add(rain);
  let mode = 0;
  function set(wave) {
    mode = wave % 5 === 0 ? 3 : (wave - 1) % 4;
    fog.color.setHex([0x843039, 0x555970, 0x817d81, 0x393e59][mode]);
    fog.density = [0.031, 0.037, 0.055, 0.041][mode];
    embers.visible = mode === 0;
    rain.visible = mode === 1 || mode === 3;
    geo.setDrawRange(0, mode === 3 ? 3600 : 2200);
  }
  function update(clock) {
    material.uniforms.time.value = clock;
    sun.intensity =
      mode === 0 ? 2.1 : mode === 3 && clock % 8 < 0.24 ? 3.6 : 1.55;
  }
  return { set, update };
}

const V = T.Vector3;
export function makeBoss(arena, cam, radial) {
  const effects = new T.Group();
  arena.add(effects);
  const ring = new T.Mesh(
    new T.RingGeometry(3.82, 4, 64),
    new T.MeshBasicMaterial({ color: 0xff3520, side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  effects.add(ring);
  const beamGeo = new T.CylinderGeometry(1, 1, 1, 16, 1, true);
  const beamMat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying float facing;
  void main(){
    vec4 pos=modelViewMatrix*vec4(position,1.);
    facing=dot(normalize(normalMatrix*normal),normalize(-pos.xyz));
    gl_Position=projectionMatrix*pos;
  }`,
    fragmentShader: `varying float facing;
  void main(){
    float core=smoothstep(.86,.99,facing);
    gl_FragColor=vec4(1.,.04+core*.85,.015+core*.72,smoothstep(.05,.96,facing));
  }`,
  });
  const eyes = [-1, 1].map((side) => {
    const glow = new T.Sprite(
      new T.SpriteMaterial({
        map: radial,
        color: 0xff2100,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    const ray = new T.Mesh(beamGeo, beamMat);
    effects.add(ray, glow);
    return { side, glow, ray };
  });
  const endpoint = new V(),
    up = new V(0, 1, 0),
    target = new V(),
    from = new V(),
    axis = new V(),
    right = new V(),
    forward = new V(),
    head = new V();
  let phase, elapsed, hits;
  function change(next) {
    phase = next;
    elapsed = hits = 0;
    $("warning").textContent =
      {
        hook: "ХУК • ВЫЙДИ ИЗ КРУГА",
        drain: "БОСС ВЫСАСЫВАЕТ ЗДОРОВЬЕ",
        ascend: "ПРИЗЫВ ГУЛЕЙ",
        descend: "БОСС ВОЗВРАЩАЕТСЯ",
        charge: "ЛАЗЕР • УЙДИ С ЛИНИИ ОГНЯ",
        launch: "ПРЫЖОК • ВЫЙДИ ИЗ КРУГА",
        air: "ПРЫЖОК",
      }[phase] || "";
  }
  function reset() {
    ghoulMusic(false);
    effects.visible = false;
    $("boss").hidden = true;
    change("idle");
  }
  reset();
  function start(e) {
    e.maxHp = e.hp;
    e.summoned = false;
    change("idle");
    effects.visible = true;
    $("boss").hidden = false;
    $("bossName").textContent = "БОСС  /  " + e.name;
    $("bossHP").max = e.hp;
    $("bossHP").value = e.hp;
  }
  function summon(e) {
    e.summoned = e.invulnerable = true;
    effects.visible = false;
    from.copy(e.p);
    change("ascend");
  }
  function interrupt(e) {
    change("idle");
    e.p.y = 0;
    ring.visible = false;
    for (const eye of eyes) eye.glow.visible = eye.ray.visible = false;
  }
  function drain(e) {
    e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.025);
    $("bossHP").value = e.hp;
  }
  function update(e, dt, ghouls, actors, wave, yaw, hook) {
    elapsed += dt;
    const p = e.p;
    let damage = 0;
    $("bossHP").value = e.hp;
    if (phase === "ascend") {
      const t = Math.min(1, elapsed / 0.65);
      p.y = from.y + 22 * t * t;
      e.pose(0, 0.92, 0);
      if (t === 1) {
        e.body.visible = false;
        change("minions");
        ghouls.summon(actors, wave, yaw);
        ghoulMusic(true);
      } else return 0;
    }
    if (phase === "minions") {
      const count = ghouls.remaining();
      if (count) {
        $("warning").textContent = "УНИЧТОЖЬ ГУЛЕЙ • " + count;
        return 0;
      }
      ghoulMusic(false);
      e.body.visible = true;
      change("descend");
    }
    if (phase === "descend") {
      const t = Math.min(1, elapsed / 0.68);
      p.y = 22 * (1 - t * t);
      if (t < 1) return 0;
      effects.visible = true;
      e.invulnerable = false;
      change("idle");
    }
    if (phase === "idle" && elapsed >= 1.55) {
      target.copy(cam.position).setY(0);
      change("hook");
    } else if (phase === "hook" && elapsed >= 1) {
      const d = Math.hypot(cam.position.x - p.x, cam.position.z - p.z);
      const caught =
        d >= 3.4 &&
        d <= 16 &&
        Math.hypot(cam.position.x - target.x, cam.position.z - target.z) <= 1.5;
      change(caught ? "drain" : "afterHook");
      if (caught) hook(e);
    } else if (phase === "drain" || phase === "afterHook") {
      if (phase === "drain") change("afterHook");
      if (elapsed >= 0.6) {
        target.copy(cam.position).y -= 0.68;
        change("charge");
      }
    } else if (phase === "charge" && elapsed >= 1.2) change("laser");
    else if (phase === "laser" && elapsed >= 0.85) change("recover");
    else if (phase === "recover" && elapsed >= 1.1) {
      target.copy(cam.position).setY(0);
      from.copy(p);
      change("launch");
    } else if (phase === "launch" && elapsed >= 0.68) change("air");
    if (phase === "air") {
      const t = Math.min(1, elapsed / 0.94);
      p.lerpVectors(from, target, t);
      p.y = 24 * t * (1 - t);
      if (t === 1) {
        const distance = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
        if (distance <= 4) damage = e.damage;
        if (distance < 3.6) {
          const push = from.clone().sub(target).normalize();
          if (!push.lengthSq()) push.z = 1;
          p.addScaledVector(push, 3.6 - distance).clampScalar(-18, 18);
        }
        change("idle");
      }
    }
    const moving = phase === "idle" || phase === "recover";
    const aim = moving ? cam.position : target;
    forward.subVectors(aim, p).setY(0);
    if (forward.lengthSq() < 0.001) forward.set(0, 0, 1);
    forward.normalize();
    if (moving) {
      const distance = Math.hypot(p.x - cam.position.x, p.z - cam.position.z);
      const stride = dt * (e.raze?.speed ?? 1);
      p.addScaledVector(
        forward,
        T.MathUtils.clamp(distance - 9, -4 * stride, stride * 2.7),
      ).clampScalar(-18, 18);
      e.step += stride * 6;
    }
    e.root.rotation.y = Math.atan2(forward.x, forward.z);
    const firing = phase === "laser",
      charging = phase === "charge";
    e.pose(
      moving ? Math.sin(e.step) : 0,
      phase === "air" ? 0.92 : 0,
      phase === "launch" ? 0.4 : 0.06,
    );
    ring.visible = phase === "air" || phase === "launch" || phase === "hook";
    ring.scale.setScalar(phase === "hook" ? 1.5 / 4 : 1);
    if (ring.visible) ring.position.copy(target).setY(0.055);
    e.head.getWorldPosition(head);
    right.crossVectors(up, forward);
    for (const { side, glow, ray } of eyes) {
      glow.visible = true;
      glow.position
        .copy(head)
        .addScaledVector(right, side * 0.21)
        .addScaledVector(forward, 0.63);
      glow.position.y += 0.2;
      glow.scale.setScalar(firing ? 1.35 : charging ? 0.65 + elapsed : 0.6);
      ray.visible = firing || charging;
      if (!ray.visible) continue;
      endpoint.copy(target).addScaledVector(right, side * 0.24);
      axis.subVectors(endpoint, glow.position);
      const length = axis.length(),
        width = firing ? 0.055 : 0.009;
      ray.position.copy(glow.position).lerp(endpoint, 0.5);
      ray.scale.set(width, length, width);
      ray.quaternion.setFromUnitVectors(up, axis.normalize());
    }
    if (firing && elapsed >= hits * 0.22) {
      hits++;
      // Test the segment against the player's vertical capsule.
      axis.subVectors(target, head);
      const t = T.MathUtils.clamp(
        ((cam.position.x - head.x) * axis.x +
          (cam.position.z - head.z) * axis.z) /
          (axis.x ** 2 + axis.z ** 2 || 1),
        0,
        1,
      );
      const y = head.y + t * axis.y;
      if (
        Math.hypot(
          cam.position.x - head.x - axis.x * t,
          cam.position.z - head.z - axis.z * t,
        ) < 0.72 &&
        y > cam.position.y - 1.6 &&
        y < cam.position.y + 0.45
      )
        damage = Math.ceil(e.damage / 4);
    }
    return damage;
  }
  return { start, reset, update, summon, drain, interrupt };
}
