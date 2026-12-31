"""Cut one ElevenLabs take into one clip per line, using the word times from ElevenLabs plus the sound level."""
import json,subprocess,sys,os,re
import numpy as np
SR=24000
def pcm(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar',str(SR),'-f','f32le','-'],capture_output=True).stdout,dtype=np.float32)
def groups(words):
    """word entries between [tags] -> list of (start,end,text), one per line"""
    out=[];cur=[];tag='';intag=False
    for w in words:
        t=w['text']
        if t.startswith('['): intag=True; tag=''
        if intag:
            tag+=t+' '
            if t.endswith(']'):
                intag=False
                if 'pause' in tag and cur: out.append(cur);cur=[]
            continue
        cur.append(w)
    if cur: out.append(cur)
    return [(g[0]['start'],g[-1]['end'],' '.join(x['text'] for x in g)) for g in out]
def env(x,win=0.01):
    n=int(SR*win); m=len(x)//n; return np.sqrt((x[:m*n].reshape(m,n)**2).mean(1)+1e-12)
def bounds(x,gs,pad=(0.04,0.10),th=0.006):
    e=env(x);out=[]
    for k,(a,b,t) in enumerate(gs):
        lo=0 if k==0 else (gs[k-1][1]+a)/2; hi=len(x)/SR if k==len(gs)-1 else (b+gs[k+1][0])/2
        i0,i1=int(lo*100),min(int(hi*100),len(e)); on=np.where(e[i0:i1]>th)[0]
        if len(on)==0: out.append(None);continue
        out.append((max(0,(i0+on[0])/100-pad[0]),min(len(x)/SR,(i0+on[-1]+1)/100+pad[1])))
    return out
def dp(x,texts,th=0.006):
    """No word times: choose the gaps so each piece is about as long as its text, preferring long gaps."""
    e=env(x);on=e>th;sil=[];i=0;n=len(on)
    while i<n:
        if not on[i]:
            j=i
            while j<n and not on[j]: j+=1
            if j-i>=18: sil.append((i/100,j/100))
            i=j
        else: i+=1
    start=sil[0][1] if sil and sil[0][0]<0.05 else 0; inner=[s for s in sil if s[0]>start+0.05]
    if inner and inner[-1][1]>=len(e)/100-0.05: end=inner[-1][0]; inner=inner[:-1]
    else: end=len(e)/100
    starts=[start]+[b for a,b in inner]; ends=[a for a,b in inner]+[end]; m=len(starts); k=len(texts)
    speech=sum(b-a for a,b in zip(starts,ends)); ch=[len(t)+6 for t in texts]; rate=speech/sum(ch)
    INF=1e9; C=[[INF]*(m+1) for _ in range(k+1)]; B=[[0]*(m+1) for _ in range(k+1)]; C[0][0]=0
    for q in range(1,k+1):
        ex=ch[q-1]*rate
        for j in range(q,m+1):
            for i in range(max(q-1,j-9),j):
                if C[q-1][i]>=INF: continue
                d=ends[j-1]-starts[i]; inside=sum(inner[z][1]-inner[z][0] for z in range(i,j-1))
                c=C[q-1][i]+((d-inside*0.5-ex)/ex)**2*1.0+sum(max(0,(inner[z][1]-inner[z][0])-0.45)*6 for z in range(i,j-1))
                if c<C[q][j]: C[q][j]=c;B[q][j]=i
    out=[];j=m
    for q in range(k,0,-1): i=B[q][j]; out.append((max(0,starts[i]-0.04),ends[j-1]+0.10)); j=i
    gaps=[b-a for a,b in inner]; return out[::-1],C[k][m]
