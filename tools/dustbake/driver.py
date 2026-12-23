import json,os,subprocess,sys,time,base64,urllib.request,shutil
D=os.path.dirname(os.path.abspath(__file__)); B='http://dustbake.theuncannyvalley.cc'
OUT='/var/home/ben/Projects/Dustwake/dustwake/art/dustbake'; os.makedirs(OUT+'/glb',exist_ok=True)
only=sys.argv[1:]; FORCE=True; sheets=json.load(open(D+'/sheets.json'))
def api(path,data=None):
    req=urllib.request.Request(B+path,data=json.dumps(data).encode() if data else None,headers={'X-Requested-With':'XMLHttpRequest','Content-Type':'application/json'})
    return json.load(urllib.request.urlopen(req,timeout=120))
def get(path,dest):
    urllib.request.urlretrieve(B+path,dest)
def bl(script,*a):
    r=subprocess.run(['blender','-b','-P',D+'/'+script,'--']+list(a),env=dict(os.environ,DBK=D),capture_output=True,text=True)
    return r.stdout+r.stderr
for s in sheets:
    n=s['name']
    if only and n not in only: continue
    w=f'{D}/work/{n}'; shutil.rmtree(w,ignore_errors=True); os.makedirs(w,exist_ok=True)
    if all(os.path.exists(f"{OUT}/glb/{f}") for f in s['files']) and False: print('skip',n,flush=True); continue
    json.dump(s,open(w+'/spec.json','w'))
    o=bl('prep.py',w+'/spec.json',w); print(n,[l for l in o.splitlines() if 'SHEET' in l or 'rror' in l],flush=True)
    job=w+'/job.json'
    if False: jid=json.load(open(job))['id']
    else:
        d=base=base64=None
        data=base64_b=__import__('base64').b64encode(open(w+'/sheet.glb','rb').read()).decode()
        r=api('/api/jobs',dict(filename=n+'_sheet.glb',description=s['description'],views=s['views'],atlas=s['atlas'],data_b64=data,control='dustwake polish pass: '+n,moss_neg=s.get('moss_neg','')))
        jid=r['id']; json.dump(r,open(job,'w'))
    t0=time.time(); st='?'
    while time.time()-t0<1500:
        try: j=api('/api/jobs/'+jid); st=j['status']
        except Exception as e: st='err'; time.sleep(20); continue
        if st not in('queued','running','err'): break
        time.sleep(15)
    print(n,jid,st,round(time.time()-t0),flush=True)
    if st!='succeeded': continue
    pf=j.get('postflight') or {}
    for fn in ('model_textured.glb','moss.png','view_045.png','view_225.png','spin.gif'): 
        try: get(f'/api/jobs/{jid}/files/{fn}',f'{w}/{fn}')
        except Exception as e: print('dl fail',fn,e)
    o=bl('apply.py',w,w+'/model_textured.glb',w+'/out'); print([l for l in o.splitlines() if l.startswith(('WROTE','NO BAKE','PIECES')) or 'rror' in l],flush=True)
    for f in s['files']:
        if os.path.exists(f'{w}/out/{f}'): shutil.copy(f'{w}/out/{f}',f'{OUT}/glb/{f}')
    json.dump(dict(job=jid,ok=pf.get('ok'),ious=[v.get('iou') for v in pf.get('views',[])],failures=pf.get('failures')),open(w+'/result.json','w'))
print('ALL DONE',flush=True)
