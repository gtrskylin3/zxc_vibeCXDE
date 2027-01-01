import * as T from "three";
import { radius } from "./abilities.js";

const noise = `
float hash(vec2 p) {
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
             mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
}
`;
const plane = new T.PlaneGeometry(1, 1);
const vertex = `
  varying vec2 v;
  void main(){
    v=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
const floorShader = `
void main(){
  vec2 p=v*2.-1.;
  float r=length(p);
  float a=atan(p.y,p.x);
  float spikes=noise(vec2(67.*a,1.))*.25+noise(vec2(23.*a,1.))*.13;
  if(age<0.){
    float rim=1.-smoothstep(.004,.023,abs(r-.84));
    float arc=pow(max(0.,cos(3.*a+age*7.)),4.);
    gl_FragColor=vec4(1.,.15+.45*arc,.03,rim*(.52+.45*arc)+.14*(1.-smoothstep(.4,.84,r)));
    return;
  }
  float pulse=1.-smoothstep(.04,.31,age);
  float edge=.45+.21*smoothstep(0.,.1,age);
  float displace=noise(12.*p+age)*.14+spikes*(pulse+.18);
  float ink=1.-smoothstep(edge-.15,edge+.02,r-displace);
  float ring=1.-smoothstep(.015,.14,abs(r-edge+.07-displace*.5));
  float core=(1.-smoothstep(.0,.56,r))*pulse;
  vec3 tint=vec3(.013,.002,.006)+vec3(1.,.046,.003)*(core*2.+ring*pulse*.42);
  gl_FragColor=vec4(tint,ink*(.65+.35*ring)*(1.-smoothstep(.17,.95,age)));
}`;
const plumeShader = `
void main(){
  float t=age;
  float y=v.y;
  vec2 p=vec2((v.x-.5)*2.,y-t*1.35);
  float n=noise(p*vec2(5.,3.))*.66+noise(p*vec2(12.,9.))*.34;
  float x=abs(p.x+.14*(n-.5)+.055*sin(11.*y-t*8.));
  float w=.06+.35*exp(-7.*y)+.18*t;
  float body=1.-smoothstep(.02,w+.42*n,x);
  float top=smoothstep(.04,.42,t*5.5-y)*(1.-smoothstep(.53,1.,y));
  float smoke=smoothstep(.15,.55,n+.18*body)*body;
  float ember=exp(-x*16.)*(.42+n)*max(0.,1.-y*1.4);
  float burn=1.-smoothstep(.03,.34,t);
  vec3 tint=vec3(.014,.004,.008)+vec3(1.,.066,.008)*ember*burn*2.7;
  tint+=vec3(1.,.38,.05)*exp(-x*45.-y*4.)*burn;
  float alpha=max(smoke,ember*burn)*top*(1.-smoothstep(.22,.88,t));
  gl_FragColor=vec4(tint,alpha*.94);
}`;

// Recycle overlapping impacts. All sparks and fragments for one impact share a draw.
function impact(arena) {
  const root = new T.Group();
  arena.add(root);
  root.visible = false;
  const age = { value: 0 };
  function surface(shader) {
    const mesh = new T.Mesh(
      plane,
      new T.ShaderMaterial({
        uniforms: { age },
        transparent: true,
        depthWrite: false,
        vertexShader: vertex,
        fragmentShader: "uniform float age; varying vec2 v;" + noise + shader,
      }),
    );
    root.add(mesh);
    return mesh;
  }
  const floor = surface(floorShader);
  floor.rotation.x = -Math.PI / 2;
  floor.scale.setScalar((2 * radius) / 0.84);
  floor.position.y = 0.065;
  const plume = surface(plumeShader);
  plume.scale.set(5.2, 7.6, 1);
  plume.position.y = 3.8;
  const shards = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({ fog: false }),
    96,
  );
  shards.frustumCulled = false;
  const dummy = new T.Object3D();
  const debris = Array.from({ length: shards.count }, (_, i) => {
    const a = Math.random() * Math.PI * 2,
      r = 0.9 + Math.random() * 4.7;
    const dark = i % 4 === 0;
    const color = new T.Color(dark ? 0x130606 : i % 3 ? 0xff3d07 : 0xffb32a);
    shards.setColorAt(i, color);
    return {
      color,
      dx: Math.sin(a) * r,
      dz: Math.cos(a) * r,
      vy: 4 + Math.random() * 9,
      size: dark ? 0.045 + Math.random() * 0.06 : 0.014 + 0.015 * Math.random(),
      dark,
      life: 0.31 + Math.random() * 0.41,
    };
  });
  root.add(shards);
  function draw(t, cam) {
    age.value = t;
    plume.visible = shards.visible = t >= 0;
    if (t < 0) return;
    plume.rotation.y = Math.atan2(
      cam.x - root.position.x,
      cam.z - root.position.z,
    );
    let count = 0;
    for (const d of debris) {
      if (t >= d.life) continue;
      const y = 0.12 + d.vy * t - 12 * t * t;
      if (y < 0) continue;
      const size = d.size * (1 - t / d.life);
      dummy.position.set(d.dx * t, y, d.dz * t);
      dummy.scale.set(size, size * (d.dark ? 1.8 : 6), size);
      if (d.dark) dummy.rotation.set(t * 11, d.dx, t * 6);
      else
        dummy.rotation.set(
          Math.atan2(d.dz, d.vy - 24 * t),
          0,
          -Math.atan2(d.dx, d.vy - 24 * t),
        );
      dummy.updateMatrix();
      shards.setMatrixAt(count, dummy.matrix);
      shards.setColorAt(count++, d.color);
    }
    shards.count = count;
    shards.instanceMatrix.needsUpdate = shards.instanceColor.needsUpdate = true;
  }
  return { root, draw, age };
}
export function makeRazeFx(arena) {
  const pool = Array.from({ length: 4 }, () => impact(arena));
  let index = 0;
  function target(x, z, t) {
    const obj = pool[index];
    obj.root.visible = true;
    obj.root.position.set(x, 0, z);
    obj.draw(t);
  }
  function fire(cam) {
    pool[index].draw(0, cam);
    index = (index + 1) % pool.length;
  }
  function update(dt, cam) {
    for (const obj of pool) {
      if (!obj.root.visible || obj.age.value < 0) continue;
      const t = obj.age.value + dt;
      if (t >= 0.95) obj.root.visible = false;
      else obj.draw(t, cam);
    }
  }
  return {
    target,
    fire,
    update,
    cancel() {
      pool[index].root.visible = false;
    },
    clear() {
      for (const obj of pool) obj.root.visible = false;
    },
  };
}
