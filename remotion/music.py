"""Writes public/music.mp3: an original score and sound effects, cut to remotion/timings.json.

Needs fluidsynth, the FluidR3 GM soundfont (MIT licence), ffmpeg, and `pip install numpy scipy mido`.
Run from the repo root: python3 remotion/music.py
"""
import json
import subprocess
import tempfile
from pathlib import Path

import mido
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parent.parent
FONT = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
SR = 48000
data = json.loads((ROOT / 'remotion/timings.json').read_text())
B = data['beats']
END = data['durationInSeconds']
DROPS = [B[f'drop{i}'] for i in range(5)]
BEAT = 0.6  # 100 bpm, with the big number landing on a downbeat
WOW = B['wow']
rng = np.random.default_rng(2027)

# ---------------------------------------------------------------- score
events = {}  # program -> [(start, length, note, velocity)]


def play(program, start, length, notes, vel):
    for n in [notes] if isinstance(notes, int) else notes:
        if 0 <= start < END:
            events.setdefault(program, []).append((start + rng.uniform(0, 0.006), length, n, int(np.clip(vel + rng.integers(-4, 5), 1, 127))))


PIANO, GLOCK, VIBES, MARIMBA, BASS, TREMOLO, PIZZ, TIMPANI, STRINGS, CHOIR, HORN, BRASS, TAIKO, DRUMS = 0, 9, 11, 12, 33, 44, 45, 47, 48, 52, 60, 61, 116, 'drums'
# D, A, B minor, G: root, then the upper chord
CHORDS = [(38, [62, 66, 69]), (33, [61, 64, 69]), (35, [62, 66, 71]), (31, [62, 67, 71])]
bar0 = WOW - 12 * 4 * BEAT  # bar 12 is the big moment


def bars(a, b):
    for k in range(-1, 26):
        t = bar0 + k * 4 * BEAT
        if a - 0.01 <= t < b - 0.01:
            yield t, *CHORDS[k % 4]


def arp(program, t, chord, vel, shape=(0, 1, 2, 1, 3, 1, 2, 1)):
    notes = [*chord, chord[0] + 12]
    for i, s in enumerate(shape):
        play(program, t + i * BEAT / 2, 0.5, notes[s] + (12 if program in (MARIMBA, GLOCK) else 0), vel + (8 if i % 4 == 0 else 0))


def groove(t, vel=80, clap=True):
    for i in range(8):
        play(DRUMS, t + i * BEAT / 2, 0.1, 70, vel - (12 if i % 2 == 0 else 26))
    for beat in (0, 1.5, 2):
        play(DRUMS, t + beat * BEAT, 0.1, 36, vel + 8)
    if clap:
        for beat in (1, 3):
            play(DRUMS, t + beat * BEAT, 0.1, 39, vel - 16)


def walk(t, root, vel):
    for beat, step in ((0, 0), (1.5, 0), (2, 0), (3, 7), (3.5, 12)):
        play(BASS, t + beat * BEAT, 0.42, root + step, vel)


# Opening: a clock, a piano, five days gone.
for i in range(6):
    play(DRUMS, i * BEAT, 0.1, 76 if i % 2 == 0 else 77, 46)
play(PIANO, 0.0, 3.5, [50, 57, 62], 50)
play(STRINGS, 0.0, 3.8, [50, 57], 38)
for i, n in enumerate([81, 78, 76, 74, 69]):
    play(MARIMBA, B['burn'] + i * 0.26 + 0.12, 0.4, n, 74)

# The year opens up.
for t, root, chord in bars(3.6, B['gap']):
    play(STRINGS, t, 2.5, chord, 46)
    play(PIANO, t, 2.3, [root + 12, *chord], 52)
    arp(MARIMBA, t, chord, 54)
    if t > 7.5:
        play(BASS, t, 2.2, root, 62)
        for i in range(8):
            play(DRUMS, t + i * BEAT / 2, 0.1, 70, 48 - 12 * (i % 2))
