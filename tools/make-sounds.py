"""Makes the sounds in src/sounds out of real recordings (where they come from is in src/sounds/CREDITS.md).
Only needed when a sound changes:  python tools/make-sounds.py <folder for the downloads> [name ...]
Needs numpy, scipy and ffmpeg."""
import sys, os, json, subprocess, urllib.parse
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy.signal import fftconvolve, butter, sosfilt, resample_poly

SR = 44100
RAW = sys.argv[1]; ONLY = set(sys.argv[2:])
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "src", "sounds")
os.makedirs(RAW, exist_ok=True)
rnd = np.random.default_rng(7)
NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"]
FONT = "https://raw.githubusercontent.com/gleitz/midi-js-soundfonts/gh-pages/FluidR3_GM/"
ESC = "https://raw.githubusercontent.com/karolpiczak/ESC-50/master/audio/"
LIB = "https://raw.githubusercontent.com/Robj1925/free-sfx-library/main/sounds/lavender-cc0-sounds/"
CHIMES = "https://raw.githubusercontent.com/remvze/moodist/main/public/sounds/things/wind-chimes.mp3"
VCSL = "https://raw.githubusercontent.com/sgossner/VCSL/master/Idiophones/Struck Idiophones/"
SEL = "https://raw.githubusercontent.com/rbanffy/selectric-mode/master/"
PAPER = LIB + "bb - Books Paper Writing (Jan 2021)/"

def fetch(url, name):
    f = os.path.join(RAW, name)
    if not os.path.exists(f) or os.path.getsize(f) < 500:
        subprocess.run(["curl", "-sSf", "-m", "40", "-o", f, urllib.parse.quote(url, safe=":/")], check=True)
    return f
def moving(x, n):
    """the average over every stretch of n samples"""
    n = max(1, min(n, len(x))); c = np.concatenate([[0], np.cumsum(x)]); return np.maximum(0, c[n:] - c[:-n]) / n
def read(f):
    b = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).astype(float)
_c = {}
def clip(url, a=0, b=None, low=None, high=None, fade=0.02, start=0.003):
    """a stretch of a recording"""
    if url not in _c: _c[url] = read(fetch(url, url.split("/")[-1].replace(" ", "_")))
    x = _c[url][int(a * SR): None if b is None else int(b * SR)].copy()
    x = band(x, low, high); n = int(start * SR); x[:n] *= np.linspace(0, 1, n); n = min(len(x), int(fade * SR)); x[-n:] *= np.linspace(1, 0, n) ** 1.5
    return x / (np.abs(x).max() + 1e-9)
def band(x, low=None, high=None):
    if low: x = sosfilt(butter(2, low, "high", fs=SR, output="sos"), x)
    if high: x = sosfilt(butter(2, high, "low", fs=SR, output="sos"), x)
    return x
