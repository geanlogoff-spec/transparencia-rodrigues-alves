import * as THREE from 'three';

const ASCII_GLYPHS = [
  '0', '1', '#', '+', ':', '.', '/', '\\',
  '|', '[', ']', '<', '>', '=', '*', '-',
  '^', '~', '_', 'R', '$', 'A', '0', '1',
  '+', ':', '#', '.', '1', '0', '=', '|',
  '{', '}', '(', ')', '%', '$', '@', '&',
  '0', '1', ':', '.', '+', '#', '-', '/',
  '\\', '[', ']', '<', '>', '*', '^', '~',
  '1', '0', '#', '+', ':', '.', '|', '=',
];

type PortalTextureMode = 'dark' | 'light';

const cachedAsciiCanvas: Partial<Record<PortalTextureMode, HTMLCanvasElement>> = {};
const cachedBannerCanvas: Partial<Record<PortalTextureMode, HTMLCanvasElement>> = {};
const cachedBanknoteCanvas: Partial<Record<PortalTextureMode, HTMLCanvasElement>> = {};
const cachedGroundCanvas: Partial<Record<PortalTextureMode, HTMLCanvasElement>> = {};

export function createAsciiAtlasTexture(
  maxAnisotropy = 4,
  isLight = false
): THREE.CanvasTexture {
  const mode: PortalTextureMode = isLight ? 'light' : 'dark';
  if (!cachedAsciiCanvas[mode]) {
    const size = 512;
    const cols = 8;
    const cellSize = size / cols;

    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        '700 38px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';

      for (let i = 0; i < 64; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = col * cellSize + cellSize * 0.5;
        const cy = row * cellSize + cellSize * 0.52;
        const glyph = ASCII_GLYPHS[i % ASCII_GLYPHS.length];

        ctx.save();
        ctx.shadowColor = isLight
          ? 'rgba(234, 88, 12, 0.55)'
          : 'rgba(126, 193, 149, 0.85)';
        ctx.shadowBlur = isLight ? 5 : 7;
        ctx.fillStyle = isLight ? '#ea580c' : '#7ec195';
        ctx.fillText(glyph, cx, cy);
        ctx.restore();

        ctx.fillStyle = isLight ? '#c2410c' : '#dcffeb';
        ctx.fillText(glyph, cx, cy);
      }
    }
    cachedAsciiCanvas[mode] = canvas;
  }

  const texture = new THREE.CanvasTexture(cachedAsciiCanvas[mode]!);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

