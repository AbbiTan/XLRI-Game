# Tripo image -> textured GLB (image_to_model, PBR, 12k faces). Usage: python3 -I tools/tripo_model.py name ...  (reads name.png, writes name.glb)
# The API key is added by the environment network settings; it is never in this file.
import json, sys, time, subprocess
API = 'https://api.tripo3d.ai/v2/openapi'
def curl(*a): return json.loads(subprocess.check_output(['curl', '-s', *a]))
jobs = {}
for name in sys.argv[1:]:
    up = curl('-X', 'POST', f'{API}/upload/sts', '-F', f'file=@{name}.png')
    if up.get('code') != 0: up = curl('-X', 'POST', f'{API}/upload', '-F', f'file=@{name}.png')
    tok = up['data']['image_token']
    body = {'type': 'image_to_model', 'file': {'type': 'png', 'file_token': tok}, 'texture': True, 'pbr': True,
            'face_limit': 12000, 'texture_quality': 'standard', 'auto_size': True}
    r = curl('-X', 'POST', f'{API}/task', '-H', 'Content-Type: application/json', '-d', json.dumps(body))
    print(name, r, flush=True); jobs[name] = r['data']['task_id']
while jobs:
    time.sleep(8)
    for name, t in list(jobs.items()):
        d = curl(f'{API}/task/{t}')['data']
        if d['status'] in ('success', 'failed', 'cancelled', 'banned', 'expired', 'unknown'):
            print(name, d['status'], d.get('consumed_credit'), list((d.get('output') or {}).keys()), flush=True)
            o = d.get('output') or {}
            url = o.get('pbr_model') or o.get('model')
            if url: subprocess.run(['curl', '-s', '-o', name + '.glb', url])
            del jobs[name]
