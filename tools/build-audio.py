"""Bakes the sound set from CC0 recordings (see CREDITS.md) and the voice takes from build-voice.py.
python tools/build-audio.py <recordings dir> <voice wav dir> <out dir>   needs ffmpeg, numpy
Writes sfx.bin, voice.bin (uint32 json length, json index, mp3 data), one mp3 per music track, and src/voice-dur.js."""
import sys, os, json, subprocess, struct, io, wave, numpy as np
from concurrent.futures import ThreadPoolExecutor
SRC, VO, OUT = sys.argv[1:4]; SR = 32000; rng = np.random.default_rng(7); F = {}
for d, _, l in os.walk(SRC):
    if '__MACOSX' in d or d.endswith('/ogg'): continue
    for x in l:
        if x.lower().endswith(('.wav', '.ogg', '.mp3', '.flac')) and not x.startswith('._'): F.setdefault(('loop_' if '30-cc0' in d else '') + os.path.splitext(x)[0].replace('sfx100v2_', 'v2_'), os.path.join(d, x))
C = {}
def raw(p, sr=SR, ch=1):
    k = (p, sr, ch)
    if k not in C: C[k] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64).reshape(-1, ch)
    return C[k].copy()
def filt(a, lo=0, hi=0, sr=SR):
    n = len(a); f = np.fft.rfftfreq(n + sr // 2, 1 / sr); X = np.fft.rfft(a, n + sr // 2)
    if hi: X *= 1 / np.sqrt(1 + (f / hi) ** 6)
    if lo: X *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** 6)
    return np.fft.irfft(X)[:n]
def trim(a, th=.012):
    m = np.abs(a).max() or 1; q = np.where(np.abs(a) > m * th)[0]; return a[max(0, q[0] - 60):q[-1] + 1] if len(q) else a
def segs(a, gap=.12, th=.05):
    w = SR // 100; e = np.array([np.abs(a[i:i + w]).max() for i in range(0, len(a) - w, w)]); on = e > e.max() * th; out = []; s = None; q = 0
    for i, v in enumerate(on):
        if v: s = i if s is None else s; q = 0
        elif s is not None:
            q += 1
            if q > gap * 100: out.append(a[max(0, s * w - 80):(i - q + 2) * w]); s = None
    if s is not None: out.append(a[s * w:])
    return [x for x in out if len(x) > SR * .08]
def hits(a, need=.45, sep=.3):   # one-shot takes from a file with several bangs
    w = SR // 200; e = np.array([np.abs(a[i:i + w]).max() for i in range(0, len(a) - w, w)]); P = []
    for i in np.where(e > e.max() * need)[0]:
        if not P or i * w - P[-1] > sep * SR: P.append(i * w)
    return [a[max(0, s - 160):min(len(a), (P[k + 1] - 400) if k + 1 < len(P) else len(a), s + SR)] for k, s in enumerate(P)]
def lay(name, g=0, p=1, at=0, lo=0, hi=0, s=0, d=0, seg=None, fi=0, fo=0, rev=0):
    a = raw(F[name])[:, 0]; a = trim(a) if not s else a
    if seg is not None: l = hits(a); a = l[seg % len(l)]
    a = a[int(s * SR):]
    if d: a = a[:int(d * SR)]
    if p != 1: a = np.interp(np.arange(0, len(a) - 1, p), np.arange(len(a)), a)
    if rev: a = a[::-1].copy()
    if lo or hi: a = filt(a, lo, hi)
    a = a / (np.abs(a).max() or 1) * 10 ** (g / 20)
    if fi: n = min(len(a), int(fi * SR)); a[:n] *= np.linspace(0, 1, n) ** 1.5
    n = min(len(a), int((fo or .02) * SR)); a[-n:] *= np.linspace(1, 0, n); return at, a
def mix(*L):
    n = max(int(at * SR) + len(a) for at, a in L); o = np.zeros(n)
    for at, a in L: i = int(at * SR); o[i:i + len(a)] += a
    return o
def tone(fn, d, g=0, at=0):
    t = np.arange(int(d * SR)) / SR; return at, fn(t) * 10 ** (g / 20)
