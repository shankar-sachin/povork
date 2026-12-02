// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Sachin Shankar. Part of POVork; see LICENSE and NOTICE.
//
// Real rigged people (Microsoft Rocketbox avatars, MIT; see THIRD_PARTY_LICENSES.md), posed in code.
// POV.human.load(key) resolves to a rig:
//   root              group to add to the scene; the person stands at its origin facing +z
//   bone(name)        a skeleton bone by its short name ('R_Hand', 'Head', 'Spine2', ...)
//   pose(name, W)     rotate a bone by W, a quaternion in the person's own frame
//                     (x = their left, y = up, z = forward), relative to its rest pose
//   aim(key, swing, upper, fore)   point the 'L' or 'R' arm: upper-arm and forearm target
//                     directions as [out to that side, up, forward]; swing rocks it front to back
//   rx/ry/rz(angle)   axis rotations for pose(); positive rx leans forward / swings a leg back
//   local(bone)       a bone's position in root space, for attaching props
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});

  function build(scene, height) {
    const THREE = G.THREE;
    const root = new THREE.Group();
    const holder = new THREE.Group();
    holder.add(scene);
    root.add(holder);
    root.updateMatrixWorld(true);
    const bone = (n) => scene.getObjectByName('Bip01_' + n);
    const wp = (o) => o.getWorldPosition(new THREE.Vector3());
    // face +z, stand on the floor, scale to the requested height
    const f = wp(bone('L_Toe0')).sub(wp(bone('L_Foot')));
    holder.rotation.y = -Math.atan2(f.x, f.z);
    root.updateMatrixWorld(true);
    const feet = Math.min(wp(bone('L_Toe0')).y, wp(bone('R_Toe0')).y);
    const k = (height * 0.91) / (wp(bone('Head')).y - feet);
    holder.scale.setScalar(k);
    holder.position.y = -feet * k + 0.03;
    root.updateMatrixWorld(true);
    const side = Math.sign(wp(bone('L_UpperArm')).x) || 1;
    const rest = {};
    const entry = (n) => {
      if (!rest[n]) {
        const b = bone(n);
        if (!b) return null;
        const A = b.getWorldQuaternion(new THREE.Quaternion());
        rest[n] = { b, q: b.quaternion.clone(), A, Ai: A.clone().invert() };
      }
      return rest[n];
    };
    // capture every bone's rest orientation now, before anything is posed
    scene.traverse((o) => { if (o.isBone && o.name.startsWith('Bip01_')) entry(o.name.slice(6)); });
    const dir = (a, b) => wp(bone(b)).sub(wp(bone(a))).normalize();
    const arms = {
      L: { upper: dir('L_UpperArm', 'L_Forearm'), fore: dir('L_Forearm', 'L_Hand'), s: side },
      R: { upper: dir('R_UpperArm', 'R_Forearm'), fore: dir('R_Forearm', 'R_Hand'), s: -side },
    };
    scene.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      o.frustumCulled = false;
      if (o.material) { o.material.roughness = 0.8; o.material.metalness = 0; }
    });
    const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    const ax = (axis) => (a) => new THREE.Quaternion().setFromAxisAngle(axis, a);
    const rig = {
      root, scene, bone, side,
      rx: ax(X), ry: ax(Y), rz: ax(Z),
      pose(n, W) {
        const r = entry(n);
        if (r) r.b.quaternion.copy(r.q).multiply(r.Ai.clone().multiply(W).multiply(r.A));
      },
      aim(key, swing, upper, fore) {
        const arm = arms[key];
        const v = (t) => new THREE.Vector3(t[0] * arm.s, t[1], t[2]).normalize();
        const sw = rig.rx(swing);
        const Wp = sw.clone().multiply(new THREE.Quaternion().setFromUnitVectors(arm.upper, v(upper)));
        rig.pose(key + '_UpperArm', Wp);
        const want = v(fore).applyQuaternion(sw).applyQuaternion(Wp.clone().invert());
        rig.pose(key + '_Forearm', new THREE.Quaternion().setFromUnitVectors(arm.fore, want));
      },
      local(b) {
        root.updateMatrixWorld(true);
        return root.worldToLocal((typeof b === 'string' ? bone(b) : b).getWorldPosition(new THREE.Vector3()));
      },
    };
    return rig;
  }

  POV.human = {
    load(key, height = 1.78) {
      return POV.assets.model(key).then((scene) => build(scene, height));
    },
  };
})(globalThis);
