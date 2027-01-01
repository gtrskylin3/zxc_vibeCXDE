import { abilities } from "./abilities.js";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { whoosh } from "./audio.js";

const slot = document.getElementById("blink");
const timer = slot.querySelector("span");
export function unlockBlink(on) {
  slot.hidden = !on;
  updateBlink();
}
export function updateBlink() {
  const recharge = abilities.remaining.blink;
  const text = recharge ? String(Math.ceil(recharge)) : "";
  if (timer.textContent !== text) timer.textContent = text;
  if (slot.disabled !== recharge > 0) slot.disabled = recharge > 0;
}
export function blink(position, yaw) {
  if (slot.hidden || abilities.remaining.blink > 0) return;
  const dx = -Math.sin(yaw),
    dz = -Math.cos(yaw);
  // Shorten the ray at the first wall, preserving its direction.
  const limit = (v, d) => (d === 0 ? Infinity : (Math.sign(d) * 18 - v) / d);
  const distance = Math.min(12, limit(position.x, dx), limit(position.z, dz));
  if (distance < 0.5) return;
  position.x += dx * distance;
  position.z += dz * distance;
  abilities.recharge("blink", 8);
  updateBlink();
  whoosh(true);
  document.getElementById("blinkFx").animate(
    [
      { opacity: 1, transform: "scale(1)" },
      { opacity: 0, transform: "scale(1.3)" },
    ],
    { duration: 340 },
  );
}
export async function makeSword(cam) {
  const file = "dragon_slayer_bloodstained";
  const { scene } = await new GLTFLoader().loadAsync(
    window.files?.[file] ?? "./" + file + ".glb",
  );
  // Use the OBJ's local axes instead of the display pose baked into the GLB.
  const blade = scene.getObjectByName("Object_2");
  blade.geometry.translate(0, 0.2, 18);
  blade.scale.setScalar(0.074);
  blade.rotation.y = Math.PI;
  blade.material.map.anisotropy = 4;
  const pivot = new T.Group();
  pivot.visible = false;
  pivot.add(blade);
  cam.add(pivot);
  const trail = document.getElementById("slashFx");
  const smooth = T.MathUtils.smoothstep;
  let elapsed = Infinity;
  function cancel() {
    elapsed = Infinity;
    pivot.visible = false;
    trail.style.opacity = 0;
  }
  function update(dt, walk, portrait, attack, actors, yaw, hit) {
    pivot.visible = true;
    if (attack && elapsed >= 1.12) elapsed = 0;
    const prev = elapsed;
    elapsed += dt;
    const wind = smooth(elapsed, 0, 0.37),
      cut = smooth(elapsed, 0.37, 0.57),
      recover = smooth(elapsed, 0.69, 1.12);
    const up = wind - cut,
      across = cut - recover;
    pivot.position.set(
      (portrait ? 0.16 : 0.29) + 0.09 * up - (portrait ? 0.34 : 0.59) * across,
      -0.32 + walk * 0.01 + 0.17 * up - 0.04 * across,
      -0.46 - 0.18 * across,
    );
    pivot.rotation.set(
      0.68 + 0.5 * up - 0.49 * across,
      -0.26 - 0.84 * up + 1.41 * across,
      -0.56 + 0.65 * up - 0.8 * across,
      "YXZ",
    );
    trail.style.opacity =
      smooth(elapsed, 0.4, 0.49) * (1 - smooth(elapsed, 0.51, 0.73));
    if (prev < 0.36 && elapsed >= 0.36) whoosh(false);
    if (prev < 0.48 && elapsed >= 0.48) {
      const x = -Math.sin(yaw),
        z = -Math.cos(yaw);
      for (const enemy of actors) {
        if (!enemy.root.visible || enemy.dead) continue;
        const dx = enemy.p.x - cam.position.x,
          dz = enemy.p.z - cam.position.z;
        const distance = Math.hypot(dx, dz);
        if (
          distance > 6 ||
          dx * x + dz * z < distance * Math.cos((75 * Math.PI) / 180)
        )
          continue;
        hit(
          enemy,
          enemy.elite ? enemy.maxHp / 5 : enemy.hp,
          enemy.p
            .clone()
            .addScaledVector(T.Object3D.DEFAULT_UP, 1.3 * enemy.root.scale.x),
          false,
          true,
        );
      }
    }
  }
  return { cancel, update };
}