def tone(inst, n):
    """one recorded note, starting right where it is struck"""
    k = (inst, n)
    if inst == "orchestral_harp" and n > 81 and k not in _c:  # the highest strings were recorded with a hard click, so a cleaner one stands in for them
        x = tone(inst, 81); _c[k] = bent(x, np.full(len(x), n - 81.0))
    if k not in _c:
        nm = NAMES[n % 12] + str(n // 12 - 1); x = read(fetch(f"{FONT}{inst}-mp3/{nm}.mp3", f"{inst}-{nm}.mp3")); p = np.abs(x).max(); i = np.argmax(np.abs(x) > p * 0.02); x = x[max(0, i - 60):]; w = int(.2 * SR); _c[k] = x / (3.6 * np.sqrt(moving(x[: SR] ** 2, w).max()) + 1e-9)
    return _c[k]
def bent(x, curve):
    """plays x at a speed that changes. curve: half steps for every moment"""
    pos = np.cumsum(2 ** (curve / 12)); pos = pos[pos < len(x) - 1]; return np.interp(pos, np.arange(len(x)), x)

PACE = 1  # below 1 a sound is played quicker: the notes come sooner and are held for less time
class Mix:
    def __init__(s, sec): s.d = np.zeros((int(sec * SR), 2)); s.w = np.zeros_like(s.d)
    def put(s, x, at=0, g=1, pan=0, wet=1):
        i = int(at * PACE * SR); x = x[: max(0, len(s.d) - i)]; a = (pan + 1) * np.pi / 4; y = np.stack([x * np.cos(a), x * np.sin(a)], 1) * g; s.d[i:i + len(y)] += y; s.w[i:i + len(y)] += y * wet; return s
    def n(s, inst, notes, at=0, g=1, len=None, pan=0, soft=0, high=None, rel=0.25, wet=1, strum=0):
        rel *= min(1, PACE + .15); soft *= PACE; len = len and len * PACE
        for k, m in enumerate(notes if isinstance(notes, (list, tuple)) else [notes]):
            x = tone(inst, m).copy()
            if len: e = int((len + rel) * SR); x = x[:e]; r = min(x.size, int(rel * SR)); x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2
            if soft: r = min(x.size, int(soft * SR)); x[:r] *= np.sin(np.linspace(0, np.pi / 2, r)) ** 2
            s.put(band(x, None, high), at + k * strum, g, pan if np.isscalar(pan) else pan[k % 2], wet)
        return s
    def run(s, inst, notes, gap, g=1, at=0, vel=None, spread=0.35, **o):
        for i, m in enumerate(notes):
            if m is not None: s.n(inst, m, at + i * gap + rnd.uniform(0, 0.006), g * (vel[i] if vel else 1), pan=spread * (-1 + 2 * i / max(1, len(notes) - 1)), **o)
        return s
    def done(s, room=None, wet=0.0):
        if not wet: return s.d
        ir = hall(*room); tail = np.stack([fftconvolve(s.w[:, k], ir[:, k])[: len(s.d)] for k in (0, 1)], 1); return s.d + tail * wet
def hall(t=1.6, dark=5000, gap=0.012):
    """the echo of a room: a few early ones and then a tail that loses its highs first"""
    n = int(t * 1.2 * SR); r = np.random.default_rng(3); o = np.zeros((n, 2)); T = np.arange(n) / SR
    for k in (0, 1):
        for f, d in ((dark * 0.25, 1), (dark, 0.7), (min(16000, dark * 2.5), 0.4)): o[:, k] += band(r.standard_normal(n), 140, f) * 10 ** (-3 * T / (t * d))
        for i in range(7): j = int((gap + 0.006 * i ** 1.4 + 0.002 * r.random()) * SR); o[j, k] += 6 * 0.75 ** i * r.choice([-1, 1])
    m = int(gap * SR); o[:m] *= 0.02; return o / np.sqrt((o ** 2).sum(0))
ROOM, HALL, CHURCH, CAVE = (0.7, 6000), (1.8, 5200), (3.4, 3600, 0.03), (2.4, 4200, 0.04)

SOUNDS, CHATS, PLACES = {}, {}, {}
def add(d, name, **o): return lambda f: d.__setitem__(name, (f, o)) or f
sound = lambda n, **o: add(SOUNDS, n, **o); chat = lambda n, **o: add(CHATS, n, **o); place = lambda n, **o: add(PLACES, n, **o)
harp, box = "orchestral_harp", "music_box"

# ---- nudges ----
@sound("Sweet")
def _(): return Mix(2.8).run(box, [79, 83, 86, 91], 0.17, vel=[.8, .8, .9, 1]).done(ROOM, .35)
@sound("Gothic", pace=0.6)
def _(): m = Mix(4.8).n("tubular_bells", 45, 0, 1).n("tubular_bells", 57, 0, .35).n("tubular_bells", 45, 1.7, .6); m.n("church_organ", [45, 57, 60, 64], .25, .13, len=2.5, soft=.6, rel=1.2, high=2600); return m.done(CHURCH, .75)
@sound("Chimes")
def _(): return Mix(6).put(resample_poly(clip(CHIMES, 19.27, 21.2, 1200, None, .2), 2, 1)).done(ROOM, .3)  # one breath of wind, played at half the speed so the small chimes sound like big ones
def tube(n):
    """a hand chime, a metal tube that is struck"""
    f, b = ("sus_G#5_r01_main.wav", 80) if n < 82 else ("sus_C6_r01_main.wav", 84); x = clip(VCSL + "Hand Chimes/" + f, low=150, fade=.5); i = np.argmax(np.abs(x) > .05); return bent(x[max(0, i - 60):], np.full(len(x), float(n - b)))
@sound("Hand chimes", pace=0.8)
def _():
    m = Mix(5.5)
    for n, t, g, p in ((80, 0, .6, -.3), (85, .31, .5, .4), (78, .47, .75, -.5), (87, .95, .45, .2), (82, 1.12, .8, .5), (75, 1.66, .7, -.2), (85, 1.83, .35, .4)): m.put(tube(n), t, g, p)
    return m.done(HALL, .35)
@sound("Sparkling chimes")
def _(): return Mix(6).put(resample_poly(clip(VCSL + "Mark Trees/Legacy/windchimes_slowDesc1.wav", 0.76, 4.44, 1125, None, 1.28), 5, 4)).done(ROOM, .25)  # a row of tiny bars, brushed by hand
@sound("Tropical")
def _(): return Mix(2.8).run("steel_drums", [67, 72, 76, 74, 79], .17, g=.8).run("marimba", [48, 55, 52, 55, 60], .17, g=.7).done(ROOM, .4)
@sound("Harp", pace=0.85)
def _(): return Mix(3.8).run(harp, [48, 55, 60, 64, 67, 71, 74, 79], .115, vel=[.75, .65, .65, .7, .72, .75, .8, .85], high=5200).done(HALL, .45)
@sound("Haunted", pace=0.62)
def _():
    m = Mix(4.4); v = lambda n, l, sh: bent(tone("voice_oohs", n), sh + .28 * np.sin(np.arange(int(l * SR)) / SR * 2 * np.pi * 4.6))
    for n, t, g in ((69, .1, .5), (70, .9, .42), (64, 1.0, .4)):
        x = v(n, 2.1, np.linspace(0, -1.2, int(2.1 * SR))); e = np.sin(np.linspace(0, np.pi, len(x))) ** .8; m.put(band(x * e, 200, 3200), t, g, rnd.uniform(-.5, .5))
    m.put(clip(ESC + "5-173568-A-33.wav", 0, 1.1, 180, 6000, .2), .15, .3, .4); return m.done(CHURCH, .9)
@sound("Fairy")
def _(): m = Mix(2.8).run("celesta", [84, 88, 91, 96, 93, 98, 100, 103], .06, g=.6, spread=.6); m.run("glockenspiel", [96, 100, 103, 108], .11, g=.16, at=.3, spread=-.6); return m.done(HALL, .5)
@sound("Arcade")
def _():
    x = np.zeros(int(.75 * SR))
    for n, a, b in ((83, 0, .085), (88, .085, .7)): t = np.arange(int((b - a) * SR)) / SR; f = 440 * 2 ** ((n - 69) / 12); x[int(a * SR): int(a * SR) + len(t)] = np.sign(np.sin(2 * np.pi * f * t)) * np.exp(-t * (0 if b < .1 else 5.5))
    return Mix(.8).put(band(x, 100, 9000)).done()
key = lambda: clip(SEL + "selectric-type.wav", 0, .28, 120)
@sound("Typewriter")
def _():
    m = Mix(2)
    for t, g in ((0, .8), (.13, .9), (.24, .7), (.39, 1), (.5, .8), (.63, .9)): m.put(np.interp(np.arange(0, len(key()) - 1, rnd.uniform(.96, 1.04)), np.arange(len(key())), key()), t, g, rnd.uniform(-.2, .2))
    return m.put(clip(SEL + "ping.wav", 0, 1), .84, .75, .3).done(ROOM, .22)
@sound("Knock knock")
def _():
    x = clip(PAPER + "Hardcover Tap 2.wav", 0, .16, 60, 5000, .06); m = Mix(1.4)
    for t, g in ((0, .9), (.19, .8), (.38, 1)): m.put(x, t, g).put(bent(np.pad(x, (0, 4000)), np.full(int(.3 * SR), -7.)), t, .8)
    return m.done((.5, 2600), .4)
drops = ESC + "3-156907-A-15.wav"
@sound("Raindrop")
def _():
    m = Mix(3)
    for a, t, g, p in ((.32, 0, 1, -.4), (1.18, .42, .75, .4), (2.05, 1.0, .9, 0)): m.put(clip(drops, a, a + .42, 150, None, .15), t, g, p)
    return m.done(CAVE, .7)
@sound("Harp sweep", pace=0.78)
def _():
    up = [48, 50, 52, 55, 57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]; m = Mix(4.2); t = 0
    for i, n in enumerate(up + up[-3:4:-1]): m.n(harp, n, t, .34 + .3 * np.sin(np.pi * i / 26), pan=(n - 66) / 40, high=5000); t += .052 if i < 14 else .066
    return m.done(HALL, .5)
def phrase(m, inst, l, g, at=0, slide=0, vib=0, high=None, air=0, soft=.06, pan=0):
    """a tune played on one instrument, one note flowing into the next. slide: it glides into every note from so many half steps away"""
    for n, t, d in l:
        d *= PACE; k = int((d + .25) * SR); T = np.arange(k) / SR; src = tone(inst, n); e = np.sqrt(moving(src[: SR // 2] ** 2, 400)); src = src[int(np.argmax(e > e.max() * .3) * .8):]; c = slide * np.exp(-T / .045) + vib * np.sin(2 * np.pi * 5.3 * T) * np.clip((T - .25) / .35, 0, 1); x = bent(src, c)[: k]
        r = min(len(x), int(.22 * SR)); x[-r:] *= np.cos(np.linspace(0, np.pi / 2, r)) ** 2; r = int(soft * SR); x[:r] *= np.sin(np.linspace(0, np.pi / 2, r)) ** 2; m.put(band(x, None, high), at + t, g, pan)
    return m
@sound("Violin", pace=0.7)
def _(): return phrase(Mix(3.9), "violin", [(74, 0, .5), (78, .48, .42), (81, .88, 1.5)], .7, high=5200, soft=.09, vib=.08).done(HALL, .55)
@sound("Cello", pace=0.6)
def _(): return phrase(Mix(4.6), "cello", [(43, 0, .9), (50, .88, .7), (47, 1.56, 1.6)], .9, high=3800, soft=.12, vib=.07).done(HALL, .5)
@sound("Strings", pace=0.6)
def _(): m = Mix(4.8).n("string_ensemble_1", [43, 55, 62, 67, 71], 0, .3, len=1.1, soft=.4, rel=.6, high=5000, pan=[-.5, .5]); return m.n("string_ensemble_1", [48, 55, 60, 67, 76], 1.2, .32, len=1.6, soft=.35, rel=1.1, high=5000, pan=[.5, -.5]).done(HALL, .5)
@sound("Pizzicato")
def _(): return Mix(2.2).run("pizzicato_strings", [55, 62, 59, 67, 62, 71], .17, vel=[1, .7, .8, .75, .7, 1]).done(ROOM, .5)
@sound("Lute", pace=0.8)
def _(): m = Mix(3.6).run("acoustic_guitar_nylon", [[45, 57], 60, 64, 69, 67, 64], .19, g=.6, strum=.015, spread=.2); return m.n("acoustic_guitar_nylon", [45, 57, 60, 64, 69], 1.2, .5, strum=.045).done(ROOM, .45)
@sound("Hopeful chords", pace=0.66)
def _():
    m = Mix(4.4)
    for i, c in enumerate(([48, 60, 64, 67], [53, 60, 65, 69], [55, 62, 67, 71], [48, 64, 67, 72, 76])): m.n("acoustic_grand_piano", c, i * .5, .36 + .04 * i, len=.55 if i < 3 else 2, rel=.4, high=6000)
    return m.done(HALL, .35)
@sound("Sad chords", pace=0.62)
def _():
    m = Mix(4.7)
    for i, c in enumerate(([45, 57, 60, 64], [41, 57, 60, 65], [40, 56, 59, 64])): m.n("acoustic_grand_piano", c, i * .75, .36 - .03 * i, len=.8 if i < 2 else 2, rel=.5, high=3600, strum=.012)
    return m.done(HALL, .45)
@sound("Dreamy chord", pace=0.65)
def _(): m = Mix(4.7).n("electric_piano_1", [48, 55, 59, 64, 66, 71], 0, .32, strum=.07, high=4200, pan=[-.4, .4]); return m.n("pad_2_warm", [48, 55, 64], .1, .13, len=2.3, soft=.7, rel=1.4, high=3000).n(harp, [83, 86], .5, .22, strum=.1).done(CHURCH, .55)
@sound("Dark chord", pace=0.62)
def _(): m = Mix(4.6).n("tremolo_strings", [33, 45, 48, 51], 0, .32, len=1.3, soft=.5, rel=.5, high=3200, pan=[-.4, .4]); m.n("contrabass", 33, 0, .5, len=1.2, soft=.2); return m.n("tremolo_strings", [32, 44, 47, 53], 1.25, .36, len=1.4, soft=.25, rel=1.1, high=3200, pan=[.4, -.4]).n("timpani", 36, 1.25, .7).done(HALL, .5)
@sound("Koto", pace=0.85)
def _(): return Mix(3.8).run("koto", [74, 75, 79, 81, 82, 86], .2, vel=[.8, .6, .7, .7, .65, .9]).done(ROOM, .5)
@sound("Guzheng", pace=0.85)
def _():
    m = Mix(4).run("koto", [62, 64, 67, 69, 71, 74, 76, 79], .065, g=.45, spread=.6); k = int(2.4 * SR); T = np.arange(k) / SR
    return m.put(bent(tone("koto", 79), 2 * np.clip((T - .16) / .14, 0, 1) + .16 * np.sin(2 * np.pi * 5.5 * T) * np.exp(-T) * (T > .4)), .72, .8).n("koto", 67, .72, .4).done(HALL, .4)
@sound("Erhu", pace=0.66)
def _(): return phrase(Mix(4.3), "fiddle", [(69, 0, .55), (74, .55, .5), (72, 1.02, .3), (69, 1.32, 1.4)], .8, slide=-1.6, vib=.28, high=3300, soft=.08).done(HALL, .5)
@sound("Bamboo flute", pace=0.62)
def _(): return phrase(Mix(4.4), "shakuhachi", [(74, 0, .75), (77, .72, .4), (79, 1.1, 1.6)], .8, slide=-.8, vib=.15, soft=.05).done(CHURCH, .5)
@sound("Temple gong")
def _():
    x = clip(LIB + "100-CC0-SFX/gong_02.ogg", 0, 1.2, 40, None, .5); k = int(3.6 * SR)
    return Mix(4.7).put(bent(x, np.full(k, -12.)), 0, 1).put(bent(x, np.full(k, -5.)), 0, .35).n("tubular_bells", 38, 0, .25, high=900).done(CHURCH, .8)
@sound("Campfire guitar", pace=0.62)
def _():
    m = Mix(4.6)
    for i, (c, d) in enumerate((([40, 47, 52, 55, 59, 64], .04), ([43, 47, 50, 55, 59, 67], .035), ([40, 47, 52, 55, 59, 64], .06))): m.n("acoustic_guitar_steel", c, i * .72, .42, len=.75 if i < 2 else 2.4, rel=.2, strum=d, high=6500)
    m.put(clip(ESC + "4-182368-A-12.wav", 0, 4.4, 300, None, .9, .4), 0, .16, wet=0); return m.done(ROOM, .4)
@sound("Saloon piano")
def _(): m = Mix(2.6); [m.n("honkytonk_piano", n, t, .7, len=.16, rel=.12) for n, t in ((60, 0), (64, .15), (67, .3), (69, .45), (70, .6), (69, .75), (67, .9))]; return m.n("honkytonk_piano", [48, 60, 64, 72], 1.12, .5, len=.7).done(ROOM, .45)
@sound("Harmonica", pace=0.68)
def _():
    m = Mix(4)
    for a, b in ((67, 71), (69, 72), (67, 71)): pass
    phrase(m, "harmonica", [(67, 0, .6), (69, .58, .45), (67, 1.0, 1.4)], .6, slide=-.7, vib=.22, high=4500); phrase(m, "harmonica", [(71, 0, .6), (72, .58, .45), (71, 1.0, 1.4)], .42, slide=-.7, vib=.22, high=4500); return m.done(HALL, .4)
@sound("Showdown")
def _(): m = phrase(Mix(4.7), "whistle", [(81, 0, .11), (86, .12, .11), (81, .24, .11), (86, .36, .11), (81, .48, .5), (77, .96, .3), (79, 1.25, .85)], .7, slide=-.5, vib=.2, soft=.025); return m.n("acoustic_guitar_steel", [38, 45, 50], .48, .5, strum=.02).put(clip(ESC + "3-117504-A-16.wav", 0, 4.6, 200, None, 1, .8), 0, .12, wet=0).done(CAVE, .5)
@sound("Oud", pace=0.72)
def _():
    m = Mix(3.6)
    for n, t in ((50, 0), (57, .17), (58, .34), (62, .51), (61, .68), (58, .85), (57, 1.02)): m.n("acoustic_guitar_nylon", n, t, .62, high=3400).n("acoustic_guitar_nylon", n, t + .012, .34, high=3400)
    [m.n("acoustic_guitar_nylon", 50, 1.24 + i * .085, .34 + .04 * i, high=3400) for i in range(6)]; return m.n("acoustic_guitar_nylon", [38, 50], 1.78, .7, high=3400).done(ROOM, .45)
@sound("Reed flute", pace=0.64)
def _(): return phrase(Mix(4.8), "pan_flute", [(69, 0, .7), (70, .68, .28), (73, .94, .5), (70, 1.42, .28), (69, 1.68, 1.5)], .75, slide=-1, vib=.3, high=3200).put(clip(ESC + "3-117504-B-16.wav", 0, 4.7, 150, None, 1, .8), 0, .14, wet=0).done(CAVE, .55)
@sound("Desert drums")
def _():
    m = Mix(3); d = clip(PAPER + "Softcover Tap 2.wav", 0, .2, 70, None, .08); t2 = clip(PAPER + "Hardcover Tap 1.wav", 0, .12, 700, None, .06)
    for t, g in ((0, 1), (.72, .9), (.9, .7), (1.44, 1)): m.n("taiko_drum", 52, t, g * .8, len=.35).put(d, t, g * .5)
    for t, g in ((.18, .5), (.36, .8), (.54, .5), (1.08, .8), (1.26, .5)): m.put(t2, t, g * .6, .3)
    return m.done(ROOM, .4)
@sound("Sleigh bells")
def _():
    m = Mix(3)
    for i in range(9):
        for k in range(5): m.n("tinkle_bell", 88 + int(rnd.integers(0, 12)), i * .19 + rnd.uniform(0, .035), (.4 if i % 2 else .7) * rnd.uniform(.5, 1), len=.16, rel=.12, pan=rnd.uniform(-.6, .6))
    return m.done(ROOM, .5)
@sound("Snowfall", pace=0.65)
def _(): m = Mix(4.6).run("celesta", [91, 86, 88, 83, 84, 79], .3, g=.55, vel=[.9, .75, .8, .7, .7, .85], spread=-.5); return m.n("pad_2_warm", [55, 62], .2, .1, len=2.2, soft=.8, rel=1.2).done(CHURCH, .5)
@sound("Icicles")
def _(): m = Mix(3.2); [m.n("glockenspiel", n, t, .5, pan=p, high=12000) for n, t, p in ((96, 0, -.5), (100, .09, .4), (95, .26, -.2), (103, .39, .6), (98, .62, -.6), (107, .8, .2))]; return m.done(CAVE, .5)
@sound("Winter wind", pace=0.55)
def _(): x = clip(ESC + "3-117504-A-16.wav", 0, 2.7, 120, None, 1, .5); return Mix(4.7).put(x * (.6 + .4 * np.sin(np.linspace(-1.2, 5, len(x)))), 0, .75, wet=.2).n("tubular_bells", 60, 1.1, .3, high=1800).done(CHURCH, .7)
@sound("Birdsong")
def _(): return Mix(3.3).put(clip(ESC + "4-187769-B-14.wav", .9, 3.3, 1300, None, .5, .1), 0, 1, wet=.5).done(ROOM, .3)
@sound("Blossom", pace=0.85)
def _(): m = Mix(4).run(box, [76, 79, 81, 84, None, 81, 88], .17, g=.55); [m.n(harp, n, t, .42, high=4200) for n, t in ((48, 0), (55, .17), (60, .34), (64, .51), (53, .85), (60, 1.02), (65, 1.19))]; return m.done(HALL, .45)
@sound("Spring rain", pace=0.55)
def _(): m = Mix(4.6).put(clip(ESC + "2-81731-A-10.wav", 0, 4.5, 300, None, 1.2, .5), 0, .42, wet=0); return m.n("acoustic_grand_piano", [60, 67, 72, 76, 79], .6, .28, strum=.05, high=4200).n("acoustic_grand_piano", [65, 72, 77, 81], 1.5, .25, strum=.05, high=4200).done(HALL, .5)
@sound("Summer night", pace=0.5)
def _(): m = Mix(4).put(clip(ESC + "4-202749-A-13.wav", 0, 3.9, 700, None, .9, .4), 0, .62, wet=0); return m.n("acoustic_guitar_nylon", [52, 59, 64, 68], .5, .36, strum=.09, high=3600).done(HALL, .4)
@sound("Autumn leaves", pace=0.58)
def _(): m = Mix(4.4).put(clip(ESC + "4-218304-A-25.wav", .35, 2.9, 350, None, .5, .05), 0, .55, wet=.2); return phrase(m, "cello", [(57, .5, .75), (53, 1.24, .7), (52, 1.92, 1.4)], .5, high=3000, soft=.15, vib=.06).done(HALL, .4)
@sound("Lullaby", pace=0.7)
def _(): return Mix(4.2).run(box, [76, 72, 79, 76, 74, 72], .36, g=.6, vel=[.9, .7, .9, .7, .7, .8], high=6000).n(harp, 48, 0, .35).n(harp, 55, 1.08, .3).done(HALL, .4)
def beat():
    o = np.zeros(int(.6 * SR))
    for t, f, g, d in ((0, 62, 1, .085), (.2, 84, .75, .06)): T = np.arange(int(.3 * SR)) / SR; y = np.tanh(2.2 * np.sin(2 * np.pi * (f * T + 5 * (1 - np.exp(-T / .02)) * .12)) * np.exp(-T / d)) * np.clip(T / .008, 0, 1); i = int(t * SR); o[i:i + len(y)] += y * g
    return band(o, 40, 420)
@sound("Heartbeat")
def _(): return Mix(2.6).put(beat(), 0).put(beat(), .92).done(ROOM, .15)
@sound("Fanfare")
def _():
    m = Mix(2.8)
    for t, l, c in ((0, .1, [60, 64, 67]), (.15, .1, [60, 64, 67]), (.3, .1, [60, 64, 67]), (.45, .95, [64, 67, 72])): m.n("trumpet", c, t, .42, len=l, rel=.12, pan=[-.3, .3], high=6500).n("brass_section", c, t, .18, len=l, rel=.15)
    return m.done(HALL, .45)

# ---- chat messages ----
one = lambda url, a, b, low=None, high=None, fade=.05, room=.12: Mix(b - a + (.35 if room else .02)).put(clip(url, a, b, low, high, fade)).done(ROOM, room)
def pop(f, d=.05):
    T = np.arange(int(.16 * SR)) / SR; return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * np.clip(T / .05, 0, 1))) / SR) * np.exp(-T / d) * np.clip(T / .003, 0, 1)
@chat("Page turn")
def _(): x = clip(PAPER + "Page Turn 3.wav", .27, 1.36, 220, None, .16, .04); return Mix(1.4).put(np.tanh(3 * x) / 1.4).done(ROOM, .1)
@chat("Quick page flip")
def _(): return one(LIB + "kenney_rpgaudio/Audio/bookFlip2.ogg", .03, .37, 200, None, .06)
@chat("Pencil note")
def _(): return one(PAPER + "Mech Pencil Lines 1.wav", .02, .52, 250, None, .1)
@chat("Pen tap")
def _(): return Mix(.6).put(clip(PAPER + "Softcover Tap 1.wav", 0, .2, 150, None, .1), 0, 1).put(clip(PAPER + "Softcover Tap 1.wav", 0, .2, 150, None, .1), .15, .7).done(ROOM, .15)
@chat("Pen click")
def _(): return one(PAPER + "Mech Pencil Click 1.wav", 0, .62, 300, 3500, .1)
@chat("Paper rustle")
def _(): return one(LIB + "100-CC0-SFX/paper_02.ogg", .02, .5, 250, None, .1)
@chat("Book closing")
def _(): return one(LIB + "kenney_rpgaudio/Audio/bookClose.ogg", 0, .22, 60, 7000, .05, .2)
@chat("Typewriter key")
def _(): return Mix(.6).put(key(), 0).put(key(), .14, .8).done(ROOM, .15)
@chat("Typewriter bell")
def _(): return one(SEL + "ping.wav", 0, .95, 400, None, .3)
@chat("Soft pop")
def _(): return Mix(.3).put(pop(420)).done(ROOM, .12)
@chat("Bubbles")
def _(): return Mix(.7).put(pop(520, .035), 0, .8, -.3).put(pop(700, .03), .1, .7, .3).put(pop(880, .03), .19, .55).done(ROOM, .2)
@chat("Cork")
def _(): return one(LIB + "BB_Retail Therapy Sample Pack/Cork Lid 1.wav", 1.08, 1.3, 120, None, .06, .2)
@chat("Knuckles on wood")
def _(): x = clip(PAPER + "Hardcover Tap 2.wav", 0, .16, 80, 4200, .06); return Mix(.7).put(x).put(x, .16, .85).done(ROOM, .3)
@chat("Water drop")
def _(): return Mix(1).put(clip(drops, .32, .72, 200, None, .15)).done(CAVE, .3)
@chat("Bird")
def _(): return one(ESC + "4-187769-B-14.wav", BIRD[0], BIRD[1], 1500, None, .12, .2)
@chat("Cricket")
def _(): return one(ESC + "3-129678-A-13.wav", 0, .7, 2500, None, .2, .1)
@chat("Crunchy leaves")
def _(): return one(ESC + "4-218304-A-25.wav", .4, .82, 300, None, .12)
def soft(*l, high=None, room=.35, sec=1.5, where=HALL): m = Mix(sec); [m.n(i, n, t, g, high=high) for i, n, t, g in l]; return m.done(where, room)
@chat("Two notes")
def _(): return soft(("celesta", 76, 0, .8), ("celesta", 81, .12, 1), high=7000)
@chat("Marimba")
def _(): return soft(("marimba", 67, 0, .8), ("marimba", 72, .11, 1), room=.25, where=ROOM, sec=1)
@chat("Little bell")
def _(): return soft(("glockenspiel", 88, 0, 1), high=7500)
@chat("Harp pluck")
def _(): return soft((harp, 67, 0, .8), (harp, 74, .12, 1), high=5000)
@chat("Music box")
def _(): return soft((box, 84, 0, .8), (box, 79, .13, .7), (box, 88, .26, 1))
@chat("Piano")
def _(): return soft(("acoustic_grand_piano", 72, 0, .8), ("acoustic_grand_piano", 79, .12, .8), high=4500)
@chat("Kalimba")
def _(): return soft(("kalimba", 72, 0, .9), ("kalimba", 76, .12, 1), room=.25, where=ROOM, sec=1.2)
@chat("Guitar")
def _(): return soft(("acoustic_guitar_nylon", 64, 0, .8), ("acoustic_guitar_nylon", 71, .11, .9), high=5000)
@chat("Koto pluck")
def _(): return soft(("koto", 74, 0, .8), ("koto", 81, .13, .9))
@chat("Whistle")
def _(): return phrase(Mix(1), "whistle", [(79, 0, .09), (84, .13, .2)], .8, slide=-1.5, soft=.02).done(ROOM, .3)
BIRD = (0.9, 1.6)

# ---- places. They overlap with themselves while they go on ----
def patch(files, sec, grain, over, low=None, high=None):
    """one long recording out of short ones: pieces from different spots, faded into each other"""
    src = [x / np.sqrt(np.mean(x ** 2)) for x in (clip(ESC + f, 0, None, low, high, .01) for f in files)]; o = np.zeros((int(sec * SR), 2)); G, X = int(grain * SR), int(over * SR); w = np.ones(G); w[:X] = np.sin(np.linspace(0, np.pi / 2, X)); w[-X:] = np.cos(np.linspace(0, np.pi / 2, X))
    for k in (0, 1):
        i, j = -X, k
        while i < len(o): s = src[j % len(src)]; a = int(rnd.integers(0, max(1, len(s) - G))); g = s[a:a + G] * w[: len(s[a:a + G])]; b = max(0, -i); e = min(len(g), len(o) - i); o[i + b:i + e, k] += g[b:e]; i += G - X; j += 1
    return o * .8 + o[:, ::-1] * .35
@place("Rain on the window")
def _(): return patch(["2-72970-A-10.wav", "2-81731-A-10.wav"], 24, 4, 1.5, 120)
@place("Fireplace")
def _(): return patch(["4-182368-A-12.wav", "3-145774-A-12.wav"], 24, 4.4, 1, 60) + .35 * patch(["4-182369-A-12.wav"], 24, 4, 1.5, 60, 900)
@place("By the sea")
def _(): return patch(["5-208810-A-11.wav", "5-208810-B-11.wav", "4-182613-B-11.wav"], 28, 4.8, 1.8, 50)
@place("Night garden")
def _(): return patch(["4-202749-A-13.wav"], 24, 4, 1.6, 300) + .25 * patch(["3-129678-A-13.wav"], 24, 4, 1.6, 900)
@place("Wind on the moor")
def _(): o = patch(["3-117504-A-16.wav", "3-117504-B-16.wav"], 28, 4.4, 2, 60); T = np.arange(len(o)) / SR; return o * (.62 + .38 * np.sin(2 * np.pi * T / 14))[:, None]
@place("Empty cathedral", tail=6)
def _():
    m = Mix(38)
    for i, c in enumerate(([45, 57, 64], [41, 53, 60], [43, 55, 62], [40, 52, 59])): m.n("church_organ", c, i * 8, .2, len=2.2, soft=1.4, rel=.8, high=1500, pan=[-.4, .4]).n("choir_aahs", [c[1], c[2]], i * 8 + 1.5, .2, len=2, soft=1, rel=.9, high=1800, pan=[.5, -.5])
    return m.done((6, 2400, .04), 1.6)
@place("Deep space", tail=6)
def _():
    m = Mix(38)
    for i, c in enumerate(([33, 45, 52, 59], [33, 45, 50, 57], [31, 43, 50, 59], [35, 47, 54, 57])): [m.n("pad_2_warm", n - (0 if n > 40 else 0), i * 8 + k * .5, .25, len=2.2, soft=1.2, rel=.9, high=1400, pan=.6 * (-1) ** k) for k, n in enumerate(c)]
    [m.n("celesta", n, t, .05, pan=p) for n, t, p in ((83, 5, .5), (90, 13.4, -.6), (86, 21, .2), (95, 28.7, -.3))]; return m.done((6, 2600, .05), 1.8)
@place("Music box, far away", tail=3)
def _(): m = Mix(29); [m.n(box, n, i * .8, .5, high=2600, pan=.15) for i, n in enumerate([76, 79, 83, 81, 79, 74, 76, 71, 72, 76, 79, 77, 76, 72, 74, None, 76, 79, 83, 86, 84, 81, 83, 79, 77, 76, 72, 74, 71, 74, 72, None]) if n]; return m.done((2.6, 2600, .05), 1.2)

def loud(x, win=.35):
    """how loud it seems: the loudest stretch, with lows and very high sounds counting less"""
    y = band(x.mean(1), 250, 9000) ** 2; n = min(len(y), int(win * SR)); return np.sqrt(moving(y, n).max() + 1e-12)
def slug(n): return "".join(c if c.isalnum() else "-" for c in n.lower()).replace("--", "-").strip("-")
LONGEST = 2.8  # a nudge is heard often, so it is over before three seconds are
def save(kind, name, f, o):
    global rnd, PACE; PACE = o.get("pace", 1); rnd = np.random.default_rng(sum(map(ord, name))); x = f(); aim, top, rate = {"nudge": (.105, .8, "96k"), "chat": (.05, .33, "80k"), "place": (.055, .5, "64k")}[kind]
    x = x - x.mean(0); x = x * aim / loud(x, .35 if kind != "chat" else .12); x = np.where(np.abs(x) > top * .7, np.sign(x) * (top * .7 + top * .3 * np.tanh((np.abs(x) - top * .7) / (top * .3))), x)
    if kind == "nudge" and len(x) > LONGEST * SR: x = x[: int(LONGEST * SR)]; n = int(.9 * SR); x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n))[:, None] ** 2
    if kind != "place": e = np.where(np.abs(x).max(1) > .0016)[0]; x = x[: min(len(x), e[-1] + 800)]; n = min(len(x) // 3, int(.12 * SR)); x[-n:] *= np.linspace(1, 0, n)[:, None]
    p = os.path.join(OUT, f"{kind}-{slug(name)}.mp3")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", rate, "-ar", "32000" if kind == "place" else str(SR), "-joint_stereo", "1", p], input=x.astype(np.float32).tobytes(), check=True)
    return f"{kind:6}{name:20} {len(x) / SR:5.2f}s top {np.abs(x).max():.2f} {os.path.getsize(p) // 1024} KB"
if __name__ == "__main__":
    for kind, d in (("nudge", SOUNDS), ("chat", CHATS), ("place", PLACES)):
        for n, (f, o) in d.items():
            if ONLY and n not in ONLY: continue
            print(save(kind, n, f, o), flush=True)
