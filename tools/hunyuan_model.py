# Hunyuan3D 2.1 (Hugging Face ZeroGPU space) image -> shape + texture. Free quota is ~270 s of GPU a day, about one prop.
# Usage: python3 -I tools/hunyuan_model.py name ...  (reads name.png)
import sys, shutil, json
from gradio_client import Client, handle_file
c = Client('https://tencent-hunyuan3d-2-1.hf.space/', verbose=False)
for name in sys.argv[1:]:
    try:
        r = c.predict(image=handle_file(name + '.png'), steps=30, guidance_scale=5.0, seed=1234, octree_resolution=256,
                      check_box_rembg=True, num_chunks=8000, randomize_seed=False, api_name='/generation_all')
        shutil.copy(r[0], name + '_white.glb'); shutil.copy(r[1], name + '_tex.glb' if str(r[1]).endswith('.glb') else name + '_tex' + str(r[1])[-4:])
        print(name, 'ok', r[0], r[1], json.dumps(r[3])[:200], flush=True)
    except Exception as e: print(name, 'ERR', str(e)[:300], flush=True)