export function createPortalBannerTexture(
  maxAnisotropy = 4,
  isLight = false
): THREE.CanvasTexture {
  const mode: PortalTextureMode = isLight ? 'light' : 'dark';
  if (!cachedBannerCanvas[mode]) {
    const width = 2048;
    const height = 256;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);

      const bgGrad = ctx.createLinearGradient(0, 0, width, 0);
      if (isLight) {
        bgGrad.addColorStop(0, 'rgba(24, 20, 17, 0.0)');
        bgGrad.addColorStop(0.08, 'rgba(24, 20, 17, 0.88)');
        bgGrad.addColorStop(0.5, 'rgba(34, 26, 21, 0.94)');
        bgGrad.addColorStop(0.92, 'rgba(24, 20, 17, 0.88)');
        bgGrad.addColorStop(1, 'rgba(24, 20, 17, 0.0)');
      } else {
        bgGrad.addColorStop(0, 'rgba(4, 13, 10, 0.0)');
        bgGrad.addColorStop(0.08, 'rgba(4, 13, 10, 0.78)');
        bgGrad.addColorStop(0.5, 'rgba(4, 13, 10, 0.88)');
        bgGrad.addColorStop(0.92, 'rgba(4, 13, 10, 0.78)');
        bgGrad.addColorStop(1, 'rgba(4, 13, 10, 0.0)');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 34, width, height - 68);

      const ruleGrad = ctx.createLinearGradient(0, 0, width, 0);
      if (isLight) {
        ruleGrad.addColorStop(0, 'rgba(234, 88, 12, 0)');
        ruleGrad.addColorStop(0.15, 'rgba(249, 115, 22, 0.75)');
        ruleGrad.addColorStop(0.5, 'rgba(253, 186, 116, 0.95)');
        ruleGrad.addColorStop(0.85, 'rgba(249, 115, 22, 0.75)');
        ruleGrad.addColorStop(1, 'rgba(234, 88, 12, 0)');
      } else {
        ruleGrad.addColorStop(0, 'rgba(126, 193, 149, 0)');
        ruleGrad.addColorStop(0.15, 'rgba(126, 193, 149, 0.55)');
        ruleGrad.addColorStop(0.5, 'rgba(176, 224, 199, 0.78)');
        ruleGrad.addColorStop(0.85, 'rgba(126, 193, 149, 0.55)');
        ruleGrad.addColorStop(1, 'rgba(126, 193, 149, 0)');
      }
      ctx.strokeStyle = ruleGrad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(90, 42);
      ctx.lineTo(width - 90, 42);
      ctx.moveTo(90, height - 42);
      ctx.lineTo(width - 90, height - 42);
      ctx.stroke();

      const text = 'SEJAM BEM-VINDOS A RODRIGUES ALVES';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        '800 84px "Plus Jakarta Sans", "JetBrains Mono", system-ui, sans-serif';

      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.strokeStyle = isLight ? 'rgba(20, 14, 10, 0.92)' : 'rgba(3, 10, 8, 0.92)';
      ctx.strokeText(text, width * 0.5, height * 0.52);

      ctx.save();
      ctx.shadowColor = isLight
        ? 'rgba(249, 115, 22, 0.85)'
        : 'rgba(126, 193, 149, 0.85)';
      ctx.shadowBlur = 12;
      ctx.fillStyle = isLight ? '#fdba74' : '#97d1ae';
      ctx.fillText(text, width * 0.5, height * 0.52);
      ctx.restore();

      ctx.fillStyle = isLight ? '#fffaf5' : '#f4fff9';
      ctx.fillText(text, width * 0.5, height * 0.52);
    }
    cachedBannerCanvas[mode] = canvas;
  }

  const texture = new THREE.CanvasTexture(cachedBannerCanvas[mode]!);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createBanknoteTexture(
  maxAnisotropy = 4,
  isLight = false
): THREE.CanvasTexture {
  const mode: PortalTextureMode = isLight ? 'light' : 'dark';
  if (!cachedBanknoteCanvas[mode]) {
    const width = 512;
    const height = 256;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, width, height);

      const bg = ctx.createLinearGradient(0, 0, width, height);
      if (isLight) {
        bg.addColorStop(0, 'rgba(255, 247, 237, 0.96)');
        bg.addColorStop(0.5, 'rgba(255, 237, 213, 0.98)');
        bg.addColorStop(1, 'rgba(254, 215, 170, 0.95)');
      } else {
        bg.addColorStop(0, 'rgba(14, 48, 34, 0.92)');
        bg.addColorStop(0.5, 'rgba(26, 86, 61, 0.94)');
        bg.addColorStop(1, 'rgba(12, 42, 30, 0.92)');
      }

      const pad = 12;
      const radius = 18;
      ctx.beginPath();
      ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, radius);
      ctx.fillStyle = bg;
      ctx.fill();

      ctx.lineWidth = 5;
      ctx.strokeStyle = isLight ? '#ea580c' : '#97d1ae';
      ctx.stroke();

      ctx.beginPath();
      ctx.roundRect(pad + 14, pad + 14, width - (pad + 14) * 2, height - (pad + 14) * 2, 10);
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = isLight
        ? 'rgba(194, 65, 12, 0.55)'
        : 'rgba(176, 224, 199, 0.65)';
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = isLight
        ? 'rgba(234, 88, 12, 0.14)'
        : 'rgba(126, 193, 149, 0.18)';
      ctx.lineWidth = 1.5;
      for (let y = 48; y < height - 40; y += 22) {
        ctx.beginPath();
        ctx.moveTo(40, y);
        ctx.lineTo(width - 40, y);
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.5, 62, 0, Math.PI * 2);
      ctx.fillStyle = isLight ? 'rgba(234, 88, 12, 0.12)' : 'rgba(7, 26, 19, 0.85)';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = isLight ? '#ea580c' : '#7ec195';
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '800 56px "JetBrains Mono", "Plus Jakarta Sans", monospace';
      ctx.fillStyle = isLight ? '#c2410c' : '#e8fff3';
      ctx.fillText('R$', width * 0.5, height * 0.52);

      ctx.font = '700 26px "JetBrains Mono", monospace';
      ctx.fillStyle = isLight ? '#ea580c' : '#b0e0c7';
      ctx.fillText('R$', 56, 52);
      ctx.fillText('R$', width - 56, 52);
      ctx.fillText('R$', 56, height - 48);
      ctx.fillText('R$', width - 56, height - 48);

      ctx.font = '600 14px "JetBrains Mono", monospace';
      ctx.fillStyle = isLight
        ? 'rgba(124, 45, 18, 0.72)'
        : 'rgba(176, 224, 199, 0.72)';
      ctx.fillText('01 · TRANSPARÊNCIA · RA · 10', width * 0.5, height - 38);
    }
    cachedBanknoteCanvas[mode] = canvas;
  }

  const texture = new THREE.CanvasTexture(cachedBanknoteCanvas[mode]!);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function createGroundHoloTexture(
  maxAnisotropy = 4,
  isLight = false
): THREE.CanvasTexture {
  const mode: PortalTextureMode = isLight ? 'light' : 'dark';
  if (!cachedGroundCanvas[mode]) {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, size, size);
      const cx = size * 0.5;
      const cy = size * 0.5;

      const radial = ctx.createRadialGradient(cx, cy, 15, cx, cy, size * 0.48);
      if (isLight) {
        radial.addColorStop(0, 'rgba(234, 88, 12, 0.16)');
        radial.addColorStop(0.55, 'rgba(24, 20, 17, 0.06)');
        radial.addColorStop(1, 'rgba(250, 248, 245, 0)');
      } else {
        radial.addColorStop(0, 'rgba(126, 193, 149, 0.22)');
        radial.addColorStop(0.55, 'rgba(21, 51, 39, 0.12)');
        radial.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, size, size);

      const radii = [0.24, 0.36, 0.46];
      radii.forEach((ratio, idx) => {
        ctx.beginPath();
        ctx.arc(cx, cy, size * ratio, 0, Math.PI * 2);
        if (isLight) {
          ctx.strokeStyle =
            idx === 1
              ? 'rgba(234, 88, 12, 0.28)'
              : 'rgba(234, 88, 12, 0.14)';
        } else {
          ctx.strokeStyle =
            idx === 1
              ? 'rgba(176, 224, 199, 0.24)'
              : 'rgba(126, 193, 149, 0.14)';
        }
        ctx.lineWidth = idx === 1 ? 1.5 : 1;
        ctx.setLineDash(idx === 2 ? [6, 8] : []);
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }
    cachedGroundCanvas[mode] = canvas;
  }

  const texture = new THREE.CanvasTexture(cachedGroundCanvas[mode]!);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}
