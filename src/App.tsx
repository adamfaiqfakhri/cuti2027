import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Breaks } from './components/Breaks';
import { Calendar } from './components/Calendar';
import { dict } from './components/i18n';
import { countUse } from './count';
import notices from '../third-party-licences.txt?raw';
import { buildIcs, buildWhatsApp, optimize, STATES, type DayStatus, type ISODate, type Lang, type StateCode } from './engine';

const REPO = 'https://github.com/adamfaiqfakhri/cuti2027';
const MAX_BUDGET = 15;
const stateOf = (code: StateCode) => STATES.find((s) => s.code === code)!;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Non-secure context or permission refused.
    const back = document.activeElement as HTMLElement | null;
    const area = document.createElement('textarea');
    area.value = text;
    area.readOnly = true;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    back?.focus();
    return ok;
  }
}

function Notice({ title, lines = [], children }: { title: string; lines?: string[]; children?: ReactNode }) {
  return (
    <details className="border-t border-line">
      <summary className="cursor-pointer py-3 text-base font-medium text-ink hover:underline">{title}</summary>
      <div className="max-w-3xl space-y-3 pb-6 text-base text-pretty">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        {children}
      </div>
    </details>
  );
}

/** Two days off with the leave day dropped between them. */
const Mark = () => (
  <svg viewBox="0 0 34 16" className="h-5 w-auto" aria-hidden>
    <rect y="3" width="10" height="13" rx="2" fill="var(--color-holiday)" />
    <rect x="12" width="10" height="13" rx="2" fill="var(--color-leave)" />
    <rect x="24" y="3" width="10" height="13" rx="2" fill="var(--color-holiday)" />
  </svg>
);

