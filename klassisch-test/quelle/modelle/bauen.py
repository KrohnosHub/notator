"""Verkleinert homrs Netze für den Notenleser und schreibt sie in 15-MB-Teilen samt Liste für modelle.json.
Aufruf: python bauen.py HOMR_MODELLE KALIBRIERBILDER ZIEL   (pip install onnx onnxruntime onnxconverter-common numpy pillow)
  HOMR_MODELLE: Ordner mit segnet_*, encoder_*, decoder_*, staff_*.onnx (homr, CC BY-SA 4.0) · KALIBRIERBILDER: Ordner mit einigen Notenseiten (PNG)
Ergebnis: segnet/encoder mit 8 Bit für den Prozessor, mit halber Genauigkeit für die Grafikkarte (-gpu), decoder als Schleife (decoder_schleife.py)."""
import glob, hashlib, json, os, subprocess, sys, tempfile
import numpy as np, onnx, onnxruntime as ort
from PIL import Image
from onnxconverter_common import float16
from onnxruntime.quantization import CalibrationDataReader, QuantFormat, QuantType, quantize_dynamic, quantize_static
from onnxruntime.quantization.shape_inference import quant_pre_process

quelle, bilder, ziel = sys.argv[1:4]; hier = os.path.dirname(os.path.abspath(__file__)); tmp = tempfile.mkdtemp(); os.makedirs(ziel, exist_ok=True)
da = lambda n: glob.glob(os.path.join(quelle, n + '*.onnx'))[0]; t = lambda n: os.path.join(tmp, n + '.onnx')
quant_pre_process(da('encoder'), t('enc')); quant_pre_process(da('segnet'), t('seg'), skip_symbolic_shape=True)
quantize_dynamic(t('enc'), t('encoder'), op_types_to_quantize=['MatMul', 'Gemm'], per_channel=True, weight_type=QuantType.QInt8)

class Kacheln(CalibrationDataReader):
    def __init__(self):
        l = []
        for f in sorted(glob.glob(os.path.join(bilder, '*.png'))):
            im = Image.open(f).convert('L'); im = im.resize((1920, round(im.height * 1920 / im.width)), Image.BICUBIC); a = np.asarray(im, np.float32)
            l += [np.repeat(a[None, None, y:y + 320, x:x + 320], 3, 1) for y in range(200, a.shape[0] - 320, 640) for x in range(0, 1600, 533)]
        self.i = iter(l)
    def get_next(self):
        x = next(self.i, None); return None if x is None else {'input': x}
quantize_static(t('seg'), t('segnet'), Kacheln(), quant_format=QuantFormat.QDQ, op_types_to_quantize=['Conv'], per_channel=True, activation_type=QuantType.QUInt8, weight_type=QuantType.QInt8)
for a, b in (('seg', 'segnet-gpu'), ('enc', 'encoder-gpu')): onnx.save(float16.convert_float_to_float16(onnx.load(t(a)), keep_io_types=True), t(b))
subprocess.run([sys.executable, os.path.join(hier, 'decoder_schleife.py'), da('decoder'), t('decoder')], check=True)

netze = {n: t(n) for n in ('segnet', 'encoder', 'decoder', 'segnet-gpu', 'encoder-gpu')}; netze.update({os.path.basename(f): f for f in glob.glob(os.path.join(quelle, 'staff_*.onnx'))})
liste = {}
for n, f in netze.items():
    b = open(f, 'rb').read(); teile = []
    for i in range(0, len(b), 15_000_000):
        k = f"{n.split('-')[0] if n.startswith('staff') else n}-{i // 15_000_000}.bin"; open(os.path.join(ziel, k), 'wb').write(b[i:i + 15_000_000]); teile.append(k)
    liste[n] = {'groesse': len(b), 'sha256': hashlib.sha256(b).hexdigest(), 'teile': teile}
# Sollwerte der Probe für die Grafikkarte (probe.ts), mit den ungekürzten Netzen gerechnet
subprocess.run(['node', '--experimental-strip-types', os.path.join(hier, 'probe-schreiben.mjs'), tmp], check=True)
k = np.fromfile(os.path.join(tmp, 'kachel.bin'), np.uint8).reshape(1, 1, 320, 320).astype(np.float32); y = np.fromfile(os.path.join(tmp, 'system.bin'), np.uint8).reshape(1, 1, 256, 1280).astype(np.float32)
s = ort.InferenceSession(t('seg')).run(None, {'input': np.repeat(k, 3, 1)})[0].argmax(1)[0]; e = ort.InferenceSession(t('enc')).run(None, {'input': (y / 255 - .7931) / np.float32(.1738)})[0].ravel()
json.dump({'dateien': liste, 'probe': {'seg': ''.join(str(int(s[a, b])) for a in range(4, 320, 8) for b in range(4, 320, 8)), 'enc': [round(float(e[(i * 3271 + 17) % e.size]), 3) for i in range(200)]}}, open(os.path.join(ziel, 'liste.json'), 'w'))
