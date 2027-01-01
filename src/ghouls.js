import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
const maxGhouls = 25;
import { enemyName } from "./raid.js";

// One tapered ribbon with a hot outer edge, shared by every spinning ghoul.
function spinTrail() {
  const mesh = new T.PlaneGeometry(1, 1, 64, 5);
  const { position, uv } = mesh.attributes;
  for (let i = 0; i < position.count; i++) {
    const t = uv.getX(i),
      v = uv.getY(i),
      angle = t * 6.15;
    const radius = 1.98 - (1 - v) * (0.2 + 0.95 * t);
    position.setXYZ(
      i,
      Math.cos(angle) * radius,
      0.93 + 0.27 * Math.sin(angle + 0.5) + 0.37 * v + 0.14 * t,
      Math.sin(angle) * radius,
    );
  }
  return new T.Mesh(
    mesh,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 v;
  void main(){
    float rim=smoothstep(.82,.94,v.y);
    float lines=pow(max(0.,cos(v.y*48.+sin(v.x*12.))),8.);
    vec3 tint=mix(vec3(1.,.04,.008),vec3(1.,.95,.32),rim);
    tint.g+=lines*.27+v.y*.16;
    float alpha=smoothstep(0.,.26,v.x)*(1.-smoothstep(.93,1.,v.x));
    gl_FragColor=vec4(tint,alpha*min(1.,v.y*.82+rim+lines*.32));
  }`,
    }),
  );
}

export async function makeGhouls(arena, cam) {
  const { scene } = await new GLTFLoader().loadAsync(
    window.files?.ghoul ?? "./ghoul.glb",
  );
  const box = new T.Box3().setFromObject(scene, true);
  scene.scale.setScalar(2.15 / (box.max.y - box.min.y));
  scene.position.y = -box.min.y * scene.scale.y;
  // Pose the static rig in world axes before cloning it.
  function pose(name, x, y, z) {
    const bone = scene.getObjectByName(name);
    const parent = bone.parent.getWorldQuaternion(new T.Quaternion());
    const rotation = new T.Quaternion().setFromEuler(new T.Euler(x, y, z));
    bone.quaternion.premultiply(
      parent.clone().invert().multiply(rotation).multiply(parent),
    );
  }
  pose("Chr_Spine1_22", 0.24, 0.32, 0);
  pose("Chr_LArm_25", 0, -0.4, -0.54);
  pose("Chr_RArm_75", 0, -0.25, 0.25);
  pose("Chr_LForeArm_26", 0, -0.95, 0.28);
  pose("Chr_RForeArm_76", 0, 0.45, 0);
  pose("Chr_LUpLeg_14", -0.42, 0, 0.24);
  pose("Chr_LLeg_15", 0.56, 0, 0);
  pose("Chr_RUpLeg_18", 0.15, 0, -0.3);
  // The rig holds one pose. Bake it once and draw all bodies in batches.
  scene.updateMatrixWorld(true);
  const batches = [],
    pool = [];
  const point = new T.Vector3();
  scene.traverse((m) => {
    if (!m.isMesh) return;
    const geometry = m.geometry.clone();
    const pos = geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      m.getVertexPosition(i, point).applyMatrix4(m.matrixWorld);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    geometry.deleteAttribute("skinIndex");
    geometry.deleteAttribute("skinWeight");
    geometry.deleteAttribute("tangent");
    geometry.computeVertexNormals();
    const batch = new T.InstancedMesh(geometry, m.material, maxGhouls);
    batch.frustumCulled = false;
    batch.count = 0;
    batches.push(batch);
    arena.add(batch);
  });
  const white = new T.Color(1, 1, 1),
    cold = new T.Color(0.2, 0.72, 2.1);
  function sync() {
    let count = 0;
    for (const g of pool) {
      if (!g.root.visible) continue;
      g.root.updateMatrix();
      for (const batch of batches) {
        batch.setMatrixAt(count, g.root.matrix);
        batch.setColorAt(count, g.fear ? cold : white);
      }
      count++;
    }
    for (const batch of batches) {
      batch.count = count;
      batch.visible = count > 0;
      if (count)
        batch.instanceColor.needsUpdate =
          batch.instanceMatrix.needsUpdate = true;
    }
  }
  const trail = spinTrail();
  function create() {
    const root = new T.Group(),
      head = new T.Object3D();
    head.position.y = 1.9;
    root.add(trail.clone(), head);
    arena.add(root);
    return { ghoul: true, root, body: root, head, p: root.position };
  }
  function summon(actors, wave, yaw) {
    const count = Math.min(maxGhouls, 3 * 2 ** Math.min(4, wave / 5 - 1));
    // Separate grid slots keep even a full summon clear of a cornered player.
    const slots = [];
    for (let x = -16; x <= 16; x += 4)
      for (let z = -16; z <= 16; z += 4) {
        const dx = x - cam.position.x,
          dz = z - cam.position.z,
          r = Math.hypot(dx, dz);
        if (r < 8) continue;
        const facing = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) / r;
        slots.push({
          x,
          z,
          score: Math.abs(r - 12) - facing * 3 + Math.random(),
        });
      }
    slots.sort((a, b) => a.score - b.score);
    for (let i = 0; i < count; i++) {
      if (!pool[i]) {
        pool.push(create());
        actors.push(pool[i]);
      }
      const g = pool[i];
      g.root.rotation.y = i * 2.35;
      Object.assign(g, {
        spawnId: Symbol(),
        raze: null,
        name: enemyName(),
        hp: 3 + Math.floor(wave / 6),
        speed: Math.min(6, 4 + wave * 0.05),
        attack: 0.6,
        dead: false,
        stagger: 0,
      });
      g.root.visible = true;
      g.p.set(slots[i].x, 0, slots[i].z);
    }
  }
  function update(g, dt, wave) {
    g.root.rotation.y += dt * 13;
    g.stagger = Math.max(0, g.stagger - dt);
    const dx = cam.position.x - g.p.x,
      dz = cam.position.z - g.p.z,
      d = Math.hypot(dx, dz);
    const step = Math.min(
      d - 1.6,
      dt * g.speed * (g.raze?.speed ?? 1) * (g.stagger ? 0.48 : 1),
    );
    if (step > 0) {
      g.p.x += (dx * step) / d;
      g.p.z += (dz * step) / d;
    }
    for (const other of pool) {
      if (other === g || !other.root.visible) continue;
      const x = g.p.x - other.p.x,
        z = g.p.z - other.p.z,
        r = Math.sqrt(x * x + z * z);
      if (r > 0 && r < 2.8) {
        g.p.x += (x / r) * (2.8 - r) * dt * 4;
        g.p.z += (z / r) * (2.8 - r) * dt * 4;
      }
    }
    g.p.clampScalar(-18, 18);
    g.attack -= dt;
    if (d < 2.1 && g.attack <= 0 && cam.position.y < 2.95) {
      g.attack = 0.85;
      return 8 + Math.floor(wave * 0.5);
    }
    return 0;
  }
  return {
    summon,
    sync,
    update,
    remaining: () => pool.filter((g) => g.root.visible).length,
  };
}
