"""Trilha e efeitos do vídeo de rebranding da Suysei (motion/rebrand.js), sintetizados do zero.
100 BPM (1 tempo = 0,6 s). Escala In (Miyako-bushi) em Ré: D Eb G A Bb. Instrumentos: koto (Karplus-Strong),
shakuhachi (seno com vibrato e sopro), taiko, shime-daiko, palmas, chimbal, baixo, pad; SFX: gota, pincel, whoosh,
riser, impacto, brilho, gongo e água. Os tempos dos eventos são os mesmos da montagem.
Uso: python3 tools/score.py motion/score.wav
"""
import sys
import numpy as np
from scipy import signal

SR = 48000
DUR = 96.0
N = int(SR * DUR)
L = np.zeros(N); R = np.zeros(N)
SEND_L = np.zeros(N); SEND_R = np.zeros(N)
rng = np.random.default_rng(7)
B, BAR = .6, 2.4

def note(name):
    names = {'C': 0, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'Bb': 10}
    p, o = name[:-1], int(name[-1])
    return 440.0 * 2 ** ((names[p] + 12 * (o + 1) - 69) / 12)

def put(sig, t, gain=1.0, pan=0.0, rev=0.25):
    i = int(t * SR)
    if i >= N: return
    sig = sig[: N - i] * gain
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[i:i + len(sig)] += sig * gl; R[i:i + len(sig)] += sig * gr
    SEND_L[i:i + len(sig)] += sig * gl * rev; SEND_R[i:i + len(sig)] += sig * gr * rev

def tt(d): return np.arange(int(d * SR)) / SR
def env(d, a=.005, r=.3, curve=4.0):
    t = tt(d); e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-curve * np.maximum(0, t - a) / max(r, 1e-4) * .25)
    return e
def osc(freq, d):
    f = np.broadcast_to(freq, (int(d * SR),)) if np.ndim(freq) else np.full(int(d * SR), freq)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)
