"""Radio bulletins: espeak-ng -> narrow band, drift, crackle -> ogg."""
import re, subprocess, sys, numpy as np, os
from scipy import signal
from scipy.io import wavfile
here = os.path.dirname(os.path.abspath(__file__)); G = here + '/../game'
tmp = sys.argv[1]; SR = 32000
for ln in open(G + '/story/strings.txt', encoding='utf8'):
    m = re.match(r'(r_\d) = (.*?) \|\| (.*)', ln)
    if not m: continue
    n = int(m[1][2:])
    for lang, txt in (('tr', m[2]), ('en', m[3])):
        w = f'{tmp}/{m[1]}_{lang}.wav'
        subprocess.run(['espeak-ng', '-v', lang + '+m3', '-s', '128' if n < 9 else '105', '-p', '28' if n < 9 else '12', '-g', '6', '-w', w, txt], check=True)
        sr, x = wavfile.read(w); x = signal.resample_poly(x / 32768., SR, sr)
        t = np.arange(len(x)); d = 25 * np.sin(t / SR * 2 * np.pi * .37) + 9 * np.sin(t / SR * 2 * np.pi * 3.1)
        x = np.interp(t + d, t, x)
        x = np.concatenate([np.zeros(SR // 2), x, np.zeros(SR)])
        x = signal.sosfilt(signal.butter(4, [320, 2900], 'band', fs=SR, output='sos'), x)
        x = np.tanh(x / np.abs(x).max() * 3.2) * .5
        e = signal.fftconvolve(x, np.r_[np.zeros(1300), np.exp(-np.arange(5000) / 1100) * np.random.default_rng(3).normal(size=5000)])[:len(x)]
        x += e / np.abs(e).max() * .12
        r = np.random.default_rng(n); nz = signal.sosfilt(signal.butter(2, [500, 5000], 'band', fs=SR, output='sos'), r.normal(size=len(x)))
        fade = .5 + .5 * np.sin(np.arange(len(x)) / SR * .9 + n) ** 2
        x = x * (.75 + .25 * fade) + nz * .022 * (1.6 - fade)
        for p in r.integers(0, len(x) - 400, len(x) // 9000): x[p:p + 60] += r.normal(size=60) * .25 * np.exp(-np.arange(60) / 14)
        wavfile.write(w, SR, (np.clip(x * 1.3, -1, 1) * 30000).astype('int16'))
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libvorbis', '-q:a', '1', f'{G}/snd/{m[1]}_{lang}.ogg'], check=True)
