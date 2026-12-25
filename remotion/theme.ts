import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans/latin-700.css';
import { cancelRender, continueRender, delayRender } from 'remotion';
import { useEffect, useState } from 'react';

export const C = {
  obsidian: '#090B10',
  slate: '#15181e',
  tile: '#2a2f39',
  text: '#F6F7F9',
  muted: '#C0C7D3',
  amber: '#F59E0B',
  emerald: '#10B981',
  sky: '#38BDF8',
};
export const FONT = '"IBM Plex Sans", sans-serif';

/** Canvas textures bake the glyphs, so nothing 3D may mount before this is true. */
export const useFonts = () => {
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Loading IBM Plex Sans'));
  useEffect(() => {
    Promise.all([400, 500, 600, 700].map((w) => document.fonts.load(`${w} 40px "IBM Plex Sans"`)))
      .then((loaded) => {
        if (loaded.some((f) => f.length === 0)) throw new Error('IBM Plex Sans did not load');
        setReady(true);
        continueRender(handle);
      })
      .catch(cancelRender);
  }, [handle]);
  return ready;
};
