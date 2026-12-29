import sherpa_onnx, soundfile as sf, numpy as np, json
d="kokoro-multi-lang-v1_0/"
tts=sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
 kokoro=sherpa_onnx.OfflineTtsKokoroModelConfig(model=d+"model.onnx",voices=d+"voices.bin",tokens=d+"tokens.txt",data_dir=d+"espeak-ng-data",dict_dir=d+"dict",lexicon=d+"lexicon-us-en.txt,"+d+"lexicon-zh.txt",lang="es"),num_threads=1)))
L=["¿Sabías que los árboles tienen internet?",
"Bajo el suelo hay redes de hongos que pueden conectar las raíces de varios árboles.",
"La llaman la wood wide web. Y dicen que funciona como internet: los árboles se mandan mensajes.",
"Según esa idea, cuando los insectos atacan a un árbol, este envía una señal de alerta.",
"Y sus vecinos preparan defensas antes de que los bichos lleguen.",
"También se dice que los árboles grandes alimentan a los más jóvenes.",
"Pero ojo: en bosques reales, los científicos todavía no han podido demostrar todo eso.",
"Aun así, bajo tus pies hay un mundo entero. Como una ciudad invisible.",
"Cosas que no sabías… y no necesitabas saber.",
"¡Suscríbete!"]
slots=[4,5,6,6,6,6,6,6,5,4]; FPS=30; out=[]; meta=[]
for l,s in zip(L,slots):
    a=tts.generate(l.replace("wood wide web","gud guaid güeb"),sid=29,speed=0.96)
    x=np.array(a.samples,dtype=np.float32); sr=a.sample_rate
    nz=np.where(np.abs(x)>0.008)[0]; x=x[max(0,nz[0]-600):nz[-1]+1800]
    sp=len(x)/sr; n=int(np.ceil((sp+(3.2 if l=="¡Suscríbete!" else 0.65))*FPS))
    out.append(np.pad(x,(int(.15*sr),n*sr//FPS-len(x)-int(.15*sr)))); meta.append([l,sp,n])
sf.write("a.wav",np.concatenate(out),sr); json.dump(meta,open("meta.json","w"))
print([round(m[2]/FPS,1) for m in meta], sum(m[2] for m in meta)/FPS)
