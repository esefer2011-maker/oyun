import * as THREE from 'three';
import type { WeaponId, WeaponSkin } from '../shared/types';

export interface VoxelPlayerRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  headHitMesh: THREE.Mesh;
  bodyHitMesh: THREE.Mesh;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  rightArm: THREE.Group;
  wallhackMatList: THREE.MeshStandardMaterial[];
}

export function createVoxelPlayerModel(
  team: 'alfa' | 'beta',
  shadowTex: THREE.CanvasTexture,
  headScale = 1.0,
): VoxelPlayerRig {
  const root = new THREE.Group();

  const teamColor = team === 'alfa' ? 0x2563eb : 0xdc2626;
  const armorColor = team === 'alfa' ? 0x1e3a8a : 0x7f1d1d;
  const skinColor = 0xe2b494;

  const matArmor = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.72,
    metalness: 0.18,
  });
  const matTrim = new THREE.MeshStandardMaterial({
    color: armorColor,
    roughness: 0.42,
    metalness: 0.55,
  });
  const matSkin = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.85,
    metalness: 0.02,
  });
  const matVisor = new THREE.MeshStandardMaterial({
    color: team === 'alfa' ? 0x38bdf8 : 0xf97316,
    emissive: team === 'alfa' ? 0x0c4a6e : 0x7c2d12,
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.85,
  });

  // 1. Contact shadow disc grounded at y=0.015
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 16),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  root.add(shadow);

  // 2 & 3. Legs (pivoted at hip y=0.72)
  const legGeo = new THREE.BoxGeometry(0.24, 0.72, 0.26);
  const leftLeg = new THREE.Mesh(legGeo, matTrim);
  leftLeg.position.set(-0.16, 0.36, 0);
  leftLeg.castShadow = true;
  root.add(leftLeg);

  const rightLeg = new THREE.Mesh(legGeo, matTrim);
  rightLeg.position.set(0.16, 0.36, 0);
  rightLeg.castShadow = true;
  root.add(rightLeg);

  // 4 & 5. Torso & tactical chest rig
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.74, 0.34), matArmor);
  torso.position.set(0, 1.09, 0);
  torso.castShadow = true;
  torso.userData.hitPart = 'body';
  root.add(torso);

  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.42, 0.39), matTrim);
  chestPlate.position.set(0, 1.14, 0);
  chestPlate.userData.hitPart = 'body';
  root.add(chestPlate);

  // 6. Left arm
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.66, 0.22), matArmor);
  leftArm.position.set(-0.43, 1.12, -0.05);
  leftArm.rotation.x = -0.35;
  leftArm.castShadow = true;
  root.add(leftArm);

  // 7. Right arm + miniature weapon barrel
  const rightArm = new THREE.Group();
  rightArm.position.set(0.43, 1.35, 0);
  const armMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.64, 0.22), matArmor);
  armMesh.position.set(0, -0.24, -0.14);
  armMesh.rotation.x = -1.15;
  rightArm.add(armMesh);
  const miniGun = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.14, 0.62),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 }),
  );
  miniGun.position.set(0, -0.22, -0.48);
  rightArm.add(miniGun);
  root.add(rightArm);

  // 8, 9, 10. Composite Head Group (scaled cleanly in Bigger Head Mode!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.46, 0); // bottom-of-neck pivot

  const headCube = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.44, 0.44), matSkin);
  headCube.position.set(0, 0.22, 0);
  headCube.castShadow = true;
  headCube.userData.hitPart = 'head';
  headGroup.add(headCube);

  const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.5), matTrim);
  helmet.position.set(0, 0.38, 0);
  helmet.userData.hitPart = 'head';
  headGroup.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.08), matVisor);
  visor.position.set(0, 0.27, -0.22);
  visor.userData.hitPart = 'head';
  headGroup.add(visor);

  headGroup.scale.setScalar(headScale);
  root.add(headGroup);

  return {
    root,
    headGroup,
    headHitMesh: headCube,
    bodyHitMesh: torso,
    leftLeg,
    rightLeg,
    rightArm,
    wallhackMatList: [matArmor, matTrim, matSkin, matVisor],
  };
}

