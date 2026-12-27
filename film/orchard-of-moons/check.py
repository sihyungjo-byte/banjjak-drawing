#!/usr/bin/env python3
"""Checks the finished file: format, peaks, clicks, and picture/sound sync against timeline.txt.  usage: check.py film.mp4 sound.wav.npz"""
import sys,subprocess,json,numpy as np
from scipy.signal import butter,sosfiltfilt,resample_poly
f=sys.argv[1]; J=json.loads(subprocess.check_output(['ffprobe','-v','error','-count_packets','-show_streams','-show_format','-of','json',f]))
for s in J['streams']: print({k:s.get(k) for k in('codec_name','width','height','r_frame_rate','nb_read_packets','duration','sample_rate','channels','pix_fmt')})
print('size %.1f MB'%(int(J['format']['size'])/1e6))
SR=48000; a=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',f,'-vn','-f','f32le','-ar',str(SR),'-ac','2','-']),np.float32).reshape(-1,2)
db=lambda x:20*np.log10(max(x,1e-9)); up=resample_poly(a,4,1,axis=0); print('decoded peak %.2f dBFS, true peak %.2f dBTP, dc %.5f, start %.5f end %.5f'%(db(np.abs(a).max()),db(np.abs(up).max()),a.mean(),np.abs(a[:4]).max(),np.abs(a[-64:]).max()))
# a click is one sample-sized step far above its neighbourhood's own steps
m=a.mean(1); d2=np.abs(np.diff(m,2)); w=960; n=len(d2)//w; b=d2[:n*w].reshape(n,w); r=b.max(1)/(np.sort(b,1)[:,int(w*.98)]+2e-4); hit=np.where((r>9)&(b.max(1)>.05))[0]; Z=np.load(sys.argv[2]); mk=Z['marks']
print('step outliers away from any scored event:',[round(h*w/SR,3) for h in hit if np.min(np.abs(mk-h*w/SR))>.05] or 'none')
# sync: strongest rise of the effects energy near each mark, measured in the film's own audio after aligning it to the stem
fx=Z['fx'].mean(1)[:len(m)]; lag=np.arange(-2400,2401); x=m[:len(fx)]; F=np.fft.rfft(x,2*len(x)); G=np.fft.rfft(fx,2*len(x)); c=np.fft.irfft(F*np.conj(G)); k=np.concatenate([c[-2400:],c[:2401]]); print('file audio vs effects stem offset: %.2f ms'%(lag[np.argmax(k)]/SR*1e3))
E={l.split()[0]:float(l.split()[1]) for l in open('timeline.txt') if l.strip() and l[0]!='#'}; hard=['TAP1','TAP2','TAP3','SNAP','CATCH','LOAD','B1','B2','B3','B4','B5','B6','B7','SPLASH','HAT_OFF','BANK','SET','LANDED','HAT_LAND','PLANT','PAT1','PAT2','SPROUT']
h=sosfiltfilt(butter(2,60,'highpass',fs=SR,output='sos'),fx)**2; e=np.convolve(h,np.ones(96)/96,'same'); out=[]
for q in hard:
    i=int(E[q]*SR); s=e[i-1920:i+1920]; g=np.log(s[96:]+1e-7)-np.log(s[:-96]+1e-7); out.append((q,round((np.argmax(g)+48-1920)/SR*1e3,1)))
print('onset minus event (ms):',out); print('largest |offset| %.1f ms'%max(abs(v) for _,v in out))