def space(a, t=2.2, wet=.5, hi=2600):   # a long concrete hall, for things heard far away
    n = int(t * SR); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / SR * 3.2 / t * 2); ir = filt(ir, 60, hi); ir /= np.sqrt((ir ** 2).sum()); b = np.convolve(a, ir[:SR // 50], 'same') * 0
    N = len(a) + n; w = np.fft.irfft(np.fft.rfft(a, N) * np.fft.rfft(ir, N), N); o = np.zeros(N); o[:len(a)] = a * (1 - wet); return o + w * wet
def level(a, db):   # loudness of the active part, soft peak ceiling
    a = a - a.mean(); w = SR // 50; e = np.sqrt(np.array([(a[i:i + w] ** 2).mean() for i in range(0, max(1, len(a) - w), w)] or [1e-9])); act = e[e > e.max() * .18]; a = a * 10 ** (db / 20) / (np.sqrt((act ** 2).mean()) or 1); return np.tanh(a / .84) * .84
def loop(a, xf=.6, sr=SR):   # crossfade the tail into the head, then pad circularly so encoder delay never clicks
    n = int(xf * sr); f = np.sqrt(np.linspace(0, 1, n)); f = f if a.ndim == 1 else f[:, None]; b = a[:-n].copy(); b[:n] = b[:n] * f + a[-n:] * f[::-1]; p = int(.1 * sr); return np.concatenate([b[-p:], b, b[:p]])
def mp3(a, br, sr=SR):
    ch = 1 if a.ndim == 1 else a.shape[1]; return subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, '-f', 'mp3', '-'], input=a.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
S = {}
def snd(name, db, *v): S[name] = [level(np.asarray(a), db) for a in v]
R6 = ['Fantozzi-StoneL1', 'Fantozzi-StoneR1', 'Fantozzi-StoneL2', 'Fantozzi-StoneR2', 'Fantozzi-StoneL3', 'Fantozzi-StoneR3']; Y = lambda k, i: f'{k}{i:02}'
# ---- feet: one take per foot, never the same twice in a row ----
snd('step_hard', -20, *[mix(lay(s), lay('stomp_01', -9, 1.1, hi=300)) for s in R6])
snd('step_metal', -19, *[mix(lay(s, -3), lay(m, -7, .8, at=.01, hi=3800, fo=.1)) for s, m in zip(R6, ['v2_metal_02', 'v2_metal_03', 'v2_metal_06', 'v2_metal_04', 'metal_02', 'metal_03'])])
snd('step_soft', -25, *[mix(lay(s, hi=900), lay(f'step_cloth{i % 4 + 1}', -8, hi=2500)) for i, s in enumerate(R6)])
snd('step_snow', -20, *[mix(lay(f'Corsica_S-Walking_on_snow_covered_gravel_and_ice_{i:02}')) for i in (2, 4, 6, 8, 10, 12, 14, 16)])
snd('step_wet', -21, *[mix(lay(s, -4), lay(f'v2_footstep_wet_0{i % 3 + 1}')) for i, s in enumerate(R6[:6])])
snd('step_heavy', -15, *[mix(lay(f'v2_footstep_0{i % 2 + 1}', p=.62 + i * .03), lay('stomp_01', -1, .6 + i * .02, hi=260), lay(f'wood_cracking_0{i + 1}', -13, .6, at=.05)) for i in range(4)])
snd('step_claw', -24, *[mix(lay(f'metal_steps_{i:02}', p=.8), lay(f'metal_steps_{i + 9:02}', -4, .9, at=.05), lay(f'v2_stones_0{i % 3 + 1}', -14, 1.3)) for i in (1, 3, 5, 7, 9, 11)])
snd('step_bare', -21, *[mix(lay(s, p=.7, hi=1300), lay(f'slime_0{i + 1}', -13, .8)) for i, s in enumerate(R6[:4])])
snd('cloth', -31, *[mix(lay(f'step_cloth{i}', p=.55)) for i in (1, 2, 3, 4)])
# ---- doors and machinery ----
snd('door_open', -17, *[mix(lay('v2_air_02', -8, hi=5000), lay('metal_open_01', 0, p), lay('metal_slam_01', -5, .7, at=.5, hi=1800), lay('loop_machine_05', -12, .8, fi=.05, fo=.3)) for p in (1, .9, .82)])
snd('door_close', -16, *[mix(lay('metal_close_01', -2, p), lay('metal_slam_01', 0, .72, at=.46), lay('stomp_01', -2, .6, at=.47, hi=200), lay('v2_air_03', -10, at=.6)) for p in (1, .9, .82)])
snd('door_heavy', -15, mix(lay('old_elevator_door'), lay('metal_slam_01', -2, .55, at=1.9), lay('stomp_01', 0, .5, at=1.9, hi=180)))
snd('unlock', -17, mix(lay('lock_open_01'), lay('metal_hit_04', -3, .7, at=.28)), mix(lay('v2_lock_open_01'), lay('metal_hit_02', -3, .7, at=.25)))
snd('lever', -16, mix(lay('switch on'), lay('metal_slam_01', -8, .8, at=.05)), mix(lay('switch off'), lay('metal_slam_01', -8, .9, at=.05)))
snd('click', -23, mix(lay('v2_switch_01')), mix(lay('v2_switch_02')), mix(lay('switch_01')))
snd('charge', -20, *[mix(lay(f'metal_button_press{i}'), lay('continuousspark', -12, .7, at=.1)) for i in (1, 2)], mix(lay('mechanical2')))
snd('spark', -17, mix(*[lay(['spark', 'continuousspark'][i % 2], -i * 1.3, .8 + .13 * (i % 4), at=[0, .11, .2, .37, .45, .7, .78][i], lo=500) for i in range(7)], lay('switch off', -6)))
snd('steam', -19, mix(lay('v2_air_01', p=.8, lo=300), lay('loop_noise_01', -9, at=.2, d=3.2, fi=.3, fo=1.4, lo=900), lay('spring_06', -14, .8)))
snd('release', -13, mix(lay('metal_slam_01', 0, .8), lay('metal_hit_01', -3, .6, at=.04), lay('spring_02', -8, .6, at=.05), lay('v2_air_02', -5, at=.12)))
snd('poweroff', -13, mix(lay('switch off', 0, .8), lay('MachinePowerOff', 0, .8, at=.12), lay('stomp_01', 0, .45, hi=160), lay('NenadSimic_-_Muffled_Distant_Explosion', -9, at=.2)))
snd('poweron', -15, mix(lay('switch on', 0, .8), lay('generator_loop', -3, .6, at=.3, d=3.2, fi=2.2, fo=.8), lay('generator_loop', -8, 1, at=1, d=2.4, fi=1.5, fo=.8), *[lay('v2_switch_02', -9, .7, at=.7 + i * .23) for i in range(5)]))
snd('lift', -13, mix(lay('low-rumbling-176033', -3, 1, d=3.6, fi=.5, fo=1), lay('old_elevator_door', 0, .85, at=.7), lay('metal_slam_01', 0, .5, at=3)))
snd('decoy', -13, space(mix(*[lay('loop_alarm_03', 0, 1.1, at=i * .5, d=.42, lo=350, hi=3800) for i in range(4)]), 1.4, .35))
snd('wheels', -19, loop(mix(*[lay('loop_rolling', -2, .72 + .05 * (i % 3), at=i * 1.05, fi=.1, fo=.3) for i in range(5)], *[lay(f'wood_squeak_0{i % 2 + 1}', -7, .75 + .06 * i, at=.4 + i * 1.25) for i in range(4)]), .5))
snd('chairturn', -20, mix(lay('loop_rolling', -3, .6, fi=.3, fo=.4), lay('wood_squeak_02', -3, .6, at=.5), lay('metal_steps_05', -8, .5, at=1.1)))
snd('can', -17, *[mix(lay('metal_falling_02', p=p, lo=400), lay('pot_01', -4, 1.6)) for p in (1.35, 1.5, 1.7)])
snd('drop', -20, mix(lay('metal_falling_01')), mix(lay('metal_falling_02')))
snd('beep', -23, mix(tone(lambda t: np.sin(6.283 * 1180 * t) * np.minimum(1, t * 300) * (t < .07), .08), tone(lambda t: np.sin(6.283 * 1570 * t) * np.minimum(1, t * 300) * np.exp(-t * 9), .22, at=.09), lay('v2_switch_01', -14)))
snd('denied', -21, filt(mix(*[tone(lambda t: np.sign(np.sin(6.283 * 128 * t)) * np.minimum(1, t * 200) * np.minimum(1, (.13 - t) * 100), .13, at=i * .19) for i in range(2)], lay('v2_switch_02', -4)), 180, 2300))
# ---- hands ----
snd('pickup', -22, mix(lay('v2_items_01'), lay('step_cloth1', -8)), mix(lay('v2_items_02'), lay('step_cloth2', -8)), mix(lay('metal_interaction2', p=1.1), lay('step_cloth3', -8)))
snd('paper', -21, *[mix(lay(f'paper_0{i}')) for i in (1, 2, 3, 4)]); snd('tape', -20, mix(lay('tape_recorder_opening'), lay('tape_recorder_closing', at=.8)))
snd('med', -22, mix(lay('step_cloth1', 0, .5), lay('step_cloth3', 0, .5, at=.3), lay('paper_02', -4, at=.45), lay('keys_01', -11, at=.1), lay('step_cloth2', -2, .5, at=.8)))
snd('shot', -9, *[mix(lay('22_Magnum', seg=i, hi=9000), lay('Black_Powder', -5, .8, seg=i, hi=2400), lay('stomp_01', 1, .55, hi=220)) for i in range(3)])
snd('body', -15, mix(lay('stomp_01', 0, .7), lay('wood_falling_05', -7, .7, hi=1200), lay('step_cloth1', -5, .5)), mix(lay('stomp_01', 0, .8), lay('wood_falling_06', -7, .7, hi=1200)))
g = [x for x in segs(trim(raw(F['death_pain_grunts'])[:, 0]), .2) if .2 < len(x) / SR < 1.3]
assert len(g) > 6, len(g)
snd('hurt', -16, *[mix((0, x / np.abs(x).max()), lay('v2_hit_01', -4, .8)) for x in g[1:7]])
# ---- the things in the building ----
snd('tenant_call', -19, *[space(mix(lay('Demon Call One Voice', 0, p, s=s, d=4, fi=.8, fo=1.4), lay('Children Spirit Sounds', -12, .55, s=s2, d=2.4, fi=.6, fo=.9)), 1.6, .4) for p, s, s2 in ((.8, .5, .2), (.72, 5, 1.4), (.88, 9.4, 4))])
snd('atk_tenant', -10, *[mix(lay('Spirit Shout', 0, p), lay('roar_05', -4, .6), lay('scream_01', -8, .55), lay('v2_hit_01', 0, .6, at=.25), lay('stomp_01', 0, .6, at=.25)) for p in (.72, .85)])
snd('hurt_tenant', -13, mix(lay('Dieing pixie', 0, .5), lay('Dieing Beast', -4, .7)), mix(lay('Pixie', 0, .42), lay('Beast Growl 3', -5, .8, fo=.6)))
snd('skein_call', -20, *[mix(*[lay(f'bug_{(i * 3 + j) % 13 + 1:02}', -j * 1.2, .62 + .07 * ((i + j) % 4), at=j * .17 + .05 * (i * j % 3)) for j in range(6)], lay(f'metal_steps_{i + 3:02}', -8, .5)) for i in range(5)])
snd('skein_alert', -13, *[mix(lay('insectoralien', 0, p, hi=7000), *[lay(f'bug_{j + 1:02}', -4, .9, at=.5 + j * .06) for j in range(6)]) for p in (.62, .75)])
snd('atk_skein', -10, *[mix(lay('insectoralien', -2, p), lay('attack_04', 0, .8), lay('Yucky Beast 5', -2, .8), lay('v2_hit_02', 0, .7, at=.2)) for p in (1, .85)]); snd('hurt_skein', -13, mix(lay('insectoralien', 0, 1.25), lay('die_04', -3, .8)))
snd('colleague_call', -18, *[space(mix(lay('ghostbreath', 0, p, hi=3000), lay(m, -7, .6, at=.4, hi=900)), 1.4, .3) for p, m in ((.7, 'Beast Growl 4'), (.6, 'Beast Growl 2'), (.8, 'Demon Growl'))])
snd('atk_colleague', -11, mix(lay('Beast Growl 5', 0, .6, d=2), lay('monster_19', -3, .6), lay('wood_breaking_01', -4, .6, at=.3), lay('v2_hit_01', 0, .5, at=.3))); snd('hurt_colleague', -14, mix(lay('monster_20', 0, .55), lay('v2_air_01', -10)))
snd('atk_chair', -10, mix(lay('loop_rolling', -4, .8, fo=.2), lay('metal_slam_01', 0, .7, at=.7), lay('Demon Call', -3, .8, at=.7, d=2, fo=1.4), lay('stomp_01', 0, .45, at=.7)))
snd('ice', -24, *[mix(lay(f'wood_cracking_0{i}', p=.55), lay(f'glass_0{i}', -9, .6, at=.1), lay('v2_glass_05', -14, .5, at=.2)) for i in (1, 2, 3)])
# ---- the body ----
snd('heart', -17, loop(np.pad(mix(lay('stomp_01', 0, .62, at=.02, hi=130), lay('stomp_01', -4, .72, at=.30, hi=140)), (0, int(.62 * SR))), .05)); snd('breath', -27, loop(mix(lay('ghostbreath', 0, 2.4, s=.3, d=2.6, lo=200, fi=.2, fo=.3), lay('ghostbreath', -4, 1.9, at=1.25, s=.5, d=2.1, lo=150, fi=.25, fo=.4), tone(lambda t: t * 0, 2.6)), .08))
snd('gasp', -19, mix(lay('human_02')), mix(lay('human_05')))
# ---- scares ----
snd('sting', -9, mix(lay('stomp_01', 1, .4, hi=140), lay('metal_slam_01', -2, .5), lay('Spirit Shout', -5, .5), lay('horror_effect2', -1, 1.3, s=0, d=5, fo=3.5), lay('gong_02', -6, .4)), mix(lay('stomp_01', 1, .4, hi=140), lay('metal_12', -2, .5), lay('scream_02', -8, .42), lay('horror_effect1', 0, 1.2, s=1, d=5, fo=3.5)))
snd('riser', -14, mix(lay('horror_effect1', 0, 1.1, s=2, d=3.4, rev=1, fi=2.6, fo=.04), lay('gong_01', -6, .4, rev=1, at=.2, fi=1.5, fo=.03))); snd('boom', -10, mix(lay('NenadSimic_-_Muffled_Distant_Explosion', 0, .8), lay('cave_in_-_starninjas_0', -6, .7, at=.1, fo=2), lay('stomp_01', 1, .35, hi=120)))
snd('thud', -14, mix(lay('stomp_01', 0, .4, hi=150), lay('gong_02', -9, .35, hi=700, fo=1)))
snd('far', -23, *[space(mix(lay(n, 0, p, hi=h)), 3, .82, 1500) for n, p, h in (('metal_falling_01', .7, 2500), ('metal_12', .5, 1800), ('door_01', .7, 1600), ('spring_01', .45, 1800), ('metal_slam_01', .5, 1500), ('clank1', .6, 2200), ('rattle1', .55, 1800), ('gong_01', .4, 1200), ('door_02', .6, 1500))])
snd('far_dark', -23, *[space(mix(lay(n, 0, p, hi=h, d=3, fi=.1, fo=.5)), 3.4, .88, 1300) for n, p, h in (('scream_02', .55, 1500), ('Children Spirit Sounds', .6, 1800), ('Demon Call One Voice', .6, 900), ('howl', .45, 1200), ('Beast Growl 2', .7, 800), ('human_06', .6, 1400))])
snd('quake', -15, mix(lay('cave_in_-_starninjas_0', 0, .7), lay('low-rumbling-176033', -2, 1, d=4, fi=.2, fo=2)))
# ---- beds ----
B = lambda n, s, d, **k: loop(lay(n, 0, s=s, d=d, fo=.001, **k)[1], 1.2)
snd('hum', -28, B('v2_loop_ambient_01', 0, 10, hi=900)); snd('vent', -27, B('wind2', 5, 20, hi=520)); snd('engine', -17, B('generator_loop', 0, 21.5)); snd('wind', -21, B('wind1', 4, 26)); snd('static', -26, B('loop_noise_01', 0, 7)); snd('alarm', -21, loop(np.pad(space(lay('loop_alarm_01', 0, .8, hi=2400)[1], 1.6, .55), (0, SR // 3)), .3)); snd('water', -24, B('v2_loop_water_02', 0, 8.6))
snd('bed_hall', -26, B('dungeon_ambient_1_0', 10, 40, hi=3500)); snd('bed_tech', -24, B('Factory', 20, 40, hi=4000)); snd('bed_cold', -23, B('dark_cavern_ambient_001', 10, 44)); snd('bed_dark', -24, B('atmoseerie02.mp3', 0, 19.8)); snd('fire', -20, B('v2_loop_ambient_04', 0, 10)); snd('rumble', -18, B('low-rumbling-176033', 1, 21))
# ---- write ----
def pack(path, items):
    idx, buf, o = {}, [], 0
    for k, b, m in items: idx[k] = [o, len(b), *m]; o += len(b); buf.append(b)
    j = json.dumps(idx, separators=(',', ':')).encode(); open(path, 'wb').write(struct.pack('<I', len(j)) + j + b''.join(buf)); print(os.path.basename(path), len(items), 'clips', round((o + len(j)) / 1e6, 2), 'MB')
LOOPS = {'wheels', 'heart', 'breath', 'hum', 'vent', 'engine', 'wind', 'static', 'alarm', 'water', 'bed_hall', 'bed_tech', 'bed_cold', 'bed_dark', 'fire', 'rumble'}
with ThreadPoolExecutor(6) as ex:
    it = [(f'{k}.{i}', a, k) for k, v in S.items() for i, a in enumerate(v)]; enc = list(ex.map(lambda q: mp3(q[1], '64k' if q[2] in LOOPS or len(q[1]) > SR * 2 else '80k'), it)); pack(OUT + '/sfx.bin', [(n, b, [round(len(a) / SR - .2, 4)] if k in LOOPS else []) for (n, a, k), b in zip(it, enc)])
    # voices: same loudness for everyone, gentle compression, no clipping
    keys = sorted(f[:-4] for f in os.listdir(VO) if f.endswith('.wav')); AF = 'highpass=f=75,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=0.09:ratio=3.2:attack=6:release=120:makeup=2,loudnorm=I=-17:TP=-2:LRA=7,aresample=24000'
    vo = list(ex.map(lambda k: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{VO}/{k}.wav', '-af', AF, '-ac', '1', '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32), keys)); pack(OUT + '/voice.bin', [(k, b, []) for k, b in zip(keys, ex.map(lambda a: mp3(a, '48k', 24000), vo))])
    open('src/voice-dur.js', 'w').write('// Length of every spoken take in seconds, written by tools/build-audio.py. The simulation times subtitles from it.\nexport const VOICE = ' + json.dumps({k: round(len(a) / 24000, 2) for k, a in zip(keys, vo)}, separators=(',', ':')) + ';\n')
    M = {'menu': ('The_Surreal_Truth', 0, 57), 'explore': ('Infestation_in_the_Control_Room', 0, 47), 'dark': ('sector_0', 0, 56), 'tension': ('tension_loop', 0, 62), 'chase': ('urgent_0', 0, 56.5), 'cine': ('dark_cavern_ambient_002', 20, 60), 'final': ('transmission_1', 0, 70), 'ruin': ('The_Depths_of_Hell', 0, 58.5), 'hope': ('at_the_end_of_hope_0', 0, 90), 'grief': ('haunting_piano_0', 0, 57)}
    def mus(kv):
        k, (n, s, d) = kv; a = raw(F[n], 32000, 2)[int(s * 32000):int((s + d) * 32000)]; a = a * 10 ** (-20 / 20) / np.sqrt((a ** 2).mean()); a = np.tanh(a / .8) * .8; b = loop(a, 2.5); open(f'{OUT}/m_{k}.mp3', 'wb').write(mp3(b, '88k')); return k, round(len(b) / 32000 - .2, 3)
    json.dump(dict(ex.map(mus, M.items())), open(OUT + '/music.json', 'w'))
for k in S: assert max(np.abs(a).max() for a in S[k]) < .85, k
