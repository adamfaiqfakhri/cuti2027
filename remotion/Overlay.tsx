import { AbsoluteFill, Img, staticFile } from 'remotion';
import type { CSSProperties, ReactNode } from 'react';
import { Vector3 } from 'three';
import app from './app.json';
import { project } from './camera';
import { BREAKS, MESSAGE, TOTALS, YEAR, fill } from './data';
import { C, FONT } from './theme';
import { BEATS, CAPTIONS, SPOKEN, DROPS, TIMINGS, mix, pop, ramp, smooth, track, useT } from './timing';
import type { Caption } from './timing';
import qr from './qr.svg';
import { at } from './year';

const tabular: CSSProperties = { fontVariantNumeric: 'tabular-nums' };
const shadow = '0 2px 24px rgba(5,7,11,0.85), 0 1px 3px rgba(5,7,11,0.7)';

/** Settles in, then lifts out. */
const Reveal = ({ from, to, children, style }: { from: number; to: number; children: ReactNode; style?: CSSProperties }) => {
  const t = useT();
  if (t < from || t > to) return null;
  const shown = ramp(t, from, from + 0.35);
  const gone = ramp(t, to - 0.25, to);
  return (
    <div style={{ position: 'absolute', opacity: shown * (1 - gone), transform: `translateY(${(1 - shown) * 22 - gone * 12}px)`, ...style }}>
      {children}
    </div>
  );
};

/** Phrase appears dim, words light up in reading order. */
const Words = ({ caption }: { caption: Caption }) => {
  const t = useT();
  const text = fill(caption.text);
  const mark = caption.emphasis ? fill(caption.emphasis) : '';
  const start0 = mark ? text.indexOf(mark) : -1;
  if (mark && start0 < 0) throw new Error(`remotion/timings.json: emphasis "${mark}" is not in "${text}"`);
  const words = text.split(' ');
  const said = SPOKEN[CAPTIONS.indexOf(caption)].words;
  let offset = 0;
  return words.map((word, i) => {
    const start = offset;
    offset += word.length + 1;
    const lit = ramp(t, said[i] - 0.05, said[i] + 0.15, smooth);
    const strong = start0 >= 0 && start >= start0 && start < start0 + mark.length;
    return (
      <span key={i} style={{ display: 'inline-block', whiteSpace: 'pre', opacity: 0.45 + 0.55 * lit, color: strong ? C.amber : C.text }}>
        {word + (i < words.length - 1 ? ' ' : '')}
      </span>
    );
  });
};

const Captions = () => {
  const t = useT();
  const caption = CAPTIONS.find((c) => t >= c.start - 0.1 && t < c.end);
  if (!caption) return null;
  return (
    <Reveal from={caption.start - 0.1} to={caption.end} style={{ left: 140, right: 140, bottom: 84, fontSize: 58, fontWeight: 600, lineHeight: 1.2, letterSpacing: '-0.01em', textAlign: 'center', textShadow: shadow }}>
      <Words caption={caption} />
    </Reveal>
  );
};

/** A name pinned to a day in the 3D calendar. */
const Pin = ({ p, from, to, text, color = C.text, sub }: { p: Vector3; from: number; to: number; text: string; color?: string; sub?: string }) => {
  const t = useT();
  if (t < from || t > to) return null;
  const { x, y } = project(p.clone().setY(1.3), t);
  return (
    <Reveal from={from} to={to} style={{ left: x - 300, bottom: 1080 - y, width: 600, textAlign: 'center' }}>
      <div style={{ display: 'inline-block', padding: '8px 20px 10px', borderRadius: 8, background: C.obsidian }}>
        <div style={{ fontSize: 44, fontWeight: 600, lineHeight: 1.1, color }}>{text}</div>
        {sub ? <div style={{ fontSize: 30, fontWeight: 500, color: C.text }}>{sub}</div> : null}
      </div>
      <div style={{ width: 3, height: 44, margin: '0 auto', background: color }} />
    </Reveal>
  );
};