for i, n in enumerate([74, 78, 81, 86, 90]):
    play(GLOCK, B['green'] + i * 0.14, 0.6, n, 54)

# One gap: everything stops and waits.
play(TREMOLO, B['gap'], DROPS[0] - B['gap'], [57, 64, 69], 58)
play(VIBES, B['gap'], 1.8, 81, 60)
play(VIBES, B['gap'] + BEAT * 2, 1.0, 76, 56)

# It closes, and the groove starts.
for t, root, chord in bars(DROPS[0], WOW - 3.1):
    groove(t, 82)
    walk(t, root, 84)
    arp(MARIMBA, t, chord, 64)
    arp(PIZZ, t, chord, 50, (0, 2, 1, 2, 3, 2, 1, 2))
    play(STRINGS, t, 2.5, [chord[0], chord[1], chord[2], chord[0] + 12], 58)
for i, d in enumerate(DROPS):
    play(TAIKO, d, 0.8, [45, 52], 104)
    play(GLOCK, d + 0.03, 0.8, [86, 90, 93, 98, 102][i], 78)
    play(VIBES, d, 1.2, [74, 78, 81, 86, 90][i], 84)

# Held breath before the number.
lift = WOW - 4 * BEAT
play(TREMOLO, lift, 4 * BEAT - 0.18, [57, 61, 64, 69], 78)
play(STRINGS, lift, 4 * BEAT - 0.18, [45, 57, 69], 66)
n = 26
for i in range(n):
    play(TIMPANI, lift + (4 * BEAT - 0.2) * (i / n), 0.1, 45, 34 + int(66 * i / n))
for i in range(8):
    play(VIBES, lift + BEAT * i / 2, 0.4, [69, 73, 76, 81, 85, 88, 93, 97][i], 56 + 4 * i)

# The number.
for t, root, chord in bars(WOW, WOW + 4.7):
    play(BRASS, t, 2.3, [chord[0] - 12, *chord], 88)
    play(HORN, t, 2.4, [chord[0] - 12, chord[2] - 12], 92)
    play(STRINGS, t, 2.5, [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12], 88)
    play(CHOIR, t, 2.5, chord, 78)
    play(BASS, t, 2.3, root, 104)
    groove(t, 96)
    walk(t, root, 96)
    arp(MARIMBA, t, chord, 76)
    play(TAIKO, t, 1, [40, 47], 118)
    play(TAIKO, t + 2.5 * BEAT, 0.6, 52, 92)
play(DRUMS, WOW, 2, [49, 57], 112)
for at, note, beats in ((0, 78, 1.5), (1.5, 81, 0.5), (2, 86, 2), (4, 85, 1.5), (5.5, 81, 0.5), (6, 76, 2)):
    play(GLOCK, WOW + at * BEAT, beats * BEAT, note + 12, 74)
    play(STRINGS, WOW + at * BEAT, beats * BEAT, note, 86)

# The app: lighter, with room for the voice.
for t, root, chord in bars(WOW + 4.8, B['mark'] - 1):
    groove(t, 66, clap=t > B['tap'] - 2)
    walk(t, root, 72)
    arp(MARIMBA, t, chord, 54)
    play(PIANO, t, 2.3, chord, 48)
    play(STRINGS, t, 2.5, chord, 46)

# Home.
end = B['lockup']
play(TREMOLO, B['mark'] - 0.8, end - B['mark'] + 0.7, [57, 64, 69], 62)
play(DRUMS, end, 2, 49, 92)
play(TAIKO, end, 1, [40, 47], 108)
for k, (root, chord) in enumerate([CHORDS[0], CHORDS[3], CHORDS[0]]):
    t = end + k * 4 * BEAT
    length = 2.5 if k < 2 else 3.4
    play(STRINGS, t, length, [chord[0] - 12, *chord, chord[0] + 12], 70 if k < 2 else 62)
    play(HORN, t, length, [chord[0] - 12, chord[2] - 12], 62)
    play(PIANO, t, length, [root, root + 12, *chord], 70)
    play(BASS, t, length, root, 78)
    if k < 2:
        arp(MARIMBA, t, chord, 58)
        groove(t, 62, clap=False)
