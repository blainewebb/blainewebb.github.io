"""Letter sounds: cut each take, trim the added 'uh' from stop sounds, measure what is left.
Run in a folder holding pa1..3 and pb1..3 (.mp3 takes with .json word times)."""
from seg import *
OUT=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'audio')
A='s m f n l r v z a e i o u'.split(); Bk='p t c h b d g j w y q x'.split()
def voiced(x,w=0.02,h=0.005):
    n=int(SR*w);s=int(SR*h);o=[]
    for i in range(0,len(x)-2*n,s):
        f=x[i:i+2*n]-x[i:i+2*n].mean(); en=np.sqrt((f**2).mean()); ac=np.correlate(f,f,'full')[len(f)-1:]
        lo,hi=int(SR/450),int(SR/130); p=ac[lo:hi].max()/(ac[0]+1e-9) if en>.004 else 0; o.append((p,en))
    return np.array(o)
def cen(s):
    S=np.abs(np.fft.rfft(s*np.hanning(len(s))))**2;f=np.fft.rfftfreq(len(s),1/SR); return (S*f).sum()/(S.sum()+1e-9)
def blob(x,bd,g):
    e=env(x);i0,i1=int(bd[0]*100),min(len(e),int(bd[1]*100)); on=np.where(e[i0:i1]>.006)[0]+i0; bl=[]
    for i in on:
        if bl and i-bl[-1][1]<=8: bl[-1][1]=i
        else: bl.append([i,i])
    sc=lambda b: max(0,min(b[1]/100,g[1]+.1)-max(b[0]/100,g[0]-.1))*(e[b[0]:b[1]+1]**2).mean()**.25
    b=max(bl,key=sc); return max(0,b[0]/100-.02),b[1]/100+.05
def formants(s):
    s=s[len(s)//4:len(s)//2]; import numpy.linalg as la
    d=np.append(s[0],s[1:]-.97*s[:-1])[::2] if 0 else s; p=26; d=np.append(d[0],d[1:]-.95*d[:-1])*np.hamming(len(d))
    r=np.correlate(d,d,'full')[len(d)-1:][:p+1]; R=np.array([[r[abs(i-j)] for j in range(p)] for i in range(p)])+np.eye(p)*r[0]*1e-6; a=la.solve(R,r[1:])
    z=np.roots(np.concatenate([[1],-a])); z=z[z.imag>0]; f=np.angle(z)*SR/2/np.pi; bw=-np.log(abs(z))*SR/np.pi; return [int(v) for v,w in sorted(zip(f,bw)) if 250<v<4000 and w<500][:3]
rep={}
for tk,(pa,pb) in enumerate([('pa1','pb1'),('pa2','pb2'),('pa3','pb3')],1):
    for nm,ks in ((pa,A),(pb,Bk)):
        x=pcm(nm+'.mp3');gs=groups(json.load(open(nm+'.json')));assert len(gs)==len(ks)
        for k,bd in zip(ks,bounds(x,gs,pad=(.02,.06),th=.004)):
            if not bd: print('silent',nm,k);continue
            bd=blob(x,bd,gs[ks.index(k)]); s=x[int(bd[0]*SR):int(bd[1]*SR)].copy(); full=len(s)/SR; v=voiced(s); on=np.where(v[:,0]>.6)[0]; vs=on[0]*.005 if len(on) else None
            keep=None
            if k in 'ptch' and vs is not None: keep=vs+0.03      # breathy part only, almost none of the vowel
            elif k in 'bdg' and vs is not None: 
                loud=np.argmax(v[:,1]>v[:,1].max()*.5)*.005; keep=loud+0.10
            elif k in 'jwyq' : loud=np.argmax(v[:,1]>v[:,1].max()*.5)*.005; keep=max(loud+.12,(vs or 0)+.12)
            if keep and keep>0.05: s=s[:int(keep*SR)]
            f=min(len(s)//4,int(.03*SR)); s[-f:]*=np.linspace(1,0,f)**1.5; g=int(.004*SR); s[:g]*=np.linspace(0,1,g)
            s*=min(.95/abs(s).max(),.12/np.sqrt((s[np.abs(s)>.005]**2).mean())); s=np.concatenate([s,np.zeros(int(.05*SR),np.float32)])
            subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-b:a','64k',f'{OUT}/s_{k}{"" if tk==1 else "_"+str(tk)}.mp3'],input=s.astype(np.float32).tobytes(),check=True)
            rep.setdefault(k,[]).append((formants(s) if k in 'aeiou' else '',round(full,2),None if vs is None else round(vs,2),round(len(s)/SR,2),int(cen(s)),round(float((v[:,0]>.6).mean()),2)))
for k in A+Bk: print(k,rep.get(k))
