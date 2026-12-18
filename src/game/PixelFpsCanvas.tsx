import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MAPS, WEAPONS, WEAPON_SKINS } from '../shared/catalog';
import {
  calculateDamage,
  getAllowedWeaponsForMode,
  getEffectiveHeadScale,
  isWallhackActive,
} from '../shared/rules';
import type {
  CustomGameMode,
  GameMapSpec,
  GameModeId,
  KillFeedItem,
  RoomPlayer,
  ServerSettings,
  WeaponId,
} from '../shared/types';
import {
  createVoxelPlayerModel,
  createWeaponViewModel,
  type VoxelPlayerRig,
} from './models';
import { soundEngine } from './sound';
import {
  createBumpNoiseTexture,
  createContactShadowTexture,
  createPixelGridTexture,
  createVoxelWallTexture,
} from './textures';

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  ammo: number;
  reserve: number;
  reloading: boolean;
  weaponId: WeaponId;
  allowedWeapons: WeaponId[];
  kills: number;
  deaths: number;
  headshots: number;
  score: number;
  scoped: boolean;
  hitMarker: 'none' | 'body' | 'head';
  damageFlash: boolean;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  radarEnemies: Array<{ x: number; z: number; alive: boolean; team: 'alfa' | 'beta' }>;
  espBoxes: Array<{
    id: string;
    name: string;
    hp: number;
    distance: number;
    x: number;
    y: number;
    w: number;
    h: number;
    team: 'alfa' | 'beta';
  }>;
}

interface PixelFpsCanvasProps {
  gameState: 'title' | 'playing' | 'paused' | 'gameover';
  mapId: string;
  modeId: GameModeId;
  customMode?: CustomGameMode;
  settings: ServerSettings;
  equippedSkinId: string;
  playerName: string;
  remotePlayers: RoomPlayer[];
  onHudUpdate: (hud: HudSnapshot) => void;
  onKillEvent: (item: KillFeedItem, statsDelta: { kills?: number; deaths?: number; headshots?: number; grenadeKills?: number; shotsFired?: number; shotsHit?: number }) => void;
  onPlayerMoveSync: (pos: { x: number; y: number; z: number; yaw: number; hp: number; alive: boolean }) => void;
  onCheatAttempt: (cheat: 'aimbot' | 'esp' | 'triggerbot') => void;
  onTogglePause: () => void;
  onToggleVoicePtt: (speaking: boolean) => void;
  onMatchResetRef?: React.MutableRefObject<(() => void) | null>;
}

interface BotActor {
  id: string;
  name: string;
  team: 'alfa' | 'beta';
  rig: VoxelPlayerRig;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  respawnTimer: number;
  patrolTargetX: number;
  patrolTargetZ: number;
  fireCooldown: number;
  windupTimer: number;
  hitFlashTimer: number;
  koTimer: number;
  strideDist: number;
}

