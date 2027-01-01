import { Euler, PerspectiveCamera, Vector3 } from 'three';
import app from './app.json';
import { LEAVE } from './data';
import { BEATS, DROPS, TIMINGS, track } from './timing';
import { CENTRE, FIELD, PX, TILE, at } from './year';

export const FOV = 30;
/** Straight above, at the height where the calendar is exactly the size of the app's. */
const ABOVE = app.height / PX / (2 * Math.tan((FOV * Math.PI) / 360));

/** [seconds, target x y z, turn°, tilt° (90 is straight down), distance] */
type Key = [number, number, number, number, number, number, number];
const july = at('2027-07-14');
const march = at('2027-03-12');
const KEYS: Key[] = [
  [0, july.x, 0.4, july.z, -26, 34, 11.5],
  [BEATS.burn + 1.7, july.x, 0.4, july.z, -12, 40, 14],
  [BEATS.green + 1.3, CENTRE.x, 0, CENTRE.z + 1.6, 7, 52, 50],
  [BEATS.march - 0.15, CENTRE.x, 0, CENTRE.z + 1.6, 11, 52, 47],
  [BEATS.march + 1.6, march.x, 0.5, march.z + 0.2, -16, 40, 15],
  [BEATS.gap, march.x, 0.5, march.z + 0.2, -5, 38, 13],
  [DROPS[0] + 0.15, march.x, 0.7, march.z + 0.1, 4, 35, 12.5],
  [BEATS.year - 0.2, march.x, 0.5, march.z + 0.4, 14, 40, 16],
  ...DROPS.slice(1).flatMap((t, k): Key[] => {
    const p = FIELD[LEAVE[k + 1]];
    const side = k % 2 ? 1 : -1;
    return [
      [t - 0.32, p.x, 0.5, p.z + 0.2, 13 * side, 40, 17],
      [t + 0.5, p.x, 0.5, p.z + 0.2, 8 * side, 38, 15],
    ];
  }),
  [BEATS.gather + 1.0, CENTRE.x, 0, CENTRE.z + 1.6, 0, 46, 48],
  [BEATS.wow - 0.5, CENTRE.x, 14, 0, -20, 11, 90],
  [BEATS.wow + 0.35, CENTRE.x, 14.6, 0, -14, 4, 66],
  [BEATS.flatten, CENTRE.x, 14.6, 0, 16, 5, 72],
  [BEATS.app - 0.1, 0, TILE.d / 2, 0, 0, 90, ABOVE],
  [BEATS.mark, 0, TILE.d / 2, 0, 0, 90, ABOVE],
  // Aimed right of the logo, which leaves room for the QR code.
  [BEATS.lockup + 0.4, 16, 3.5, 0, -14, 6, 84],
  [TIMINGS.durationInSeconds, 14.1, 3.7, 0, 10, 4, 74],
];
KEYS.reduce((prev, [t]) => {
  if (t <= prev) throw new Error(`remotion/timings.json: beats around ${t.toFixed(1)}s are too close for the camera`);
  return t;
}, -1);
const TIMES = KEYS.map((k) => k[0]);

export const poseAt = (t: number) => {
  const [x, y, z, turn, tilt, distance] = [1, 2, 3, 4, 5, 6].map((c) => track(t, TIMES, KEYS.map((k) => k[c])));
  const [az, el] = [(turn * Math.PI) / 180, (tilt * Math.PI) / 180];
  const target = new Vector3(x, y, z);
  const position = new Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(distance).add(target);
  // Each landing knocks the camera, the big one hardest.
  for (const [t0, power] of [...DROPS.map((d) => [d, 0.16]), [BEATS.wow, 1.1]]) {
    const age = t - t0;
    if (age > 0 && age < 1) {
      position.y += power * Math.exp(-age * 8) * Math.sin(age * 48);
      position.x += power * 0.5 * Math.exp(-age * 8) * Math.sin(age * 37 + 1);
    }
  }
  return { target, position, rotation: new Euler(-el, az, 0, 'YXZ'), distance };
};

const probe = new PerspectiveCamera(FOV, 16 / 9, 0.5, 400);
/** Where a point lands on a 1920 by 1080 frame. */
export const project = (p: Vector3, t: number) => {
  const { position, rotation } = poseAt(t);
  probe.position.copy(position);
  probe.rotation.copy(rotation);
  probe.updateMatrixWorld();
  const v = p.clone().project(probe);
  return { x: (v.x * 0.5 + 0.5) * 1920, y: (0.5 - v.y * 0.5) * 1080 };
};
