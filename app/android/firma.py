"""Firma el APK en este equipo y guarda solo la firma (la llave nunca sale de aquí).
python3 firma.py RINOVAIA-Android-sin-firma.apk <carpeta con rinovaia-android.jks y LEEME.txt>   (necesita apksigner)"""
import hashlib, json, os, re, subprocess, sys, tempfile
apk, llave = sys.argv[1:3]
aqui = os.path.dirname(os.path.abspath(__file__))
version = json.load(open(os.path.join(aqui, '../escritorio/package.json')))['version']
clave = re.search(r'Contraseña: (\S+)', open(os.path.join(llave, 'LEEME.txt'), encoding='utf-8').read()).group(1)
with tempfile.TemporaryDirectory() as t:
    out = os.path.join(t, 'firmado.apk')
    subprocess.run(['apksigner', 'sign', '--ks', os.path.join(llave, 'rinovaia-android.jks'), '--ks-key-alias', 'rinovaia', '--ks-pass', 'env:CLAVE_FIRMA', '--min-sdk-version', '26', '--out', out, apk], check=True, env={**os.environ, 'CLAVE_FIRMA': clave})
    subprocess.run(['apksigner', 'verify', '--min-sdk-version', '26', out], check=True)
    a, b = open(apk, 'rb').read(), open(out, 'rb').read()
n = next((i for i in range(0, len(a), 65536) if a[i:i + 65536] != b[i:i + 65536]), 0)
while a[n] == b[n]: n += 1
os.makedirs(os.path.join(aqui, 'firma'), exist_ok=True)
open(os.path.join(aqui, 'firma', version + '.bin'), 'wb').write(b[n:])
json.dump({'desde': n, 'sin_firma': hashlib.sha256(a).hexdigest(), 'firmado': hashlib.sha256(b).hexdigest()}, open(os.path.join(aqui, 'firma', version + '.json'), 'w'), indent=1)
print(f'Firma de la versión {version}: {len(b) - n} bytes')
