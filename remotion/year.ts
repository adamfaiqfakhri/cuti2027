/** The one object in the film: 365 day tiles that are a calendar, then a number, then the logo. */
import { random } from 'remotion';
import { Color, Quaternion, Vector3 } from 'three';
import app from './app.json';
import { BREAKS, DAYS, LEAVE, SUMMARY, dayIndex } from './data';
import { FONT } from './theme';
import { BEATS, DROPS, mix, pop, ramp, smooth } from './timing';

/** One world unit is this many pixels of the app, so the flat calendar lines up with the real screen. */
export const PX = 30;
export const toWorld = (x: number, y: number) => new Vector3((x - app.width / 2) / PX, 0, (y - app.height / 2) / PX);
export const FIELD = app.cells.map(([x, y]) => toWorld(x, y));
export const TILE = { w: 28.86 / PX, h: 28 / PX, d: 0.36 };
export const at = (date: string) => FIELD[dayIndex(date)];
/** Middle of the calendar, which sits right of centre because the app has its controls on the left. */
export const CENTRE = new Vector3((Math.min(...FIELD.map((p) => p.x)) + Math.max(...FIELD.map((p) => p.x))) / 2, 0, 3.2);
if (FIELD.length !== DAYS.length) throw new Error('remotion/app.json is out of date: run remotion/capture.mjs');

/** A working week spent on one trip, for the opening line. */
const SPENT = ['2027-07-12', '2027-07-13', '2027-07-14', '2027-07-15', '2027-07-16'].map(dayIndex);
const SPENT_AT = FIELD[SPENT[2]];

const N = DAYS.length;
const rnd = (i: number, k: string) => random(`${k}${i}`);

