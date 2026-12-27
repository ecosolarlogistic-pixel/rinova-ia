# Regrabar solo algunos temas: saca del video publicado los demás, sin volver a comprimirlos (cada tema empieza en un cuadro clave).
# Uso: python3 reusa.py 2 3 4 5 6 7 8 9 11 12     (deja /tmp/v/par/NN-*.mp4 y su duración para «montar.py une»)
import json,os,re,subprocess,sys
B=os.path.dirname(os.path.abspath(__file__));TMP=os.environ.get('TMP_VIDEO','/tmp/v');CAP=B+'/../../sitio/assets/capacitacion';FPS=25
ini=[float(x) for x in re.findall(r"', ([\d.]+)\]",open(B+'/../../sitio/assets/js/boceto-video.js').read().split('/*TEMAS*/')[1].split('/*FIN*/')[0])]
os.makedirs(TMP+'/par',exist_ok=True)
for q in ('1080','720'):
    f=f'{CAP}/boceto-{q}.mp4'
    kf=[float(x) for x in re.findall(r'[\d.]+',subprocess.check_output(['ffprobe','-v','0','-select_streams','v','-skip_frame','nokey','-show_entries','frame=pts_time','-of','csv=p=0',f],text=True))]
    fin=float(subprocess.check_output(['ffprobe','-v','0','-select_streams','v','-show_entries','stream=duration','-of','csv=p=0',f],text=True).strip())
    ex=[min(kf,key=lambda k:abs(k-t)) for t in ini]+[fin]
    assert all(abs(a-b)<.09 for a,b in zip(ex,ini)),'los temas no coinciden con el video'
    for n in map(int,sys.argv[1:]):
        N=round((ex[n]-ex[n-1])*FPS);sal=f'{TMP}/par/{n:02d}-{q}.mp4'
        subprocess.run(['ffmpeg','-y','-v','error','-ss',f'{ex[n-1]+.001:.3f}','-i',f,'-map','0:v','-c','copy','-frames:v',str(N),'-video_track_timescale','12800',sal],check=True)
        hay=int(subprocess.check_output(['ffprobe','-v','0','-count_packets','-show_entries','stream=nb_read_packets','-of','csv=p=0',sal],text=True).strip().strip(','))
        assert hay==N,(n,q,hay,N)
        d=f'{TMP}/cua/e{n}';os.makedirs(d,exist_ok=True)
        if not os.path.exists(d+'/datos.json'):json.dump({'cuadros':N},open(d+'/datos.json','w'))
        print(n,q,N)
