# Arma el video: cámara con acercamientos, cursor, clics, rótulos, portada y cierre; luego voz + música y subtítulos.
# Uso: python3 montar.py escena <n>   (una escena, se pueden correr varias a la vez)
#      python3 montar.py cuadro <n> <segundo> <salida.jpg>   (para revisar)
#      python3 montar.py une          (une escenas, mezcla audio, escribe boceto.vtt, boceto.jpg y TEMAS)
import json,sys,os,glob,math,subprocess,re
from PIL import Image,ImageDraw,ImageFont,ImageFilter
B=os.path.dirname(os.path.abspath(__file__));TMP=os.environ.get('TMP_VIDEO','/tmp/v');SAL=B+'/../../sitio/assets/capacitacion';FPS=25;W,H=1920,1080
T=json.load(open(B+'/tiempos.json'));NAVY=(10,16,28);ORO=(214,178,72);BL=(255,255,255)
F='/usr/share/fonts/opentype/inter/';_f={}
def fu(n,s):
    k=(n,s)
    if k not in _f:_f[k]=ImageFont.truetype(F+n+'.otf',s)
    return _f[k]
def suave(u):u=max(0,min(1,u));return u*u*(3-2*u)
def dur(n):
    if n==1:return T[0]['duracion']+.9
    return json.load(open(f'{TMP}/cua/e{n}/datos.json'))['cuadros']/FPS
# ---- piezas
def flecha():
    s=8;P=[(0,0),(0,17),(4.2,13.2),(7,19.6),(9.8,18.4),(7.1,12.2),(12.4,12.2)];im=Image.new('RGBA',(18*s,25*s));g=ImageDraw.Draw(im);q=[((x+2)*s,(y+2)*s) for x,y in P]
    g.line(q+[q[0],q[1]],fill=(10,14,24,255),width=int(2.6*s),joint='curve');g.polygon(q,fill=(255,255,255,255));return im
FL=flecha();_c={}
def cursor(e):
    k=round(e,1)
    if k not in _c:_c[k]=FL.resize((int(FL.width*k*1.9/8),int(FL.height*k*1.9/8)),Image.LANCZOS)
    return _c[k]
def anillo(im,x,y,r,col,a,g=5):
    s=int(r+g+3);c=Image.new('RGBA',(s*4,s*4));d=ImageDraw.Draw(c);R=r*2;d.ellipse([s*2-R,s*2-R,s*2+R,s*2+R],outline=col+(int(255*a),),width=g*2);c=c.resize((s*2,s*2),Image.BILINEAR);im.paste(c,(int(x-s),int(y-s)),c)
_logo=None
def logo(px):
    global _logo
    if _logo is None:_logo=Image.open(TMP+'/logo.png').convert('RGBA')
    return _logo.resize((px,int(px*_logo.height/_logo.width)),Image.LANCZOS)
_r={}
def rotulo(num,tit):
    k=(num,tit)
    if k not in _r:
        a,b=fu('Inter-SemiBold',22),fu('InterDisplay-Bold',40);w=int(max(b.getlength(tit),a.getlength(num)))+92;c=Image.new('RGBA',(w+40,150));g=ImageDraw.Draw(c)
        g.rounded_rectangle([10,10,w+10,128],20,fill=NAVY+(238,),outline=ORO+(150,),width=2);g.rounded_rectangle([30,32,37,106],3,fill=ORO+(255,));g.text((58,30),num,font=a,fill=ORO+(255,));g.text((58,58),tit,font=b,fill=BL+(255,));_r[k]=c
    return _r[k]
def pega(im,c,x,y,a=1):
    if a<=0:return
    if a<1:c=c.copy();c.putalpha(c.getchannel('A').point(lambda v:int(v*a)))
    im.paste(c,(int(x),int(y)),c)
# recortes de las fotos para las referencias: el patio visto desde arriba, y el concreto con la pérgola
def recortes():
    for o,d,x,y,w in(('b-3d-aerea.png','vazquez.png',300,70,400),('b-3d-esquina.png','leon.png',150,50,560)):
        if os.path.exists(f'{TMP}/{d}'):continue
        m=Image.open(f'{TMP}/{o}').convert('RGB');k=m.width/960;m.crop((int(x*k),int(y*k),int((x+w)*k),int((y+w*9/16)*k))).resize((2304,1296),Image.LANCZOS).filter(ImageFilter.UnsharpMask(2,60,2)).save(f'{TMP}/{d}')
