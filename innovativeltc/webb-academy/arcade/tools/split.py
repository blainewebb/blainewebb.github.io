"""split.py N...: cut takes/N.mp3 (lines in batches.json, [[game,[[id,words],...]],...]) into clips/<game>/<id>.mp3 at the 1.8 s breaks, even out volume, and check each clip with Whisper."""
import sys,subprocess,re,json,difflib,numpy as np,sherpa_onnx
W='/tmp/whisper/sherpa-onnx-whisper-small.en/small.en-'
B=json.load(open('batches.json'))
OV={} # ov.json: {take: [[wrong cuts],[right cuts]]} fixes a take cut in the wrong place
import os
if os.path.exists('ov.json'): OV=json.load(open('ov.json'))
SR=44100
R=sherpa_onnx.OfflineRecognizer.from_whisper(encoder=W+'encoder.int8.onnx',decoder=W+'decoder.int8.onnx',tokens=W+'tokens.txt',num_threads=2)
NUM={'one':'1','two':'2','three':'3','four':'4','five':'5','six':'6','seven':'7','eight':'8','nine':'9','ten':'10'}
n=lambda s:[NUM.get(w,w) for w in re.sub(r"[^a-z0-9 ]",' ',s.lower().replace('’',"'").replace("'",'').replace(',','')).split()]
def pcm(p,sr): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',p,'-ar',str(sr),'-ac','1','-f','s16le','-'],capture_output=True).stdout,np.int16).astype(np.float32)/32768
for a in sys.argv[1:]:
    g,L=B[int(a)];src=f'takes/{a}.mp3';x=pcm(src,SR)
    h=SR//100;k=len(x)//h;db=20*np.log10(np.sqrt((x[:k*h].reshape(k,h)**2).mean(1))+1e-9);loud=db>-42
    # silent stretches; ignore blips under 60 ms inside one
    idx=np.flatnonzero(loud);runs=[];s=idx[0];e=idx[0]
    for i in idx[1:]:
        if i-e>12: runs.append([s,e]);s=i
        e=i
    runs.append([s,e]);runs=[r for r in runs if r[1]-r[0]>=6]
    gaps=[(runs[i+1][0]-runs[i][1],i) for i in range(len(runs)-1)]
    top=sorted(gaps,reverse=True);need=len(L)-1;cut=sorted(i for _,i in top[:need])
    if a in OV: cut=sorted((set(cut)-set(OV[a][0]))|set(OV[a][1]))
    print(f'## take {a}: {len(x)/SR:.0f}s, need {need} cuts, shortest cut {top[need-1][0]/100:.2f}s, longest inside gap {top[need][0]/100 if len(top)>need else 0:.2f}s')
    st=0
    for j,(id,txt) in enumerate(L):
        en=cut[j] if j<need else len(runs)-1
        b=max(0,runs[st][0]/100-.08);f=min(len(x)/SR,runs[en][1]/100+.22);parts=[];p0=b
        for z in range(st,en):
            g0,g1=runs[z][1]/100,runs[z+1][0]/100
            if g1-g0>.55: parts.append(x[int(p0*SR):int((g0+.3)*SR)]);p0=g1-.2
        parts.append(x[int(p0*SR):int(f*SR)]);seg=np.concatenate(parts);stub=runs[en][1]-runs[en][0]<25 and en>st;st=en+1
        gain=-18.5-20*np.log10(np.sqrt((seg**2).mean()));out=f'clips/{g}/{id}.mp3'
        subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-af',f'volume={gain:.2f}dB,alimiter=limit=0.89:level=disabled','-ac','1','-b:a','64k',out],check=True,input=seg.astype(np.float32).tobytes())
        y=pcm(out,16000);t=R.create_stream();t.accept_waveform(16000,y);R.decode_stream(t)
        A,H=n(txt),n(t.result.text);d=[(' '.join(A[p:q]),' '.join(H[c:e])) for o,p,q,c,e in difflib.SequenceMatcher(None,A,H).get_opcodes() if o!='equal']
        if d or stub: print(f'  {id} {len(seg)/SR:.1f}s',d,'SHORT END' if stub else '')
