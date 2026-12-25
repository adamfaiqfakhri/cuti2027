import { CanvasTexture, SRGBColorSpace } from 'three';
import { C, FONT } from './theme';

const cache = new Map<string, CanvasTexture>();
const texture = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  draw(g);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
};

/** 1 to 31 on one sheet, 8 across and 4 down, starting with an empty cell. */
export const digits = () =>
  texture('digits', 2048, 1024, (g) => {
    g.fillStyle = '#fff';
    g.font = `600 150px ${FONT}`;
    for (let n = 1; n < 32; n++) g.fillText(String(n), (n % 8) * 256 + 128, Math.floor(n / 8) * 256 + 134);
  });

export const monthName = (name: string) =>
  texture(`month-${name}`, 1024, 160, (g) => {
    g.fillStyle = C.text;
    g.textAlign = 'left';
    g.font = `600 120px ${FONT}`;
    g.fillText(name, 8, 84);
  });

export const slot = () =>
  texture('slot', 256, 256, (g) => {
    g.strokeStyle = C.amber;
    g.lineWidth = 16;
    g.setLineDash([36, 22]);
    g.beginPath();
    g.roundRect(16, 16, 224, 224, 34);
    g.stroke();
  });

export const ring = () =>
  texture('ring', 512, 512, (g) => {
    const r = g.createRadialGradient(256, 256, 218, 256, 256, 256);
    r.addColorStop(0, 'rgba(255,255,255,0)');
    r.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 512, 512);
  });

export const FOG = '#14171d';
/** Studio backdrop: lightest at eye level, falling off to the app's own background. */
export const backdrop = () =>
  texture('backdrop', 4, 1024, (g) => {
    const l = g.createLinearGradient(0, 0, 0, 1024);
    l.addColorStop(0, C.obsidian);
    l.addColorStop(0.36, '#0b0d12');
    l.addColorStop(0.5, FOG);
    l.addColorStop(1, FOG);
    g.fillStyle = l;
    g.fillRect(0, 0, 4, 1024);
  });
