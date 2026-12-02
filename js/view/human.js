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
//   poseWorld(name, W)  the same, but measured from outside whatever the parent bones are doing
//   follow(obj, bone, offset)   make obj ride on a bone; update() once per frame moves the riders
//   unit(bone)        how big that part of the body is next to an ordinary person
//   rx/ry/rz(angle)   axis rotations for pose(); positive rx leans forward / swings a leg back
//   local(bone)       a bone's position in root space, for attaching props
(function (G) {
  'use strict';
  const POV = (G.POV = G.POV || {});

  function build(src, height, opts = {}) {
    const THREE = G.THREE;
    // every figure gets its own skeleton and shares the scanned geometry, so one scan serves them all
    const scene = THREE.SkeletonUtils.clone(src);
    const root = new THREE.Group();
    const holder = new THREE.Group();
    holder.add(scene);
    root.add(holder);
    root.updateMatrixWorld(true);
    const bone = (n) => scene.getObjectByName('Bip01_' + n);
    const wp = (o) => o.getWorldPosition(new THREE.Vector3());
    // the size of an ordinary 1.78 m person, measured before any reshaping: follow() works in these units
    const feet0 = Math.min(wp(bone('L_Toe0')).y, wp(bone('R_Toe0')).y);
    const base = bone('Head').getWorldScale(new THREE.Vector3()).x * ((1.78 * 0.91) / (wp(bone('Head')).y - feet0));
    // shape: reshape the body by scaling bones (each scale carries down the limb), e.g. { Spine2: 1.3 }
    for (const [n, k2] of Object.entries(opts.shape || {})) {
      const b = bone(n);
      if (b) b.scale.multiplyScalar(k2);
    }
    root.updateMatrixWorld(true);
    // face +z, stand on the floor, scale to the requested height
    const across = wp(bone('L_UpperArm')).sub(wp(bone('R_UpperArm'))); // the shoulder line; feet splay outward
    holder.rotation.y = Math.atan2(across.z, across.x);
    root.updateMatrixWorld(true);
    const f = wp(bone('L_Toe0')).sub(wp(bone('L_Foot')));
    if (f.z < 0) holder.rotation.y += Math.PI;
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
    const followers = [];
    const parts = {};
    scene.traverse((o) => { if (o.isMesh) parts[{ mesh_0: 'body', mesh_0_1: 'head', mesh_0_2: 'legs' }[o.name] || o.name] = o; });
    const rig = {
      root, scene, bone, side,
      parts, // the scan's skinned meshes: body (torso, arms, hands), head (with the hat), legs
      // How big a bone's part of the body is, next to an ordinary 1.78 m person (1 = the same).
      unit(boneName) {
        root.updateMatrixWorld(true);
        const b = bone(boneName);
        return b ? b.getWorldScale(new THREE.Vector3()).x / root.getWorldScale(new THREE.Vector3()).x / base : 1;
      },
      // Make obj ride on a bone. offset is in the person's frame at rest ([left, up, forward]), and both
      // it and obj are sized for an ordinary person, then scaled with the bone, so a reshaped body keeps
      // its add-ons in proportion. raw: true leaves obj and offset in plain meters; upright: true moves
      // obj with the bone but never tilts it (cloth that hangs by its own weight).
      follow(obj, boneName, offset = [0, 0, 0], o = {}) {
        const r = entry(boneName);
        if (!r) return obj;
        const u = o.raw ? 1 : rig.unit(boneName);
        if (!o.raw) obj.scale.multiplyScalar(u);
        followers.push({ obj, r, off: new THREE.Vector3(offset[0] * side * u, offset[1] * u, offset[2] * u), base: obj.quaternion.clone(), upright: !!o.upright });
        root.add(obj);
        return obj;
      },
      // Call once per frame after posing: moves every follower with its bone.
      update() {
        root.updateMatrixWorld(true);
        const rq = root.getWorldQuaternion(new THREE.Quaternion()).invert();
        for (const f of followers) {
          const D = rq.clone().multiply(f.r.b.getWorldQuaternion(new THREE.Quaternion())).multiply(f.r.Ai);
          const p = root.worldToLocal(f.r.b.getWorldPosition(new THREE.Vector3()));
          f.obj.position.copy(p).add(f.off.clone().applyQuaternion(D));
          if (!f.upright) f.obj.quaternion.copy(D).multiply(f.base);
        }
      },
      rx: ax(X), ry: ax(Y), rz: ax(Z),
      pose(n, W) {
        const r = entry(n);
        if (r) r.b.quaternion.copy(r.q).multiply(r.Ai.clone().multiply(W).multiply(r.A));
      },
      // Like pose(), but W is the turn from rest as seen from outside, whatever the bone's parents
      // are doing: a head held level on a hunched back, feet flat under bent legs.
      poseWorld(n, W) {
        const r = entry(n);
        if (!r) return;
        const pr = entry(r.b.parent.name.slice(6));
        let Wl = W;
        if (pr) {
          const P = root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(pr.b.getWorldQuaternion(new THREE.Quaternion())).multiply(pr.Ai);
          Wl = P.invert().multiply(W);
        }
        r.b.quaternion.copy(r.q).multiply(r.Ai.clone().multiply(Wl).multiply(r.A));
      },
      aim(key, swing, upper, fore) {
        const arm = arms[key];
        const v = (t) => new THREE.Vector3(t[0] * arm.s, t[1], t[2]).normalize();
        const sw = rig.rx(swing);
        const Wp = sw.clone().multiply(new THREE.Quaternion().setFromUnitVectors(arm.upper, v(upper)));
        rig.poseWorld(key + '_UpperArm', Wp);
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
    load(key, height = 1.78, opts = {}) {
      return POV.assets.model(key).then((scene) => build(scene, height, opts));
    },
  };
})(globalThis);