const NAMES: Record<string, string> = { 'National Day': 'Merdeka', 'Wesak Day': 'Wesak' };
const Pins = () => {
  const between = (a: string, b: string) => at(a).clone().lerp(at(b), 0.5);
  const end = BEATS.year - 0.1;
  return (
    <>
      <Pin p={between('2027-03-10', '2027-03-11')} from={BEATS.march + 1.5} to={end} text="Raya" color={C.emerald} />
      <Pin p={between('2027-03-13', '2027-03-13')} from={BEATS.gap - 1.1} to={end} text="Weekend" />
      {DROPS.slice(1).map((drop, k) => {
        const b = BREAKS[k + 1];
        const name = b.holidays[0].en.replace(/ \(.*\)$/, '');
        const h = b.holidays[0].date;
        return <Pin key={k} p={at(h)} from={drop - 0.35} to={k < 3 ? DROPS[k + 2] - 0.7 : BEATS.gather} text={NAMES[name] ?? name} sub={`${b.totalDays} days off`} color={C.emerald} />;
      })}
    </>
  );
};

/** Counts leave as it is spent. What it buys is kept for the big number. */
const Counter = () => {
  const t = useT();
  const step = DROPS.filter((f) => t >= f).length;
  if (step === 0) return null;
  const { leave } = TOTALS[step];
  const bump = 1 + 0.12 * Math.exp(-(t - DROPS[step - 1]) * 7);
  return (
    <Reveal from={DROPS[0]} to={BEATS.wow - 1.2} style={{ left: 0, right: 0, top: 70, display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 28, fontSize: 84, fontWeight: 700, letterSpacing: '-0.02em', textShadow: shadow, ...tabular }}>
      <span style={{ color: C.amber, transform: `scale(${bump})` }}>
        {leave} {leave === 1 ? 'day' : 'days'} of leave
      </span>
    </Reveal>
  );
};

/** [seconds, zoom, x, y]: which point of the app sits in the middle of the frame. */
const FRAMING: [number, number, number, number][] = [
  [BEATS.app, 1, app.width / 2, app.height / 2],
  [BEATS.app + 1.4, 1, app.width / 2, app.height / 2],
  [BEATS.tap - 0.7, 1.24, 720, 415],
  [BEATS.partner - 1.1, 1.24, 720, 415],
  [BEATS.partner - 0.3, 1.24, 700, 430],
  [BEATS.share - 1, 1.2, 720, 440],
  [BEATS.share, 1.24, 700, 440],
  [BEATS.mark - 0.5, 1.24, 700, 440],
  [BEATS.mark, 1, app.width / 2, app.height / 2],
];
const SCALE = 1920 / app.width;

const Finger = ({ path }: { path: [number, number, number][] }) => {
  const t = useT();
  const [first, last] = [path[0][0], path[path.length - 1][0]];
  if (t < first || t > last) return null;
  const ts = path.map((k) => k[0]);
  const [x, y] = [1, 2].map((c) => track(t, ts, path.map((k) => k[c])));
  const taps = [BEATS.tap, BEATS.partner, BEATS.share];
  const press = Math.max(...taps.map((k) => Math.exp(-(((t - k) / 0.11) ** 2))));
  const near = taps.find((k) => t >= k && t < k + 0.6);
  const wave = near === undefined ? 0 : (t - near) / 0.6;
  const shown = ramp(t, first, first + 0.3) * (1 - ramp(t, last - 0.3, last));
  return (
    <div style={{ position: 'absolute', left: x, top: y, opacity: shown }}>
      {wave > 0 ? (
        <div style={{ position: 'absolute', left: -60, top: -60, width: 120, height: 120, borderRadius: 60, border: `4px solid ${C.text}`, transform: `scale(${0.3 + wave * 0.9})`, opacity: 1 - wave }} />
      ) : null}
      <div style={{ position: 'absolute', left: -17, top: -17, width: 34, height: 34, borderRadius: 17, background: C.text, boxShadow: '0 4px 16px rgba(0,0,0,0.6)', transform: `scale(${1 - 0.35 * press})` }} />
    </div>
  );
};

