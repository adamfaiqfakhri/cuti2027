/**
 * Anonymous visit counter (GoatCounter, no cookies). It runs only on the live site, so copies and forks send nothing.
 * Two totals: the page view, and "used" once per visit when someone changes or shares the plan. What they picked is never sent.
 */
const LIVE_HOST = 'adamfaiqfakhri.github.io';

interface Counter {
  count?: (vars: { path: string; title: string; event: true }) => void;
}
const send = () => (window as { goatcounter?: Counter }).goatcounter?.count?.({ path: 'used', title: 'Used the planner', event: true });

let used = false;

export function countVisit() {
  if (location.hostname !== LIVE_HOST) return;
  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://gc.zgo.at/count.v5.js';
  // The browser refuses the file if it is ever changed.
  script.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
  script.crossOrigin = 'anonymous';
  script.dataset.goatcounter = 'https://cuti2027.goatcounter.com/count';
  // Someone may use the planner before this has loaded.
  script.onload = () => used && send();
  document.head.append(script);
}

export function countUse() {
  if (used) return;
  used = true;
  send();
}
