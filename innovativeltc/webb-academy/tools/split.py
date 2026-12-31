import json, re, subprocess, sys, os
def silences(f, d=0.2, noise='-40dB'):
    r = subprocess.run(['ffmpeg','-hide_banner','-i',f,'-af',f'silencedetect=noise={noise}:d={d}','-f','null','-'],capture_output=True,text=True).stderr
    st=[float(x) for x in re.findall(r'silence_start: ([\d.]+)',r)]; en=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',r)]
    return list(zip(st,en))
def dur(f): return float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout)
def bounds(f, n):
    D=dur(f); s=silences(f)
    inner=[x for x in s if x[0]>0.05 and x[1]<D-0.05]
    pick=sorted(sorted(inner,key=lambda x:x[1]-x[0],reverse=True)[:n-1])
    if len(pick)<n-1: raise SystemExit(f'{f}: only {len(pick)} gaps for {n} segments')
    lead = s[0][1] if s and s[0][0]<0.05 else 0
    starts=[lead]+[e for _,e in pick]; ends=[st for st,_ in pick]+[D]
    return [(max(0,a-0.06), min(D,b+0.12)) for a,b in zip(starts,ends)], pick
if __name__=='__main__':
    key, f = sys.argv[1], sys.argv[2]
    lines=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'scripts.json')))[key]
    segs,pick=bounds(f,len(lines))
    clean=lambda t: re.sub(r'\[[^\]]*\]','',t).strip()
    rates=[len(clean(t))/(b-a) for (a,b),(_,t) in zip(segs,lines)]
    med=sorted(rates)[len(rates)//2]
    for (a,b),(i,t),r in zip(segs,lines,rates):
        flag='  <-- CHECK' if (r<med*0.55 or r>med*1.8) and len(clean(t))>12 else ''
        print(f'{i:22s} {a:7.2f}-{b:7.2f} {r:5.1f} c/s {clean(t)[:40]}{flag}')
    if '--cut' in sys.argv:
        out=sys.argv[sys.argv.index('--cut')+1]; os.makedirs(out,exist_ok=True)
        for (a,b),(i,t) in zip(segs,lines):
            subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{a:.3f}','-to',f'{b:.3f}','-i',f,'-ac','1','-b:a','64k',f'{out}/{i}.mp3'],check=True)
