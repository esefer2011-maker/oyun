import * as THREE from 'three';

export function createPixelGridTexture(
  baseHex: string,
  gridHex: string,
  maxAniso: number,
  repeat = 16,
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Voxel pixel speckles
  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const shade = ((x * 7 + y * 13) % 19) - 9;
      ctx.fillStyle = shade > 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.055)';
      ctx.fillRect(x, y, 8, 8);
    }
  }

  ctx.strokeStyle = gridHex;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, size - 2, size - 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createVoxelWallTexture(
  baseHex: string,
  accentHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  // Brick/panel voxel seams
  ctx.fillStyle = 'rgba(0,0,0,0.14)';
  for (let y = 0; y < size; y += 16) {
    ctx.fillRect(0, y, size, 2);
    const offset = (y / 16) % 2 === 0 ? 0 : 16;
    for (let x = offset; x < size; x += 32) {
      ctx.fillRect(x, y, 2, 16);
    }
  }

  // Subtle accent pixel strip
  ctx.fillStyle = accentHex;
  ctx.globalAlpha = 0.25;
  ctx.fillRect(0, 28, size, 4);
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  tex.magFilter = THREE.NearestFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createBumpNoiseTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  for (let y = 0; y < size; y += 4) {
    for (let x = 0; x < size; x += 4) {
      const v = 110 + (((x * 17 + y * 31) % 35) - 17);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = Math.min(8, maxAniso);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, 'rgba(0,0,0,0.65)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