export default function App() {
  const [lang, setLang] = useState<Lang>('en');
  const [primaryCode, setPrimary] = useState<StateCode>('SGR');
  const [partnerCode, setPartner] = useState<StateCode>();
  const [budget, setBudget] = useState(5);
  const [includeTentative, setTentative] = useState(true);
  // Set once someone taps a day: these days are theirs, not ours to move.
  const [picked, setPicked] = useState<ISODate[]>();
  const [toast, setToast] = useState('');
  const toastTimer = useRef(0);
  const t = dict[lang];

  useEffect(() => {
    document.documentElement.lang = lang === 'bm' ? 'ms' : 'en';
  }, [lang]);

  const plan = useMemo(
    () =>
      optimize({
        primaryState: primaryCode,
        partnerState: partnerCode,
        leaveBudget: picked && budget <= picked.length ? 0 : budget,
        includeTentative,
        pinned: picked,
      }),
    [primaryCode, partnerCode, budget, includeTentative, picked],
  );
  const { summary } = plan;
  const primary = stateOf(primaryCode);
  const partner = partnerCode && stateOf(partnerCode);
  const hasLeave = summary.leaveUsed + summary.partnerLeaveUsed > 0;

  function choose(state: StateCode, other?: StateCode) {
    countUse();
    setPrimary(state);
    setPartner(other === state ? undefined : other);
    setPicked(undefined);
  }

  /** A tap edits exactly one day: everything else in the plan is kept as it is. */
  const toggleDay = useCallback(
    ({ date }: DayStatus) => {
      countUse();
      const current = plan.days.filter((d) => d.leave || d.partnerLeave).map((d) => d.date);
      const next = current.includes(date) ? current.filter((d) => d !== date) : [...current, date];
      setPicked(next);
      setBudget(Math.min(MAX_BUDGET, next.length));
    },
    [plan],
  );

  /** More leave adds the best days on top of the picks; less than was picked starts a fresh plan. */
  function changeBudget(days: number) {
    countUse();
    setBudget(days);
    if (picked && days < picked.length) setPicked(undefined);
  }

  function notify(message: string) {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(''), 3500);
  }

  function download() {
    const url = URL.createObjectURL(new Blob([buildIcs(plan)], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    const slug = [primary, partner].map((s) => s && s.en.toLowerCase().replace(/[^a-z]+/g, '-')).filter(Boolean).join('-');
    link.download = `cuti-2027-${slug}.ics`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(t.downloaded);
  }

  const options = (skip?: StateCode) =>
    STATES.filter((s) => s.code !== skip).map((s) => (
      <option key={s.code} value={s.code}>
        {s[lang]}
      </option>
    ));

  const headline = !hasLeave
    ? t.headlineNone
    : !partner
      ? t.headline(summary.leaveUsed, summary.totalDaysOff)
      : t.headlineDual(summary.leaveUsed, summary.partnerLeaveUsed, summary.totalDaysOff);

  const share = (className: string) =>
    hasLeave && (
      <div className={`flex gap-2 ${className}`} onClick={countUse}>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(buildWhatsApp(plan, lang))}`}
          target="_blank"
          rel="noreferrer"
          aria-label={t.shareLabel}
          className="control flex items-center justify-center bg-ink text-bg hover:outline-2 hover:-outline-offset-2 hover:outline-leave active:scale-[0.97] grow"
        >
          WhatsApp
        </a>
        <button
          type="button"
          aria-label={t.copyLabel}
          onClick={async () => notify((await copyText(buildWhatsApp(plan, lang))) ? t.copied : t.copyFail)}
          className="control grow"
        >
          {t.copy}
        </button>
        <button type="button" aria-label={t.downloadLabel} onClick={download} className="control grow">
          {t.download}
        </button>
      </div>
    );

  return (
    <div className="mx-auto max-w-[1400px] px-4 md:px-8">
      <header className="flex items-center gap-3 py-4">
        <Mark />
        <span className="text-lg font-bold tabular-nums">Cuti 2027</span>
        <div role="group" aria-label={t.language} className="ml-auto flex gap-1">
          {(['bm', 'en'] as const).map((l) => (
            <button
              key={l}
              type="button"
              lang={l === 'bm' ? 'ms' : 'en'}
              aria-label={l === 'bm' ? 'Bahasa Melayu' : 'English'}
              aria-pressed={lang === l}
              onClick={() => setLang(l)}
              className="size-12 rounded-md font-medium text-mute hover:underline aria-pressed:bg-raised aria-pressed:text-ink"
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      <main className="space-y-12 pt-2 pb-16 lg:pt-6">
        <div className="grid gap-x-14 gap-y-3 lg:grid-cols-[22rem_1fr]">
          <div className="space-y-6 self-start lg:sticky lg:top-6 lg:space-y-8">
            <div>
              <h1 className="text-5xl leading-[1.05] font-bold tracking-[-0.025em] text-balance tabular-nums">
                <span className="block text-leave">{headline[0]}</span>
                {/* A new key replays the pop when the result changes. */}
                <span key={headline[1]} className="block origin-left animate-pop">
                  {headline[1]}
                </span>
              </h1>
              {hasLeave && <p className="mt-3 text-mute tabular-nums">{t.multiplier(summary.multiplier.toFixed(1))}</p>}
            </div>

            <section aria-label={t.controls} className="grid grid-cols-2 gap-3">
              <div role="group" aria-label={t.budget} className="col-span-2 flex items-center gap-3">
                <button type="button" aria-label={t.less} disabled={budget <= 1} onClick={() => changeBudget(budget - 1)} className="control w-12 shrink-0 px-0 text-xl">
                  −
                </button>
                <input
                  type="range"
                  aria-label={t.budget}
                  min={1}
                  max={MAX_BUDGET}
                  value={budget}
                  aria-valuetext={t.days(budget)}
                  onChange={(e) => changeBudget(+e.target.value)}
                  className="slider block w-full min-w-0"
                  style={{ '--fill': `${(Math.max(0, budget - 1) / (MAX_BUDGET - 1)) * 100}%` } as CSSProperties}
                />
                <button type="button" aria-label={t.more} disabled={budget === MAX_BUDGET} onClick={() => changeBudget(budget + 1)} className="control w-12 shrink-0 px-0 text-xl">
                  +
                </button>
              </div>
              <select
                aria-label={t.primary}
                className={`control select w-full ${partner ? 'max-sm:col-span-2 lg:col-span-2' : ''}`}
                value={primaryCode}
                onChange={(e) => choose(e.target.value as StateCode, partnerCode)}
              >
                {options()}
              </select>
              {partner ? (
                <div className="flex gap-1 max-sm:col-span-2 lg:col-span-2">
                  <select
                    aria-label={t.partner}
                    className="control select w-full"
                    value={partnerCode}
                    onChange={(e) => choose(primaryCode, e.target.value as StateCode)}
                  >
                    {options(primaryCode)}
                  </select>
                  <button type="button" aria-label={t.remove} className="control w-12 shrink-0 px-0 text-xl" onClick={() => choose(primaryCode)}>
                    ×
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="control w-full text-left"
                  onClick={() => choose(primaryCode, primaryCode === 'JHR' ? 'KUL' : 'JHR')}
                >
                  {t.compare}
                </button>
              )}
            </section>
            {share('max-lg:hidden')}
          </div>

        <Calendar
          plan={plan}
          primary={primary}
          partner={partner}
          changed={!!picked}
          onToggle={toggleDay}
          onReset={() => setPicked(undefined)}
          lang={lang}
          t={t}
        />
        </div>

        <Breaks plan={plan} primary={primary} partner={partner} lang={lang} t={t}>
          {share('max-sm:w-full lg:hidden')}
        </Breaks>

        <label className="flex min-h-12 w-fit cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            role="switch"
            checked={includeTentative}
            onChange={(e) => setTentative(e.target.checked)}
            className="relative h-7 w-12 shrink-0 appearance-none rounded-full bg-raised ring-2 ring-dim ring-inset before:absolute before:top-1.5 before:left-1.5 before:size-4 before:rounded-full before:bg-ink before:transition-transform before:duration-150 checked:bg-ink checked:ring-ink checked:before:translate-x-5 checked:before:bg-bg"
          />
          {t.tentativeSwitch}
        </label>
      </main>

      <footer className="border-t border-line py-6 text-sm leading-6 text-mute">
        <p className="max-w-3xl text-pretty">{t.caveat}</p>
        <p className="mt-2">{t.tagline}</p>
        <div className="mt-4 border-b border-line">
          <Notice title={t.privacy} lines={[...t.privacyText, t.contact, `${t.updated}.`]} />
          <Notice title={t.terms} lines={[...t.termsText, t.contact, `${t.updated}.`]} />
          <Notice title={t.licences}>
            <pre tabIndex={0} aria-label={t.licences} className="max-h-80 overflow-auto font-sans whitespace-pre-wrap">
              {notices}
            </pre>
          </Notice>
        </div>
        <p className="mt-6">
          © 2026 Adam Faiq. {t.licence}.{' '}
          <a href={REPO} className="inline-block py-1 text-ink underline underline-offset-2">
            {t.source}
          </a>
        </p>
      </footer>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-6 z-30 flex justify-center">
        {toast && <p className="animate-pop rounded-md bg-ink px-5 py-3 font-semibold text-bg">{toast}</p>}
      </div>
    </div>
  );
}