/** Cells covered by the total, drawn as large as N tiles allow. */
const glyph = () => {
  const text = String(SUMMARY.totalDaysOff);
  const [w, h, z] = [64, 44, 6];
  const canvas = document.createElement('canvas');
  canvas.width = w * z;
  canvas.height = h * z;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  let best: [number, number][] = [];
  for (let size = 20; size < 60; size += 0.5) {
    g.clearRect(0, 0, w * z, h * z);
    g.font = `700 ${size * z}px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, (w * z) / 2, (h * z) / 2);
    const { data } = g.getImageData(0, 0, w * z, h * z);
    const cells: [number, number][] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        let sum = 0;
        for (let v = 0; v < z; v++) for (let u = 0; u < z; u++) sum += data[((y * z + v) * w * z + x * z + u) * 4 + 3];
        if (sum / (z * z * 255) > 0.5) cells.push([x, -y]);
      }
    if (cells.length > N) break;
    best = cells;
  }
  return best;
};

/** The logo: three slabs of 9 by 13 tiles with the corners off, the middle one raised. */
const mark = () =>
  [-10.8, 0, 10.8].flatMap((cx, slab) =>
    Array.from({ length: 9 * 13 }, (_, k) => [k % 9, Math.floor(k / 9)])
      .filter(([x, y]) => !((x === 0 || x === 8) && (y === 0 || y === 12)))
      .map(([x, y]): [number, number, number] => [cx + x - 4, y - 6 + (slab === 1 ? 2.8 : 0), slab]),
  );

interface Goal {
  p: Vector3;
  slab?: number;
}
/** Gives each tile a place, matching left to right so paths do not tangle. Spare tiles get none. */
const assign = (cells: number[][], centre: Vector3): (Goal | undefined)[] => {
  const xs = cells.map((c) => c[0]);
  const ys = cells.map((c) => c[1]);
  const mid = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const goals = [...cells].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const order = FIELD.map((p, i) => ({ i, k: p.x + p.z * 0.01 })).sort((a, b) => a.k - b.k);
  const out: (Goal | undefined)[] = Array(N).fill(undefined);
  goals.forEach((c, k) => {
    const { i } = order[Math.floor((k * N) / goals.length)];
    out[i] = { p: new Vector3(c[0] - mid[0], c[1] - mid[1], 0).add(centre), slab: c[2] };
  });
  return out;
};

const build = () => ({
  total: assign(glyph(), new Vector3(CENTRE.x, 17, 0)),
  mark: assign(mark(), new Vector3(0, 12, 0)),
});
let built: ReturnType<typeof build> | undefined;
/** Needs the font, so it runs on first use. */
const goals = () => (built ??= build());

const c = (hex: string) => new Color(hex);
const COLOR = {
  day: c('#465064'), weekend: c('#262c38'), flat: c('#0d1016'), holiday: c('#10B981'), leave: c('#F59E0B'), total: c('#ffffff'),
};
const INK = { day: c('#f6f7f9'), weekend: c('#8d96a5'), dark: c('#090b10') };

const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const UP = new Quaternion();

const waves = DROPS.map((t0, b) => ({ t0, p: FIELD[LEAVE[b]], power: 0.75 }));
const breakOf = DAYS.map((d) => BREAKS.findIndex((b) => d.date >= b.start && d.date <= b.end));

export interface Tile {
  p: Vector3;
  q: Quaternion;
  s: Vector3;
  color: Color;
  ink: Color;
  /** 1 is the size of the app's digits. */
  text: number;
}

const spin = new Quaternion();
const axis = new Vector3();
/** Moves between two poses on an arc, with one full tumble on the way. */
const fly = (i: number, k: number, from: Vector3, to: Vector3, qa: Quaternion, qb: Quaternion, centre: Vector3, turn: number) => {
  const bulge = Math.sin(Math.PI * k);
  const p = from.clone().lerp(to, k);
  // The swarm turns around the middle while it travels.
  const a = bulge * turn;
  const [dx, dz] = [p.x - centre.x, p.z - centre.z];
  p.x = centre.x + dx * Math.cos(a) - dz * Math.sin(a) + (rnd(i, 'x') - 0.5) * 9 * bulge;
  p.z = centre.z + dx * Math.sin(a) + dz * Math.cos(a) + (rnd(i, 'z') - 0.5) * 14 * bulge;
  p.y += (3 + rnd(i, 'y') * 9) * bulge;
  axis.set(rnd(i, 'a') - 0.5, rnd(i, 'b') - 0.5, rnd(i, 'c') - 0.5).normalize();
  const q = qa.clone().slerp(qb, k).premultiply(spin.setFromAxisAngle(axis, 2 * Math.PI * k));
  return { p, q };
};

export const tileAt = (i: number, t: number): Tile => {
  const d = DAYS[i];
  const home = FIELD[i];
  const holiday = d.holidays.length > 0;
  const order = (home.x - FIELD[0].x + 6) / 42;
  const leave = LEAVE.indexOf(i);
  const inBreak = breakOf[i];
  const p = home.clone();
  let q = FLAT.clone();
  const s = new Vector3(1, 1, 1);
  const color = (d.weekend ? COLOR.weekend : COLOR.day).clone();
  const ink = (d.weekend ? INK.weekend : INK.day).clone();
  let text = 1.15;

  // Holidays light up outwards from where the camera starts.
  if (holiday) {
    const on = BEATS.green + (home.distanceTo(SPENT_AT) / 30) * 1.1;
    const k = ramp(t, on, on + 0.35);
    color.lerp(COLOR.holiday, k);
    ink.lerp(INK.dark, k);
    p.y += 0.3 * pop(t, on, 9, 160);
  }

  // The opening week: spent, one day after another.
  const spent = SPENT.indexOf(i);
  if (spent >= 0) {
    const from = BEATS.burn + spent * 0.26;
    const k = ramp(t, from, from + 0.7);
    color.lerp(COLOR.leave, 1 - k);
    ink.lerp(INK.dark, 1 - k);
    p.y += 0.35 * (1 - k) + 2.4 * Math.sin(Math.PI * k);
    q = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -2 * Math.PI * k).multiply(q);
  }

  // A recommended day drops out, then the leave tile falls into the gap.
  if (leave >= 0) {
    const drop = DROPS[leave];
    const out = leave === 0 ? BEATS.gap : drop - 1.05;
    if (t >= drop - 0.5) {
      const u = Math.min(1, (t - drop + 0.5) / 0.5);
      p.y += 17 * (1 - u * u);
      color.copy(COLOR.leave);
      ink.copy(INK.dark);
      if (t > drop) {
        const hit = Math.exp(-(t - drop) * 11) * Math.cos((t - drop) * 26);
        s.set(1 + 0.16 * hit, 1 + 0.16 * hit, 1 - 0.55 * hit);
      }
    } else {
      const k = ramp(t, out, out + 0.35);
      p.y -= 0.9 * k;
      s.multiplyScalar(Math.max(0.001, 1 - k));
    }
  }
  if (inBreak >= 0) p.y += 0.55 * pop(t, DROPS[inBreak] + 0.06, 11, 170);

  // Every landing sends one ripple through the whole year.
  for (const w of waves) {
    const age = t - w.t0;
    if (age <= 0 || age > 2.6) continue;
    const r = home.distanceTo(w.p);
    p.y += w.power * Math.exp(-(((r - age * 17) / 1.7) ** 2)) * Math.exp(-r / 17) * 1.6;
  }
  p.y += Math.sin(home.x * 0.3 + home.z * 0.22 + t * 1.6) * 0.05;

  const { total, mark: logo } = goals();
  const goal = total[i];
  const up = ramp(t, BEATS.wow - 2.1 + order * 0.75 + rnd(i, 'd') * 0.2, BEATS.wow - 0.5 + order * 0.42 + rnd(i, 'e') * 0.08, smooth);
  const down = ramp(t, BEATS.flatten + order * 0.5, BEATS.app - 0.5 + order * 0.4, smooth);
  if (up > 0 && down < 1) {
    // Anticipation: the field sinks a little before it lifts.
    const to = goal?.p ?? new Vector3(CENTRE.x + (rnd(i, 'g') - 0.5) * 60, 20 + rnd(i, 'h') * 20, -14);
    const out = fly(i, up, p, to, q, UP, CENTRE, 1.5);
    p.copy(out.p);
    q = out.q;
    if (leave < 0 && !holiday) {
      color.lerp(COLOR.total, up);
      ink.lerp(INK.dark, up);
    }
    if (!goal) s.multiplyScalar(Math.max(0.001, 1 - ramp(up, 0.6, 1)));
    // The number lands as one: it kicks forward on the beat.
    const beat = t - BEATS.wow;
    if (beat > 0) {
      p.z += 3.2 * Math.exp(-beat * 5) * Math.sin(beat * 13) * (0.6 + rnd(i, 'k') * 0.8);
      p.z += Math.sin(beat * 2.4 - home.x * 0.18) * 0.5 * ramp(beat, 0.4, 1.4);
    }
  } else if (t > BEATS.wow - 2.6 && up === 0) {
    p.y -= 0.25 * ramp(t, BEATS.wow - 2.6, BEATS.wow - 2.1);
  }
  if (down > 0) {
    const base = (holiday ? COLOR.holiday : leave >= 0 ? COLOR.leave : COLOR.flat).clone();
    const out = fly(i, down, goal?.p ?? p, home, UP, FLAT, CENTRE, -1.1);
    p.copy(out.p);
    q = out.q;
    color.lerp(base, down);
    ink.lerp(holiday || leave >= 0 ? INK.dark : d.weekend ? INK.weekend : INK.day, down);
    s.setScalar(goal ? 1 : Math.max(0.001, ramp(down, 0.3, 1)));
    text = mix(1.15, 1, down);
  }

  const end = ramp(t, BEATS.mark + order * 0.45, BEATS.lockup - 0.35 + order * 0.35, smooth);
  if (end > 0) {
    const slot = logo[i];
    const out = fly(i, end, home, slot?.p ?? new Vector3((rnd(i, 'm') - 0.5) * 60, 30, -10), FLAT, UP, new Vector3(), 1.3);
    p.copy(out.p);
    q = out.q;
    color.lerp(slot?.slab === 1 ? COLOR.leave : COLOR.holiday, ramp(end, 0.2, 0.9));
    text = Math.max(0.001, 1 - ramp(end, 0.4, 0.95));
    s.setScalar(slot ? mix(1, 1.075, ramp(end, 0.7, 1)) : Math.max(0.001, 1 - ramp(end, 0.3, 0.8)));
    if (slot) {
      s.z = mix(1, 5, ramp(end, 0.7, 1));
      if (slot.slab === 1) p.y += 1.5 * (1 - pop(t, BEATS.lockup, 8, 150)) * ramp(end, 0.9, 1);
    }
  }
  return { p, q, s, color, ink, text };
};
