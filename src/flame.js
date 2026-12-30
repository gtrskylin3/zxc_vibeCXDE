import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { click, roar } from "./audio.js";

const duration = 8,
  refill = 3,
  range = 11;
const V = T.Vector3;
// A single stream of camera-facing animated billboards, in camera space.
function flameJet() {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  geo.instanceCount = 64;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: {
      time: { value: 0 },
      origin: { value: new V() },
      reach: { value: range },
    },
    vertexShader: `
    uniform vec3 origin;
    uniform float time, reach;
    varying float age;
    varying vec2 local;
    void main(){
      float seed=float(gl_InstanceID);
      age=fract(seed/64.+time*1.65);
      float a=seed*2.4+age*4.;
      float r=age*(.2+fract(seed*.719)*.95);
      vec3 center=mix(origin,vec3(0.,.16,-reach),age);
      center.xy+=vec2(cos(a),sin(a))*r;
      float size=.13+age*2.3;
      local=uv*2.-1.;
      center.xy+=position.xy*size;
      gl_Position=projectionMatrix*vec4(center,1.);
    }`,
    fragmentShader: `
    varying float age;
    varying vec2 local;
    uniform float time;
    void main(){
      vec2 p=local;
      float wave=sin(p.x*7.+time*19.)*sin(p.y*8.-time*12.);
      float intensity=clamp(1.-length(p)+.14*wave,0.,1.);
      vec3 col=mix(vec3(1.,.85,.29),vec3(1.,.12,.012),smoothstep(.0,.68,age));
      gl_FragColor=vec4(col,intensity*intensity*.89*(1.-smoothstep(.68,1.,age)));
    }`,
  });
  const jet = new T.Mesh(geo, material);
  jet.frustumCulled = false;
  jet.renderOrder = 4;
  return jet;
}

export async function makeFlame(arena, cam) {
  const asset = await new GLTFLoader().loadAsync(
    window.files?.flamethrower_animated ?? "./flamethrower_animated.glb",
  );
  const model = asset.scene;
  const mixer = new T.AnimationMixer(model);
  const animation = asset.animations[0];
  mixer.clipAction(animation).play();
  const arms = model.getObjectByName("Object_7");
  const mount = new T.Group(),
    pickup = new T.Group(),
    jet = flameJet();
  cam.add(mount, jet);
  arena.add(pickup);
  const halo = new T.Mesh(
    new T.RingGeometry(0.96, 1.05, 48),
    new T.MeshBasicMaterial({ color: 0xff9d19 }),
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.04;
  pickup.add(halo);
  const light = new T.PointLight(0xff6216, 0, 6);
  light.position.set(0.08, -0.12, -1.25);
  cam.add(light);
  const dir = new V(),
    offset = new V();
  let fuel = duration,
    remaining = 0,
    owned = false,
    pulse = 0;
  function silence() {
    jet.visible = false;
    light.intensity = 0;
    roar(false);
  }
  function reset(unlocked = false) {
    silence();
    mixer.setTime(0);
    owned = pickup.visible = mount.visible = false;
    remaining = pulse = 0;
    fuel = duration;
    if (unlocked) grant();
  }
  reset();
  function drop(position) {
    if (owned || pickup.visible) return;
    pickup.add(model);
    pickup.position.copy(position).setY(0);
    pickup.visible = true;
    model.scale.setScalar(0.015);
    model.position.set(0, 0.84, -0.69);
    model.rotation.set(0, 0, 0);
    arms.visible = false;
  }
  function collect(clock, allowed) {
    if (!pickup.visible) return false;
    pickup.rotation.y = clock * 1.8;
    model.position.y = 0.86 + 0.13 * Math.sin(clock * 3);
    if (
      !allowed ||
      Math.hypot(
        pickup.position.x - cam.position.x,
        pickup.position.z - cam.position.z,
      ) > 2
    )
      return false;
    grant();
    click(1200);
    return true;
  }
  function grant() {
    owned = true;
    pickup.visible = false;
    mount.add(model);
    arms.visible = true;
    model.scale.setScalar(0.008);
    model.position.set(0, 0, 0);
    model.rotation.y = Math.PI;
  }
  function update(dt, clock, active, firing, portrait, walk, actors, hit) {
    if (remaining > 0) {
      remaining = Math.max(0, remaining - dt);
      if (remaining < 1e-6) {
        remaining = 0;
        fuel = duration;
        if (active) click(950);
      }
      mixer.setTime(
        remaining ? animation.duration * (1 - remaining / refill) : 0,
      );
    }
    mount.visible = active;
    if (!active) {
      silence();
      return;
    }
    const dip = Math.sin((Math.PI * remaining) / refill);
    mount.position.set(
      portrait ? 0.14 : 0.24,
      -0.26 + walk * 0.009 - dip * 0.23,
      -0.33,
    );
    mount.rotation.set(dip * 0.55, 0.16, dip * 0.6);
    if (!firing || remaining) {
      silence();
      return;
    }
    const burn = Math.min(dt, fuel);
    fuel -= burn;
    if (fuel < 1e-6) {
      fuel = 0;
      remaining = refill;
    }
    jet.visible = true;
    const u = jet.material.uniforms;
    u.time.value = clock;
    u.origin.value
      .set(-0.007, 0.065, -0.81)
      .applyEuler(mount.rotation)
      .add(mount.position);
    light.intensity = 6 + Math.sin(clock * 52) * 1.5;
    roar(true);
    cam.getWorldDirection(dir);
    pulse -= dt;
    for (const enemy of actors) {
      if (!enemy.root.visible || enemy.dead) continue;
      const size = enemy.root.scale.x;
      offset.copy(enemy.p);
      offset.y += 1.38 * size;
      offset.sub(cam.position);
      const depth = offset.dot(dir);
      if (depth <= 0 || depth > range + size * 0.7) continue;
      if (
        offset.lengthSq() - depth * depth >
        (size * 1.08 + depth * 0.145) ** 2
      )
        continue;
      hit(enemy, 16 * burn, offset.add(cam.position), false, pulse <= 0);
    }
    if (pulse <= 0) pulse = 0.11;
  }
  return {
    reset,
    drop,
    collect,
    update,
    hide() {
      mount.visible = false;
      silence();
    },
    get owned() {
      return owned;
    },
    get dropped() {
      return pickup.visible;
    },
    get hud() {
      return remaining
        ? "ЗАРЯДКА " + remaining.toFixed(1) + " С"
        : "ОГНЕМЁТ  " + Math.ceil((fuel / duration) * 100) + "%";
    },
  };
}
