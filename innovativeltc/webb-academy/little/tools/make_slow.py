"""Make the sounding-out clips from the recordings already in audio/. No new recording needed.

1. v_WORD.mp3: each three-sound word said slowly without a break ("caaat"). The sounds that can be held are stretched, and
   stops like c and t keep their speed so they stay crisp. When each sound starts goes in data/slow.json.
2. --vowels: lengthens the short vowel clips (s_a, s_e, s_i, s_o, s_u). Run it only once after cutting new vowel clips.
Run: python3 tools/make_slow.py [--vowels]     Needs ffmpeg, numpy and pocketsphinx (finds where each sound starts).
"""
import json, os, subprocess, sys
import numpy as np
from pocketsphinx import Decoder
from seg import SR, env, pcm
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); AUDIO = f'{ROOT}/audio'
HOLD = dict(AE=.5, EH=.5, IH=.5, AA=.5, AO=.5, AH=.5, S=.5, F=.5, M=.55, N=.55, L=.5, R=.45, V=.5, Z=.5, W=.35, HH=.2)  # seconds, but never more than 3.2 times as long
SHORTER = dict(pen=.36, jet=.36, nut=.42)  # vowel length for words that blur when held longer (checked with a speech recognizer)


def stretch(x, marks):
    """Change the speed along the clip (WSOLA). marks: [(time in, time out)] from start to end."""
    win = int(.032 * SR); hop = win // 2; seek = int(.009 * SR); w = np.hanning(win + 1)[:win]
    tin, tout = np.array(marks).T * SR; n = int(tout[-1]); y = np.zeros(n + win); norm = np.zeros(n + win)
    x = np.concatenate([np.zeros(win), x, np.zeros(2 * win)]); prev = None
    for o in range(0, n, hop):
        p = int(np.interp(o, tout, tin)) + win - hop
        if prev is not None:
            want = x[prev + hop:prev + hop + win]; lo = max(0, p - seek); area = x[lo:p + seek + win]
            if len(want) == win and len(area) > win:
                c = np.correlate(area, want, 'valid'); e = np.convolve(area ** 2, np.ones(win), 'valid'); p = lo + int(np.argmax(c / np.sqrt(e + 1e-6)))
        f = x[p:p + win]; y[o:o + len(f)] += f * w[:len(f)]; norm[o:o + len(f)] += w[:len(f)]; prev = p
    return (y / np.maximum(norm, .3))[:n].astype(np.float32)


def save(x, name):
    x = x * min(.95 / np.abs(x).max(), .12 / np.sqrt((x[np.abs(x) > .005] ** 2).mean()))
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '64k', f'{AUDIO}/{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)


def pcm16(path):
    return subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-af', 'adelay=200,apad=pad_dur=0.2', '-ac', '1', '-ar', '16000', '-f', 's16le', '-'], capture_output=True).stdout


def phones(path, word):
    """[(sound, start, end)] in seconds, for a clip that says word."""
    d = Decoder(samprate=16000, loglevel='FATAL', bestpath=False); raw = pcm16(path); d.set_align_text(word)
    d.start_utt(); d.process_raw(raw, full_utt=True); d.end_utt(); d.set_alignment(); d.start_utt(); d.process_raw(raw, full_utt=True); d.end_utt()
    return [(p.name, p.start / 100 - .2, (p.start + p.duration) / 100 - .2) for w in d.get_alignment() for p in w if p.name != 'SIL']


def slow(word):
    x = pcm(f'{AUDIO}/w_{word}.mp3'); ps = phones(f'{AUDIO}/w_{word}.mp3', word); on = np.where(env(x) > .006)[0]
    a, b = max(0, on[0] / 100 - .02), on[-1] / 100 + .04
    if word.endswith('x'): ps[2:] = [('KS', ps[2][1], ps[-1][2])]  # k and s are one letter here
    assert len(ps) == 3, (word, ps)
    edges = [a, ps[1][1], ps[2][1], max(b, ps[2][1] + .05)]; marks = [(a, 0)]
    for (name, *_), s, e in zip(ps, edges, edges[1:]): marks.append((e, marks[-1][1] + max(e - s, min(SHORTER.get(word, HOLD[name]) if name[0] in 'AEI' else HOLD.get(name, 0), 3.2 * (e - s)))))
    y = stretch(x, marks); y[-int(.03 * SR):] *= np.linspace(1, 0, int(.03 * SR)); save(np.concatenate([y, np.zeros(int(.05 * SR))]), f'v_{word}')
    return [round(o, 2) for _, o in marks[:3]], ps


if __name__ == '__main__':
    times = {}
    for w in json.load(open(f'{ROOT}/data/content.json'))['words']:
        times[w], ps = slow(w); print(w, times[w], [(p, round(s, 2), round(e, 2)) for p, s, e in ps])
    json.dump(times, open(f'{ROOT}/data/slow.json', 'w'))
    if '--vowels' in sys.argv:
        for k in 'aeiou':
            for t in ('', '_2', '_3'):
                x = pcm(f'{AUDIO}/s_{k}{t}.mp3'); on = np.where(env(x) > .006)[0]; x = x[max(0, on[0] * SR // 100 - 200):on[-1] * SR // 100 + SR // 50]; n = len(x) / SR
                save(np.concatenate([stretch(x, [(0, 0), (n, max(n, .65))]), np.zeros(int(.05 * SR))]), f's_{k}{t}')
