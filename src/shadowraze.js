import { abilities, razes, razeHit, inRaze } from "./abilities.js";
import { makeRazeFx } from "./razeFx.js";
import { razeSound } from "./audio.js";

export function makeShadowraze(arena, cam, tryCast) {
  const fx = makeRazeFx(arena);
  const slots = razes.map((raze) => {
    const button = document.getElementById(raze.id);
    button.onpointerdown = (e) => {
      e.preventDefault();
      tryCast(raze);
    };
    return { raze, button, timer: button.querySelector("span") };
  });
  let cast = null;
  function sync() {
    for (const { raze, button, timer } of slots) {
      const charging = cast?.raze === raze;
      const left = abilities.remaining[raze.id];
      const text = charging
        ? cast.left.toFixed(1)
        : left
          ? String(Math.ceil(left))
          : "";
      if (timer.textContent !== text) timer.textContent = text;
      if (button.disabled !== !!text) button.disabled = !!text;
    }
  }
  function unlock() {
    for (const { raze, button } of slots) {
      button.hidden = !abilities.level;
      button.title =
        raze.name +
        " койл · " +
        raze.distance.toFixed(1) +
        " м · Ур. " +
        abilities.level;
    }
    sync();
  }
  function reset() {
    cast = null;
    fx.clear();
    unlock();
  }
  function interrupt() {
    if (!cast) return;
    fx.cancel();
    cast = null;
    sync();
  }
  function start(raze) {
    if (!abilities.level || cast || abilities.remaining[raze.id]) return false;
    cast = { raze, left: abilities.castTime(0.55) };
    sync();
    return true;
  }
  function update(dt, yaw, actors, hit) {
    if (!abilities.level) return;
    fx.update(dt, cam.position);
    if (cast) {
      const { raze } = cast;
      const x = cam.position.x - Math.sin(yaw) * raze.distance;
      const z = cam.position.z - Math.cos(yaw) * raze.distance;
      cast.left -= dt;
      fx.target(x, z, Math.min(-0.001, cast.left));
      if (cast.left <= 1e-8) {
        cast = null;
        abilities.recharge(raze.id, 10);
        fx.fire(cam.position);
        razeSound();
        for (const e of actors) {
          if (!inRaze(e, x, z)) continue;
          const point = e.p.clone().setY(e.p.y + e.root.scale.x);
          hit(e, razeHit(e, abilities.level), point, false, true, 6);
        }
      }
    }
    sync();
  }
  return {
    reset,
    unlock,
    interrupt,
    start,
    update,
    get casting() {
      return !!cast;
    },
  };
}