export function createWeaponViewModel(weaponId: WeaponId, skin: WeaponSkin): THREE.Group {
  const group = new THREE.Group();

  const matPrimary = new THREE.MeshStandardMaterial({
    color: skin.primaryColor,
    roughness: skin.roughness,
    metalness: skin.metalness,
    emissive: skin.emissive ? new THREE.Color(skin.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: skin.emissive ? 0.35 : 0,
  });
  const matSecondary = new THREE.MeshStandardMaterial({
    color: skin.secondaryColor,
    roughness: Math.min(0.95, skin.roughness + 0.25),
    metalness: Math.max(0.05, skin.metalness - 0.25),
  });
  const matAccent = new THREE.MeshStandardMaterial({
    color: skin.accentColor,
    roughness: 0.22,
    metalness: 0.85,
  });

  if (weaponId === 'he_grenade') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.16), matPrimary);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.045, 0.175), matAccent);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.08), matSecondary);
    cap.position.y = 0.12;
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.14, 0.06), matAccent);
    lever.position.set(0.09, 0.05, 0);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 12), matAccent);
    ring.position.set(-0.07, 0.12, 0.04);
    group.add(body, band, cap, lever, ring);
    group.position.set(0.28, -0.24, -0.45);
    return group;
  }

  if (weaponId === 'deagle') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.42), matPrimary);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.045, 0.34), matSecondary);
    frame.position.set(0, -0.055, 0.02);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.17, 0.095), matSecondary);
    grip.position.set(0, -0.14, 0.14);
    grip.rotation.x = 0.24;
    const barrelTip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.08), matAccent);
    barrelTip.position.set(0, 0.01, -0.23);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.03), matAccent);
    sight.position.set(0, 0.055, -0.17);
    group.add(slide, frame, grip, barrelTip, sight);
    group.position.set(0.26, -0.23, -0.48);
    return group;
  }

  // Rifles & Snipers (AK-47, M4A1-S, SSG 08, AWP)
  const isSniper = weaponId === 'awp' || weaponId === 'ssg08';
  const length = weaponId === 'awp' ? 0.92 : weaponId === 'ssg08' ? 0.84 : 0.68;

  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.44), matPrimary);
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.08, 0.28), matSecondary);
  handguard.position.set(0, 0.005, -0.32);

  const barrel = new THREE.Mesh(
    new THREE.BoxGeometry(0.032, 0.032, length * 0.55),
    matAccent,
  );
  barrel.position.set(0, 0.02, -0.48);

  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.26), matSecondary);
  stock.position.set(0, -0.025, 0.32);

  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.07), matSecondary);
  grip.position.set(0, -0.11, 0.13);
  grip.rotation.x = 0.22;

  const mag = new THREE.Mesh(
    new THREE.BoxGeometry(0.052, weaponId === 'ak47' ? 0.2 : 0.16, 0.085),
    matAccent,
  );
  mag.position.set(0, -0.14, -0.04);
  mag.rotation.x = weaponId === 'ak47' ? -0.22 : -0.06;

  group.add(receiver, handguard, barrel, stock, grip, mag);

  if (weaponId === 'm4a1') {
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 10), matSecondary);
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(0, 0.02, -0.68);
    group.add(suppressor);
  }

  if (isSniper) {
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 12), matSecondary);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.105, -0.04);
    const scopeLens = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.06, 12), matAccent);
    scopeLens.rotation.x = Math.PI / 2;
    scopeLens.position.set(0, 0.105, -0.19);
    group.add(scopeTube, scopeLens);
  }

  group.position.set(0.28, -0.24, -0.52);
  return group;
}