def noise(d): return rng.standard_normal(int(d * SR))
def bp(x, lo, hi, o=2): return signal.sosfilt(signal.butter(o, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return signal.sosfilt(signal.butter(o, f, 'high', fs=SR, output='sos'), x)
def fade(x, a=.01, r=.05):
    n = len(x); ia, ir = int(a * SR), int(r * SR)
    if ia: x[:ia] *= np.linspace(0, 1, ia)
    if ir: x[-ir:] *= np.linspace(1, 0, ir)
    return x

# ------------------------------------------------------------------ instrumentos
def koto(f, d=1.8, bright=5000):
    n = max(2, int(SR / f)); exc = np.zeros(int(d * SR)); exc[:n] = lp(rng.uniform(-1, 1, n), bright, 1)
    a = np.zeros(n + 2); a[0] = 1; a[n] = -.4975; a[n + 1] = -.4975
    y = signal.lfilter([1], a, exc)
    y += .3 * signal.lfilter([1], a, np.concatenate([np.zeros(int(.002 * SR)), exc[:-int(.002 * SR)]]))  # segunda corda levemente defasada
    return fade(y / (np.max(np.abs(y)) + 1e-9), .001, .2)

def shakuhachi(f, d, vib=1.0):
    t = tt(d); scoop = 1 - .035 * np.exp(-t * 9)
    fv = f * scoop * (1 + .006 * vib * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .8))
    tone = osc(fv, d) + .18 * osc(fv * 2, d) + .06 * osc(fv * 3, d)
    breath = bp(noise(d), f * 1.5, min(f * 5, 9000)) * .35
    e = np.minimum(1, t / .18) * np.minimum(1, (d - t) / .35)
    return (tone * .8 + breath * (.6 + .4 * np.exp(-t * 3))) * e

def taiko(big=1.0, d=1.2):
    t = tt(d); f = 52 + 70 * np.exp(-t * 18)
    body = osc(f, d) * np.exp(-t * (4.5 / big))
    thump = lp(noise(d), 220) * np.exp(-t * 22) * 1.4
    click = hp(noise(d), 2500) * np.exp(-t * 160) * .25
    return (body + thump + click) * .9

def shime(d=.25):
    t = tt(d); f = 260 + 220 * np.exp(-t * 40)
    return (osc(f, d) * np.exp(-t * 30) + bp(noise(d), 900, 4000) * np.exp(-t * 45) * .5) * .7

def clap(d=.35):
    t = tt(d); e = np.exp(-t * 22) + .6 * np.exp(-np.maximum(0, t - .012) * 22) * (t > .012)
    return bp(noise(d), 900, 4200) * e * .7

def hat(d=.08, open_=False):
    t = tt(d); return hp(noise(d), 7000) * np.exp(-t * (18 if open_ else 70)) * .35

def bass(f, d):
    t = tt(d); e = np.minimum(1, t / .02) * np.exp(-t * 1.2) * np.minimum(1, (d - t) / .05)
    return (osc(f, d) + .25 * osc(f * 2, d)) * e

def pad(fs, d, a=1.5, r=2.0, cut=1400):
    t = tt(d); out = np.zeros(len(t))
    for f in fs:
        for det in (-.004, 0, .005):
            ph = 2 * np.pi * np.cumsum(np.full(len(t), f * (1 + det))) / SR
            out += signal.sawtooth(ph) * .2
    out = lp(out, cut, 2)
    e = np.minimum(1, t / a) * np.minimum(1, np.maximum(0, d - t) / r)
    return out * e / len(fs)

# ------------------------------------------------------------------ efeitos
def whoosh(d=.8, up=True, lo=300, hi=6000):
    n = int(d * SR); x = noise(d); out = np.zeros(n); seg = 24
    for k in range(seg):
        a, b = k * n // seg, (k + 1) * n // seg + 400
        c = lo * (hi / lo) ** ((k / seg) if up else (1 - k / seg))
        y = bp(x[a:min(n, b)], max(40, c * .6), min(SR / 2 - 100, c * 1.6))
        w = np.hanning(len(y)); out[a:a + len(y)] += y * w
    t = tt(d); e = np.sin(np.pi * np.minimum(1, t / d)) ** 1.5
    return out * e * 1.2

def brush(d=.45):
    t = tt(d); x = bp(noise(d), 1400, 5200)
    flutter = .6 + .4 * np.sin(2 * np.pi * (26 + 10 * t) * t)
    e = np.minimum(1, t / .03) * np.exp(-t * (3.2 / d))
    return x * flutter * e * .8

def drop():
    t = tt(.35); f = 1500 * np.exp(-t * 18) + 380
    return osc(f, .35) * np.exp(-t * 14) * .7

def impact(d=3.0, size=1.0):
    t = tt(d); sub = osc(30 + 50 * np.exp(-t * 3), d) * np.exp(-t * 1.2) * 1.2
    burst = lp(noise(d), 1800) * np.exp(-t * 9) * .9
    return (sub + burst) * size + np.pad(taiko(1.6, 1.4), (0, len(t) - int(1.4 * SR))) * .9

def shimmer(d=2.5, base=2100):
    t = tt(d); out = np.zeros(len(t))
    for k, m in enumerate([1, 1.33, 1.5, 2, 2.67, 3]):
        out += osc(base * m * (1 + .002 * np.sin(2 * np.pi * (3 + k) * t)), d) * np.exp(-t * (1.2 + k * .4)) / (k + 1)
    return out * np.minimum(1, t / .02) * .35

def riser(d=2.4):
    t = tt(d); x = noise(d); out = np.zeros(len(t)); seg = 20; n = len(t)
    for k in range(seg):
        a, b = k * n // seg, (k + 1) * n // seg + 300
        c = 300 * (5000 / 300) ** (k / seg); y = bp(x[a:min(n, b)], c, min(c * 2.2, 11000)); out[a:a + len(y)] += y * np.hanning(len(y))
    tone = osc(180 * (6) ** (t / d), d) * .25
    return (out * .7 + tone) * (t / d) ** 2.2

def gong(d=6.0, f=98.0):
    t = tt(d); out = np.zeros(len(t))
    for k, m in enumerate([1, 1.48, 2.09, 2.76, 3.41, 4.3]):
        out += osc(f * m * (1 + .003 * np.sin(2 * np.pi * .7 * t)), d) * np.exp(-t * (.5 + k * .25)) / (1 + k * .6)
    return out * np.minimum(1, t / .01) * .5

def water(d, bright=900):
    x = lp(np.cumsum(noise(d)) * .02, bright)
    x = x - lp(x, 60); x /= np.max(np.abs(x)) + 1e-9
    return fade(x, 1.0, 1.0)

# ------------------------------------------------------------------ partitura
D2, A1, Bb1, G1 = note('D2'), note('A1'), note('Bb1'), note('G1')
SCALE = ['D4', 'Eb4', 'G4', 'A4', 'Bb4', 'D5', 'Eb5', 'G5', 'A5', 'Bb5']

# 1. logo reveal
put(pad([note('D3'), note('A3')], 10.5, a=2.0, r=1.8, cut=900), 0, .55, 0, .4)
put(drop(), .9, .9, 0, .6)
for k, tk in enumerate([1.3, 2.25, 3.2]): put(brush(.7), tk, .55, [-.4, .3, -.1][k], .3)
put(riser(1.8), 3.0, .5, 0, .2)
put(impact(3.2), 4.8, 1.0, 0, .45); put(shimmer(3.0), 4.8, .6, 0, .6)
for k, n_ in enumerate(['D5', 'Eb5', 'G5', 'A5', 'Bb5']): put(koto(note(n_), 2.2), 5.4 + k * .3, .55, -.5 + k * .25, .45)
put(shakuhachi(note('A4'), 1.4), 6.9, .45, .1, .5); put(shakuhachi(note('G4'), .8), 8.25, .4, .1, .5); put(shakuhachi(note('D4'), 1.2), 8.9, .4, .1, .55)
put(whoosh(.9), 9.0, .7, 0, .2)

# 2. a história (12 compassos): koto em colcheias, baixo, shime, taiko nas estações
roots = [D2, D2, Bb1, Bb1, G1, G1, A1, A1, D2, D2, Bb1, A1]
ost = ['D4', 'A4', 'D5', 'A4', 'Eb5', 'A4', 'D5', 'G4']
for bar in range(12):
    t0 = 9.6 + bar * BAR
    put(bass(roots[bar] * 2, BAR - .05), t0, .5, 0, .05)
    for e in range(8):
        if bar >= 10 and e > 3: continue  # respiro no fim da história
        put(koto(note(ost[(e + bar * 3) % 8]), 1.4, 3500), t0 + e * B / 2, .22 if e % 2 else .3, (-.35 if e % 2 else .35), .35)
    if bar < 11:
        put(shime(), t0 + B, .35, .2, .2); put(shime(), t0 + 3 * B, .35, .2, .2)
        for e in range(8): put(hat(.05), t0 + e * B / 2 + B / 4, .25, -.3, .05)
for i in range(6):
    st = 9.6 + i * 4.8
    put(taiko(1.0), st, .6, 0, .3)
    if i < 5: put(whoosh(.9, True, 250, 5000), st + 4.8 - .75, .45, (-.5 if i % 2 else .5), .2)
for tb in [10.1, 10.5, 10.7, 14.6, 15.0, 15.3, 19.5, 24.3, 29.1, 29.7, 30.0, 34.3]: put(brush(.6), tb, .4, rng.uniform(-.5, .5), .25)
put(pad([note('D3'), note('A3'), note('Eb4')], 28.8, a=3, r=3, cut=1000), 9.6, .25, 0, .4)
mel = [('A4', 0, 1.2), ('Bb4', 1.2, .6), ('A4', 1.8, .6), ('G4', 2.4, 1.8), ('D5', 4.8, 1.2), ('Eb5', 6.0, .6), ('D5', 6.6, .6), ('A4', 7.2, 2.4),
       ('G4', 9.6, 1.2), ('A4', 10.8, .6), ('Bb4', 11.4, .6), ('A4', 12.0, 1.8), ('D4', 14.4, 3.0)]
for n_, o, d in mel: put(shakuhachi(note(n_), d + .2), 19.2 + o, .32, -.1, .55)
put(whoosh(1.0), 37.8, .75, 0, .25); put(gong(5, 110), 38.4, .35, 0, .5)

# 3. a lenda: água, coração de taiko crescendo, riser, impacto no símbolo
put(water(14.2, 700), 38.4, .22, -.2, .1); put(water(10, 2200), 43.0, .2, .25, .1)
put(pad([note('D3'), note('A3')], 19.2, a=3, r=2, cut=700), 38.4, .35, 0, .45)
for bar in range(8):
    t0 = 38.4 + bar * BAR
    if bar >= 2 and bar < 6:
        for bt in ([0, 2] if bar < 4 else [0, 1.5, 2, 3]): put(taiko(.9 + .1 * bar / 6), t0 + bt * B, .45 + bar * .06, 0, .3)
    if bar == 5:
        for e in range(16): put(shime(.15), t0 + e * B / 4, .15 + e * .025, .1, .2)
for n_, tk in [('D4', 38.8), ('A4', 40.0), ('G4', 41.2), ('D5', 42.4), ('Eb5', 44.8), ('A4', 46.0), ('D5', 47.2), ('G5', 48.4)]: put(koto(note(n_), 2.4, 3000), tk, .35, rng.uniform(-.4, .4), .5)
put(riser(2.4), 50.4, .7, 0, .2)
put(impact(3.5, 1.1), 52.8, 1.0, 0, .5); put(shimmer(3.2, 1800), 52.8, .55, 0, .7); put(gong(6, 98), 52.8, .3, 0, .6)
put(brush(.9), 52.9, .55, -.3, .3); put(brush(1.4), 53.4, .6, .3, .3); put(shimmer(2.5, 2600), 55.2, .45, 0, .6)
for n_, tk in [('D5', 53.2), ('A4', 54.4), ('Bb4', 55.6), ('A4', 56.2)]: put(koto(note(n_), 2.6, 3200), tk, .4, 0, .55)
put(pad([note('D3'), note('A3'), note('D4')], 4.8, a=1, r=1.5, cut=1600), 52.8, .4, 0, .5)
put(riser(1.2), 56.4, .55, 0, .2)

# 4. sistema: impacto, palavras-chave, groove completo
put(impact(2.0), 57.6, .9, 0, .4)
for k in range(4): put(taiko(1.1), 57.6 + k * B, .7, 0, .3); put(whoosh(.35, k % 2 == 0, 600, 7000), 57.6 + k * B - .05, .4, (-.4 if k % 2 else .4), .15)
sys_roots = [D2, D2, Bb1, Bb1, G1, A1, D2, D2, Bb1, G1, A1, A1]
for bar in range(10):
    t0 = 60 + bar * BAR
    for bt in [0, 1.5, 2]: put(taiko(.8), t0 + bt * B, .6, 0, .2)
    for bt in [1, 3]: put(clap(), t0 + bt * B, .45, .15, .35)
    for e in range(8): put(hat(.06, e % 4 == 3), t0 + e * B / 2, .3 if e % 2 else .2, -.25, .05)
    for e in range(8): put(bass(sys_roots[bar] * (2 if e % 3 else 4), B / 2 - .02), t0 + e * B / 2, .42, 0, .03)
    for e in range(8): put(koto(note(ost[(e * 3 + bar) % 8]), 1.0, 4200), t0 + e * B / 2, .16, (-.4 if e % 2 else .4), .3)
for tk in [60, 62.4, 64.8, 69.6, 72.6, 73.2, 73.8, 74.4]: put(whoosh(.45, True, 500, 8000), tk - .2, .35, rng.uniform(-.5, .5), .2)
for k in range(4): put(taiko(1.2), 64.8 + k * B, .5, 0, .3)
put(brush(1.0), 69.6, .6, 0, .3)
for k in range(5): put(brush(.5), 70.2 + k * .15, .35, rng.uniform(-.6, .6), .25)
put(shimmer(2.0, 2400), 71.1, .35, 0, .6)
for k in range(16): put(shime(.12), 74.4 + k * B, .2, .3, .15)
for k in range(8): put(clap(.2), 84 + k * B / 2, .2 + k * .04, 0, .3); put(shime(.12), 84 + k * B / 2 + B / 4, .2 + k * .03, -.2, .2)
put(riser(2.4), 84.0, .55, 0, .2)
for k in range(8): put(taiko(.8 + k * .05), 84 + k * B / 2, .4 + k * .05, 0, .25)

# 5. assinatura e créditos
put(impact(3.5, 1.1), 86.4, 1.0, 0, .5); put(shimmer(3.5, 2000), 86.4, .6, 0, .7); put(gong(7, 98), 86.4, .35, 0, .6)
put(pad([note('D3'), note('A3'), note('D4'), note('A4')], 9.6, a=.8, r=4, cut=1500), 86.4, .45, 0, .55)
for n_, o, d in [('A4', .8, 1.0), ('Bb4', 1.8, .6), ('A4', 2.4, .6), ('D5', 3.0, 2.2)]: put(shakuhachi(note(n_), d + .2), 86.4 + o, .38, 0, .6)
put(whoosh(.9), 90.7, .6, 0, .3); put(gong(6, 82), 91.2, .35, 0, .6)
for n_, tk in [('D5', 92.0), ('A4', 92.6), ('G4', 93.2), ('D4', 94.0)]: put(koto(note(n_), 2.8, 2600), tk, .35, 0, .6)

# ------------------------------------------------------------------ reverb e master
def ir(d=2.6, seed=3):
    r = np.random.default_rng(seed); t = tt(d)
    x = r.standard_normal(len(t)) * np.exp(-t * 2.6); x = lp(x, 6000); x[:int(.012 * SR)] = 0
    return x / np.sqrt(np.sum(x ** 2))
wl = signal.fftconvolve(SEND_L, ir(seed=3))[:N]; wr = signal.fftconvolve(SEND_R, ir(seed=5))[:N]
mixL, mixR = L + wl * .9, R + wr * .9
mix = np.stack([mixL, mixR], 1)
mix = hp(mix.T, 28).T
peak = np.max(np.abs(mix)); mix = mix / peak * 1.6
mix = np.tanh(mix) * .89
t = np.arange(N) / SR; mix *= np.minimum(1, t / .05)[:, None] * np.minimum(1, (DUR - t) / 1.2)[:, None]
out = (mix * 32767).astype(np.int16)
import wave
with wave.open(sys.argv[1] if len(sys.argv) > 1 else 'score.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(out.tobytes())
print('ok', out.shape, 'pico antes do limitador', round(float(peak), 2))
