import { makeEffects, setFear, makeScepter } from "./soulsFx.js";
import { requiemSound } from "./audio.js";

import { abilities, damageScale, unit } from "./abilities.js";
const normalCast = 1.67,
  flight = 1.15,
  range = 1000 * unit;
const $ = (id) => document.getElementById(id);
const slot = $("requiem");

export async function makeRequiem(arena, cam, radial) {
  const fx = makeEffects(arena, range),
    item = await makeScepter(arena, radial);
  let kills, level, windup, casting, burst;
  const souls = () => Math.min(20, Math.floor(kills / 10));

  function hud() {
    const cooldown = abilities.remaining.requiem;
    const text = casting
      ? casting.toFixed(1)
      : cooldown
        ? String(Math.ceil(cooldown))
        : "";
    if ($("soulTimer").textContent !== text) $("soulTimer").textContent = text;
    const locked = Boolean(casting || cooldown || burst || !souls());
    if (slot.disabled !== locked) slot.disabled = locked;
    if (casting)
      $("castBar").style.setProperty("--charge", 1 - casting / windup);
  }
  function count() {
    $("soulCount").textContent = souls();
    slot.title =
      "Реквием душ (F) · " +
      souls() +
      " / 20" +
      (souls() < 20 ? " · До следующей души: " + (10 - (kills % 10)) : "");
    hud();
  }
  function reset(completed, actors) {
    for (const e of actors) setFear(e, 0);
    // Practice starts with the souls earned by clearing all earlier waves.
    kills = 0;
    for (let i = 1; i <= completed && kills < 200; i++)
      kills += i % 5 === 0 ? 1 : 3 + 2 * i;
    casting = 0;
    burst = null;
    slot.classList.toggle("upgraded", abilities.scepter);
    item.visible = false;
    $("scepterPrompt").hidden = $("castBar").hidden = true;
    requiemSound(false);
    fx.clear();
    count();
  }
  function wave(number) {
    level = Math.min(2, Math.floor(number / 5));
    $("soulLevel").textContent = ["I", "II", "III"][level];
  }
  function credit() {
    if (souls() === 20) return false;
    kills++;
    count();
    return kills % 10 === 0;
  }
  function drop(p) {
    item.position.copy(p).setY(0);
    item.visible = true;
    $("scepterPrompt").hidden = false;
  }
  function collect(time, allowed) {
    if (!item.visible) return false;
    item.animate(time);
    if (
      !allowed ||
      Math.hypot(
        item.position.x - cam.position.x,
        item.position.z - cam.position.z,
      ) > 2
    )
      return false;
    item.visible = false;
    $("scepterPrompt").hidden = true;
    abilities.collectScepter();
    slot.classList.add("upgraded");
    hud();
    return true;
  }
  function cast() {
    if (!souls() || casting || burst || abilities.remaining.requiem)
      return false;
    windup = abilities.castTime(normalCast);
    casting = windup;
    $("castBar").hidden = false;
    requiemSound(true, normalCast - windup);
    hud();
    return true;
  }
  function interrupt() {
    if (!casting) return;
    casting = 0;
    $("castBar").hidden = true;
    requiemSound(false);
    fx.clear();
    hud();
  }
  function release(yaw, death = false) {
    casting = 0;
    $("castBar").hidden = true;
    if (death) requiemSound(true, normalCast);
    const upgraded = abilities.scepter;
    abilities.recharge("requiem", 120 - 10 * level - (upgraded ? 30 : 0));
    const { x, z } = cam.position,
      total = souls();
    const lines = Array.from({ length: total }, (_, i) => {
      const angle = yaw + (2 * Math.PI * i) / total;
      return {
        x,
        z,
        endX: x - range * Math.sin(angle),
        endZ: z - range * Math.cos(angle),
        hits: new Set(),
      };
    });
    burst = {
      id: Symbol(),
      x,
      z,
      level,
      lines,
      upgraded,
      elapsed: 0,
      back: false,
    };
    fx.clear();
    hud();
  }
  function update(dt, yaw, actors, strike) {
    if (casting) {
      casting = Math.max(0, casting - dt);
      if (!casting) release(yaw);
      else fx.charge(cam.position, 1 - casting / windup);
      hud();
      return;
    }
    if (abilities.remaining.requiem || $("soulTimer").textContent) hud();
    if (!burst) return;
    const b = burst;
    b.elapsed += dt;
    const t = Math.min(1, b.elapsed / flight);
    const startX = b.back ? cam.position.x : b.x,
      startZ = b.back ? cam.position.z : b.z;
    const fraction = b.back ? 1 - t : t;
    const width = range * (0.125 + 0.225 * fraction);
    fx.begin(b.lines.length, b.back, t);
    for (const [i, line] of b.lines.entries()) {
      const x = startX + (line.endX - startX) * fraction,
        z = startZ + (line.endZ - startZ) * fraction;
      const dx = x - line.x,
        dz = z - line.z;
      fx.line(i, x, z, dx, dz, width, t);
      // Sweep the front between frames. Each line hits a spawn once in each direction.
      for (const e of actors) {
        if (
          !e.root.visible ||
          e.invulnerable ||
          e.p.y > 2 ||
          line.hits.has(e.spawnId)
        )
          continue;
        const u = Math.max(
          0,
          Math.min(
            1,
            ((e.p.x - line.x) * dx + (e.p.z - line.z) * dz) /
              (dx * dx + dz * dz || 1),
          ),
        );
        if (
          Math.hypot(e.p.x - line.x - u * dx, e.p.z - line.z - u * dz) >
          width / 2 + 0.5 * e.root.scale.x
        )
          continue;
        line.hits.add(e.spawnId);
        const damage = ((80 + 40 * b.level) * (b.back ? 0.6 : 1)) / damageScale;
        strike(e, damage, b.back);
        if (!e.root.visible || e.invulnerable) continue;
        if (e.fearBurst !== b.id) {
          e.fearBurst = b.id;
          e.fearHits = 0;
        }
        e.slow = 0.2 + 0.05 * b.level;
        e.vulnerability = 0.05 * (1 + b.level);
        setFear(e, Math.min(2.15, 1.2 + 0.1 * e.fearHits++));
      }
      line.x = x;
      line.z = z;
    }
    if (t < 1) return;
    if (!b.back && b.upgraded) {
      b.back = true;
      b.elapsed = 0;
      for (const line of b.lines) line.hits.clear();
    } else {
      burst = null;
      fx.clear();
      hud();
    }
  }
  function flee(e, dt) {
    if (!e.fear) return false;
    setFear(e, e.invulnerable ? 0 : Math.max(0, e.fear - dt));
    if (!e.fear) return false;
    const angle = Math.atan2(e.p.x - cam.position.x, e.p.z - cam.position.z);
    const step = dt * e.speed * (e.raze?.speed ?? 1) * (1 - e.slow);
    e.p.x += step * Math.sin(angle);
    e.p.z += step * Math.cos(angle);
    e.p.clampScalar(-18, 18);
    e.attack = 0.55;
    if (e.ghoul) e.root.rotation.y += dt * 6;
    else {
      e.root.rotation.y = angle;
      e.step += step * 3;
      e.pose(Math.sin(e.step), 0, 0.12);
    }
    return true;
  }
  return {
    reset,
    wave,
    credit,
    drop,
    collect,
    cast,
    interrupt,
    release,
    update,
    flee,
    get souls() {
      return souls();
    },
    get casting() {
      return casting > 0;
    },
    get active() {
      return !!burst;
    },
  };
}
