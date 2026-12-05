import re, numpy as np
from PIL import Image
src=open('js/khazad/balrog-kresleni.js').read()
blk=src[src.index('export const EXTR1'):]
blk=blk[:blk.index('.map(')]
P=np.array([[int(a),int(b)] for a,b in re.findall(r'\[(\d+), (\d+)\]',blk)],float)
im=np.array(Image.open('obrazky/erebor/balrog/bic.webp').convert('RGBA')).astype(float)
H,W=im.shape[:2]
P[:,0]*=W/715; P[:,1]*=H/701
# hustá trasa
seg=np.hypot(*np.diff(P,axis=0).T); cum=np.r_[0,np.cumsum(seg)]; L=cum[-1]
N=int(L)
s=np.linspace(0,L,N)
px=np.interp(s,cum,P[:,0]); py=np.interp(s,cum,P[:,1])
# vyhlazená tečna
from numpy import convolve
def hlad(a,k=31): 
    w=np.ones(k)/k; return np.convolve(np.pad(a,k//2,mode='edge'),w,'valid')
px2,py2=hlad(px),hlad(py)
tx=np.gradient(px2); ty=np.gradient(py2); n=np.hypot(tx,ty); tx/=n; ty/=n
nx,ny=-ty,tx
T=70
d=np.arange(-T,T+1)
X=px2[:,None]+nx[:,None]*d[None,:]; Y=py2[:,None]+ny[:,None]*d[None,:]
def samp(X,Y):
    x0=np.clip(np.floor(X).astype(int),0,W-2); y0=np.clip(np.floor(Y).astype(int),0,H-2)
    fx=(X-x0)[...,None]; fy=(Y-y0)[...,None]
    return (im[y0,x0]*(1-fx)*(1-fy)+im[y0,x0+1]*fx*(1-fy)+im[y0+1,x0]*(1-fx)*fy+im[y0+1,x0+1]*fx*fy)
S=samp(X,Y)  # N x (2T+1) x 4
A=S[...,3]
# pro každý sloupec ponech jen souvislý úsek nejblíž předchozímu středu
out=np.zeros_like(S); c=T
stredy=[]
for i in range(N):
    a=A[i]>40
    runs=[];j=0
    while j<len(a):
        if a[j]:
            k=j
            while k<len(a) and a[k]: k+=1
            runs.append((j,k)); j=k
        else: j+=1
    if runs:
        r=min(runs,key=lambda r:abs((r[0]+r[1])/2-c))
        if abs((r[0]+r[1])/2-c)<25 or i<5:
            lo,hi=max(0,r[0]-3),min(len(a),r[1]+3)
            out[i,lo:hi]=S[i,lo:hi]; c=0.7*c+0.3*(r[0]+r[1])/2
    stredy.append(c)
st=hlad(np.array(stredy),41)
# srovnat střed na prostředek pásu
res=np.zeros_like(out)
for i in range(N):
    sh=int(round(T-st[i])); res[i]=np.roll(out[i],sh,axis=0)
img=np.transpose(res,(1,0,2))  # výška = šířka biče, délka vodorovně
a=img[...,3]; rows=np.where(a.max(1)>10)[0]; cols=np.where(a.max(0)>10)[0]
img=img[rows[0]:rows[-1]+1, cols[0]:cols[-1]+1]
Image.fromarray(np.clip(img,0,255).astype('uint8')).save('obrazky/erebor/balrog/bic_rovny.webp',quality=92)
print(img.shape, 'délka trasy',L)
