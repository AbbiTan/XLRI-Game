# Tripo text -> reference image (generate_image, 5 credits). Usage: python3 -I tools/tripo_image.py "name=prompt" ...
# The API key is added by the environment network settings; it is never in this file.
import json, sys, time, urllib.request
API = 'https://api.tripo3d.ai/v2/openapi/task'
def req(url, data=None):
    r = urllib.request.Request(url, data=json.dumps(data).encode() if data else None, headers={'Content-Type': 'application/json', 'User-Agent': 'curl/8.5.0'})
    return json.load(urllib.request.urlopen(r))
jobs = {}
for arg in sys.argv[1:]:
    name, prompt = arg.split('=', 1)
    jobs[name] = req(API, {'type': 'generate_image', 'prompt': prompt})['data']['task_id']
while jobs:
    time.sleep(5)
    for name, t in list(jobs.items()):
        d = req(f'{API}/{t}')['data']
        if d['status'] in ('success', 'failed', 'cancelled', 'banned', 'expired'):
            if d['status'] == 'success': open(name + '.png','wb').write(urllib.request.urlopen(urllib.request.Request(d['output']['generated_image'], headers={'User-Agent': 'curl/8.5.0'})).read()); print(name, 'ok')
            else: print(name, d['status'])
            del jobs[name]
