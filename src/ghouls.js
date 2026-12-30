import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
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
  const trail = spinTrail(),
    pool = [];
  function create() {
    const root = new T.Group(),
      body = clone(scene),
      head = new T.Object3D();
    head.position.y = 1.9;
    root.add(body, trail.clone(), head);
    arena.add(root);
    return { ghoul: true, root, body, head, p: root.position };
  }
  function summon(actors, wave, yaw) {
    const count = Math.min(6, 3 + Math.floor(wave / 10));
    for (let i = 0; i < count; i++) {
      if (!pool[i]) {
        pool.push(create());
        actors.push(pool[i]);
      }
      const g = pool[i];
      g.root.rotation.y = i * 2.35;
      Object.assign(g, {
        name: enemyName(),
        hp: 3 + Math.floor(wave / 6),
        speed: Math.min(6, 4 + wave * 0.05),
        attack: 0.6,
        dead: false,
        stagger: 0,
      });
      g.root.visible = true;
      let angle = yaw + (i - (count - 1) / 2) * 0.49;
      for (let j = 0; j < 20; j++) {
        g.p
          .set(-Math.sin(angle) * 12, 0, -Math.cos(angle) * 12)
          .add(cam.position)
          .setY(0)
          .clampScalar(-18, 18);
        if (
          g.p.distanceTo(cam.position) > 8 &&
          !pool.some(
            (b) => b !== g && b.root.visible && g.p.distanceTo(b.p) < 3,
          )
        )
          break;
        angle += 0.81;
      }
    }
  }
  function update(g, dt, wave) {
    g.root.rotation.y += dt * 13;
    g.stagger = Math.max(0, g.stagger - dt);
    const dx = cam.position.x - g.p.x,
      dz = cam.position.z - g.p.z,
      d = Math.hypot(dx, dz);
    const step = Math.min(d - 1.6, dt * g.speed * (g.stagger ? 0.48 : 1));
    if (step > 0) {
      g.p.x += (dx * step) / d;
      g.p.z += (dz * step) / d;
    }
    for (const other of pool) {
      if (other === g || !other.root.visible) continue;
      const x = g.p.x - other.p.x,
        z = g.p.z - other.p.z,
        r = Math.hypot(x, z);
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
    update,
    remaining: () => pool.filter((g) => g.root.visible).length,
  };
}
