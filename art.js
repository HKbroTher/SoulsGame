import * as T from "./lib/three.module.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { clone } from "./lib/SkeletonUtils.js";

const loader = new GLTFLoader(),
  models = {},
  V = T.Vector3;
const boneNames = {
  hero: [
    "spine_01_014",
    "thigh_l_02",
    "calf_l_03",
    "foot_l_04",
    "thigh_r_08",
    "calf_r_09",
    "foot_r_010",
    "upperarm_l_041",
    "lowerarm_l_042",
    "upperarm_r_020",
    "lowerarm_r_021",
    "hand_r_022",
  ],
  guard: [
    "spine_012",
    "L_leg_02",
    "L_knee_03",
    "L_anke_04",
    "R_leg_07",
    "R_knee_08",
    "R_anke_09",
    "L_arm_015",
    "L_elbow_016",
    "R_arm_039",
    "R_elbow_040",
    "R_wrist_041",
  ],
  hollow:
    "Spine_011 L_Thigh_02 L_Calf_03 L_Foot_04 R_Thigh_07 R_Calf_00 R_Foot_08 L_UpperArm_019 L_Forearm_020 R_UpperArm_043 R_Forearm_044 R_Hand_045"
      .split(" ")
      .map((n) => "Bip01_" + n),
  lord: "Spine_010 LeftUpLeg_02 LeftLeg_03 LeftFoot_04 RightUpLeg_06 RightLeg_07 RightFoot_08 LeftArm_014 LeftForeArm_00 RightArm_017 RightForeArm_018 RightHand_019"
    .split(" ")
    .map((n) => "QuickRigCharacter_" + n),
};
function rig(a) {
  const type = a.type,
    hero = type === "hero",
    lord = a.lord,
    hollow = type === "hollow";
  const { scene, animations } = models[type],
    model = clone(scene);
  if (animations.length) {
    const mixer = new T.AnimationMixer(model);
    mixer.clipAction(animations[0]).play();
    mixer.update(0.01);
  }
  model.updateMatrixWorld(true);
  // Each FBX export has a different local bone frame. Map the rest pose into
  // model axes once so that layered rotations work on all four skeletons.
  const bones = boneNames[type].map((n) => {
    let b = model.getObjectByName(n),
      basis = b.parent.getWorldQuaternion(new T.Quaternion());
    return {
      b,
      rest: b.quaternion.clone(),
      basis,
      inv: basis.clone().invert(),
    };
  });
  const size = new T.Box3().setFromObject(model, true);
  const height = size.max.y - size.min.y;
  const pivot = new T.Group();
  pivot.rotation.y = Math.PI;
  pivot.scale.setScalar(2 / height);
  pivot.position.y = -1;
  model.position.y -= size.min.y;
  pivot.add(model);
  a.body.add(pivot);
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  if (lord) {
    // Bind the independently skinned relic to the palm instead of the ground.
    const hand = model.getObjectByName("QuickRigCharacter_LeftHand_015");
    hand.attach(model.getObjectByName("joint1_022"));
  }
  const q = new T.Quaternion(),
    angles = new T.Euler();
  function pose(i, x = 0, y = 0, z = 0) {
    const { b, rest, basis, inv } = bones[i];
    q.setFromEuler(angles.set(x, y, z, "YXZ"));
    b.quaternion.copy(inv).multiply(q).multiply(basis).multiply(rest);
  }
  let speed = 0,
    phase = 0;
  a.animate = (dt, walking, attack, roll, heal, time) => {
    speed = T.MathUtils.damp(speed, walking ? 1 : 0, 15, dt);
    phase += dt * speed * (lord ? 5.2 : hero ? 11 : 8);
    let gait = Math.sin(phase) * speed,
      step = Math.cos(phase) * speed;
    const tuck = Math.sin((Math.PI * roll) / 0.54);
    const drink = Math.sin((Math.PI * heal) / 0.92);
    const breath = 0.023 * Math.sin(time * 2.7 + a.home.x);
    let wind = 0,
      cut = 0;
    if (attack) {
      let { t, wind: w, total } = attack;
      const smooth = T.MathUtils.smoothstep;
      wind = smooth(t, 0, w * 0.75) * (1 - smooth(t, w * 0.68, w + 0.012));
      cut = smooth(t, w * 0.65, w + 0.012) * (1 - smooth(t, w + 0.06, total));
    }
    let side = lord ? -1 : 1;
    pose(
      0,
      0.08 * speed +
        breath +
        0.41 * cut +
        0.56 * tuck -
        0.2 * wind -
        a.hit * 1.6,
      side * (0.74 * wind - 0.92 * cut) + gait * 0.13,
      -0.05 * step,
    );
    for (let i = 0; i < 2; i++) {
      let sign = i ? -1 : 1,
        lift = Math.max(0, step * sign),
        k = 1 + i * 3;
      let bend = 0.69 * lift + 0.1 * speed + 1.42 * tuck;
      let thigh = -sign * gait * 0.5 - 0.35 * bend - 1.03 * tuck;
      pose(k, thigh, 0, hero ? -0.075 * sign : 0);
      pose(k + 1, bend);
      pose(k + 2, -thigh - bend * 0.74);
    }
    if (lord) {
      pose(
        7,
        -1.2 * wind + 0.93 * cut,
        1.14 * cut - 0.52 * wind,
        -0.08 - 0.2 * cut,
      );
      pose(8, -0.53 * wind - 0.88 * cut);
      pose(9, -0.25 * gait - 0.42 * cut, 0, -0.21);
    } else {
      pose(
        7,
        gait * 0.23 - 0.21 - 0.53 * tuck,
        0.15 * wind,
        hero ? -0.52 : 0.06,
      );
      pose(8, -0.26 - 0.64 * tuck, hero ? -0.23 : 0);
      pose(
        9,
        -0.2 * gait - 1.76 * wind - 0.68 * cut - 0.63 * tuck - 1.05 * drink,
        0.53 * wind - 0.67 * cut,
        hero ? 0.52 - 0.47 * wind : -0.09,
      );
      pose(
        10,
        -0.16 - 0.41 * wind - 0.24 * cut - 0.95 * drink,
        hero ? 0.32 : 0,
      );
      pose(11, 0.52 * cut - 0.36 * wind);
    }
    a.body.rotation.x = -2 * Math.PI * (roll ? 1 - roll / 0.54 : 0);
    a.body.position.y = 1 + 0.038 * Math.abs(gait) - 0.31 * tuck - 0.09 * cut;
  };
  a.animate(0, false, null, 0, 0, 0);
}
export async function loadArt(scene, actors, flames, progress) {
  const names = [
    ...Object.keys(boneNames),
    "tree",
    "saint",
    "lancet",
    "rose",
    "torch",
  ];
  let done = 0;
  await Promise.all(
    names.map(async (key) => {
      const gltf = await loader.loadAsync("assets/" + key + ".glb");
      models[key] = gltf;
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (key === "hollow") m.color.setHex(0xa59880);
        if (key === "lord") {
          m.emissiveMap = m.map;
          m.emissive.setHex(0xb4a295);
          m.emissiveIntensity = 0.4;
        }
        if (key === "hero") m.color.setHex(0xc6c6c2);
        if (key === "saint") m.color.setHex(0x99968e);
        if (key === "lancet") {
          m.emissiveMap = m.map;
          m.emissive.setHex(0xff9f46);
          m.emissiveIntensity = 1.7;
        }
        if (key === "torch" || key === "tree") o.castShadow = false;
        o.receiveShadow = true;
      });
      progress(++done, names.length);
    }),
  );
  actors.forEach(rig);
  function place(name, x, y, z, h, angle = 0) {
    const m = models[name].scene.clone(),
      bounds = new T.Box3().setFromObject(m);
    const origin = bounds.getCenter(new V());
    origin.y = bounds.min.y;
    const g = new T.Group();
    scene.add(g);
    g.add(m);
    m.position.sub(origin);
    g.scale.setScalar(h / (bounds.max.y - bounds.min.y));
    g.position.set(x, y, z);
    g.rotation.y = angle;
  }
  for (const f of flames)
    place("torch", f.position.x, f.position.y - 1.03, f.position.z, 1.15);
  for (let s of [-1, 1]) {
    place("tree", s * 6.4, -1.58, 21, s > 0 ? 9 : 12, s * 1.8);
    place("tree", s * 5.5, -1.9, 5, 9, s);
    place("tree", -27, 3.55, -14 + s * 4, 12, s * 3);
    place("saint", s * 5.15, -0.17, 18.8, 5.4, -s * 0.44);
    place("saint", s * 4.8, 6, -19, 6, -s * 0.31);
    place("saint", s * 9, 6, -47.6, 8, -s * 0.58);
    for (let z of [-31, -37, -43])
      place("lancet", s * 12.78, 7, z, 9, (-s * Math.PI) / 2);
    for (let z of [18, 11, 1])
      place("lancet", s * 7.42, 0.2, z, 5.65, (-s * Math.PI) / 2);
  }
  for (let x of [-5, 0, 5]) place("lancet", x, 6, -49.94, 7.6);
  place("rose", 0, 12.15, -49.85, 11.5);
}