/** The real app, on the screens taken by capture.mjs. */
const App = () => {
  const t = useT();
  if (t < BEATS.app || t > BEATS.mark + 0.3) return null;
  const ts = FRAMING.map((k) => k[0]);
  const [zoom, cx, cy] = [1, 2, 3].map((c) => track(t, ts, FRAMING.map((k) => k[c])));
  const { taps } = app;
  const screens: [string, number][] = [['start', -1], ['tap', BEATS.tap], ['partner', BEATS.partner + 0.12]];
  const card = pop(t, BEATS.share + 0.12, 15, 130);
  const opacity = ramp(t, BEATS.app, BEATS.app + 0.45) * (1 - ramp(t, BEATS.mark - 0.05, BEATS.mark + 0.3));
  return (
    <AbsoluteFill style={{ opacity, overflow: 'hidden', background: C.obsidian }}>
      <div style={{ position: 'absolute', width: app.width, height: app.height, transformOrigin: '0 0', transform: `translate(960px, 540px) scale(${zoom * SCALE}) translate(${-cx}px, ${-cy}px)` }}>
        {screens.map(([name, from]) =>
          t >= from ? <Img key={name} src={staticFile(`app/${name}.jpg`)} style={{ position: 'absolute', width: app.width, height: app.height, opacity: from < 0 ? 1 : ramp(t, from, from + 0.12) }} /> : null,
        )}
        <Finger
          path={[
            [BEATS.tap - 1.3, 900, 640],
            [BEATS.tap - 0.15, taps.day[0], taps.day[1]],
            [BEATS.tap + 0.7, taps.day[0] + 6, taps.day[1] + 60],
            [BEATS.partner - 1, 700, 480],
            [BEATS.partner - 0.12, taps.partner[0], taps.partner[1]],
            [BEATS.partner + 0.8, taps.partner[0] + 60, taps.partner[1] + 90],
            [BEATS.share - 1, 420, 620],
            [BEATS.share - 0.12, taps.share[0], taps.share[1]],
            [BEATS.share + 1, taps.share[0] + 10, taps.share[1] + 40],
          ]}
        />
      </div>
      {t > BEATS.share ? (
        <div style={{ position: 'absolute', right: 150, top: 70, width: 760, height: 800, overflow: 'hidden', borderRadius: 20, background: '#222938', boxShadow: '0 30px 90px rgba(0,0,0,0.7)', padding: '34px 42px', fontSize: 26, lineHeight: 1.32, whiteSpace: 'pre-wrap', opacity: Math.min(1, card * 1.6), transform: `translate(${mix(-420, 0, card)}px, ${mix(240, 0, card)}px) scale(${mix(0.3, 1, card)})`, ...tabular }}>
          {MESSAGE.split('\n').map((line, i) => (
            <div key={i} style={{ minHeight: 18, fontWeight: line.includes('*') ? 700 : 400 }}>
              {line.replaceAll('*', '')}
            </div>
          ))}
        </div>
      ) : null}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(9,11,16,0) 72%, rgba(9,11,16,0.94) 88%)', opacity: ramp(t, BEATS.app, BEATS.app + 0.5) }} />
    </AbsoluteFill>
  );
};

const Lockup = () => {
  const end = TIMINGS.durationInSeconds + 1;
  const centre: CSSProperties = { left: 0, width: 1152, textAlign: 'center', textShadow: shadow };
  return (
    <>
      <Reveal from={BEATS.lockup} to={end} style={{ ...centre, top: 610, fontSize: 132, fontWeight: 700, letterSpacing: '-0.025em', ...tabular }}>
        Cuti {YEAR}
      </Reveal>
      <Reveal from={BEATS.lockup + 0.6} to={end} style={{ ...centre, top: 776, fontSize: 42, fontWeight: 500, color: C.muted }}>
        adamfaiqfakhri.github.io/cuti2027
      </Reveal>
      <Reveal from={BEATS.lockup + 0.5} to={end} style={{ left: 1160, top: 236 }}>
        <Img src={qr} style={{ display: 'block', width: 518, height: 518, borderRadius: 12 }} />
      </Reveal>
    </>
  );
};

export const Overlay = () => {
  const t = useT();
  const last = TIMINGS.durationInSeconds;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: C.text }}>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(7,9,13,0.55) 0%, rgba(7,9,13,0) 22%, rgba(7,9,13,0) 70%, rgba(7,9,13,0.8) 100%)' }} />
      <Pins />
      <Counter />
      <App />
      <Lockup />
      <Captions />
      <Reveal from={BEATS.march + 1.5} to={BEATS.wow - 1.2} style={{ left: 0, right: 0, bottom: 34, textAlign: 'center', fontSize: 25, fontWeight: 500, color: C.muted }}>
        Selangor, {YEAR}. Raya, Wesak and Deepavali dates may change. Check the official gazette.
      </Reveal>
      <AbsoluteFill style={{ background: C.obsidian, opacity: 1 - ramp(t, 0, 0.4) + ramp(t, last - 0.7, last - 0.05) }} />
    </AbsoluteFill>
  );
};