for i, note in enumerate([74, 78, 81, 86]):
    play(GLOCK, end + 8 * BEAT + i * 0.15, 1.5, note + 12, 62)

LEVEL = {PIANO: 0.9, GLOCK: 0.5, VIBES: 0.7, MARIMBA: 1.0, BASS: 0.95, TREMOLO: 0.75, PIZZ: 0.7, TIMPANI: 0.9, STRINGS: 0.75, CHOIR: 0.7, HORN: 0.8, BRASS: 0.7, TAIKO: 1.0, DRUMS: 0.8}
PAN = {PIANO: 56, GLOCK: 84, VIBES: 78, MARIMBA: 46, PIZZ: 86, HORN: 48, BRASS: 78}

mid = mido.MidiFile(ticks_per_beat=960)
for ch, (program, notes) in enumerate(events.items()):
    channel = 9 if program == DRUMS else ch + (ch >= 9)
    track = mido.MidiTrack()
    mid.tracks.append(track)
    if program == DRUMS:
        track.append(mido.MetaMessage('set_tempo', tempo=500000))
    else:
        track.append(mido.Message('program_change', channel=channel, program=program))
    track.append(mido.Message('control_change', channel=channel, control=7, value=int(110 * LEVEL[program])))
    track.append(mido.Message('control_change', channel=channel, control=10, value=PAN.get(program, 64)))
    track.append(mido.Message('control_change', channel=channel, control=91, value=20 if program in (BASS, DRUMS) else 62))
    marks = sorted([(s, 1, n, v) for s, _, n, v in notes] + [(s + l, 0, n, 0) for s, l, n, _ in notes])
    now = 0
    for at, on, note, vel in marks:
        tick = round(at * 1920)
        track.append(mido.Message('note_on' if on else 'note_off', channel=channel, note=note, velocity=vel, time=max(0, tick - now)))
        now = max(now, tick)

# ---------------------------------------------------------------- effects
fx = np.zeros((int(END * SR), 2))


def add(at, sound, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i < 0:
        sound, i = sound[-i:], 0
    sound = sound[: len(fx) - i]
    fx[i : i + len(sound), 0] += sound * gain * (1 - max(0, pan))
    fx[i : i + len(sound), 1] += sound * gain * (1 + min(0, pan))


def noise(sec):
    return rng.standard_normal(int(sec * SR))


def band(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)


def whoosh(sec, lo=250, hi=2600, peak=0.6):
    t = np.linspace(0, 1, int(sec * SR))
    env = np.where(t < peak, (t / peak) ** 2.2, ((1 - t) / (1 - peak)) ** 1.6)
    low, high = band(noise(sec), lo, lo * 2.5), band(noise(sec), hi / 2, hi)
    return (low * 1.6 + high * env) * env * 0.5


def boom(sec, f0, f1):
    t = np.arange(int(sec * SR)) / SR
    f = f1 + (f0 - f1) * np.exp(-t * 14)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5 / sec) * np.minimum(1, t * 400)


def clack(freq=900):
    t = np.arange(int(0.09 * SR)) / SR
    return (np.sin(2 * np.pi * freq * t) + 0.6 * np.sin(2 * np.pi * freq * 2.7 * t) + 0.4 * noise(0.09)) * np.exp(-t * 70) * 0.5


for i in range(5):
    add(B['burn'] + i * 0.26 + 0.1, whoosh(0.4, 400, 3600), 0.10, (i - 2) * 0.2)
    add(B['burn'] + i * 0.26 + 0.7, clack(520 - i * 30), 0.16, (i - 2) * 0.2)