# ---- escenas grabadas
NOTA={5:[(27.5,35.2,'El resto de la planta baja, con las mismas herramientas')],8:[(24.6,32.6,'El resto de la planta alta, con las mismas herramientas')]}
class Grabada:
    def __init__(s,n):s.n=n;s.d=f'{TMP}/cua/e{n}';s.D=json.load(open(s.d+'/datos.json'));s.N=s.D['cuadros']
    def cam(s,t):
        def obj(c):
            if not c or c[1] is None:return(720,405,1.0)
            x,y,w,h=c[1];z=c[2];cx,cy=x+w/2,y+h/2;hw,hh=720/z,405/z;return(max(hw,min(1440-hw,cx)),max(hh,min(810-hh,cy)),z)
        a=(720,405,1.0);DT=.9
        for c in s.D['cam']:
            if c[0]>t:break
            u=suave((t-c[0])/DT);b=obj(c);a=tuple(p+(q-p)*u for p,q in zip(a,b))
        return a
    def cuadro(s,f):
        t=f/FPS;im=Image.open(f'{s.d}/{f:05d}.jpg').convert('RGB');k=im.width/1440;cx,cy,z=s.cam(t);w,h=1440/z,810/z;x0,y0=cx-w/2,cy-h/2
        im=im.resize((W,H),Image.LANCZOS if z<1.05 else Image.BICUBIC,box=(x0*k,y0*k,(x0+w)*k,(y0+h)*k));e=W/w
        for a in s.D['anillos']:
            u=(t-a[0])/(.5 if a[3]=='c' else .8)
            if 0<=u<1:
                x,y=(a[1]-x0)*e,(a[2]-y0)*e
                if a[3]=='c':anillo(im,x,y,10+34*u,ORO,1-u,6)
                else:anillo(im,x,y,30+8*math.sin(u*6.28),(66,214,138),min(1,4*(1-u)),5)
        c=s.D['cursor'][f];q=cursor(1+.35*(z-1));im.paste(q,(int((c[0]-x0)*e-2*1.9),int((c[1]-y0)*e-2*1.9)),q)
        a=min(suave(t/.35),suave((3.4-t)/.4));pega(im,rotulo(f'TEMA {s.n} DE 15',s.D['titulo']),190-30*(1-a),150,a)
        for a0,a1,tx in NOTA.get(s.n,[]):
            a=min(suave((t-a0)/.4),suave((a1-t)/.4));pega(im,rotulo('MISMO PROCEDIMIENTO',tx),190,150,a)
        if s.n==15 and t>22.9:im=Image.blend(im,cierre(t-22.9),suave((t-22.9)/.6))
        return im
def oscuro(im,a):return Image.blend(im,Image.new('RGB',im.size,NAVY),a)
_i={}
def foto(n,u,z0=1.0,z1=1.07,px=0,py=0):
    if n not in _i:
        m=Image.open(f'{TMP}/{n}').convert('RGB');k=max(W/m.width,H/m.height);w,h=W/k,H/k;x=(m.width-w)/2;y=(m.height-h)/2;_i[n]=m.crop((int(x),int(y),int(x+w),int(y+h))).resize((2304,1296),Image.LANCZOS)
    m=_i[n];z=z0+(z1-z0)*u;w,h=m.width/z,m.height/z;x=(m.width-w)*(.5+px);y=(m.height-h)*(.5+py);x=max(0,min(m.width-w,x));y=max(0,min(m.height-h,y));return m.resize((W,H),Image.BILINEAR,box=(x,y,x+w,y+h))
