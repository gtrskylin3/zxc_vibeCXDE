import * as T from "three";

const V = T.Vector3,
  rand = Math.random;
// Bake the neutral skin once. Pieces share the original UVs and materials.
function parts(body) {
  const template = new T.Group();
  body.updateWorldMatrix(true, true);
  const inverse = body.parent.matrixWorld.clone().invert();
  const point = new V();
  body.traverseVisible((m) => {
    if (!m.isMesh) return;
    const source = m.geometry;
    const transform = inverse.clone().multiply(m.matrixWorld);
    const position = source.attributes.position.clone();
    for (let i = 0; i < position.count; i++) {
      m.getVertexPosition(i, point).applyMatrix4(transform);
      position.setXYZ(i, ...point);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", position);
    geo.setAttribute("uv", source.attributes.uv);
    geo.setIndex(source.index);
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    const origin = geo.boundingBox.getCenter(new V());
    geo.translate(-origin.x, -origin.y, -origin.z);
    const part = new T.Mesh(geo, m.material);
    part.position.copy(origin);
    template.add(part);
  });
  return template;
}

export function makeBlood(arena, body) {
  const template = parts(body);
  const pieces = Array.from({ length: 3 }, () =>
    template.children.map((source) => {
      const part = source.clone();
      part.visible = false;
      arena.add(part);
      return {
        part,
        offset: source.position,
        v: new V(),
        spin: new V(),
        age: 0,
      };
    }),
  );
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xb00b16 }),
    160,
  );
  drops.frustumCulled = false;
  drops.count = 0;
  arena.add(drops);
  const pool = Array.from({ length: 160 }, () => ({
    p: new V(),
    v: new V(),
    age: 0,
    r: 0,
  }));
  const dummy = new T.Object3D();
  let cursor = 0,
    batch = 0;
  function spray(point, count, size) {
    for (let i = 0; i < count; i++) {
      const a = pool[cursor++ % pool.length];
      a.p.copy(point);
      a.v.set(rand() - 0.5, rand() - 0.21, rand() - 0.5).multiplyScalar(8);
      a.age = 0.42 + rand() * 0.45;
      a.r = (0.024 + rand() * 0.055) * size;
    }
  }
  function shatter(e) {
    const scale = e.root.scale.x;
    spray(e.p.clone().setY(e.p.y + scale * 1.35), 48, scale);
    for (const a of pieces[batch++ % pieces.length]) {
      const part = a.part;
      part.visible = true;
      part.quaternion.copy(e.root.quaternion);
      part.position
        .copy(a.offset)
        .multiplyScalar(scale)
        .applyQuaternion(part.quaternion)
        .add(e.p);
      a.v
        .copy(part.position)
        .sub(e.p)
        .setY(0)
        .normalize()
        .multiplyScalar(2 + rand() * 2);
      a.v.y = 2 + rand() * 4;
      a.spin.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(13);
      a.scale = scale;
      a.age = 1.3;
    }
  }
  function update(dt) {
    let count = 0;
    for (const a of pool) {
      if (a.age <= 0) continue;
      a.age -= dt;
      a.v.y -= 15 * dt;
      a.p.addScaledVector(a.v, dt);
      if (a.p.y < 0.03) {
        a.p.y = 0.03;
        a.v.setScalar(0);
      }
      dummy.position.copy(a.p);
      dummy.scale
        .set(a.r, a.p.y <= 0.03 ? 0.01 : a.r * 1.6, a.r)
        .multiplyScalar(Math.min(1, Math.max(0, a.age * 5)));
      dummy.updateMatrix();
      drops.setMatrixAt(count++, dummy.matrix);
    }
    drops.count = count;
    if (count) drops.instanceMatrix.needsUpdate = true;
    for (const group of pieces)
      for (const a of group) {
        const p = a.part;
        if (!p.visible) continue;
        a.age -= dt;
        if (a.age <= 0) {
          p.visible = false;
          continue;
        }
        a.v.y -= 16 * dt;
        p.position.addScaledVector(a.v, dt);
        if (p.position.y < 0.12) {
          p.position.y = 0.12;
          a.v.y *= -0.28;
          a.v.multiplyScalar(0.72);
          a.spin.multiplyScalar(0.6);
        }
        p.rotation.x += dt * a.spin.x;
        p.rotation.y += dt * a.spin.y;
        p.rotation.z += dt * a.spin.z;
        p.scale.setScalar(a.scale * Math.min(1, a.age * 2.7));
      }
  }
  return {
    spray,
    shatter,
    update,
    clear() {
      for (const a of pool) a.age = 0;
      drops.count = 0;
      for (const group of pieces) for (const a of group) a.part.visible = false;
    },
  };
}
