# Cuti 2027

[![Cuti 2027 calendar with 5 leave days giving 21 days off](media/screenshot.jpg)](media/launch-video.mp4)

**[Open the live site](https://adamfaiqfakhri.github.io/cuti2027/)** · [Watch the launch video](media/launch-video.mp4) (voice: elevenlabs.io)

Pick your state, set how many days of annual leave you can spend, and see which days to take for the longest breaks in 2027. Covers all 13 Malaysian states and 3 Federal Territories, and can plan for two states at once.

No login, no cookies, no backend. Everything runs in your browser and nothing you enter leaves it unless you share it.

In Selangor, 5 days of leave unlock 21 days off (4.2x):

| Apply for | You are off | Days |
|---|---|---|
| Fri 12 Mar | 10–14 Mar, Hari Raya Aidilfitri | 5 |
| Fri 21 May | 20–23 May, Wesak | 4 |
| Mon 30 Aug | 28–31 Aug, Merdeka | 4 |
| Fri 17 Sep | 16–19 Sep, Malaysia Day | 4 |
| Fri 29 Oct | 28–31 Oct, Deepavali | 4 |

## Setup

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev      # web app
npm test         # engine tests
npm run build    # static site in dist/, works on any host or sub-path
npm run studio   # preview the launch video
```

## Launch video

60 seconds, 1920x1080, 30 fps, composition `Cuti2027`. One 3D object carries the film: the 365 days of 2027, which form the calendar, the total and the logo. The numbers on screen come from the same `src/engine` code as the app.

```bash
npm run render
```

This writes `out/cuti2027.mp4`. `--gl=swangle` needs no graphics card, but allow about 30 minutes. On a computer with one, try `--gl=angle`.

| File | What it does |
|---|---|
| `remotion/timings.json` | Every beat and caption, in seconds. Picture and music both follow it |
| `remotion/music.py` | Writes `public/music.mp3`: the score and sound effects. Run it again if you change a beat |
| `remotion/capture.mjs` | Takes the app screens in `public/app/`. Run it again if the app's look changes |
| `remotion/qr.svg` | QR code on the end card. It opens the website with `?ref=qr`, so scans show separately in the visit counts. Make a new one if the address changes |
| `public/voiceover.mp3` | Narration, 60 seconds, lined up with the captions. Without it the film renders with music only |
| `remotion/voice.json` | When each word is said, so captions light up with the voice. Edit it if you record a new narration |

The music is original, played on the FluidR3 GM soundfont (MIT). The narration is ElevenLabs' "Sarah" voice. On ElevenLabs' free plan it is for non-commercial use, and "elevenlabs.io" must be in the title wherever the video is published.

## How it works

| Path | What it holds |
|---|---|
| `config/malaysia_2027_holidays.json` | Holidays, weekend rules, sources |
| `src/engine/` | Optimizer, `.ics` and WhatsApp output. Pure TypeScript, no UI |
| `src/components/`, `src/App.tsx` | Web app |
| `remotion/` | Launch video |
| `tests/` | Engine tests |

- A recommended break must join two separate runs of days off. Adding a day to the edge of a long weekend is not counted as a bridge.
- Kedah, Kelantan and Terengganu rest on Friday and Saturday. Everyone else, including Johor, rests on Saturday and Sunday.
- With two states, a day counts only when both people are off, and the budget applies to each person.
- A holiday on the weekly rest day (Sunday, or Friday in Friday–Saturday states) moves to the next day that is not already a holiday. A holiday on a Saturday is not replaced.

## Data and disclaimer

Dates follow the Cabinet Division's [2027 holiday schedule](https://www.kabinet.gov.my/storage/2026/08/HKA_2027.pdf), checked on 25 December 2026. Which states observe each holiday was cross-checked against public calendars.

Educational and planning tool. Religious and lunar dates remain subject to official sighting. Replacement days are worked out from the Holidays Act and are not gazetted yet; sources disagree on whether Sarawak replaces Awal Muharram on 8 June, so it is left out there. Private-sector employers may observe fewer holidays. Confirm with your employer before booking.

## Privacy and terms

The app has no accounts, sets no cookies and stores nothing on the device, so it has no consent banner. The live site counts visits and use with [GoatCounter](https://www.goatcounter.com/help/privacy), which keeps totals and no personal data. `src/count.ts` runs only on the live address, so your own copy sends nothing until you put in your own host and GoatCounter code. The privacy notice and terms of use are at the bottom of the page, and their text is in `src/components/i18n.ts`. If you add accounts or any other third-party script, update both first.

## Licence

MIT © 2026 Adam Faiq ([@adamfaiqfakhri](https://github.com/adamfaiqfakhri)), except the narration in `public/voiceover.mp3` and `media/launch-video.mp4`, which follows the ElevenLabs terms above. Remotion has [its own licence](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md): free for individuals and small companies. The bundled font is IBM Plex Sans, under the SIL Open Font License. Notices for everything shipped in the app are in `third-party-licences.txt`.
