import { Composition } from 'remotion';
import { Film } from './Film';
import { TIMINGS } from './timing';

export const Root = () => (
  <Composition
    id="Cuti2027"
    component={Film}
    width={1920}
    height={1080}
    fps={TIMINGS.fps}
    durationInFrames={Math.round(TIMINGS.durationInSeconds * TIMINGS.fps)}
  />
);
