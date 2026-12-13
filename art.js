import { mantle } from "./mantle.js";
import * as T from "./lib/three.module.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { clone } from "./lib/SkeletonUtils.js";

const loader = new GLTFLoader(),
  models = {},
  V = T.Vector3;
const boneNames = {
  fiend:
    "Spine1_M_017 Hip_L_085 Knee_L_088 Ankle_L_089 Hip_R_02 Knee_R_05 Ankle_R_06 Shoulder_L_057 Elbow_L_060 Shoulder_R_00 Elbow_R_024 Wrist_R_027".split(
      " ",
    ),
  ossuary:
    "MidSection_35 Leg_L_46 Leg_L001_45 Foot_L_44 Leg_R_50 Leg_R001_49 Foot_R_48 Arm_L_18 Forearm_L_17 Arm_R_33 Forearm_R_32 Hand_R_31".split(
      " ",
    ),
  titan: [],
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
  if (type === "titan") {
    const mixer = new T.AnimationMixer(model);
    const actions = Object.fromEntries(
      animations.map((clip) => [clip.name, mixer.clipAction(clip)]),
    );
    actions.Idle.play();
    mixer.update(0.016);
    model.updateMatrixWorld(true);
    const bounds = new T.Box3().setFromObject(model, true);
    const pivot = new T.Group();
    pivot.scale.setScalar(2 / (bounds.max.y - bounds.min.y));
    pivot.rotation.y = Math.PI;
    pivot.position.y = -1;
    model.position.y -= bounds.min.y;
    a.body.add(pivot);
    pivot.add(model);
    let current = actions.Idle;
    a.animate = (dt, moving, atk) => {
      const next = atk
        ? atk.heavy
          ? actions.Attack3
          : actions.Attack1
        : moving
          ? actions.Walk
          : actions.Idle;
      if (next !== current) {
        current.fadeOut(0.12);
        next.reset().fadeIn(0.12).play();
        if (atk) {
          next.setLoop(T.LoopOnce, 1);
          next.clampWhenFinished = true;
          next.setDuration(atk.total);
        }
        current = next;
      }
      mixer.update(dt);
    };
    return;
  }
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
  let wings;
  if (a.elite && type === "fiend") {
    wings = new T.Group();
    const feathers = models.wings.scene.clone();
    wings.add(feathers);
    const bounds = new T.Box3().setFromObject(feathers);
    wings.scale.setScalar(4.45 / (bounds.max.x - bounds.min.x));
    wings.position.set(0, 0.155, 0.06);
    wings.rotation.y = Math.PI;
    a.body.add(wings);
  }
  const q = new T.Quaternion(),
    angles = new T.Euler();
  function pose(i, x = 0, y = 0, z = 0) {
    const { b, rest, basis, inv } = bones[i];
    q.setFromEuler(angles.set(x, y, z, "YXZ"));
    b.quaternion.copy(inv).multiply(q).multiply(basis).multiply(rest);
  }
  const flask = hero ? amberFlask(a, model, bones[11].b) : null;
  const drape = hero
    ? mantle(a.body, model.getObjectByName("spine_03_016"))
    : null;
  // Track the lower ankle in the actor's coordinates so the support leg
  // stays on the current floor through lunges and direction changes.
  const relative = new T.Matrix4(),
    ankle = new V();
  function support() {
    a.body.updateWorldMatrix(true, false);
    if (a.body.parent) relative.copy(a.body.parent.matrixWorld).invert();
    let low = Infinity;
    for (const index of [3, 6]) {
      const joint = bones[index].b;
      joint.getWorldPosition(ankle).applyMatrix4(relative);
      low = Math.min(low, ankle.y);
    }
    return low;
  }
  const sole = support();
  let guardWeight = 0;
  let speed = 0,
    phase = 0,
    lateral = 0,
    forward = 0;
  a.animate = (dt, walking, attack, roll, heal, time) => {
    const vx = walking ? (a.strafe ?? 0) : 0,
      vz = walking ? (a.forward ?? 3) : 0;
    const velocity = Math.hypot(vx, vz);
    const sprint = T.MathUtils.smoothstep(velocity, 4, 6.8);
    const stride = hero
      ? 2.14 + sprint * 0.72
      : lord
        ? 3.2
        : hollow
          ? 1.68
          : 2.05;
    phase += (dt * velocity * 2 * Math.PI) / stride;
    const damp = (value, target) => T.MathUtils.damp(value, target, 17, dt);
    guardWeight = damp(guardWeight, a.guarding ? 1 : 0);
    speed = damp(speed, Math.min(1, velocity / 2.6));
    forward = damp(forward, vz / Math.max(velocity, 0.1));
    lateral = damp(lateral, vx / Math.max(velocity, 0.1));
    const gait = Math.sin(phase) * speed,
      step = Math.cos(phase) * speed;
    const progress = roll ? T.MathUtils.clamp(1 - roll / 0.54, 0, 1) : 0;
    const hop = hero && a.backstep ? Math.sin(Math.PI * progress) : 0;
    const tuck = hop ? 0.24 * hop : Math.sin(Math.PI * progress) ** 0.72;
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
    if (wings) {
      wings.rotation.x =
        -0.46 + 0.17 * Math.sin(time * 3) + wind * 0.51 - cut * 0.28;
      wings.rotation.z = gait * 0.08;
      wings.position.y = 0.155 + breath - 0.26 * cut;
    }
    const heavy = attack?.heavy ? 1 : 0;
    const rush = hero && attack?.variant === "rush",
      rise = hero && attack?.variant === "reprise";
    const charge = attack?.charge ?? 0;
    const side = lord || attack?.chain === 1 ? -1 : 1;
    const load =
      wind *
        (rise ? 0.18 : rush ? 0.095 : 0.05 + 0.1 * heavy + 0.035 * charge) +
      cut * 0.075;
    const dip = 0.038 * speed * Math.abs(Math.sin(phase));
    pose(
      0,
      (0.1 + 0.17 * sprint) * speed +
        breath +
        (0.23 + 0.26 * heavy) * cut +
        0.56 * tuck -
        (rise ? -0.37 : rush ? -0.18 : 0.2 + charge * 0.1) * wind -
        a.hit * 1.6,
      side * ((0.85 - 0.48 * heavy) * wind - (1.08 - 0.62 * heavy) * cut) +
        gait * 0.13,
      -0.055 * step + 0.11 * lateral - 0.2 * tuck,
    );
    for (let i = 0; i < 2; i++) {
      const sign = i ? -1 : 1,
        k = 1 + i * 3;
      // Solve hip and knee for a moving ankle. Lift only the returning foot.
      const reach = sign * gait * (0.42 + sprint * 0.14);
      const lift = Math.max(0, step * sign) * (0.2 + 0.19 * sprint);
      const z =
        forward * reach +
        sign * (wind * 0.14 + cut * (rush ? 0.36 : 0.23) + hop * 0.19);
      const x = lateral * reach;
      const down = Math.max(0.36, 0.952 - dip - lift - load - 0.03 * speed);
      const half = Math.acos(Math.min(1, Math.hypot(x, z, down) / 0.952));
      const thigh = -Math.atan2(z, down) - half - 1.23 * tuck;
      const bend = half * 2 + 1.38 * tuck;
      pose(k, thigh, 0, (hero ? -0.075 * sign : 0) - Math.atan2(x, down));
      pose(k + 1, bend);
      pose(k + 2, -thigh - bend * 0.94 + 0.14 * lift, 0, Math.atan2(x, down));
    }
    if (type === "fiend") {
      pose(7, -0.62 - 0.2 * gait - 0.9 * cut, -0.34 * cut, -0.19);
      pose(8, -0.69 + 0.52 * cut);
      pose(
        9,
        -0.56 + 0.2 * gait - 1.58 * wind - 0.71 * cut,
        0.51 * wind - 0.59 * cut,
        0.19 - 0.72 * wind,
      );
      pose(10, -0.63 + 0.53 * cut);
    } else if (lord || type === "ossuary") {
      pose(
        7,
        -(1.19 + heavy * 0.44) * wind + 0.73 * cut,
        1.14 * cut - 0.52 * wind,
        -0.08 - 0.2 * cut,
      );
      pose(8, -0.53 * wind - 0.88 * cut);
      pose(9, -0.25 * gait - 0.42 * cut, 0, -0.21);
    } else {
      pose(
        7,
        gait * 0.36 - 0.21 - 0.98 * guardWeight - 0.53 * tuck,
        0.15 * wind + 0.48 * guardWeight,
        hero ? -0.52 - 0.25 * guardWeight : 0.06,
      );
      pose(8, -0.26 - 0.64 * tuck, hero ? -0.23 - 0.54 * guardWeight : 0);
      pose(
        9,
        -0.35 * gait -
          (0.94 + 0.92 * heavy) * wind -
          (1.12 - 0.44 * heavy) * cut -
          0.63 * tuck -
          1.05 * drink,
        (0.81 - 0.37 * heavy) * wind - (0.84 - 0.47 * heavy) * cut,
        hero ? 0.52 - (0.98 - 0.55 * heavy) * wind + 0.41 * drink : -0.09,
      );
      pose(
        10,
        -0.16 - 0.41 * wind - 0.24 * cut - 0.95 * drink,
        hero ? 0.32 + 0.39 * drink : 0,
      );
      pose(11, (0.21 + 0.26 * heavy) * cut - 0.36 * wind);
    }
    // Wind and strike share the simulation clock, including the held pose.
    if (hero && attack) {
      const reverse = attack.chain === 1,
        finish = attack.chain === 2;
      const lift = heavy
        ? 1.86 + charge * 0.35
        : rise
          ? 0.14
          : rush
            ? 0.47
            : finish
              ? 1.58
              : reverse
                ? 1.15
                : 0.94;
      const reach = heavy
        ? 0.68
        : rise
          ? 1.5
          : rush
            ? 1.25
            : finish
              ? 0.86
              : 1.12;
      pose(
        9,
        -0.35 * gait - lift * wind - reach * cut,
        side *
          ((heavy ? 0.44 : rise ? 0.32 : 0.81) * wind -
            (heavy ? 0.37 : rush ? 0.52 : rise ? 0.25 : 0.84) * cut),
        0.52 -
          (reverse ? 0.09 : rush ? 1.24 : heavy ? 0.43 : 0.98) * wind -
          (reverse ? 0.97 : 0.14) * cut,
      );
      pose(
        10,
        -0.16 -
          (0.41 + 0.32 * charge) * wind -
          (rise ? 0.43 : rush ? 0.02 : 0.24) * cut,
        0.32,
      );
      pose(
        11,
        (rise ? -0.33 : heavy ? 0.47 : 0.21) * cut -
          (rise ? -0.36 : 0.36) * wind,
        side * 0.28 * cut,
      );
    }
    a.body.rotation.x = hop
      ? -0.23 * hop
      : -2 * Math.PI * T.MathUtils.smootherstep(progress, 0, 1);
    a.body.rotation.z = 0.16 * tuck + 0.025 * step;
    a.body.position.y = 1 - dip - 0.31 * tuck - load + 0.23 * hop;
    a.body.position.x = 0.044 * step;
    a.body.position.z = 0.09 * wind - 0.17 * cut;
    if (!roll)
      a.body.position.y += T.MathUtils.clamp(sole - support(), -0.19, 0.13);
    flask?.(drink);
    drape?.(dt, time, Math.min(1, velocity / 6.8), a.turn ?? 0, tuck, cut);
  };
  a.animate(0, false, null, 0, 0, 0);
}
export async function loadArt(scene, actors, flames, progress, sites = []) {
  const names = [
    ...Object.keys(boneNames),
    "wings",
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
      if (key === "ossuary") {
        const debris = [];
        gltf.scene.traverse((o) => {
          if (!o.isMesh) return;
          if (!o.isSkinnedMesh && o.name !== "Object_18") debris.push(o);
          o.material = new T.MeshStandardMaterial({
            map: o.material.map,
            color: 0xd4c0a1,
            roughness: 0.85,
          });
        });
        debris.forEach((o) => o.removeFromParent());
      }
      models[key] = gltf;
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const m = o.material;
        if (key === "fiend") m.color.setHex(0x766469);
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
  actors.forEach((a) => {
    rig(a);
    if (!a.elite) return;
    a.body.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      o.material.emissiveMap = o.material.map;
      o.material.emissive?.setHex([0x398c76, 0xf04e0e, 0x8f52ca][a.nest.i]);
      o.material.emissiveIntensity = 0.52;
    });
  });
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
  for (const args of sites) place(...args);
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
function amberFlask(a, model, hand) {
  const bottle = new T.Group();
  const profile = [
    [0, -0.09],
    [0.049, -0.087],
    [0.072, -0.064],
    [0.08, -0.018],
    [0.076, 0.02],
    [0.04, 0.066],
    [0.028, 0.073],
    [0.028, 0.116],
    [0.034, 0.118],
    [0.034, 0.13],
    [0, 0.13],
  ];
  const glass = new T.Mesh(
    new T.LatheGeometry(
      profile.map((v) => new T.Vector2(...v)),
      20,
    ),
    new T.MeshStandardMaterial({
      color: 0xc47522,
      emissive: 0xf85c06,
      roughness: 0.21,
      metalness: 0.23,
    }),
  );
  bottle.add(glass);
  const brass = new T.MeshStandardMaterial({
    color: 0xce9d58,
    metalness: 0.76,
    roughness: 0.33,
  });
  for (const [h, r] of [
    [-0.069, 0.066],
    [0.04, 0.061],
    [0.105, 0.034],
  ]) {
    const band = new T.Mesh(new T.TorusGeometry(r, 0.007, 6, 24), brass);
    band.rotation.x = Math.PI / 2;
    band.position.y = h;
    bottle.add(band);
  }
  a.body.add(bottle);
  const sword = model.getObjectByName("Object_15");
  return (drink) => {
    bottle.visible = drink > 0.045;
    sword.visible = !bottle.visible;
    if (!bottle.visible) return;
    hand.getWorldPosition(bottle.position);
    a.body.worldToLocal(bottle.position);
    bottle.position.y += 0.056;
    bottle.rotation.set(1.57 * drink, 0, 0.49 * drink);
  };
}
