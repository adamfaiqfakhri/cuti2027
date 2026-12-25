import { AbsoluteFill, Audio, getStaticFiles, staticFile, useVideoConfig } from 'remotion';
import { Overlay } from './Overlay';
import { World } from './World';
import { C, useFonts } from './theme';
import { CAPTIONS, SPOKEN, TIMINGS, ramp } from './timing';

/** Music sits under the voice while someone is speaking. */
const ducked = (frame: number) => {
  const t = frame / TIMINGS.fps;
  const speaking = Math.max(...CAPTIONS.map((c, i) => ramp(t, c.start - 0.25, c.start) * (1 - ramp(t, SPOKEN[i].end - 0.1, SPOKEN[i].end + 0.5))));
  return 0.8 * (1 - 0.72 * speaking);
};

export const Film = () => {
  const { width, height } = useVideoConfig();
  const ready = useFonts();
  // Either track can be missing: the film still renders.
  const has = (name: string) => getStaticFiles().some((f) => f.name === name);
  const voice = has('voiceover.mp3');
  return (
    <AbsoluteFill style={{ backgroundColor: C.obsidian }}>
      {ready ? (
        <>
          <World width={width} height={height} />
          <Overlay />
        </>
      ) : null}
      {has('music.mp3') ? <Audio src={staticFile('music.mp3')} volume={voice ? ducked : 1} /> : null}
      {voice ? <Audio src={staticFile('voiceover.mp3')} /> : null}
    </AbsoluteFill>
  );
};
