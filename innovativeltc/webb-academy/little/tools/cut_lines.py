"""Cut the spoken-line takes. Run in a folder holding b01.mp3 with b01.json (ElevenLabs word times, or []) and so on."""
import sys,json,os,subprocess
from seg import *
L=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); B=json.load(open(L+'/tools/batches.json')); bad=0
for k,b in B.items():
    x=pcm(k+'.mp3'); W=json.load(open(k+'.json')); tx=[re.sub(r'\[.*?\]','',t).strip() for _,t in b]
    if W:
        gs=groups(W)
        if len(gs)!=len(b): print(k,'MISMATCH',len(gs),len(b)); bad+=1; continue
        bds=bounds(x,gs)
    else: bds,cost=dp(x,tx); gs=[(0,0,t) for t in tx]; print(k,'dp cost',round(cost,2))
    for (i,t),bd,g in zip(b,bds,gs):
        want=re.sub(r'\[.*?\]','',t).strip()
        if re.sub(r'\W','',want.lower())!=re.sub(r'\W','',g[2].lower()): print('text?',i,want,'|',g[2])
        if not bd: print('silent',i); continue
        d=bd[1]-bd[0]; r=len(want)/d
        if d>9 or d<0.25 or (r<6 or r>22) and len(want)>12: print('check',k,i,round(d,2),want)
        s=x[int(bd[0]*SR):int(bd[1]*SR)].copy(); f=int(.012*SR); s[:f]*=np.linspace(0,1,f); s[-f*3:]*=np.linspace(1,0,f*3)
        s*=min(0.95/abs(s).max(), 0.11/np.sqrt((s[np.abs(s)>.01]**2).mean()))
        subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','56k',f'{L}/audio/{i}.mp3'],input=s.astype(np.float32).tobytes(),check=True)
print(len(os.listdir(L+'/audio')),'files',bad)
