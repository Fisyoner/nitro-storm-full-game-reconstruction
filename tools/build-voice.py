"""Voices every English line with Kokoro (Apache-2.0) and checks it by transcribing it back.
python tools/build-voice.py <kokoro dir> <lines.json> <out dir> <part> <parts> [keys]   needs: pip install sherpa-onnx numpy soundfile"""
import sys, json, re, os, numpy as np, soundfile as sf, sherpa_onnx as so
M, LINES, OUT, PART, PARTS = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); ONLY = sys.argv[6].split(',') if len(sys.argv) > 6 else None
SID = {'vorn': 26, 'kaya': 14, 'deniz': 16, 'sorel': 21, '': 27, 'guard': 13}; SPEED = {'vorn': .86, 'kaya': 1.03, 'deniz': .95, 'sorel': .95, '': .86, 'guard': 1.12}
TAPE = {'tape1': (13, 1.0), 'tape2': (21, .88), 'tape3': (11, .97), 'tape4': (19, .82), 'tape5': (20, .9)}
# delivery: urgent lines run faster, broken ones slower
FAST = {'hot': 1.2, 'got1': 1.15, 'rel1': 1.12, 'br2': 1.06, 'gal2': 1.08, 'free1': 1.1, 'fc1': 1.12, 'fc2': 1.14, 'ft2': 1.2, 'down': 1.1, 'br1': 1.12, 'pow3': .92, 'wake2': .86, 'sitD': .78, 'sitK': 1.02, 'kdown': .84, 'e_c4': .84, 'e_t2': .88, 'v4': .84, 'vKill': .78, 'gal3': .95, 'wake1': 1.05, 'c_wait': .94, 'thanks': .95, 'ref1': .92, 'fin2': .92}
# spoken spelling only; the script itself is unchanged
SAY = [(r'04:12', 'four twelve')]
t = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(kokoro=so.OfflineTtsKokoroModelConfig(model=M + '/model.onnx', voices=M + '/voices.bin', tokens=M + '/tokens.txt', data_dir=M + '/espeak-ng-data', lexicon=M + '/lexicon-us-en.txt,' + os.path.join(os.path.dirname(__file__), 'voice-lexicon.txt')), num_threads=1), max_num_sentences=1))
for i, (k, who, text) in enumerate(LINES):
    if (ONLY and k not in ONLY) or i % PARTS != PART: continue
    sid, sp = TAPE.get(k) or (SID[who], SPEED[who] * FAST.get(k, 1)); s = text.split(' {')[0].rstrip(':')
    for a, b in SAY: s = re.sub(a, b, s)
    # a real breath between sentences instead of the model's flat join
    out, gap = [], .34 / sp if who in ('vorn', '') or k in TAPE else .2 / sp
    for part in re.split(r'(?<=[.!?])\s+', s):
        a = t.generate(part, sid=sid, speed=sp); w = np.array(a.samples, dtype=np.float32); q = np.where(np.abs(w) > .012)[0]
        if len(q): w = w[max(0, q[0] - 500):q[-1] + 1400]
        w[-600:] *= np.linspace(1, 0, 600); out += [w, np.zeros(int(gap * a.sample_rate), np.float32)]
    sf.write(f'{OUT}/{k}.wav', np.concatenate(out[:-1]), a.sample_rate)
