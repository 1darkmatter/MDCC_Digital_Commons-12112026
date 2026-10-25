#!/usr/bin/env python3
"""Private MDCC GPU worker. Python 3.10+, standard library only."""
import argparse
import copy
import hashlib
import json
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid


def request(url, method='GET', data=None, headers=None, timeout=60):
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as response:
            return response.read()
    except urllib.error.HTTPError as error:
        detail = error.read(500).decode('utf-8', 'replace')
        raise RuntimeError(f'HTTP {error.code} at {url}: {detail}') from error


def multipart(fields, files):
    boundary = 'mdcc-' + uuid.uuid4().hex
    body = bytearray()
    for key, value in fields.items():
        body.extend(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
    for key, filename, content, content_type in files:
        body.extend(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"; filename="{filename}"\r\nContent-Type: {content_type}\r\n\r\n'.encode())
        body.extend(content)
        body.extend(b'\r\n')
    body.extend(f'--{boundary}--\r\n'.encode())
    return bytes(body), {'Content-Type': f'multipart/form-data; boundary={boundary}'}


class Worker:
    def __init__(self, config_path):
        self.cfg = json.loads(pathlib.Path(config_path).read_text(encoding='utf-8-sig'))
        self.app = self.cfg['app_url'].rstrip('/') + '/'
        self.comfy = self.cfg['comfy_url'].rstrip('/') + '/'
        parsed_app = urllib.parse.urlparse(self.app)
        local_app = parsed_app.hostname in ('127.0.0.1', 'localhost')
        if parsed_app.scheme != 'https' and not (local_app and parsed_app.scheme == 'http'):
            raise ValueError('Remote app_url must use HTTPS; localhost may use HTTP')
        if not self.comfy.startswith('http://127.0.0.1:') and not self.comfy.startswith('http://localhost:'):
            raise ValueError('comfy_url must point to local ComfyUI')
        if len(self.cfg['worker_token']) < 32:
            raise ValueError('Set the worker token from api/config.php')
        self.template = json.loads(pathlib.Path(self.cfg['workflow_path']).read_text(encoding='utf-8-sig'))
        self.workflow_sha256=hashlib.sha256(json.dumps(self.template,sort_keys=True,separators=(',',':')).encode()).hexdigest()
        if not isinstance(self.template, dict) or not all(isinstance(v, dict) and 'class_type' in v and 'inputs' in v for v in self.template.values()):
            raise ValueError('Export ComfyUI workflow using Save (API Format), then set workflow_path')
        self.field(self.cfg['prompt_node'], self.cfg.get('prompt_input', 'prompt'))
        references = self.cfg['reference_nodes']
        if not 1 <= len(references) <= 4:
            raise ValueError('Configure one to four LoadImage reference nodes')
        for node in references:
            self.field(node, self.cfg.get('reference_input', 'image'))
        if self.cfg.get('resolution_node'):
            for key in ('resolution_width_input', 'resolution_height_input'):
                self.field(self.cfg['resolution_node'], self.cfg[key])
        if self.cfg.get('length_node'):
            self.field(self.cfg['length_node'], self.cfg.get('length_input', 'length'))
        if self.cfg.get('output_node') and self.cfg['output_node'] not in self.template:
            raise ValueError('output_node does not exist in exported workflow')

    def field(self, node, key):
        if node not in self.template or key not in self.template[node]['inputs']:
            raise ValueError(f'Workflow mapping {node}.inputs.{key} not found')

    def app_json(self, action, value=None):
        url = urllib.parse.urljoin(self.app, self.cfg.get('api_path','api') + '?action=' + action)
        data = json.dumps(value).encode() if value is not None else None
        headers = {'Authorization': 'Bearer ' + self.cfg['worker_token']}
        if data is not None: headers['Content-Type'] = 'application/json'
        return json.loads(request(url, 'POST' if data is not None else 'GET', data, headers))

    def reference(self, job, slot):
        q = urllib.parse.urlencode({'action':'reference','id':job['id'],'slot':slot})
        url = urllib.parse.urljoin(self.app, self.cfg.get('api_path','api') + '?' + q)
        return request(url, headers={'Authorization':'Bearer ' + self.cfg['worker_token']})

    def upload_image(self, raw, slot):
        if raw.startswith(b'\xff\xd8\xff'): ext, mime='jpg','image/jpeg'
        elif raw.startswith(b'\x89PNG\r\n\x1a\n'): ext, mime='png','image/png'
        elif raw.startswith(b'RIFF') and raw[8:12]==b'WEBP': ext, mime='webp','image/webp'
        else:raise ValueError('Reference image has an unsupported format')
        payload, headers = multipart({'type':'input','overwrite':'false'}, [('image', f'mdcc-ref-{uuid.uuid4().hex}-{slot}.{ext}',raw,mime)])
        output=json.loads(request(urllib.parse.urljoin(self.comfy,'upload/image'),'POST',payload,headers,120))
        return output['name']

    def make_workflow(self, job):
        refs = job['references']
        if len(refs)>len(self.cfg['reference_nodes']):
            raise ValueError('Job has more references than configured workflow nodes')
        uploaded=[self.upload_image(self.reference(job,r['slot']),r['slot']) for r in refs]
        workflow=copy.deepcopy(self.template)
        workflow[self.cfg['prompt_node']]['inputs'][self.cfg.get('prompt_input','prompt')]=job['prompt']
        for index,node in enumerate(self.cfg['reference_nodes']):
            # Repeat the final image in unused slots, so no old private reference is reused.
            workflow[node]['inputs'][self.cfg.get('reference_input','image')]=uploaded[min(index,len(uploaded)-1)]
        dimensions={'portrait':(544,960),'landscape':(960,544),'square':(768,768)}
        if self.cfg.get('resolution_node'):
            w,h=dimensions[job['aspect']]
            fields=workflow[self.cfg['resolution_node']]['inputs']
            fields[self.cfg['resolution_width_input']]=w
            fields[self.cfg['resolution_height_input']]=h
        if self.cfg.get('length_node'):
            workflow[self.cfg['length_node']]['inputs'][self.cfg.get('length_input','length')]=job['seconds']*int(self.cfg.get('frames_per_second',24))
        return workflow

    def generate(self, job):
        graph=self.make_workflow(job)
        payload=json.dumps({'prompt':graph,'client_id':'mdcc-'+uuid.uuid4().hex}).encode()
        response=json.loads(request(urllib.parse.urljoin(self.comfy,'prompt'),'POST',payload,{'Content-Type':'application/json'},120))
        if response.get('node_errors'):
            raise RuntimeError('ComfyUI node errors: '+str(response['node_errors'])[:1000])
        prompt_id=response['prompt_id']
        deadline=time.monotonic()+int(self.cfg.get('generation_timeout_seconds',21600))
        while time.monotonic()<deadline:
            time.sleep(max(2,int(self.cfg.get('poll_seconds',15))))
            history=json.loads(request(urllib.parse.urljoin(self.comfy,'history/'+prompt_id)))
            result=history.get(prompt_id)
            if result is None: continue
            if result.get('status',{}).get('status_str')=='error':
                raise RuntimeError('ComfyUI workflow failed; inspect ComfyUI console')
            outputs=result.get('outputs',{})
            preferred=self.cfg.get('output_node')
            nodes=[outputs.get(preferred,{})] if preferred else outputs.values()
            for node in nodes:
                for key in ('videos','gifs','images'):
                    for file in node.get(key,[]):
                        filename=file.get('filename','')
                        if filename.lower().endswith('.mp4'):
                            query=urllib.parse.urlencode({'filename':filename,'subfolder':file.get('subfolder',''),'type':file.get('type','output')})
                            return request(urllib.parse.urljoin(self.comfy,'view?'+query),timeout=300)
            raise RuntimeError('Workflow completed without an MP4 in ComfyUI video outputs. Set output_node or add SaveVideo.')
        raise TimeoutError('ComfyUI generation timed out; inspect history before retrying')

    def complete(self, job, raw):
        payload,headers=multipart({'id':str(job['id']),'workflow_sha256':self.workflow_sha256},[('video',f'mdcc-{job["id"]}.mp4',raw,'video/mp4')])
        headers['Authorization']='Bearer '+self.cfg['worker_token']
        request(urllib.parse.urljoin(self.app,self.cfg.get('api_path','api') + '?action=complete'),'POST',payload,headers,600)

    def run(self, once=False):
        print('MDCC worker ready. Workflow mappings validated.', flush=True)
        while True:
            job=None
            try:
                job=self.app_json('next',{'worker_id':self.cfg.get('worker_id','gpu-worker')})['job']
                if job:
                    print(f"Generating job {job['id']}: {job['title']}", flush=True)
                    self.complete(job,self.generate(job))
                    print(f"Job {job['id']} ready for MDCC review", flush=True)
                elif once:
                    print('No queued jobs',flush=True)
            except KeyboardInterrupt:
                print('Worker stopped',flush=True); return
            except Exception as exc:
                print(f'Worker error: {exc}',file=sys.stderr,flush=True)
                if job:
                    try:self.app_json('failed',{'id':job['id'],'error':str(exc)[:600]})
                    except Exception as report_error:print(f'Could not update job status: {report_error}',file=sys.stderr,flush=True)
                if once:raise
            if once:return
            time.sleep(max(3,int(self.cfg.get('poll_seconds',15))))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description='MDCC REF2V GPU worker')
    parser.add_argument('--config',default='worker_config.json')
    parser.add_argument('--check',action='store_true',help='Validate workflow mapping without claiming a job')
    parser.add_argument('--once',action='store_true',help='Check the queue once')
    args=parser.parse_args()
    worker=Worker(args.config)
    if args.check: print('Local workflow mapping is valid')
    else:worker.run(args.once)