interface ActiveGrenade {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  fuse: number;
  active: boolean;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

const BOT_NAMES = [
  'KurtBey',
  'ŞahinGöz',
  'Bozkurt06',
  'ParsTR',
  'Kobra34',
  'Atmaca',
  'Akıncı',
  'Fırtına',
];

// Reusable scratch math objects outside frame loop (Zero-GC)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _raycaster = new THREE.Raycaster();
const _ndcCenter = new THREE.Vector2(0, 0);

export const PixelFpsCanvas: React.FC<PixelFpsCanvasProps> = (props) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Software WebGL detection
    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.dataset.testid = 'fps-webgl-canvas';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      75,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.1,
      260,
    );
    camera.rotation.order = 'YXZ';

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const shadowTex = createContactShadowTexture();
    const bumpTex = createBumpNoiseTexture(maxAniso);

    // Lighting rig (<= 3 shadow casters: 1 key directional + 1 hemi fill)
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.55);
    sunLight.position.set(24, 38, 18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 95;
    sunLight.shadow.camera.left = -34;
    sunLight.shadow.camera.right = 34;
    sunLight.shadow.camera.top = 34;
    sunLight.shadow.camera.bottom = -34;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.45);
    rimLight.position.set(-22, 16, -24);
    scene.add(rimLight);

    // World groups
    const mapGroup = new THREE.Group();
    scene.add(mapGroup);
    const botGroup = new THREE.Group();
    scene.add(botGroup);
    const remoteGroup = new THREE.Group();
    scene.add(remoteGroup);
    const grenadeGroup = new THREE.Group();
    scene.add(grenadeGroup);

    // Weapon viewmodel attached to camera
    const weaponAnchor = new THREE.Group();
    camera.add(weaponAnchor);
    scene.add(camera);

    // Zero-GC Particle Pool (80 voxel cubes)
    const POOL_SIZE = 80;
    const particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.2,
    });
    const particleMesh = new THREE.InstancedMesh(particleGeo, particleMat, POOL_SIZE);
    particleMesh.frustumCulled = false;
    particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(particleMesh);

    const particles: ParticleSlot[] = Array.from({ length: POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: -100,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.5,
      scale: 0,
      color: new THREE.Color(0xfbbf24),
    }));
    let particleCursor = 0;

    function spawnParticles(
      x: number,
      y: number,
      z: number,
      count: number,
      hex: number,
      speed = 6,
      scale = 1,
    ) {
      for (let i = 0; i < count; i++) {
        const slot = particles[particleCursor];
        particleCursor = (particleCursor + 1) % POOL_SIZE;
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.z = z;
        slot.vx = (Math.random() - 0.5) * speed * 2;
        slot.vy = Math.random() * speed * 1.2 + 1.2;
        slot.vz = (Math.random() - 0.5) * speed * 2;
        slot.life = 0;
        slot.maxLife = 0.28 + Math.random() * 0.35;
        slot.scale = scale * (0.6 + Math.random() * 0.7);
        slot.color.setHex(hex);
        particleMesh.setColorAt(particleCursor, slot.color);
      }
      if (particleMesh.instanceColor) {
        particleMesh.instanceColor.needsUpdate = true;
      }
    }

    // Active grenades pool
    const grenades: ActiveGrenade[] = [];

    // Simulation state
    let currentMapSpec: GameMapSpec = MAPS[0];
    let builtMapId = '';
    let builtSkinId = '';
    let builtWeaponId: WeaponId = 'ak47';
    let builtHeadScale = 1;
    let builtBotCount = -1;
    let builtModeId = '';

    const player = {
      x: -18,
      y: 0,
      z: -16,
      vy: 0,
      yaw: Math.atan2(-18, -16),
      pitch: 0,
      hp: 100,
      maxHp: 100,
      grounded: true,
      coyoteTimer: 0,
      jumpBuffer: 0,
      weaponId: 'ak47' as WeaponId,
      ammo: 30,
      reserve: 90,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      scoped: false,
      kills: 0,
      deaths: 0,
      headshots: 0,
      score: 0,
      hitMarker: 'none' as 'none' | 'body' | 'head',
      hitMarkerTimer: 0,
      damageFlashTimer: 0,
      trauma: 0,
      hitstopTimer: 0,
      recoilKick: 0,
      strideDist: 0,
      lastStepStride: 0,
      respawnInvuln: 0,
    };

    const keys = new Set<string>();
    let mouseDown = false;
    let lastTriggerShot = 0;
    let lastMoveSync = 0;
    let hudEmitTimer = 0;
    let titleTourAngle = 0;

    let obstacleBoxes: Array<{
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
      minZ: number;
      maxZ: number;
    }> = [];
    let raycastMeshes: THREE.Object3D[] = [];
    let bots: BotActor[] = [];
    const remoteRigs = new Map<string, VoxelPlayerRig>();

    function spawnPlayerSafe() {
      const sp = currentMapSpec.spawnPoints[0];
      player.x = sp.x;
      player.y = sp.y;
      player.z = sp.z;
      player.vy = 0;
      // Face toward open arena center (0,0) so player never spawns staring at a wall
      player.yaw = Math.atan2(sp.x, sp.z);
      player.pitch = -0.02;
      player.hp = propsRef.current.customMode?.playerHp ?? 100;
      player.maxHp = player.hp;
      player.respawnInvuln = 1.0;
    }

    function selectWeapon(id: WeaponId) {
      const spec = WEAPONS[id];
      player.weaponId = id;
      player.ammo = spec.magSize;
      player.reserve = spec.reserveAmmo;
      player.reloading = false;
      player.reloadTimer = 0;
      player.scoped = false;
    }

    function rebuildMap(mapId: string) {
      builtMapId = mapId;
      currentMapSpec = MAPS.find((m) => m.id === mapId) ?? MAPS[0];

      while (mapGroup.children.length > 0) {
        const ch = mapGroup.children[0];
        mapGroup.remove(ch);
      }
      obstacleBoxes = [];
      raycastMeshes = [];

      scene.background = new THREE.Color(currentMapSpec.skyColor);
      scene.fog = new THREE.FogExp2(currentMapSpec.fogColor, 0.015);
      sunLight.color.set(currentMapSpec.sunColor);
      hemiLight.color.set(currentMapSpec.hemiSky);
      hemiLight.groundColor.set(currentMapSpec.hemiGround);

      // Extended horizon terrain so arena never floats in empty void
      const outerTex = createPixelGridTexture(
        currentMapSpec.groundColor,
        currentMapSpec.groundGridColor,
        maxAniso,
        42,
      );
      const outerGeo = new THREE.PlaneGeometry(220, 220);
      const outerMat = new THREE.MeshStandardMaterial({
        map: outerTex,
        bumpMap: bumpTex,
        bumpScale: 0.04,
        roughness: 0.88,
        metalness: 0.05,
      });
      const outerFloor = new THREE.Mesh(outerGeo, outerMat);
      outerFloor.rotation.x = -Math.PI / 2;
      outerFloor.position.y = -0.02;
      outerFloor.receiveShadow = true;
      mapGroup.add(outerFloor);
      raycastMeshes.push(outerFloor);

      // Arena floor slightly offset on Y (no Z-fighting)
      const arenaTex = createPixelGridTexture(
        currentMapSpec.groundColor,
        currentMapSpec.groundGridColor,
        maxAniso,
        14,
      );
      const arenaFloor = new THREE.Mesh(
        new THREE.PlaneGeometry(currentMapSpec.arenaRadius * 2, currentMapSpec.arenaRadius * 2),
        new THREE.MeshStandardMaterial({
          map: arenaTex,
          bumpMap: bumpTex,
          bumpScale: 0.05,
          roughness: 0.82,
          metalness: 0.08,
        }),
      );
      arenaFloor.rotation.x = -Math.PI / 2;
      arenaFloor.position.y = 0;
      arenaFloor.receiveShadow = true;
      mapGroup.add(arenaFloor);

      const wallTex = createVoxelWallTexture(
        currentMapSpec.wallColor,
        currentMapSpec.accentColor,
        maxAniso,
      );
      const wallMat = new THREE.MeshStandardMaterial({
        map: wallTex,
        bumpMap: bumpTex,
        bumpScale: 0.08,
        roughness: 0.72,
        metalness: 0.14,
      });
      const crateMat = new THREE.MeshStandardMaterial({
        color: currentMapSpec.crateColor,
        bumpMap: bumpTex,
        bumpScale: 0.06,
        roughness: 0.68,
        metalness: 0.18,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: currentMapSpec.accentColor,
        roughness: 0.35,
        metalness: 0.6,
      });

      // Arena obstacles with bottom-center pivot grounding
      for (const ob of currentMapSpec.obstacles) {
        const mat =
          ob.kind === 'crate' ? crateMat : ob.kind === 'accent' ? accentMat : wallMat;
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(ob.w, ob.h, ob.d), mat);
        mesh.position.set(ob.x, ob.y + ob.h / 2, ob.z);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mapGroup.add(mesh);
        raycastMeshes.push(mesh);

        // Trim cap for 3-part architectural detail on pillars/walls
        if (ob.kind === 'pillar' || ob.kind === 'wall') {
          const cap = new THREE.Mesh(
            new THREE.BoxGeometry(ob.w + 0.18, 0.22, ob.d + 0.18),
            accentMat,
          );
          cap.position.set(ob.x, ob.y + ob.h + 0.11, ob.z);
          mapGroup.add(cap);
        }

        obstacleBoxes.push({
          minX: ob.x - ob.w / 2,
          maxX: ob.x + ob.w / 2,
          minY: ob.y,
          maxY: ob.y + ob.h,
          minZ: ob.z - ob.d / 2,
          maxZ: ob.z + ob.d / 2,
        });
      }

      // Perimeter fortified barriers + distant landmark towers for vista depth
      const r = currentMapSpec.arenaRadius;
      const borderSpecs = [
        { x: 0, z: -r, w: r * 2 + 2, d: 2 },
        { x: 0, z: r, w: r * 2 + 2, d: 2 },
        { x: -r, z: 0, w: 2, d: r * 2 },
        { x: r, z: 0, w: 2, d: r * 2 },
      ];
      for (const b of borderSpecs) {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(b.w, 4.5, b.d), wallMat);
        wall.position.set(b.x, 2.25, b.z);
        wall.receiveShadow = true;
        mapGroup.add(wall);
        raycastMeshes.push(wall);
      }

      // 4 Tall corner landmark towers outside perimeter
      const towerCoords = [
        [-r - 6, -r - 6],
        [r + 6, -r - 6],
        [-r - 6, r + 6],
        [r + 6, r + 6],
      ];
      for (const [tx, tz] of towerCoords) {
        const tower = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(6, 14, 6), wallMat);
        base.position.y = 7;
        const crown = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 7.2), accentMat);
        crown.position.y = 15;
        const spire = new THREE.Mesh(new THREE.BoxGeometry(1.4, 5, 1.4), crateMat);
        spire.position.y = 18.5;
        tower.add(base, crown, spire);
        tower.position.set(tx, 0, tz);
        mapGroup.add(tower);
      }

      spawnPlayerSafe();
    }

    function rebuildWeaponModel(weaponId: WeaponId, skinId: string) {
      builtWeaponId = weaponId;
      builtSkinId = skinId;
      while (weaponAnchor.children.length > 0) {
        weaponAnchor.remove(weaponAnchor.children[0]);
      }
      const skin = WEAPON_SKINS.find((s) => s.id === skinId) ?? WEAPON_SKINS[0];
      const model = createWeaponViewModel(weaponId, skin);
      weaponAnchor.add(model);
    }

    function rebuildBots(count: number, headScale: number) {
      builtBotCount = count;
      builtHeadScale = headScale;
      while (botGroup.children.length > 0) {
        botGroup.remove(botGroup.children[0]);
      }
      bots = [];
      const maxHp = propsRef.current.customMode?.playerHp ?? 100;
      for (let i = 0; i < count; i++) {
        const sp = currentMapSpec.spawnPoints[(i + 1) % currentMapSpec.spawnPoints.length];
        const rig = createVoxelPlayerModel('beta', shadowTex, headScale);
        const angle = (i / Math.max(1, count)) * Math.PI * 2;
        const bx = THREE.MathUtils.clamp(sp.x * 0.75 + Math.cos(angle) * 3, -22, 22);
        const bz = THREE.MathUtils.clamp(sp.z * 0.75 + Math.sin(angle) * 3, -22, 22);
        rig.root.position.set(bx, 0, bz);
        botGroup.add(rig.root);

        bots.push({
          id: `bot_${i}`,
          name: BOT_NAMES[i % BOT_NAMES.length],
          team: 'beta',
          rig,
          x: bx,
          y: 0,
          z: bz,
          yaw: Math.atan2(bx, bz),
          hp: maxHp,
          maxHp,
          alive: true,
          respawnTimer: 0,
          patrolTargetX: (Math.random() - 0.5) * 30,
          patrolTargetZ: (Math.random() - 0.5) * 30,
          fireCooldown: 1.2 + Math.random() * 1.4,
          windupTimer: 0,
          hitFlashTimer: 0,
          koTimer: 0,
          strideDist: 0,
        });
      }
    }

    function collidesAt(nx: number, nz: number, radius = 0.52, py = 0): boolean {
      const bound = currentMapSpec.arenaRadius - 1.3;
      if (nx < -bound || nx > bound || nz < -bound || nz > bound) return true;
      for (const box of obstacleBoxes) {
        if (py + 1.65 > box.minY && py + 0.35 < box.maxY) {
          if (
            nx + radius > box.minX &&
            nx - radius < box.maxX &&
            nz + radius > box.minZ &&
            nz - radius < box.maxZ
          ) {
            return true;
          }
        }
      }
      return false;
    }

    function applyPlayerDamage(amount: number, attackerName: string) {
      if (propsRef.current.gameState !== 'playing' || player.respawnInvuln > 0) return;
      player.hp = Math.max(0, player.hp - amount);
      player.damageFlashTimer = 0.25;
      player.trauma = Math.min(1, player.trauma + 0.45);
      if (player.hp <= 0) {
        player.deaths += 1;
        propsRef.current.onKillEvent(
          {
            id: `kf_${Date.now()}`,
            killer: attackerName,
            victim: propsRef.current.playerName,
            weaponName: 'AK-47',
            headshot: false,
            timestamp: Date.now(),
          },
          { deaths: 1 },
        );
        spawnPlayerSafe();
      }
    }

    function fireWeapon() {
      const p = propsRef.current;
      if (p.gameState !== 'playing') return;
      if (player.reloading || player.fireCooldown > 0) return;

      const spec = WEAPONS[player.weaponId];
      if (!p.settings.mp_infinite_ammo && !p.customMode?.infiniteAmmo) {
        if (player.ammo <= 0) {
          startReload();
          return;
        }
        player.ammo -= 1;
      }

      player.fireCooldown = spec.fireIntervalMs / 1000;
      player.recoilKick = player.weaponId === 'awp' ? 0.14 : player.weaponId === 'deagle' ? 0.11 : 0.055;
      soundEngine.playShot(player.weaponId);

      // Muzzle spark
      _v1.set(0.2, -0.15, -0.85).applyQuaternion(camera.quaternion).add(camera.position);
      spawnParticles(_v1.x, _v1.y, _v1.z, 4, 0xfbbf24, 3.5, 0.7);

      // HE Grenade throw
      if (spec.isExplosive) {
        const gMesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.28, 0.24),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4, metalness: 0.5 }),
        );
        _v2.set(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
        const startPos = camera.position.clone().addScaledVector(_v2, 0.8);
        gMesh.position.copy(startPos);
        grenadeGroup.add(gMesh);
        grenades.push({
          mesh: gMesh,
          pos: startPos,
          vel: _v2.multiplyScalar(19).add(new THREE.Vector3(0, 4.5, 0)),
          fuse: 1.35,
          active: true,
        });
        if (player.ammo === 0) startReload();
        return;
      }

      // Hitscan raycast against bots & map
      const spread = player.scoped ? spec.spread * 0.15 : spec.spread;
      const aimOffset = new THREE.Vector2(
        (Math.random() - 0.5) * spread,
        (Math.random() - 0.5) * spread,
      );
      _raycaster.setFromCamera(aimOffset, camera);
      _raycaster.far = spec.range;

      const targets: THREE.Object3D[] = [...raycastMeshes];
      for (const b of bots) {
        if (b.alive) {
          targets.push(b.rig.headHitMesh, b.rig.bodyHitMesh);
        }
      }

      const hits = _raycaster.intersectObjects(targets, false);
      let shotsHitInc = 0;

      if (hits.length > 0) {
        const first = hits[0];
        const hitPart = first.object.userData.hitPart as 'head' | 'body' | undefined;
        if (hitPart) {
          const hitBot = bots.find(
            (b) => b.alive && (b.rig.headHitMesh === first.object || b.rig.bodyHitMesh === first.object),
          );
          if (hitBot) {
            shotsHitInc = 1;
            const isHs = hitPart === 'head';
            const dmg = calculateDamage(spec, isHs, first.distance, p.settings);
            hitBot.hp -= dmg;
            hitBot.hitFlashTimer = 0.06;
            player.hitMarker = isHs ? 'head' : 'body';
            player.hitMarkerTimer = 0.18;
            soundEngine.playHit(isHs);
            spawnParticles(
              first.point.x,
              first.point.y,
              first.point.z,
              isHs ? 16 : 8,
              isHs ? 0xf59e0b : 0xef4444,
              5,
              1,
            );

            if (hitBot.hp <= 0) {
              hitBot.alive = false;
              hitBot.koTimer = 0.35;
              hitBot.respawnTimer = p.settings.mp_respawn_delay;
              player.kills += 1;
              if (isHs) player.headshots += 1;
              player.score += isHs ? 150 : 100;
              player.hitstopTimer = 0.045;
              player.trauma = Math.min(1, player.trauma + 0.25);

              p.onKillEvent(
                {
                  id: `kf_${Date.now()}_${Math.random()}`,
                  killer: p.playerName,
                  victim: hitBot.name,
                  weaponName: spec.name,
                  headshot: isHs,
                  timestamp: Date.now(),
                },
                {
                  kills: 1,
                  headshots: isHs ? 1 : 0,
                  shotsFired: 1,
                  shotsHit: 1,
                },
              );
            } else {
              p.onKillEvent(
                null as unknown as KillFeedItem,
                { shotsFired: 1, shotsHit: 1 },
              );
            }
          }
        } else {
          // Wall impact spark
          spawnParticles(first.point.x, first.point.y, first.point.z, 5, 0xcbd5e1, 3.5, 0.7);
          p.onKillEvent(null as unknown as KillFeedItem, { shotsFired: 1, shotsHit: shotsHitInc });
        }
      } else {
        p.onKillEvent(null as unknown as KillFeedItem, { shotsFired: 1, shotsHit: 0 });
      }

      if (player.ammo === 0 && (p.settings.mp_infinite_ammo || p.customMode?.infiniteAmmo)) {
        player.ammo = spec.magSize;
      }
    }

    function startReload() {
      const spec = WEAPONS[player.weaponId];
      if (player.reloading || player.ammo >= spec.magSize) return;
      player.reloading = true;
      player.reloadTimer = spec.reloadMs / 1000;
      player.scoped = false;
      soundEngine.playReload();
    }

    if (props.onMatchResetRef) {
      props.onMatchResetRef.current = () => {
        player.kills = 0;
        player.deaths = 0;
        player.headshots = 0;
        player.score = 0;
        spawnPlayerSafe();
        const allowed = getAllowedWeaponsForMode(propsRef.current.modeId, propsRef.current.customMode);
        selectWeapon(allowed[0]);
      };
    }

    // Input listeners
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      keys.add(e.code);

      const p = propsRef.current;
      if (p.gameState === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          document.exitPointerLock?.();
          p.onTogglePause();
          return;
        }
        if (e.code === 'KeyM') {
          soundEngine.muted = !soundEngine.muted;
          return;
        }
        if (e.code === 'KeyR') {
          startReload();
          return;
        }
        if (e.code === 'Space') {
          player.jumpBuffer = 0.12;
        }
        if (e.code === 'KeyV') {
          p.onToggleVoicePtt(true);
        }
        // Weapon switching 1-6
        const slotMap: Record<string, number> = {
          Digit1: 0,
          Digit2: 1,
          Digit3: 2,
          Digit4: 3,
          Digit5: 4,
          Digit6: 5,
        };
        if (e.code in slotMap) {
          const allowed = getAllowedWeaponsForMode(p.modeId, p.customMode);
          const chosen = allowed[slotMap[e.code]];
          if (chosen && chosen !== player.weaponId) {
            selectWeapon(chosen);
          }
        }
        // Cheat hotkeys (tested against server sv_cheats / anti_cheat!)
        if (e.code === 'F1') {
          e.preventDefault();
          p.onCheatAttempt('aimbot');
        } else if (e.code === 'F2') {
          e.preventDefault();
          p.onCheatAttempt('esp');
        } else if (e.code === 'F3') {
          e.preventDefault();
          p.onCheatAttempt('triggerbot');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
      if (e.code === 'KeyV') {
        propsRef.current.onToggleVoicePtt(false);
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      if (propsRef.current.gameState !== 'playing') return;
      if (e.target !== renderer.domElement) return;
      if (e.button === 0) {
        mouseDown = true;
        if (document.pointerLockElement !== renderer.domElement && !isSoftwareGl) {
          renderer.domElement.requestPointerLock?.();
        }
        fireWeapon();
      } else if (e.button === 2) {
        const spec = WEAPONS[player.weaponId];
        if (spec.zoomFov) {
          player.scoped = !player.scoped;
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 0) mouseDown = false;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (propsRef.current.gameState !== 'playing') return;
      if (document.pointerLockElement === renderer.domElement) {
        const sens = player.scoped ? 0.0011 : 0.0022;
        player.yaw -= e.movementX * sens;
        player.pitch = THREE.MathUtils.clamp(
          player.pitch - e.movementY * sens,
          -Math.PI / 2 + 0.08,
          Math.PI / 2 - 0.08,
        );
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (propsRef.current.gameState === 'playing') e.preventDefault();
    };

    const onBlur = () => {
      keys.clear();
      mouseDown = false;
      propsRef.current.onToggleVoicePtt(false);
    };

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onResize);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    // Initial map + bots + weapon
    rebuildMap(propsRef.current.mapId);
    const initialAllowed = getAllowedWeaponsForMode(propsRef.current.modeId, propsRef.current.customMode);
    selectWeapon(initialAllowed[0]);
    rebuildWeaponModel(player.weaponId, propsRef.current.equippedSkinId);
    rebuildBots(
      propsRef.current.settings.mp_bot_count,
      getEffectiveHeadScale(propsRef.current.modeId, propsRef.current.customMode),
    );

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Loop & software-WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - lastTime) / 1000);
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);

      const p = propsRef.current;

      // Sync map/mode/skin/bot count changes seamlessly
      if (p.mapId !== builtMapId) {
        rebuildMap(p.mapId);
      }
      const allowedWeapons = getAllowedWeaponsForMode(p.modeId, p.customMode);
      if (p.modeId !== builtModeId) {
        builtModeId = p.modeId;
        if (!allowedWeapons.includes(player.weaponId)) {
          selectWeapon(allowedWeapons[0]);
        }
      }
      if (player.weaponId !== builtWeaponId || p.equippedSkinId !== builtSkinId) {
        rebuildWeaponModel(player.weaponId, p.equippedSkinId);
      }
      const targetHeadScale = getEffectiveHeadScale(p.modeId, p.customMode);
      if (
        p.settings.mp_bot_count !== builtBotCount ||
        Math.abs(targetHeadScale - builtHeadScale) > 0.01
      ) {
        rebuildBots(p.settings.mp_bot_count, targetHeadScale);
      }

      const wallhackOn = isWallhackActive(p.modeId, p.settings, p.customMode);

      // Update wallhack material depthTest on bots
      for (const b of bots) {
        for (const m of b.rig.wallhackMatList) {
          m.depthTest = !wallhackOn;
          b.rig.root.renderOrder = wallhackOn ? 50 : 0;
        }
      }

      if (p.gameState === 'title') {
        // Title Screen Live World Camera Tour
        titleTourAngle += dt * 0.22;
        camera.position.set(
          Math.cos(titleTourAngle) * 18,
          6.5 + Math.sin(titleTourAngle * 1.4) * 1.2,
          Math.sin(titleTourAngle) * 18,
        );
        camera.lookAt(0, 1.5, 0);
        weaponAnchor.visible = false;
      } else if (p.gameState === 'playing') {
        weaponAnchor.visible = !player.scoped;

        // Hitstop freeze
        const simDt = player.hitstopTimer > 0 ? 0 : dt;
        if (player.hitstopTimer > 0) player.hitstopTimer = Math.max(0, player.hitstopTimer - dt);

        if (player.respawnInvuln > 0) player.respawnInvuln = Math.max(0, player.respawnInvuln - dt);
        if (player.hitMarkerTimer > 0) {
          player.hitMarkerTimer -= dt;
          if (player.hitMarkerTimer <= 0) player.hitMarker = 'none';
        }
        if (player.damageFlashTimer > 0) player.damageFlashTimer = Math.max(0, player.damageFlashTimer - dt);
        player.trauma = Math.max(0, player.trauma - dt * 2.2);
        player.recoilKick = THREE.MathUtils.damp(player.recoilKick, 0, 14, dt);

        // Keyboard fallback look (ArrowLeft/Right/Q/E) for accessibility
        if (keys.has('ArrowLeft') || keys.has('KeyQ')) player.yaw += 2.1 * dt;
        if (keys.has('ArrowRight') || keys.has('KeyE')) player.yaw -= 2.1 * dt;

        // Aimbot (only when sv_cheats === 1 and cheat_aimbot === true!)
        if (p.settings.sv_cheats === 1 && p.settings.cheat_aimbot) {
          let bestBot: BotActor | null = null;
          let bestDist = 80;
          for (const b of bots) {
            if (!b.alive) continue;
            const d = Math.hypot(b.x - player.x, b.z - player.z);
            if (d < bestDist) {
              bestDist = d;
              bestBot = b;
            }
          }
          if (bestBot) {
            const headY = bestBot.y + 1.65;
            const dx = bestBot.x - player.x;
            const dz = bestBot.z - player.z;
            const dy = headY - (player.y + 1.62);
            const targetYaw = Math.atan2(-dx, -dz);
            const horiz = Math.hypot(dx, dz);
            const targetPitch = Math.atan2(dy, horiz);
            // Shortest angle interpolation
            let yawDiff = targetYaw - player.yaw;
            while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
            while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
            player.yaw += yawDiff * (1 - Math.exp(-16 * dt));
            player.pitch = THREE.MathUtils.damp(player.pitch, targetPitch, 16, dt);
          }
        }

        // Triggerbot (only when sv_cheats === 1 and cheat_triggerbot === true!)
        if (
          p.settings.sv_cheats === 1 &&
          p.settings.cheat_triggerbot &&
          now - lastTriggerShot > 140
        ) {
          _raycaster.setFromCamera(_ndcCenter, camera);
          _raycaster.far = 110;
          const hitObjs: THREE.Object3D[] = [];
          for (const b of bots) {
            if (b.alive) hitObjs.push(b.rig.headHitMesh, b.rig.bodyHitMesh);
          }
          const tHits = _raycaster.intersectObjects(hitObjs, false);
          if (tHits.length > 0) {
            lastTriggerShot = now;
            fireWeapon();
          }
        }

        // Movement
        if (simDt > 0) {
          const speedMult = p.customMode?.moveSpeedMult ?? 1.0;
          const isSprinting = keys.has('ShiftLeft') || keys.has('ShiftRight');
          const weaponSpeed = player.weaponId === 'ssg08' ? 8.2 : player.weaponId === 'awp' ? 6.0 : 7.2;
          const moveSpeed = weaponSpeed * speedMult * (isSprinting ? 1.22 : 1.0) * (player.scoped ? 0.55 : 1.0);

          let fwd = 0;
          let strafe = 0;
          if (keys.has('KeyW') || keys.has('ArrowUp')) fwd += 1;
          if (keys.has('KeyS') || keys.has('ArrowDown')) fwd -= 1;
          if (keys.has('KeyD')) strafe += 1;
          if (keys.has('KeyA')) strafe -= 1;

          const len = Math.hypot(fwd, strafe);
          if (len > 0) {
            fwd /= len;
            strafe /= len;
            const sinY = Math.sin(player.yaw);
            const cosY = Math.cos(player.yaw);
            const vx = (-sinY * fwd + cosY * strafe) * moveSpeed * simDt;
            const vz = (-cosY * fwd - sinY * strafe) * moveSpeed * simDt;

            if (!collidesAt(player.x + vx, player.z, 0.5, player.y)) player.x += vx;
            if (!collidesAt(player.x, player.z + vz, 0.5, player.y)) player.z += vz;

            if (player.grounded) {
              player.strideDist += Math.hypot(vx, vz);
              if (player.strideDist - player.lastStepStride > 1.75) {
                player.lastStepStride = player.strideDist;
                soundEngine.playStep();
              }
            }
          }

          // Gravity & Jump with Coyote Time + Buffering
          const grav = (p.customMode?.gravity ?? p.settings.sv_gravity) / 38;
          if (player.grounded) {
            player.coyoteTimer = 0.1;
          } else {
            player.coyoteTimer = Math.max(0, player.coyoteTimer - simDt);
          }
          if (player.jumpBuffer > 0) {
            player.jumpBuffer = Math.max(0, player.jumpBuffer - simDt);
            if (player.coyoteTimer > 0) {
              player.vy = 8.4;
              player.grounded = false;
              player.coyoteTimer = 0;
              player.jumpBuffer = 0;
            }
          }
          player.vy -= grav * simDt;
          player.y += player.vy * simDt;
          if (player.y <= 0) {
            player.y = 0;
            player.vy = 0;
            player.grounded = true;
          }

          // Fire & Reload timers
          if (player.fireCooldown > 0) player.fireCooldown = Math.max(0, player.fireCooldown - simDt);
          if (mouseDown && (player.weaponId === 'ak47' || player.weaponId === 'm4a1')) {
            fireWeapon();
          }
          if (player.reloading) {
            player.reloadTimer -= simDt;
            if (player.reloadTimer <= 0) {
              const spec = WEAPONS[player.weaponId];
              const need = spec.magSize - player.ammo;
              const take = p.settings.mp_infinite_ammo ? need : Math.min(need, player.reserve);
              player.ammo += take;
              if (!p.settings.mp_infinite_ammo) player.reserve -= take;
              player.reloading = false;
            }
          }

          // Update Grenades
          for (let i = grenades.length - 1; i >= 0; i--) {
            const g = grenades[i];
            if (!g.active) continue;
            g.vel.y -= 18 * simDt;
            g.pos.addScaledVector(g.vel, simDt);
            if (g.pos.y <= 0.18) {
              g.pos.y = 0.18;
              g.vel.y *= -0.45;
              g.vel.x *= 0.72;
              g.vel.z *= 0.72;
            }
            g.mesh.position.copy(g.pos);
            g.mesh.rotation.x += 6 * simDt;
            g.fuse -= simDt;
            if (g.fuse <= 0) {
              g.active = false;
              grenadeGroup.remove(g.mesh);
              grenades.splice(i, 1);
              soundEngine.playExplosion();
              spawnParticles(g.pos.x, g.pos.y + 0.3, g.pos.z, 24, 0xf97316, 11, 1.8);
              player.trauma = Math.min(1, player.trauma + 0.45);
              // Splash damage against bots
              const radius = WEAPONS.he_grenade.explosionRadius ?? 6.5;
              for (const b of bots) {
                if (!b.alive) continue;
                const d = Math.hypot(b.x - g.pos.x, b.z - g.pos.z);
                if (d < radius) {
                  const dmg = Math.round(125 * (1 - d / radius));
                  b.hp -= dmg;
                  b.hitFlashTimer = 0.08;
                  if (b.hp <= 0) {
                    b.alive = false;
                    b.koTimer = 0.35;
                    b.respawnTimer = p.settings.mp_respawn_delay;
                    player.kills += 1;
                    player.score += 130;
                    p.onKillEvent(
                      {
                        id: `kf_${Date.now()}_${Math.random()}`,
                        killer: p.playerName,
                        victim: b.name,
                        weaponName: 'HE El Bombası',
                        headshot: false,
                        timestamp: Date.now(),
                      },
                      { kills: 1, grenadeKills: 1 },
                    );
                  }
                }
              }
            }
          }

          // Update Bots
          for (const b of bots) {
            if (!b.alive) {
              if (b.koTimer > 0) {
                b.koTimer -= simDt;
                b.rig.root.rotation.x = THREE.MathUtils.damp(b.rig.root.rotation.x, -Math.PI / 2, 12, simDt);
              } else {
                b.rig.root.visible = false;
              }
              b.respawnTimer -= simDt;
              if (b.respawnTimer <= 0) {
                const sp = currentMapSpec.spawnPoints[Math.floor(Math.random() * currentMapSpec.spawnPoints.length)];
                b.x = sp.x + (Math.random() - 0.5) * 3;
                b.z = sp.z + (Math.random() - 0.5) * 3;
                b.hp = b.maxHp;
                b.alive = true;
                b.rig.root.visible = true;
                b.rig.root.rotation.x = 0;
              }
              continue;
            }

            if (b.hitFlashTimer > 0) {
              b.hitFlashTimer -= simDt;
              b.rig.wallhackMatList.forEach((m) => m.emissive.setHex(0xffffff));
            } else {
              b.rig.wallhackMatList.forEach((m, idx) =>
                m.emissive.setHex(idx === 3 ? 0x7c2d12 : 0x000000),
              );
            }

            const distToPlayer = Math.hypot(player.x - b.x, player.z - b.z);
            if (distToPlayer < 24) {
              // Strafe & engage
              const targetYaw = Math.atan2(-(player.x - b.x), -(player.z - b.z));
              b.yaw = targetYaw;
              const strafeAngle = targetYaw + Math.PI / 2;
              const dirSign = Math.sin(now * 0.001 + b.x) > 0 ? 1 : -1;
              const step = 3.2 * simDt;
              const nx = b.x + Math.sin(strafeAngle) * step * dirSign;
              const nz = b.z + Math.cos(strafeAngle) * step * dirSign;
              if (!collidesAt(nx, nz, 0.5, 0)) {
                b.x = nx;
                b.z = nz;
                b.strideDist += step;
              }

              // Windup telegraph + shot
              b.fireCooldown -= simDt;
              if (b.fireCooldown <= 0.35 && b.fireCooldown > 0) {
                b.rig.wallhackMatList[3].emissive.setHex(0xfef08a);
              }
              if (b.fireCooldown <= 0) {
                b.fireCooldown = 1.6 + Math.random() * 1.4;
                // Check unobstructed LOS
                _v1.set(b.x, 1.4, b.z);
                _v2.set(player.x - b.x, player.y + 1.4 - 1.4, player.z - b.z).normalize();
                _raycaster.set(_v1, _v2);
                _raycaster.far = distToPlayer;
                const wallHits = _raycaster.intersectObjects(raycastMeshes, false);
                if (wallHits.length === 0 && Math.random() < 0.35) {
                  applyPlayerDamage(12, b.name);
                }
              }
            } else {
              // Patrol toward waypoint
              const dx = b.patrolTargetX - b.x;
              const dz = b.patrolTargetZ - b.z;
              const d = Math.hypot(dx, dz);
              if (d < 1.5) {
                b.patrolTargetX = (Math.random() - 0.5) * 34;
                b.patrolTargetZ = (Math.random() - 0.5) * 34;
              } else {
                const vx = (dx / d) * 3.8 * simDt;
                const vz = (dz / d) * 3.8 * simDt;
                if (!collidesAt(b.x + vx, b.z + vz, 0.5, 0)) {
                  b.x += vx;
                  b.z += vz;
                  b.yaw = Math.atan2(-vx, -vz);
                  b.strideDist += Math.hypot(vx, vz);
                } else {
                  b.patrolTargetX = (Math.random() - 0.5) * 34;
                  b.patrolTargetZ = (Math.random() - 0.5) * 34;
                }
              }
            }

            b.rig.root.position.set(b.x, b.y, b.z);
            b.rig.root.rotation.y = b.yaw;
            const swing = Math.sin(b.strideDist * 3.5) * 0.45;
            b.rig.leftLeg.rotation.x = swing;
            b.rig.rightLeg.rotation.x = -swing;
          }
        }

        // Camera position + trauma shake + FOV scope
        const shake = player.trauma * player.trauma * 0.04;
        const bobY = player.grounded ? Math.sin(player.strideDist * 3.2) * 0.04 : 0;
        camera.position.set(
          player.x + (Math.random() - 0.5) * shake,
          player.y + 1.62 + bobY,
          player.z + (Math.random() - 0.5) * shake,
        );
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch + player.recoilKick * 0.35;

        const targetFov = player.scoped ? WEAPONS[player.weaponId].zoomFov ?? 34 : 75;
        if (Math.abs(camera.fov - targetFov) > 0.2) {
          camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 14, dt);
          camera.updateProjectionMatrix();
        }

        // Weapon recoil & bob
        weaponAnchor.position.set(
          Math.cos(player.strideDist * 1.6) * 0.008,
          -Math.abs(Math.sin(player.strideDist * 3.2)) * 0.01 - (player.reloading ? 0.14 : 0),
          player.recoilKick,
        );
        weaponAnchor.rotation.x = player.recoilKick * 1.8;

        // Sync movement over WebSocket ~12Hz
        if (now - lastMoveSync > 85) {
          lastMoveSync = now;
          p.onPlayerMoveSync({
            x: player.x,
            y: player.y,
            z: player.z,
            yaw: player.yaw,
            hp: player.hp,
            alive: player.hp > 0,
          });
        }
      }

      // Sync remote multiplayer human players
      const activeIds = new Set<string>();
      for (const rp of p.remotePlayers) {
        if (rp.name === p.playerName || rp.isBot) continue;
        activeIds.add(rp.id);
        let rig = remoteRigs.get(rp.id);
        if (!rig) {
          rig = createVoxelPlayerModel(rp.team, shadowTex, targetHeadScale);
          remoteGroup.add(rig.root);
          remoteRigs.set(rp.id, rig);
        }
        rig.headGroup.scale.setScalar(targetHeadScale);
        rig.root.position.set(rp.x, rp.y, rp.z);
        rig.root.rotation.y = rp.yaw;
        rig.root.visible = rp.alive;
        for (const m of rig.wallhackMatList) {
          m.depthTest = !wallhackOn;
          rig.root.renderOrder = wallhackOn ? 50 : 0;
        }
      }
      for (const [id, rig] of remoteRigs) {
        if (!activeIds.has(id)) {
          remoteGroup.remove(rig.root);
          remoteRigs.delete(id);
        }
      }

      // Update pooled particles
      for (let i = 0; i < POOL_SIZE; i++) {
        const slot = particles[i];
        if (!slot.active) {
          _scale.set(0, 0, 0);
          _v3.set(0, -100, 0);
          _mat4.compose(_v3, _quat, _scale);
          particleMesh.setMatrixAt(i, _mat4);
          continue;
        }
        slot.life += dt;
        if (slot.life >= slot.maxLife) {
          slot.active = false;
          continue;
        }
        slot.vy -= 14 * dt;
        slot.x += slot.vx * dt;
        slot.y = Math.max(0.05, slot.y + slot.vy * dt);
        slot.z += slot.vz * dt;
        const s = slot.scale * (1 - slot.life / slot.maxLife);
        _v3.set(slot.x, slot.y, slot.z);
        _scale.set(s, s, s);
        _mat4.compose(_v3, _quat, _scale);
        particleMesh.setMatrixAt(i, _mat4);
      }
      particleMesh.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      // Throttled HUD projection & React snapshot (~10Hz)
      hudEmitTimer += dt;
      if (hudEmitTimer >= 0.09) {
        hudEmitTimer = 0;
        const vw = container?.clientWidth || window.innerWidth;
        const vh = container?.clientHeight || window.innerHeight;
        const espBoxes: HudSnapshot['espBoxes'] = [];

        if (wallhackOn && p.gameState === 'playing') {
          for (const b of bots) {
            if (!b.alive) continue;
            _v1.set(b.x, b.y + 1.0, b.z);
            const dist = _v1.distanceTo(camera.position);
            _v1.project(camera);
            if (_v1.z >= -1 && _v1.z <= 1) {
              const sx = ((_v1.x + 1) / 2) * vw;
              const sy = ((-_v1.y + 1) / 2) * vh;
              const boxH = Math.max(24, Math.min(240, (900 / Math.max(2, dist))));
              const boxW = boxH * 0.56;
              espBoxes.push({
                id: b.id,
                name: b.name,
                hp: b.hp,
                distance: Math.round(dist),
                x: sx - boxW / 2,
                y: sy - boxH / 2,
                w: boxW,
                h: boxH,
                team: b.team,
              });
            }
          }
        }

        p.onHudUpdate({
          hp: player.hp,
          maxHp: player.maxHp,
          ammo: player.ammo,
          reserve: player.reserve,
          reloading: player.reloading,
          weaponId: player.weaponId,
          allowedWeapons,
          kills: player.kills,
          deaths: player.deaths,
          headshots: player.headshots,
          score: player.score,
          scoped: player.scoped,
          hitMarker: player.hitMarker,
          damageFlash: player.damageFlashTimer > 0,
          playerX: player.x,
          playerZ: player.z,
          playerYaw: player.yaw,
          radarEnemies: bots.map((b) => ({
            x: b.x,
            z: b.z,
            alive: b.alive,
            team: b.team,
          })),
          espBoxes,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-0 overflow-hidden bg-[#0b0e14]"
      aria-label="3D Piksel Oyun Alanı"
    />
  );
};