def cent(g,y,t,f,c):g.text(((W-f.getlength(t))/2,y),t,font=f,fill=c)
_ci=None
def cierre(t):
    global _ci
    if _ci is None:
        m=oscuro(foto('b-3d-frente.png',0),.72).filter(ImageFilter.GaussianBlur(5));g=ImageDraw.Draw(m);l=logo(150);m.paste(l,((W-150)//2,235),l);cent(g,440,'Ahora te toca a ti',fu('InterDisplay-Bold',92),BL)
        cent(g,570,'Proyecto nuevo  ›  Crear boceto  ›  Video capacitación',fu('Inter-Medium',36),ORO);cent(g,900,'Los planos son preliminares: un perito o director responsable de obra los revisa y firma antes de construir.',fu('Inter-Regular',24),(190,198,212));_ci=m
    return _ci
P1=[(0,3.05,'b-3d-esquina.png',None,None),(3.05,6.95,'b-3d-esquina.png','Casa estilo Mexicana','Lo que vas a construir'),(6.95,9.6,'b-3d-aerea.png','2 plantas y patio central','Todo gira a su alrededor'),(9.6,12.15,'b-r3p2.png','4 recámaras · 3½ baños','Planta alta'),(12.15,13.75,'b-r3p1.png','Cochera para 2 autos','Planta baja'),(13.75,16.2,'b-3d-azotea.png','Pérgola solar de 16 paneles','Azotea que da sombra y energía'),(16.2,19.85,'plano.png','Tres referencias mexicanas','Inspiración de diseño'),
 (19.85,22.2,'barragan.png','Luis Barragán','El color y el agua'),(22.2,25.3,'vazquez.png','Pedro Ramírez Vázquez','El patio y la celosía'),(25.3,99,'leon.png','Teodoro González de León','El concreto y la pérgola')]
class Portada:
    def __init__(s):recortes();s.N=round(dur(1)*FPS)
    def capa(s,i,t):
        a,b,n,tt,su=P1[i];b=min(b,s.N/FPS);u=(t-a)/(b-a)
        if i==0:
            m=oscuro(foto(n,u,1.0,1.04).filter(ImageFilter.GaussianBlur(3)),.6);g=ImageDraw.Draw(m);l=logo(150);m.paste(l,((W-150)//2,250),l);cent(g,440,'Crear boceto',fu('InterDisplay-Bold',116),BL);cent(g,590,'Video de capacitación, paso a paso',fu('Inter-Medium',40),ORO);return m
        m=foto(n,u);g=Image.new('L',(1,H));g.putdata([int(225*suave((y-560)/420)) for y in range(H)]);m.paste(Image.new('RGB',(W,H),NAVY),(0,0),g.resize((W,H)));e=suave((t-a)/.5);d=ImageDraw.Draw(m)
        d.rounded_rectangle([110,880,117,880+int(104*e)],3,fill=ORO);d.text((142,874),su.upper(),font=fu('Inter-SemiBold',26),fill=ORO);d.text((140,908),tt,font=fu('InterDisplay-Bold',68),fill=BL)
        if i>=7:d.text((1290,968),'Referencia de estilo. No participaron en este proyecto.',font=fu('Inter-Regular',20),fill=(190,198,212))
        return m
    def cuadro(s,f):
        t=f/FPS;i=max(k for k,q in enumerate(P1) if q[0]<=t+1e-6);m=s.capa(i,t);u=(t-P1[i][0])/.4
        if i and u<1:m=Image.blend(s.capa(i-1,P1[i][0]),m,suave(u))
        return m
def hace(n):return Portada() if n==1 else Grabada(n)
def escena(n):
    E=hace(n);sal=f'{TMP}/par';os.makedirs(sal,exist_ok=True);x=['-c:v','libx264','-preset','slow','-pix_fmt','yuv420p','-g','50','-keyint_min','25','-profile:v','high','-video_track_timescale','12800']
    p=subprocess.Popen(['ffmpeg','-y','-v','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-filter_complex','[0:v]split[a][b];[b]scale=1280:720:flags=lanczos[c]','-map','[a]','-crf','26']+x+[f'{sal}/{n:02d}-1080.mp4','-map','[c]','-crf','26']+x+[f'{sal}/{n:02d}-720.mp4'],stdin=subprocess.PIPE)
    for f in range(E.N):
        im=E.cuadro(f);a=min(1,(f+1)/7,(E.N-f)/7)
        if a<1:im=oscuro(im,1-a)
        p.stdin.write(im.tobytes())
    p.stdin.close();assert p.wait()==0;print('escena',n,E.N)
def une():
    import numpy as np
    os.makedirs(SAL,exist_ok=True);D=[dur(n) for n in range(1,16)];ini=[round(sum(D[:i]),3) for i in range(15)];tot=sum(D);SR=48000
    def pcm(f,ch):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac',str(ch),'-ar',str(SR),'-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,ch)
    voz=np.zeros(int(tot*SR)+SR,np.float32)
    for i in range(15):v=pcm(f'{TMP}/voz/v{i+1}.mp3',1)[:,0];a=int(ini[i]*SR);voz[a:a+len(v)]+=v
    m=pcm(f'{TMP}/voz/musica.mp3',2);cf=4*SR;m=m[:len(m)-2*SR];r=m.copy()
    while len(r)<len(voz):
        u=np.linspace(0,1,cf,dtype=np.float32)[:,None];r=np.concatenate([r[:-cf],r[-cf:]*np.sqrt(1-u)+m[:cf]*np.sqrt(u),m[cf:]])
    r=r[:len(voz)].copy();w=SR//10;env=np.repeat(np.abs(voz[:len(voz)//w*w]).reshape(-1,w).max(1)>.02,w).astype(np.float32);k=int(.5*SR/w);e=env[::w];e=np.convolve(np.pad(e,(k,k),'edge'),np.ones(2*k+1)/(2*k+1),'valid');e=np.interp(np.arange(len(voz))/w,np.arange(len(e)),e).astype(np.float32)
    rms=lambda q:float(np.sqrt((q**2).mean()));vr=rms(voz[np.abs(voz)>.01]);gan=vr/rms(r)*(10**(-15/20)+(10**(-24/20)-10**(-15/20))*np.clip(e*1.4,0,1))
    fin=int(tot*SR);fade=np.ones(len(voz),np.float32);fade[fin-3*SR:fin]=np.linspace(1,0,3*SR);fade[fin:]=0;mix=r*(gan*fade)[:,None]+voz[:,None]
    wav=TMP+'/mezcla.wav';p=subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ac','2','-ar',str(SR),'-i','-','-af','loudnorm=I=-16:TP=-1.5:LRA=11','-ar',str(SR),'-t',str(tot),wav],input=mix.astype(np.float32).tobytes(),check=True)
    for q in('1080','720'):
        L=f'{TMP}/par/l{q}.txt';open(L,'w').write(''.join(f"file '{n:02d}-{q}.mp4'\n" for n in range(1,16)))
        subprocess.run(['ffmpeg','-y','-v','error','-f','concat','-safe','0','-i',L,'-i',wav,'-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','128k' if q=='1080' else '96k','-movflags','+faststart','-metadata','title=Crear boceto · Video de capacitación',f'{SAL}/boceto-{q}.mp4'],check=True)
    h=lambda s:f'{int(s//3600):02d}:{int(s%3600//60):02d}:{s%60:06.3f}';o=['WEBVTT','']
    for i,t in enumerate(T):
        P=t['palabras'];g=[];cur=[]
        for j,(w0,s0) in enumerate(P):
            cur.append((w0,s0));tx=' '.join(q[0] for q in cur)
            if w0[-1] in '.:;?' and len(tx)>14 or (w0[-1]==',' and len(tx)>38) or len(tx)>72:g.append(cur);cur=[]
        if cur:g.append(cur)
        for j,c in enumerate(g):
            fin=g[j+1][0][1]-.02 if j+1<len(g) else t['duracion']+.3;o+=[h(ini[i]+c[0][1])+' --> '+h(ini[i]+fin),' '.join(q[0] for q in c),'']
    open(SAL+'/boceto.vtt','w').write('\n'.join(o));Portada().cuadro(120).resize((1280,720),Image.LANCZOS).save(SAL+'/boceto.jpg',quality=86)
    js=B+'/../../sitio/assets/js/boceto-video.js';s=open(js).read();s=re.sub(r'/\*TEMAS\*/.*?/\*FIN\*/',lambda _:'/*TEMAS*/'+', '.join(f"['{t['titulo']}', {round(a,1)}]" for t,a in zip(T,ini))+'/*FIN*/',s,flags=re.S);open(js,'w').write(s);print('total',round(tot,1),ini)
if __name__=='__main__':
    c=sys.argv[1]
    if c=='escena':escena(int(sys.argv[2]))
    elif c=='cuadro':hace(int(sys.argv[2])).cuadro(round(float(sys.argv[3])*FPS)).save(sys.argv[4],quality=88)
    else:une()
