# Tiempos por palabra a partir de los silencios de cada voz (cuando el generador no entrega los exactos)
import json,re,subprocess,os
B=os.path.dirname(os.path.abspath(__file__))
G=json.load(open(B+'/guion-texto.json'));out=[]
for n,(ti,tx) in enumerate(G,1):
    f=f'/tmp/v/voz/v{n}.mp3'
    dur=float(subprocess.check_output(['ffprobe','-v','0','-show_entries','format=duration','-of','csv=p=0',f]))
    e=subprocess.run(['ffmpeg','-i',f,'-af','silencedetect=noise=-38dB:d=0.09','-f','null','-'],capture_output=True,text=True).stderr
    ss=[float(x) for x in re.findall(r'silence_start: (-?[\d.]+)',e)];se=[float(x) for x in re.findall(r'silence_end: ([\d.]+)',e)]
    S=[(max(0,a),b) for a,b in zip(ss,se)]
    ini=S[0][1] if S and S[0][0]<.05 else 0
    fin=S[-1][0] if S and S[-1][1]>dur-.1 else dur
    S=[s for s in S if s[0]>ini+.05 and s[1]<fin+.01 and s[0]<fin-.05]
    W=tx.split();peso=[max(2,len(re.sub(r'[aeiouáéíóú]','aa',w.strip('.,:;¿?').lower())))for w in W]
    num={'DXF':14,'PDF':12,'IT':6,'3D':10}
    peso=[num.get(w.strip('.,:;'),p) for w,p in zip(W,peso)]
    cort=[i for i,w in enumerate(W[:-1]) if w[-1] in '.,:;?'];K=len(cort);fu=[W[i][-1] in '.:;?' for i in cort]
    cum=[0]
    for p in peso: cum.append(cum[-1]+p)
    voz=fin-ini-sum(b-a for a,b in S);sp=voz/cum[-1]  # segundos por unidad de letra
    # tiempo hablado acumulado al inicio de cada silencio
    hs=[];q=0;ant=ini
    for a,b in S: q+=a-ant;hs.append(q);ant=b
    INF=1e9;M=len(S);D=[[INF]*(M+1) for _ in range(K+1)];P={}
    for j in range(M+1):D[0][j]=0
    D=[[INF]*(M+1) for _ in range(K+1)]
    for j in range(M+1): D[0][j]=sum(min(.5,(S[x][1]-S[x][0])*2) for x in range(j))
    for i in range(1,K+1):
        for j in range(M+1):
            c=D[i-1][j]+(3 if fu[i-1] else .7);b=('n',)
            if j:
                l=S[j-1][1]-S[j-1][0];d=abs(hs[j-1]-cum[cort[i-1]+1]*sp)
                x=D[i-1][j-1]+d*1.6
                if x<c:c=x;b=('m',)
                x=D[i][j-1]+min(1.5,l*3)
                if x<c:c=x;b=('s',)
            D[i][j]=c;P[i,j]=b[0]
    i,j=K,M;an=[]
    while i>0:
        b=P[i,j]
        if b=='m':an.append((cort[i-1],S[j-1]));i-=1;j-=1
        elif b=='s':j-=1
        else:i-=1
    an=sorted(an);T=[0]*len(W);a0=0;t0=ini
    for c,(x,y) in an+[(len(W)-1,(fin,fin))]:
        tot=cum[c+1]-cum[a0]
        for k in range(a0,c+1):T[k]=round(t0+(x-t0)*(cum[k]-cum[a0])/tot,2)
        a0=c+1;t0=y
    # escenas revisadas contra los tiempos exactos del generador
    FIX={5:{'auto,':12.48,'pide':13.28,'dos':13.52,'fila,':14.08,'da':14.64,'un':14.76,'clic.':14.88},10:{'pide':9.32,'ocho':9.68,'fila,':10.16,'coloca':10.72,'dos':11.2,'hileras:':11.4}}.get(n,{})
    ya=set()
    for k,w in enumerate(W):
        if w in FIX and w not in ya and not(n==10 and w=='dos' and T[k]>15):T[k]=FIX[w];ya.add(w)
    fr=[s.strip() for s in re.findall(r'[^.:;?]+[.:;?]?',tx) if s.strip()];st=[];k=0
    for s in fr:st.append(T[k]);k+=len(s.split())
    vel=[ (cum[c2+1]-cum[c1+1])/(s2[0]-s1[1]) for (c1,s1),(c2,s2) in zip(an,an[1:])]
    print(n,round(dur,2),'cortes',K,'casados',len(an),'silencios',M,'vel %.1f–%.1f'%(min(vel),max(vel)))
    out.append({'escena':n,'titulo':ti,'duracion':round(dur,2),'texto':tx,'frases':st,'palabras':[[w,t] for w,t in zip(W,T)]})
json.dump(out,open(B+'/tiempos.json','w'),ensure_ascii=False,indent=0)
print(sum(o['duracion'] for o in out))
