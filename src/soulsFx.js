import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

export async function makeScepter(arena, radial) {
  const { scene } = await new GLTFLoader().loadAsync(
    window.files?.aghanim ?? "./aghanim.glb",
  );
  const box = new T.Box3().setFromObject(scene, true);
  const size = box.getSize(new T.Vector3());
  const item = new T.Group(),
    pivot = new T.Group();
  scene.position.sub(box.getCenter(new T.Vector3()));
  pivot.add(scene);
  if (size.z > size.y) pivot.rotation.x = -Math.PI / 2;
  else if (size.x > size.y) pivot.rotation.z = Math.PI / 2;
  pivot.rotation.order = "YXZ";
  pivot.scale.setScalar(2.35 / Math.max(size.x, size.y, size.z));
  const ring = new T.Mesh(
    new T.RingGeometry(1.05, 1.12, 56),
    new T.MeshBasicMaterial({ color: 0x5ffbff, side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.045;
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: radial,
      color: 0x009bff,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  glow.scale.set(3.2, 4, 1);
  glow.position.y = 1.6;
  item.add(pivot, ring, glow);
  item.animate = (time) => {
    pivot.rotation.y = time * 1.8;
    pivot.position.y = 1.48 + 0.12 * Math.sin(time * 3);
  };
  item.visible = false;
  arena.add(item);
  return item;
}

function fearMaterial() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.font = "bold 44px Arial";
  ctx.textAlign = "center";
  ctx.strokeStyle = "#051027";
  ctx.lineWidth = 8;
  ctx.lineJoin = "round";
  ctx.strokeText("СТРАХ", 128, 49);
  ctx.fillStyle = "#b6efff";
  ctx.fillText("СТРАХ", 128, 49);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return new T.SpriteMaterial({ map, depthWrite: false, transparent: true });
}
let label;
const cold = new WeakMap();
export function setFear(e, duration) {
  const changed = !!e.fear !== !!duration;
  e.fear = duration;
  if (!changed) return;
  if (!e.tag) {
    e.tag = new T.Sprite((label ??= fearMaterial()));
    e.tag.scale.set(1.85, 0.46, 1);
    e.tag.position.y = e.ghoul ? 2.54 : 3.16;
    e.root.add(e.tag);
    e.tints = [];
    if (!e.ghoul)
      e.body.traverse((m) => {
        if (!m.isMesh) return;
        const normal = m.material;
        if (!cold.has(normal)) {
          const blue = normal.clone();
          blue.color.multiply(new T.Color(0.5, 0.8, 1.32));
          blue.emissive?.setHex(0x102d62);
          cold.set(normal, blue);
        }
        e.tints.push({ m, normal, blue: cold.get(normal) });
      });
  }
  e.tag.visible = !!duration;
  for (const { m, normal, blue } of e.tints)
    m.material = duration ? blue : normal;
}

// Two instanced draws for up to twenty moving fronts and their ember trails.
export function makeEffects(arena, range) {
  const group = new T.Group(),
    dummy = new T.Object3D();
  arena.add(group);
  const time = { value: 0 },
    back = { value: 0 };
  function batch(vertexShader, fragmentShader) {
    const material = new T.ShaderMaterial({
      uniforms: { time, back },
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
      vertexShader:
        "varying vec2 v; varying float seed; uniform float time; void main(){v=uv; seed=float(gl_InstanceID);" +
        vertexShader +
        "}",
      fragmentShader:
        "varying vec2 v; varying float seed; uniform float time,back;" +
        fragmentShader,
    });
    const m = new T.InstancedMesh(
      new T.PlaneGeometry(1, 1, 16, 24),
      material,
      20,
    );
    m.frustumCulled = false;
    group.add(m);
    return m;
  }
  const tails = batch(
    `
    float curl=sin(v.y*9.+seed+time*8.)*(1.-v.y);
    vec3 p=vec3(position.x*(.45+.55*v.y)+.16*curl,.06+.06*curl,1.-v.y);
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(p,1.);
  `,
    `
    void main(){
      float y=v.y;
      float x=v.x-.5;
      float noise=sin(x*19.+time*14.-y*7.+seed)+.4*sin(y*13.+x*42.-time*19.);
      x+=.055*noise;
      float core=exp(-abs(x)*13.);
      float spark=pow(max(0.,cos(73.*x+seed-19.*y+time*20.)),24.);
      vec3 hot=mix(vec3(1.,.04,.002),vec3(.98,.015,.29),back);
      vec3 c=hot*(core*1.7+.23+noise*.17)+spark*vec3(1.,.36,.015);
      float fade=smoothstep(.0,.68,y)*(1.-smoothstep(.74,1.,y));
      gl_FragColor=vec4(c,fade*(1.-smoothstep(.05,.46,abs(x))));
    }`,
  );
  const ghosts = batch(
    `
    vec4 center=modelViewMatrix*instanceMatrix[3];
    vec2 scale=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
    center.xy+=position.xy*scale;
    gl_Position=projectionMatrix*center;
  `,
    `
    void main(){
      vec2 p=v*2.-1.;
      float y=p.y;
      float f=time*10.+seed*6.;
      float wind=sin(y*6.-f)*.1+sin(y*12.-f*2.)*.04;
      p.x+=wind*(.3+abs(y));
      float x=abs(p.x);
      float tongues=sin(22.*p.x+sin(7.*y-f)+f)+.45*sin(42.*p.x-11.*y+f);
      float shape=length(vec2(x*2.,(y+.08)*1.12))+.16*tongues*(.32+abs(y));
      float fire=1.-smoothstep(.17,.95,shape);
      float smoke=1.-smoothstep(.05,.98,length(p));
      float jaw=smoothstep(-.4,.02,y);
      float face=1.-smoothstep(.21,.32,length(vec2(x*(2.25-jaw),y))-.035*tongues);
      float eyes=1.-smoothstep(.0,.046,length(vec2((x-.11)*.45,y-.01-x*.49)));
      float mouth=1.-smoothstep(.012,.065,length(vec2(x,(y+.18)*.31)));
      vec3 hot=mix(vec3(1.,.035,.001),vec3(1.,.03,.36),back);
      vec3 color=hot*(fire*1.35+smoke*.25)+vec3(.95,.29,.02)*pow(fire,3.);
      color=mix(color,vec3(.028,.001,.012),face);
      color+=vec3(1.,.68,.22)*eyes*1.6+hot*mouth*.93;
      gl_FragColor=vec4(color,min(1.,smoke*.72+fire*1.25));
    }`,
  );
  const overlay = document.getElementById("soulFx");
  function clear() {
    group.visible = false;
    overlay.style.opacity = 0;
  }
  clear();
  function begin(n, returning, t) {
    group.visible = true;
    ghosts.count = tails.count = n;
    ghosts.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true;
    time.value = t;
    back.value = returning ? 1 : 0;
    overlay.style.opacity = Math.max(0, 1 - t * 3) * (returning ? 0.4 : 0.9);
  }
  function line(i, x, z, dx, dz, width, t) {
    dummy.position.set(x, 0, z);
    dummy.rotation.y = Math.atan2(-dx, -dz);
    dummy.scale.set(width, 1, Math.min(5, t * range));
    dummy.updateMatrix();
    tails.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 1.12 + 0.25 * Math.sin(i * 1.8 + t * 7);
    const size = Math.min(2.95, width) * Math.min(1, t * 12, (1 - t) * 12);
    dummy.scale.set(size * 0.85, size * 1.24, 1);
    dummy.updateMatrix();
    ghosts.setMatrixAt(i, dummy.matrix);
  }

  function charge(p, t) {
    begin(14, false, t);
    overlay.style.opacity = 0.15 + 0.68 * t;
    const r = 1.25 + 5 * (1 - t);
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7 + t * t * 4;
      const x = Math.sin(a),
        z = Math.cos(a);
      line(i, p.x + r * x, p.z + r * z, -x, -z, 0.82, t);
    }
  }
  return { begin, line, clear, charge };
}