add(B['reveal'] - 0.2, whoosh(2.0, 160, 1500, 0.45), 0.26)
add(B['march'] - 0.1, whoosh(1.5, 200, 2200, 0.5), 0.24)
add(B['gap'], clack(300), 0.3)
for i, d in enumerate(DROPS):
    add(d - 0.5, whoosh(0.52, 300, 5200, 0.96), 0.30)
    add(d, boom(0.9, 150, 44), 0.75)
    add(d, clack(420), 0.6)
    add(d, band(noise(0.35), 300, 3500) * np.exp(-np.arange(int(0.35 * SR)) / SR * 16), 0.16)
    if i < 4:
        add(DROPS[i + 1] - 1.35 if i else B['year'] - 0.1, whoosh(0.9, 220, 2400, 0.5), 0.16)

# Hundreds of tiles leaving, then arriving faster and faster until the beat.
for i in range(150):
    add(WOW - 2.0 + rng.random() * 0.9, clack(rng.uniform(500, 1500)), 0.05, rng.uniform(-0.8, 0.8))
for i in range(260):
    add(WOW - 0.75 * rng.random() ** 1.7, clack(rng.uniform(600, 1900)), 0.06, rng.uniform(-0.8, 0.8))
rise = np.linspace(0, 1, int(2.2 * SR))
add(WOW - 2.25, band(noise(2.2)[: len(rise)], 700, 7000) * rise**3, 0.22)
sweep = 180 * 2 ** (rise * 2.2)
add(WOW - 2.25, np.sin(2 * np.pi * np.cumsum(sweep) / SR) * rise**2.5, 0.09)
add(WOW, boom(3.0, 170, 34), 1.0)
add(WOW, boom(0.5, 260, 60), 0.5)
add(WOW, band(noise(2.4), 200, 6000) * np.exp(-np.arange(int(2.4 * SR)) / SR * 2.6), 0.24)
add(B['flatten'] - 0.1, whoosh(2.0, 180, 2600, 0.7), 0.30)
for i in range(120):
    add(B['app'] - 0.7 + rng.random() * 0.6, clack(rng.uniform(500, 1300)), 0.035, rng.uniform(-0.6, 0.6))
for k in ('tap', 'partner', 'share'):
    add(B[k], clack(1250), 0.32)
    add(B[k] + 0.05, clack(1900), 0.16)
add(B['share'] + 0.1, whoosh(0.5, 500, 4200, 0.4), 0.16)
add(B['mark'] - 0.2, whoosh(1.8, 180, 2600, 0.85), 0.32)
for i in range(160):
    add(B['lockup'] - 0.6 * rng.random() ** 1.6, clack(rng.uniform(500, 1500)), 0.05, rng.uniform(-0.7, 0.7))
add(B['lockup'], boom(1.8, 140, 40), 0.8)

# ---------------------------------------------------------------- mix
with tempfile.TemporaryDirectory() as tmp:
    mid.save(f'{tmp}/score.mid')
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.55', '-r', str(SR), '-F', f'{tmp}/score.wav', '-o', 'synth.reverb.room-size=0.75', '-o', 'synth.reverb.level=0.7', FONT, f'{tmp}/score.mid'], check=True)
    # Even the score out so the quiet parts carry on a phone speaker, but keep the lift into the number.
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{tmp}/score.wav', '-af', 'highpass=f=32,acompressor=threshold=0.03:ratio=3:attack=25:release=260:makeup=3', f'{tmp}/even.wav'], check=True)
    _, score = wavfile.read(f'{tmp}/even.wav')
    score = score.astype(np.float64) / 32768
    mix = np.zeros_like(fx)
    k = min(len(score), len(mix))
    mix[:k] = score[:k]
    mix = mix / np.abs(mix).max() * 0.9 + fx * 0.3
    t = np.arange(len(mix)) / SR
    mix *= np.clip((END - t) / 1.6, 0, 1)[:, None]
    mix = np.tanh(mix * 1.4) * 0.8
    wavfile.write(f'{tmp}/mix.wav', SR, (mix * 32767).astype(np.int16))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f'{tmp}/mix.wav', '-b:a', '256k', str(ROOT / 'public/music.mp3')], check=True)
