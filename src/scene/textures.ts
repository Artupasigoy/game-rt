import * as THREE from 'three';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export interface VillageTextures {
  grass: THREE.CanvasTexture;
  dirtPath: THREE.CanvasTexture;
  paving: THREE.CanvasTexture;
  roofTile: THREE.CanvasTexture;
  bambooWall: THREE.CanvasTexture;
  woodPlank: THREE.CanvasTexture;
  batikShirt: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  signBalai: THREE.CanvasTexture;
  signWarung: THREE.CanvasTexture;
  signPosRonda: THREE.CanvasTexture;
  signGapura: THREE.CanvasTexture;
  dispose: () => void;
}

export function createVillageTextures(maxAnisotropy: number): VillageTextures {
  const aniso = Math.max(1, Math.min(maxAnisotropy, 8));

  // 1. Lush tropical grass texture
  const [grassC, grassCtx] = makeCanvas(256, 256);
  grassCtx.fillStyle = '#4e8a43';
  grassCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * 256;
    const py = Math.abs(y) * 256;
    grassCtx.fillStyle = i % 3 === 0 ? '#5ea04f' : i % 3 === 1 ? '#3f7636' : '#68a856';
    grassCtx.fillRect(px, py, 3, 5);
  }
  const grass = finalizeColorTexture(grassC, aniso, 28, 28);

  // 2. Village dirt path texture
  const [dirtC, dirtCtx] = makeCanvas(256, 256);
  dirtCtx.fillStyle = '#b48a5a';
  dirtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const rx = Math.abs((Math.sin(i * 39.12) * 19283.1) % 1) * 256;
    const ry = Math.abs((Math.sin(i * 91.77) * 48172.3) % 1) * 256;
    dirtCtx.fillStyle = i % 2 === 0 ? '#a17849' : '#c79e6d';
    dirtCtx.beginPath();
    dirtCtx.arc(rx, ry, 2 + (i % 3), 0, Math.PI * 2);
    dirtCtx.fill();
  }
  const dirtPath = finalizeColorTexture(dirtC, aniso, 4, 16);

  // 3. Paving stone road texture (upgraded RT road)
  const [pavC, pavCtx] = makeCanvas(256, 256);
  pavCtx.fillStyle = '#8b9196';
  pavCtx.fillRect(0, 0, 256, 256);
  const bw = 32;
  const bh = 24;
  for (let row = 0; row < 11; row++) {
    const offset = (row % 2) * (bw / 2);
    for (let col = -1; col < 9; col++) {
      const shade = 148 + ((row * 7 + col * 13) % 24);
      pavCtx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
      pavCtx.fillRect(col * bw + offset + 2, row * bh + 2, bw - 4, bh - 4);
    }
  }
  const paving = finalizeColorTexture(pavC, aniso, 4, 16);

  // 4. Terracotta genteng roof tiles
  const [roofC, roofCtx] = makeCanvas(256, 256);
  roofCtx.fillStyle = '#a8472a';
  roofCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 16; r++) {
    const y = r * 16;
    roofCtx.fillStyle = r % 2 === 0 ? '#b75233' : '#963b21';
    roofCtx.fillRect(0, y, 256, 13);
    roofCtx.fillStyle = '#732914';
    roofCtx.fillRect(0, y + 13, 256, 3);
    for (let c = 0; c < 16; c++) {
      roofCtx.fillRect(c * 16 + (r % 2) * 8, y, 2, 16);
    }
  }
  const roofTile = finalizeColorTexture(roofC, aniso, 3, 3);

  // 5. Woven bamboo gedek wall texture
  const [bamC, bamCtx] = makeCanvas(128, 128);
  bamCtx.fillStyle = '#d4b483';
  bamCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const odd = ((x + y) / 8) % 2 === 0;
      bamCtx.fillStyle = odd ? '#dfc191' : '#be9b68';
      bamCtx.fillRect(x, y, 7, 7);
    }
  }
  const bambooWall = finalizeColorTexture(bamC, aniso, 2, 2);

  // 6. Dark teak wood plank
  const [woodC, woodCtx] = makeCanvas(128, 128);
  woodCtx.fillStyle = '#6b4226';
  woodCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 16) {
    woodCtx.fillStyle = y % 32 === 0 ? '#784c2e' : '#5e3920';
    woodCtx.fillRect(0, y, 128, 14);
    woodCtx.fillStyle = '#472a16';
    woodCtx.fillRect(0, y + 14, 128, 2);
  }
  const woodPlank = finalizeColorTexture(woodC, aniso, 2, 2);

  // 7. Pak RT Batik shirt pattern
  const [batikC, batikCtx] = makeCanvas(128, 128);
  batikCtx.fillStyle = '#7c2d12';
  batikCtx.fillRect(0, 0, 128, 128);
  batikCtx.strokeStyle = '#f59e0b';
  batikCtx.lineWidth = 2;
  for (let y = 8; y < 128; y += 24) {
    for (let x = 8; x < 128; x += 24) {
      batikCtx.beginPath();
      batikCtx.arc(x, y, 7, 0, Math.PI * 2);
      batikCtx.stroke();
      batikCtx.fillStyle = '#fde68a';
      batikCtx.fillRect(x - 1, y - 1, 3, 3);
    }
  }
  const batikShirt = finalizeColorTexture(batikC, aniso, 1, 1);

  // 8. Soft radial contact shadow
  const [shadC, shadCtx] = makeCanvas(128, 128);
  const grad = shadCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(10, 18, 10, 0.55)');
  grad.addColorStop(0.55, 'rgba(10, 18, 10, 0.22)');
  grad.addColorStop(1, 'rgba(10, 18, 10, 0.0)');
  shadCtx.fillStyle = grad;
  shadCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(shadC);
  contactShadow.colorSpace = THREE.SRGBColorSpace;

  // 9. Signboards
  const makeSign = (title: string, subtitle: string, bg: string, fg: string, border: string) => {
    const [c, ctx] = makeCanvas(256, 96);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, 246, 86);
    ctx.fillStyle = fg;
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 128, 36);
    ctx.font = '600 15px sans-serif';
    ctx.fillStyle = border;
    ctx.fillText(subtitle, 128, 68);
    return finalizeColorTexture(c, aniso);
  };

  const signBalai = makeSign('BALAI RT 04', 'DESA SUKAMAJU', '#14532d', '#fef9c3', '#facc15');
  const signWarung = makeSign('WARUNG BU SITI', 'KOPI • GORENGAN • PECEL', '#7c2d12', '#fffbeb', '#fbbf24');
  const signPosRonda = makeSign('POS RONDA', 'SISKAMLING RT 04', '#1e293b', '#f8fafc', '#38bdf8');
  const signGapura = makeSign('SELAMAT DATANG', 'RT 04 DESA SUKAMAJU', '#991b1b', '#ffffff', '#fde047');

  return {
    grass,
    dirtPath,
    paving,
    roofTile,
    bambooWall,
    woodPlank,
    batikShirt,
    contactShadow,
    signBalai,
    signWarung,
    signPosRonda,
    signGapura,
    dispose: () => {
      grass.dispose();
      dirtPath.dispose();
      paving.dispose();
      roofTile.dispose();
      bambooWall.dispose();
      woodPlank.dispose();
      batikShirt.dispose();
      contactShadow.dispose();
      signBalai.dispose();
      signWarung.dispose();
      signPosRonda.dispose();
      signGapura.dispose();
    },
  };
}
