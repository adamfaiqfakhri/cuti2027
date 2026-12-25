import { Easing, interpolate, spring, useCurrentFrame } from 'remotion';
import raw from './timings.json';
import spoken from './voice.json';

/** `start`/`end` in seconds. `{tokens}` in the text are filled from the engine (see data.ts). */
export interface Caption {
  start: number;
  end: number;
  text: string;
  /** Substring to colour. */
  emphasis?: string;
}

export const TIMINGS = raw;
export const BEATS = raw.beats;
export const CAPTIONS: Caption[] = raw.captions;
/** Per caption: when each word is said, and when the line ends (seconds, measured from voiceover.mp3). */
export const SPOKEN: { words: number[]; end: number }[] = spoken;
/** When each recommended leave day lands, in calendar order. */
export const DROPS = [BEATS.drop0, BEATS.drop1, BEATS.drop2, BEATS.drop3, BEATS.drop4];

const fail = (why: string): never => {
  throw new Error(`remotion/timings.json: ${why}`);
};
Object.entries(BEATS).reduce((prev, [name, at]) => {
  if (typeof at !== 'number' || at <= prev || at >= raw.durationInSeconds) fail(`beat "${name}" (${at}) is out of order`);
  return at;
}, 0);
if (SPOKEN.length !== CAPTIONS.length) fail('voice.json does not match the captions');
CAPTIONS.forEach((c, i) => {
  if (SPOKEN[i].words.length !== c.text.replace(/\{rayaDays\}/, 'x and y').split(' ').length) fail(`voice.json has the wrong number of words for caption ${i}`);
  if (c.end <= c.start || c.end > raw.durationInSeconds) fail(`caption ${i} has a bad range`);
  if (i && c.start < CAPTIONS[i - 1].end) fail(`caption ${i} overlaps the previous one`);
});

/** Current time in seconds. */
export const useT = () => useCurrentFrame() / raw.fps;

export const smooth = Easing.bezier(0.6, 0, 0.2, 1);
/** Eased 0 → 1 between two moments. */
export const ramp = (t: number, from: number, to: number, easing: (n: number) => number = smooth) =>
  interpolate(t, [from, to], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing });
/** Spring 0 → 1 starting at a moment. */
export const pop = (t: number, at: number, damping = 14, stiffness = 120) =>
  spring({ frame: (t - at) * raw.fps, fps: raw.fps, config: { damping, stiffness, mass: 0.9 } });
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Monotone cubic through keyframes: continuous velocity, no overshoot. */
export const track = (t: number, ts: number[], vs: number[]) => {
  const n = ts.length;
  if (t <= ts[0]) return vs[0];
  if (t >= ts[n - 1]) return vs[n - 1];
  const i = ts.findIndex((x) => x > t) - 1;
  const slope = (k: number) => (vs[k + 1] - vs[k]) / (ts[k + 1] - ts[k]);
  const tangent = (k: number) => {
    if (k === 0 || k === n - 1) return 0;
    const [a, b] = [slope(k - 1), slope(k)];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const h = ts[i + 1] - ts[i];
  const u = (t - ts[i]) / h;
  return (
    vs[i] * (1 + 2 * u) * (1 - u) ** 2 +
    h * tangent(i) * u * (1 - u) ** 2 +
    vs[i + 1] * u * u * (3 - 2 * u) +
    h * tangent(i + 1) * u * u * (u - 1)
  );
};
