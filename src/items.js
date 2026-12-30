import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const loader = new GLTFLoader();
function fit(model, length, weapon = false) {
  const bounds = new T.Box3().setFromObject(model, true);
  const size = bounds.getSize(new T.Vector3());
  const max = Math.max(...size);
  if (!max) throw Error("Empty model");
  const group = new T.Group();
  model.position.sub(bounds.getCenter(new T.Vector3()));
  group.add(model);
  group.scale.setScalar(length / max);
  if (weapon) {
    if (max === size.x) group.rotation.y = Math.PI / 2;
    if (max === size.y) group.rotation.x = -Math.PI / 2;
  }
  return group;
}

export async function weaponSlot(name, mount) {
  const model = (
    await loader.loadAsync(window.files?.[name] ?? "./" + name + ".glb")
  ).scene;
  model.traverse((m) => {
    if (!m.isMesh) return;
    if (m.material.map) m.material.map.anisotropy = 4;
    // The katana and its scabbard share a mesh, separated along local Y.
    if (name === "knife") {
      const geo = m.geometry;
      geo.setIndex(
        Array.from(geo.index.array).filter(
          (i) => geo.attributes.position.getY(i) < 0,
        ),
      );
      geo.computeBoundingSphere();
    }
  });
  const weapon = fit(model, name === "gun" ? 1.16 : 1.04, true);
  if (name === "gun") {
    weapon.rotateY(Math.PI);
    weapon.position.set(0, 0.026, -0.068);
  } else weapon.position.set(0, 0.094, -0.17);
  mount.add(weapon);
}

export async function makeLoot(arena) {
  const models = await Promise.all(
    [1, 2, 3, 4, 5].map(async (i) => {
      const id = "food" + i;
      return fit(
        (await loader.loadAsync(window.files?.[id] ?? "./" + id + ".glb"))
          .scene,
        0.79,
      );
    }),
  );
  const drops = [];
  const glow = new T.MeshBasicMaterial({
    color: 0x53ff96,
    transparent: true,
    opacity: 0.88,
  });
  const ring = new T.RingGeometry(0.48, 0.52, 32);
  const bar = new T.BoxGeometry(0.32, 0.09, 0.09);
  function remove(index) {
    arena.remove(drops[index]);
    drops.splice(index, 1);
  }
  function drop(position) {
    if (drops.length >= 24) remove(0);
    const item = new T.Group(),
      cross = new T.Group();
    const food = models[Math.floor(Math.random() * models.length)].clone();
    const halo = new T.Mesh(ring, glow);
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.03;
    cross.add(new T.Mesh(bar, glow), new T.Mesh(bar, glow));
    cross.children[1].rotation.z = Math.PI / 2;
    item.add(food, cross, halo);
    item.position.copy(position).setY(0);
    arena.add(item);
    drops.push(item);
  }
  function update(cam, clock, hp, maxHp, canHeal) {
    let gain = 0;
    for (let i = drops.length - 1; i >= 0; i--) {
      const item = drops[i],
        [food, cross] = item.children;
      food.position.y = 0.61 + 0.08 * Math.sin(clock * 3 + i);
      food.rotation.y = clock * 2;
      cross.position.y = food.position.y + 0.61;
      cross.quaternion.copy(cam.quaternion);
      if (
        canHeal &&
        hp + gain < maxHp &&
        cam.position.y < 2.35 &&
        Math.hypot(
          item.position.x - cam.position.x,
          item.position.z - cam.position.z,
        ) < 1.45
      ) {
        gain += Math.min(maxHp - hp - gain, 10 + Math.floor(Math.random() * 6));
        remove(i);
      }
    }
    return gain;
  }
  return {
    drop,
    update,
    clear() {
      while (drops.length) remove(0);
    },
  };
}
