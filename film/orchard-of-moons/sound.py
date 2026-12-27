#!/usr/bin/env python3
"""Score and sound effects for THE ORCHARD OF MOONS. Every time comes from timeline.txt or from `./moon ... info`
(footsteps, bounces, hops), the same numbers that drive the picture.   usage: sound.py info.txt out.wav"""
import sys, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
from scipy.io import wavfile
SR=48000; TL={}
for l in open('timeline.txt'):
    p=l.split('#')[0].split()
    if len(p)>=2: TL[p[0]]=float(p[1])
E=TL.__getitem__; DUR=E('END'); N=int(DUR*SR)+3*SR
rng=np.random.default_rng(7)
info=[l.split() for l in open(sys.argv[1])]
steps=[float(l[1]) for l in info if l[0]=='step']; hops=[(float(l[1]),float(l[2])) for l in info if l[0]=='rab']; small=[(float(l[1]),float(l[2])) for l in info if l[0]=='small']
bus={k:np.zeros((N,2)) for k in('amb','fx','mus')}; send=np.zeros((N,2)); marks=[]   # marks: (time,name) for the sync check
def put(b,t,x,g=1.,pan=0.,rev=.15,mark=None):
    if mark: marks.append((t,mark))
    i=int(round(t*SR)); o=0
    if i<0: o=-i; i=0
    x=x[o:][:max(0,N-i)]
    if len(x)<4: return
    n=min(48,len(x)//4); x=x.copy(); x[-n:]*=np.linspace(1,0,n)
    a=(pan+1)*np.pi/4; y=x[:,None]*np.array([np.cos(a),np.sin(a)])*g*1.2
    bus[b][i:i+len(x)]+=y; send[i:i+len(x)]+=y*rev
T=lambda d:np.arange(int(d*SR))/SR
def noise(d): return rng.standard_normal(int(d*SR))
def filt(x,kind,f,o=2):
    f=np.clip(np.array(f,float),15,SR*.47); return sosfilt(butter(o,f,kind,fs=SR,output='sos'),x)
bp=lambda x,a,b,o=2:filt(x,'bandpass',(a,b),o); lp=lambda x,f,o=2:filt(x,'lowpass',f,o); hp=lambda x,f,o=2:filt(x,'highpass',f,o)
def ar(d,a,r):  # attack, exponential release
    t=T(d); return np.minimum(1,t/max(a,1e-4))*np.exp(-np.maximum(0,t-a)/r)
def swell(d,peak): t=T(d)/d; return np.where(t<peak,(t/peak)**2,(np.maximum(0,(1-t)/(1-peak)))**1.6)
def glide(f0,f1,d,c=1.): u=(T(d)/d)**c; return np.sin(2*np.pi*np.cumsum(f0*(f1/f0)**u)/SR)
def modal(fs,dec,amp,d,a=.0008):
    t=T(d); y=sum(A*np.sin(2*np.pi*f*t+i)*np.exp(-t/D) for i,(f,D,A) in enumerate(zip(fs,dec,amp))); return y*np.minimum(1,t/a)
# ------------------------------------------------------------ voices of the world
def knock(f=300): return modal([f,f*2.31,f*3.9,f*6.1],[.09,.05,.03,.012],[1,.55,.35,.25],.5)+.35*bp(noise(.5),900,3500)*ar(.5,.001,.008)
def thump(f=70,d=.5,h=.5): t=T(d); return np.sin(2*np.pi*np.cumsum(f*(1+1.4*np.exp(-t/.02)))/SR)*np.exp(-t/(d*.22))*np.minimum(1,t/.002)+h*lp(noise(d),500)*ar(d,.002,.03)
def step(): d=.22; return .8*lp(noise(d),240)*ar(d,.006,.04)+.35*bp(noise(d),1500,6000)*ar(d,.012,.035)*(.5+.5*rng.random(int(d*SR)))
def rustle(d,dens=140,lo=1800,hi=9000,shape=None):
    n=int(d*SR); e=np.zeros(n)
    for _ in range(int(dens*d)):
        i=rng.integers(0,n); L=int(rng.uniform(.004,.03)*SR); m=min(L,n-i); e[i:i+m]+=rng.random()**2*np.sin(np.pi*np.arange(m)/L)
    y=bp(rng.standard_normal(n),lo,hi,1)*e; return y*(shape if shape is not None else np.sin(np.pi*np.arange(n)/n)**.7)
def bell(f,d=2.2,b=1.): return modal([f,f*2.0,f*2.76,f*5.4,f*8.9],[d*.35,d*.25,d*.16,d*.06,d*.03],[1,.32*b,.35*b,.18*b,.08*b],d,.002)
def glass(f,d=2.5): t=T(d); return (np.sin(2*np.pi*f*t+.6*np.sin(2*np.pi*5*t))+.25*np.sin(2*np.pi*f*2.003*t)+.12*np.sin(2*np.pi*f*3.01*t))*np.minimum(1,t/.05)*np.exp(-t/(d*.35))
def bubble(f,d=.09): t=T(d); return np.sin(2*np.pi*np.cumsum(f*(1+t/d*.9))/SR)*np.exp(-t/(d*.3))*np.minimum(1,t/.003)
def water(d,dens,lo=350,hi=1700,shape=None):
    n=int(d*SR); y=np.zeros(n+SR)
    for _ in range(int(dens*d)):
        i=rng.integers(0,n); g=rng.random()**2*(shape(i/n) if shape else 1); b=bubble(np.exp(rng.uniform(np.log(lo),np.log(hi))),rng.uniform(.03,.12)); y[i:i+len(b)]+=b*g
    return y[:n]
def voice(f,d,form,env,breath=.12):
    f=np.broadcast_to(f,(int(d*SR),)); ph=np.cumsum(f)/SR; s=2*(ph%1)-1; s=lp(s,3500)+breath*rng.standard_normal(len(ph)); return sum(g*bp(s,c*.87,c*1.15,1) for c,g in form)*env
def grunt(d,f0,f1,form,g=1): t=T(d)/d; return voice(f0+(f1-f0)*t+4*np.sin(t*40),d,form,np.sin(np.pi*t**.6)**1.3,.25)*g
def creak(d,r0,r1,res): # stick-slip
    n=int(d*SR); u=np.arange(n)/n; ph=np.cumsum(r0+(r1-r0)*u**1.4+6*np.sin(u*17))/SR; im=np.zeros(n); im[1:]=(np.diff(np.floor(ph))>0)*1.; im*=.6+.4*rng.random(n); return sum(g*bp(im,f*.93,f*1.07,1)*8 for f,g in res)*np.sin(np.pi*u)**.4
def whoosh(d,f0,f1,peak=.7):
    n=int(d*SR); y=np.zeros(n); w=rng.standard_normal(n); k=9
    for j in range(k):
        c=j/(k-1); fc=f0*(f1/f0)**c; e=np.exp(-((np.arange(n)/n-c)*k/1.5)**2); y+=bp(w,fc*.7,fc*1.4,1)*e
    return y*swell(d,peak)
# ------------------------------------------------------------ ambience
t=np.arange(N)/SR
def track(pts): return np.interp(t,[p[0] for p in pts],[p[1] for p in pts])
pink=lp(rng.standard_normal(N),700,1)+.5*lp(rng.standard_normal(N),180,1)*2
fl=E('FLOOD')
wind=lp(rng.standard_normal(N),420,1)*(.55+.25*np.sin(t*.9)+.2*np.sin(t*.37+1))
lv=track([(0,.5),(9,.5),(10,.9),(13,1),(13.7,.35),(16.5,.5),(18,1.5),(21,1.2),(fl,1.),(25,.45),(DUR,.4)])
put('amb',0,wind*lv,.30,-.2,.1); put('amb',0,bp(rng.standard_normal(N),2500,8000,1)*lv*(.4+.3*np.sin(t*1.3+2)),.018,.3,.1)
# crickets: they stop when the hill stirs and return at the end
cr=np.zeros(N)
for f,rate,ph,g in((4150,1.9,0,1),(4620,1.45,.4,.7),(3780,2.3,.7,.5)):
    k=(t*rate+ph)%1; e=np.where(k<.34,np.abs(np.sin(k/.34*np.pi*4))**1.5,0); cr+=np.sin(2*np.pi*f*t)*e*g
put('amb',0,cr*track([(0,.9),(8.8,.8),(9.4,.25),(13.5,.2),(14.6,.9),(16.7,.8),(16.95,0),(24.6,0),(25.8,.8),(DUR,.8)]),.017,.45,.25)
st_=water(DUR+1,120,420,2200); L=len(st_); sg=track([(0,.9),(3.7,.75),(9,.7),(10,.9),(12.8,.5),(13.7,.7),(16,.9),(17.5,.5),(21,.1),(24.5,.2),(25.2,.9),(DUR,.8)])[:L]
put('amb',0,(st_*.5+bp(rng.standard_normal(L),600,2400,1)*.10)*sg,.17,-.35,.2)
# ------------------------------------------------------------ effects, in story order
fx=lambda q,x,g=1.,*a,**k:put('fx',q,x/(np.abs(x).max()+1e-9),g,*a,**k)   # effects: g is the peak level
fx(E('LEAVES_PART')-.1,rustle(1.9,420,1500,9000),.30,-.3,.2,'LEAVES_PART'); fx(E('LEAVES_PART')+.05,rustle(1.7,380,1500,9000),.30,.4,.2)
ST=E('STOP')
v=lambda s:np.interp(s,[0,ST-.6,ST+.1],[1,1,0])
nd=int((ST+.15)*SR); tt=np.arange(nd)/SR; roll=lp(rng.standard_normal(nd),260)*(.6+.4*np.abs(np.sin(tt*11)))*np.interp(tt,[0,.4,ST-.5,ST+.1],[.4,1,.9,0]); fx(0,roll,.22,.1,.05)
k=0; s=.32
while s<ST-.1:   # the wheel: 2.5 m round, 1.6 m/s, one long squeak and one short per turn
    long=k%2==0; d=.26 if long else .13; u=T(d)/d; f=(1180 if long else 1420)*(1+.22*np.sin(np.pi*u)-.10*u)+18*np.sin(u*60)
    y=np.sin(2*np.pi*np.cumsum(f)/SR); y=np.tanh(1.8*(y+.35*np.sin(4*np.pi*np.cumsum(f)/SR)))*np.sin(np.pi*u)**.8*(.75+.25*np.sin(2*np.pi*47*T(d)))
    fx(s,lp(y,5200),.085 if long else .05,-.15+.08*k,.3,'squeak'); fx(s+.36,modal([420,960,1530],[.03,.02,.01],[1,.6,.3],.15),.10,.1,.1); s+=.785 if v(s)>.9 else .95; k+=1
for q in steps: fx(q-.004,step(),.30 if q<9 else .4,-.1,.08,'step')
fx(ST+.10,knock(210),.22,.15,.12); fx(ST+.16,modal([1960,4700],[.25,.1],[1,.4],.8),.03,.25,.3)
for i,q in enumerate(('TAP1','TAP2','TAP3')): fx(E(q),knock((286,286,321)[i]),(.42,.42,.5)[i],0,.35,q); fx(E(q)+.03,bell(1244,.9,.5),.018*(i+1),.1,.5)
d=E('SNAP')-E('LISTEN')+.05; u=T(d)/d; hum=(np.sin(2*np.pi*220*T(d))+.6*np.sin(2*np.pi*330.4*T(d))+.35*np.sin(2*np.pi*440.9*T(d)))*(u**.8)*(.8+.2*np.sin(2*np.pi*(5+9*u)*T(d))); fx(E('LISTEN'),hum*np.minimum(1,(1-u)*30),.075,.12,.5,'LISTEN')
fx(E('SHIVER'),rustle(.6,500,3000,11000,swell(.6,.8)),.25,.15,.2,'SHIVER')
sn=E('SNAP'); ca=E('CATCH')
fx(sn-.002,.9*bp(noise(.12),1200,7000)*ar(.12,.0006,.012)+knock(520)[:int(.12*SR)]*.7,.62,.12,.25,'SNAP'); fx(sn+.02,rustle(.7,300),.2,.1,.2)
fx(sn+.03,whoosh(ca-sn-.03,1500,340,.9),.35,.1,.1)
fx(ca-.003,thump(62,.7,.8),.62,.05,.15,'CATCH'); fx(ca,bell(587.3,3.2,.5),.12,.1,.6); fx(ca+.03,grunt(.30,165,105,[(520,1),(980,.6),(2400,.15)]),.75,-.1,.12); fx(ca+.30,step(),.5,-.2,.1); fx(ca+.52,step(),.45,-.1,.1)
he=E('HEAVE'); lo=E('LOAD'); fx(he-.02,grunt(.52,112,190,[(420,1),(800,.6),(2300,.12)]),.62,-.1,.12,'HEAVE'); fx(he+.05,creak(.4,22,45,[(610,1),(1240,.5)]),.05,0,.1)
fx(lo-.003,knock(175),.6,.2,.2,'LOAD'); fx(lo,thump(80,.4,.5),.42,.2,.1)
for i,f in enumerate((880,1108.7,1318.5,1480)): fx(lo+.02+.055*i,bell(f,1.1,.7),.05,.2+.05*i,.4)
cr_=E('CREAK'); ro=E('ROLL_OFF'); fx(cr_,creak(ro-cr_+.12,14,70,[(540,1),(930,.8),(1710,.4)]),.20,.2,.18,'CREAK')
fx(ro,.8*lp(noise(.42),300)*swell(.42,.8)+.25*creak(.42,60,30,[(700,1)]),.5,.2,.1,'ROLL_OFF'); fx(ro+.03,modal([740,1290,2110],[.05,.03,.02],[1,.6,.4],.3),.22,.2,.15)
re_=E('REACH'); fx(re_+.02,grunt(.34,210,320,[(700,1),(1220,.7),(2600,.2)]),.55,-.05,.15,'REACH')
def splash(k): 
    d=.5+1.3*k; return (lp(noise(d),900)*ar(d,.004,.10+.12*k)*1.0+hp(noise(d),2200,1)*ar(d,.02+.05*k,.12+.28*k)*.32+water(d,150,250,1500,lambda u:np.exp(-u*3))*.55)
fx(E('CHANNEL')-.004,splash(.12),.42,.1,.15,'CHANNEL')
D5=587.33; note=lambda s:D5*2**(s/12)
tones=[0,-5,-3,-7,-10,-5,-8]
for i in range(7):   # bounces: soft body, glass heart, and the flowers it wakes
    q=E(f'B{i+1}'); g=1-.04*i; fx(q-.003,thump(92-3*i,.42,.9),.55*g,.1-.05*i,.12,f'B{i+1}'); fx(q,bell(note(tones[i]),2.0,.8),.13,.05,.5); fx(q+.01,rustle(.45,260),.26,.0,.15)
    sc=[0,4,7,9,12,14,16,19]
    for j in range(6): fx(q+.10+.055*j+.01*rng.random(),glass(note(12+sc[(j+i)%8]),1.0),.018,rng.uniform(-.6,.6),.7)
for q,x in hops: fx(q-.003,thump(105+20*rng.random(),.16,1.2)+.25*step()[:int(.16*SR)],.11,np.clip(x/9,-.8,.8),.06)
for q,dv in small: fx(q-.002,bell(1174*2**(rng.integers(-5,10)/12),.8,.6),min(.045,.006*dv),rng.uniform(-.1,.5),.4)
b2=E('B2'); fx(b2+.06,knock(240),.3,.4,.15); fx(b2+.12,rustle(.8,300,1200,6000),.22,.4,.1)
for j in range(6): fx(b2+.25+.10*j,bell(note(19+[0,3,7,10,5,12][j]),.7),.022,.4,.5); fx(b2+.02+.07*j,glass(note(31-2*j),.6),.014,-.5,.6)
b0=re_+.62   # the barrow with the gardener flying behind
for i,dt in enumerate((0,.35,.86,1.32,1.76,2.24,2.7,3.16,3.62,4.05)): fx(b0+dt,knock(190+15*(i%3)),.22-.008*i,.1+.05*i,.2); fx(b0+dt+.01,modal([1960,4700,7200],[.35,.12,.05],[1,.4,.2],1.),.040,.1+.05*i,.35); fx(b0+dt+.05,creak(.18,40,20,[(640,1)]),.05,.2,.1)
d=2.2; u=T(d)/d; f=330-120*u+28*np.sin(2*np.pi*(5.5)*T(d))+30*np.sin(2*np.pi*2.1*T(d)); fx(b0+.12,voice(f,d,[(520+0,1),(900,.7),(2500,.15)],np.minimum(1,u*8)*(1-u)**1.2*(.75+.25*np.sin(2*np.pi*11*T(d))),.1),.24,.25,.5,'whoa')
bk=E('BANK'); fx(bk-.003,knock(150),.42,.5,.2,'BANK'); fx(bk,rustle(.5,400,900,5000),.3,.5,.1); fx(bk+.02,modal([1960,4700,7200],[.5,.2,.08],[1,.4,.2],1.4),.05,.5,.4); fx(bk+.52,thump(74,.4,.9),.42,.5,.12); fx(bk+.54,grunt(.26,170,100,[(520,1),(980,.6)]),.40,.5,.15)
la=E('LAUNCH'); sp=E('SPLASH')
rl=E('B7'); fx(rl,lp(noise(la-rl),420)*np.linspace(.4,1,int((la-rl)*SR)),.5,0,.1); fx(la,whoosh(sp-la,500,1500,.85),.42,0,.15,'LAUNCH')
fx(sp-.004,splash(1.),.95,0,.3,'SPLASH'); fx(sp,thump(46,1.1,.4),.75,0,.15); fx(sp+.72,splash(.35),.34,0,.3)
for j in range(34): q=sp+.55+1.5*rng.random()**1.4; fx(q,bubble(rng.uniform(700,2600),.06),.07*rng.random()+.02,rng.uniform(-.6,.6),.4)
cl=E('CLIMB'); cd=E('CLIMBED'); d=cd-cl+.5; u=T(d)/d
fx(cl,(np.sin(2*np.pi*np.cumsum(293.7*2**(u*1.0))/SR)+.5*np.sin(2*np.pi*np.cumsum(440.5*2**(u*1.0))/SR))*np.sin(np.pi*u)**1.2*(.8+.2*np.sin(2*np.pi*6*T(d))),.075,-.4,.7,'CLIMB'); fx(cl,water(d,110,200,900,lambda q:np.sin(np.pi*q)),.34,-.4,.3); fx(cd,bell(880,2.6,.6),.07,-.4,.7,'CLIMBED')
for j in range(26): fx(cd-.4+.12*j,bubble(rng.uniform(900,2400),.05),.05*np.exp(-j*.06),-.4+.2*rng.random(),.45)
ti=E('TIDE'); ho=E('HAT_OFF'); d=3.6; fx(ti,whoosh(d,300,2600,.75),.16,0,.4,'TIDE')
for j in range(40): q=j/40; fx(ti+.1+3.6*q,glass(note([0,4,7,11,14,16,19,23][j%8]+(12 if j%3==0 else 0)),1.4),.013+.010*q,np.sin(j*1.7)*.8,.8)
fx(ho-.01,modal([310,640],[.05,.02],[1,.4],.2)*1.+bubble(420,.12)[:int(.12*SR)].sum()*0,.5,.45,.25,'HAT_OFF'); fx(ho,glide(300,900,.16)*swell(.16,.5),.18,.45,.3)
ru=E('RUMBLE'); d=4.4; u=T(d)/d; e=np.interp(T(d),[0,.5,1.4,3.2,4.4],[0,1,.85,.5,0])
fx(ru,(np.sin(2*np.pi*np.cumsum(34+5*np.sin(T(d)*3))/SR)+.7*np.sin(2*np.pi*51*T(d)+np.sin(T(d)*9))+1.6*lp(noise(d),95))*e*(.8+.2*np.sin(2*np.pi*7*T(d))),.38,0,.12,'RUMBLE')
for j in range(46): q=ru+.15+2.9*rng.random(); fx(q,modal([rng.uniform(300,900),rng.uniform(1000,2200)],[.03,.015],[1,.6],.12),.13*rng.random()**1.5,rng.uniform(-.8,.8),.3)
ri=E('RISE'); fx(ri,whoosh(1.5,160,700,.55)+0,.42,0,.35,'RISE'); fx(ri,rustle(2.6,700,700,6000),.32,-.3,.3); fx(ri+.2,rustle(2.6,700,700,6000),.32,.3,.3)
ea=E('EARS')
for dt,p in((0,.35),(.38,-.35)): fx(ea+dt-.35,whoosh(1.3,130,1100,.62),.46,p,.35,'EARS' if dt==0 else None); fx(ea+dt-.2,creak(1.1,10,34,[(210,1),(390,.7),(820,.3)]),.22,p,.35); fx(ea+dt+.75,thump(48,.6,.3),.3,p,.2)
def breath(d,inn): u=T(d)/d; w=noise(d); y=bp(w,180,900,1)+.5*bp(w,900,2200,1); return y*(np.sin(np.pi*u**(1.6 if inn else .5))**1.4)
fx(ri+.75,breath(1.5,True),.20,0,.35); fx(E('EYES')+.35,breath(1.5,False),.26,0,.35); ey=E('EYES'); fx(ey,glide(180,95,.35)*swell(.35,.3),.22,0,.4,'EYES'); fx(ey+.12,bell(293.7,3,.5),.09,-.2,.6); fx(ey+.16,bell(440,3,.4),.06,.2,.6)
ta=E('TAKE'); li=E('LIFT'); se=E('SET'); go=E('GOLD'); sd=E('SETTLE'); ld=E('LANDED')
fx(ta-.05,rustle(.5,350,500,3500),.25,0,.2,'TAKE'); fx(ta,bell(587.3,3,.4),.10,0,.6); fx(li,whoosh(se-li,220,1600,.85),.34,-.2,.4,'LIFT')
d=se-li; u=T(d)/d; fx(li,(np.sin(2*np.pi*np.cumsum(293.7*2**(2*u))/SR)+.4*np.sin(2*np.pi*np.cumsum(440.5*2**(2*u))/SR))*u**1.5*np.minimum(1,(1-u)*18),.06,-.3,.7)
fx(se,modal([146.8,293.7,440.6,741,1180],[1.6,1.3,.9,.5,.3],[1,.8,.5,.3,.15],4.,.004),.24,-.3,.6,'SET'); fx(se,glass(1760,2.5),.03,-.3,.8)
d=2.6; fx(go,whoosh(d,260,5000,.46),.34,0,.5,'GOLD')
for j in range(64): q=rng.random()**.8; fx(go+.35+2.0*q,glass(note([0,2,4,7,9,12,14,16,19,21,24][rng.integers(11)]+12*(j%2)),1.1),.013,rng.uniform(-.9,.9),.8)
fx(fl,thump(40,1.4,.2),.34,-.1,.4,'FLOOD')
fx(sd,rustle(1.6,420,1500,8000),.30,.1,.25,'SETTLE'); fx(sd+.2,breath(1.3,False),.22,-.3,.3)
for j in range(12): q=ld-.75+.8*j/12+.05*rng.random(); fx(q,knock(rng.uniform(170,300)),.07+.05*rng.random(),rng.uniform(-.7,.7),.25)
for j in range(9): fx(ld+.07*j,thump(110,.16,1.3),.13,rng.uniform(-.6,.6),.12)
fx(ld-.2,splash(.3),.22,-.5,.3); fx(ld-.004,thump(55,.8,.7),.50,.2,.25,'LANDED')
hl=E('HAT_LAND'); fx(hl-.003,lp(noise(.2),700)*ar(.2,.004,.035)+.4*thump(150,.2,.1),.42,.1,.12,'HAT_LAND')
def soil(d=.25): return (lp(noise(d),900)*ar(d,.01,.05)+.5*bp(noise(d),1500,5000)*ar(d,.02,.04)*rng.random(int(d*SR)))
pl=E('PLANT'); fx(pl-.35,rustle(.35,220,900,4000),.2,.1,.1); fx(pl-.01,soil(),.55,.1,.12,'PLANT')
for q in('PAT1','PAT2'): fx(E(q)-.004,.7*soil(.2)+thump(120,.2,.3),.40,.1,.12,q)
s0=E('SPROUT'); 
for j,n in enumerate((0,4,7,12,16,19,24)): fx(s0+.065*j,bell(note(n+12),1.8,.6),.055,.1,.7,'SPROUT' if j==0 else None)
fx(s0,creak(.5,30,90,[(1500,1),(2600,.5)]),.03,.1,.2); lc=E('LEAVES_CLOSE'); fx(lc-.05,rustle(.8,480,1500,9000),.30,-.3,.2,'LEAVES_CLOSE'); fx(lc,rustle(.75,420,1500,9000),.28,.4,.2)
# ------------------------------------------------------------ score, D major with a raised fourth for the night
m=lambda n:440*2**((n-69)/12)
def box(n,d=2.0): f=m(n); return modal([f,f*3.01,f*6.24],[d*.32,d*.09,d*.03],[1,.22,.10],d,.0015)
def harp(n,d=2.4): f=m(n); K=[k for k in range(1,11) if f*k<9000]; return modal([f*k*(1+.0004*k*k) for k in K],[d*.30/k**.7 for k in K],[1/k**1.35*(.35 if k%5==0 else 1) for k in K],d,.002)
def pizz(n,d=.6): f=m(n); K=range(1,8); return modal([f*k for k in K],[.16/k**.6 for k in K],[1/k**1.2 for k in K],d,.003)
def strings(n,d,a=.6,r=.8,bright=1.,swl=0.):
    f=m(n); L=int((d+r)*SR); q=np.arange(L)/SR; y=np.zeros(L); 
    for v_ in range(4):
        ph=2*np.pi*np.cumsum(f*(1+rng.uniform(-.0022,.0022)+.0028*np.sin(2*np.pi*rng.uniform(4.6,5.6)*q+rng.random()*6)*np.minimum(1,q/.5)))/SR+rng.random()*6
        for k in range(1,15):
            if f*k>7500: break
            y+=np.sin(k*ph+k)*k**-(1.75-.45*bright)
    e=np.minimum(1,q/a)**1.5*np.minimum(1,np.maximum(0,(d+r-q)/r))**1.5*(1+swl*np.minimum(1,q/d)); return y*e*.22
def choir(n,d,a=.7,r=1.):
    f=m(n); L=int((d+r)*SR); q=np.arange(L)/SR; y=np.zeros(L)
    for v_ in range(3):
        ph=2*np.pi*np.cumsum(f*(1+rng.uniform(-.003,.003)+.005*np.sin(2*np.pi*rng.uniform(4.8,5.8)*q+rng.random()*6)))/SR+rng.random()*6
        for k in range(1,18):
            F=f*k
            if F>4200: break
            y+=np.sin(k*ph)*(np.exp(-((F-620)/190)**2)+.6*np.exp(-((F-1050)/220)**2)+.16*np.exp(-((F-2700)/350)**2)+.05)/k**.25
    return y*np.minimum(1,q/a)**1.4*np.minimum(1,np.maximum(0,(d+r-q)/r))**1.4*.35
mu=lambda s,x,g,pan=0,rev=.45:put('mus',s,x,g,pan,rev)
# opening tune on the music box: F# A E, D ... it returns in strings at the flood and on the box at the planting
TUNE=[(0,78),(.5,81),(1.,76),(1.75,74),(2.25,76),(2.75,78),(3.25,83)]
for a,n in TUNE: mu(.35+a,box(n),.085,.15)
for a,ns in((.35,(50,57,62,66)),(1.35,(47,54,62,66)),(2.35,(43,50,59,66)),(3.35,(45,52,61,64))):
    for j,n in enumerate(ns): mu(a+.12*j,harp(n),.085,-.25+.1*j)
mu(.2,strings(50,3.4,1.2,1.2,.3),.045,-.2); mu(.2,strings(57,3.4,1.2,1.2,.3),.03,.2)
mu(4.2,strings(69,2.2,.9,.5,.2,1.2),.022,.2); mu(E('LISTEN'),strings(74,.95,.6,.25,.2,1.),.020,-.1); mu(E('LISTEN'),strings(80,.95,.6,.25,.2,1.),.014,.2)
for j,n in enumerate((43,50,57,59,66,69)): mu(ca+.03*j,harp(n,3),.10,-.3+.12*j)
for n,g in((43,.05),(59,.03),(66,.03),(69,.026)): mu(ca+.05,strings(n,1.7,.35,.6,.4),g,(n-57)/30)
for j,(a,n) in enumerate(((ca+.62,81),(ca+.95,78),(lo+.12,74),(lo+.42,76),(lo+.62,80))): mu(a,box(n),.065,.2)
# chase: harmony turns over on each bounce, four plucks between
B=[ro,E('CHANNEL')]+[E(f'B{i}') for i in range(1,8)]+[la]
CH=[(38,62,66,69),(38,62,66,69),(50,62,66,69),(49,61,64,69),(47,59,62,66),(43,59,62,67),(40,55,59,67),(45,57,61,67),(45,61,64,70),]
for i in range(9):
    a,b=B[i],B[i+1]; c=CH[i]
    if i>0: mu(a,pizz(c[0]),.24,0,.2); mu(a,pizz(c[0]+12),.12,0,.2); mu(a,strings(c[1],b-a,.05,.2,.6),.028,-.3); mu(a,strings(c[3],b-a,.05,.2,.6),.026,.3)
    for j in range(4):
        n=c[1+[0,2,1,2][j]]+12; mu(a+(b-a)*j/4,harp(n,1.0),.085+.006*i,(-1)**j*.4,.3)
        if i>2: mu(a+(b-a)*(j+.5)/4,box(n+12,.8),.022+.004*i,(-1)**j*-.4,.3)
for j,n in enumerate((69,73,76,79,81,85,88,91,93)): mu(la+(sp-la)*j/9.,harp(n,1.),.07+.006*j,-.4+.1*j)
# after the splash: nothing but water, then two moons, a question
for j,(a,n) in enumerate(((cl+.25,74),(cl+.55,78),(cl+.85,80),(cd,85),(cd+.02,81))): mu(a,box(n,2.6),.06,-.3+.1*j,.7)
for n,g,p in((55,.040,-.3),(62,.03,.3),(66,.028,-.1),(73,.022,.2),(80,.014,0)): mu(ti-.2,strings(n,ru-ti+.35,.9,.9,.3,.6),g,p,.7)
for j in range(12): mu(ti+.1+.17*j,harp([55,62,66,69,73,78,80,81,85,90,92,97][j],2),.045,np.sin(j)*.5,.7)
# the hill wakes
rn=E('RISEN')
for a,b,ns in((ru,ri,(35,47)),(ri,ea,(35,47,54,62)),(ea,ea+.65,(43,50,59,62,67)),(ea+.65,ey,(45,52,61,64,69)),(ey,ta,(40,47,59,62,66,71)),(ta,li+.55,(45,52,62,64,69)),(li+.55,se+.08,(45,57,61,64,69,73,76))):
    p=(a-ru)/(se-ru); hush=.62 if a==ey else 1
    for n in ns: mu(a-.05,strings(n,b-a,.25 if a>ru else .5,.45,.5+.6*p,.5),(.030+.034*p)*hush*(1.25 if n<50 else 1),(n-57)/34,.5)
    if a>=ea:
        for n in ns[-2:]: mu(a,choir(n+0,b-a,.4,.6),.030+.03*p,(-.3 if n==ns[-1] else .3),.7)
for j,n in enumerate((50,57,62,66,69,74,78,81,86,90)): mu(ea-.1+.10*j,harp(n,2),.07,-.5+.1*j)
for j,(a,n) in enumerate(((ey+.25,83),(ey+.60,81),(ey+.95,78))): mu(a,box(n,2.4),.055,.1,.7)
for j in range(14): mu(li+.1+(se-li-.1)*j/14,harp(57+[0,4,7,12,16,19,24,28,31,33,36,38,40,43][j]*.9999//1,1.5),.05+.004*j,-.5+.07*j)
# gold: the tune again, wide
f0=go-.02; W=[(38,50,57,62,66,69),(43,50,59,62,67,71),(42,50,57,62,66,69),(45,52,57,61,64,69)]; bl=(sd+.75-f0)/3
for i in range(4):
    a=f0+bl*i
    for n in W[i]: mu(a,strings(n,bl,.12 if i==0 else .2,.7 if i<3 else 1.1,1.15-.2*i,0),(.082-.012*i)*(1.35 if n<45 else 1),(n-56)/26,.5)
    for n in W[i][-3:]: mu(a,choir(n,bl,.2,.8),.075-.014*i,(n-66)/8,.7)
    for j in range(5): mu(a+bl*j/5,harp(W[i][1+j]+12,1.8),.075-.01*i,-.5+.25*j)
for a,n in((0,78),(.32,81),(.72,76),(1.05,74),(1.35,76),(1.65,81)): 
    mu(f0+a*bl/.68,strings(n,.42,.08,.5,1.1),.085,.05,.55); mu(f0+a*bl/.68,strings(n-12,.42,.08,.5,1.),.05,-.1,.55); mu(f0+a*bl/.68,bell(m(n),1.8,.5),.035,.2,.6)
mu(f0,thump(55,1.6,.1),.24,0,.4)
# planting: home
x0=ld+.12
for a,n in((0,78),(.35,81),(.72,76),(1.10,74)): mu(x0+a,box(n,2.4),.095,.12,.55)
for a,ns in((x0,(43,50,59,66)),(pl+.35,(45,52,57,61)),(s0,(38,50,57,62,66,69,76))):
    for j,n in enumerate(ns): mu(a+.07*j,harp(n,2.6),.10,-.3+.12*j,.5)
for n,g in((43,.05),(59,.03),(62,.028)): mu(x0,strings(n,pl+.3-x0,.5,.5,.3),g,(n-57)/30)
for n,g in((45,.05),(57,.03),(61,.026)): mu(pl+.35,strings(n,s0-pl-.35,.25,.35,.3),g,(n-57)/30)
for n,g in((38,.06),(50,.045),(57,.036),(62,.034),(66,.034),(69,.026)): mu(s0,strings(n,.9,.25,.9,.45),g,(n-56)/30)
mu(lc+.12,box(86,2.4),.06,.1,.7); mu(lc+.12,box(78,2.4),.05,-.1,.7)
# ------------------------------------------------------------ room, mix, master
d=2.8; q=T(d); ir=np.stack([lp(rng.standard_normal(len(q)),5200,1)*np.exp(-q/.62)*np.minimum(1,q/.012) for _ in range(2)],1); ir=np.concatenate([np.zeros((int(.018*SR),2)),ir]); ir/=np.sqrt((ir**2).sum(0))
wet=np.stack([hp(fftconvolve(send[:,c],ir[:,c])[:N],140,1) for c in range(2)],1)
# music ducks a little under the big physical moments
duck=np.ones(N)
for q_,g,r in((ca,.35,.5),(sp,.6,.9),(E('TAP1'),.3,.3),(ru,.2,.8)): i=int(q_*SR); duck[i:]*=1-g*np.exp(-np.arange(N-i)/SR/r)
lift=np.interp(t,[0,8.8,9.3,13,13.6,17,18.2,20.5,22,23.6,25,DUR],[1,1,.82,.78,1,1.1,1.5,1.45,1.35,1.4,1.05,.9]); bus['mus']*=lift[:,None]
stems={'ambience':bus['amb'],'effects':bus['fx'],'music':bus['mus']*duck[:,None]*1.0}
mix=stems['ambience']+stems['effects']*.95+stems['music']*1.05+wet*.62
mix=np.stack([hp(mix[:,c],24,2) for c in range(2)],1)[:int(round(DUR*SR))]
pre=np.abs(mix).max(); g=float(sys.argv[3]) if len(sys.argv)>3 else 1.02; mix*=g
# look-ahead limiter, gain computed from the 4x oversampled peak so that the encode has headroom
C=10**(-1.6/20); pk=np.abs(resample_poly(mix,4,1,axis=0)).max(1).reshape(-1,4).max(1); need=np.minimum(1,C/np.maximum(pk,1e-9)); from scipy.ndimage import minimum_filter1d,uniform_filter1d
gr=uniform_filter1d(minimum_filter1d(need,int(.012*SR)),int(.010*SR)); mix*=gr[:,None]
f=int(.012*SR); mix[:f]*=np.linspace(0,1,f)[:,None]; f=int(.42*SR); mix[-f:]*=(np.cos(np.linspace(0,np.pi,f))*.5+.5)[:,None]
wavfile.write(sys.argv[2],SR,(mix*32767+rng.uniform(-.5,.5,mix.shape)).round().astype(np.int16))
np.savez_compressed(sys.argv[2]+'.npz',marks=np.array([a for a,_ in marks]),names=np.array([b for _,b in marks]),fx=stems['effects'].astype(np.float32))
rms=lambda x:20*np.log10(np.sqrt((x[:int(DUR*SR)]**2).mean())+1e-9)
for s_ in range(0,28,1): i=slice(s_*SR,(s_+1)*SR); print('%2d s  amb %6.1f  fx %6.1f  mus %6.1f  mix %6.1f  gr %5.1f'%(s_,*[20*np.log10(np.sqrt((v[i]**2).mean())+1e-9) for v in stems.values()],20*np.log10(np.sqrt((mix[i]**2).mean())+1e-9),20*np.log10(gr[i].min())))
print('pre-limit peak %.2f  max gain reduction %.1f dB  '%(pre*g,20*np.log10(gr.min())),{k:round(rms(v),1) for k,v in stems.items()},'wet',round(rms(wet*.62),1))
