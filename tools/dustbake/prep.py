# blender -b -P prep.py -- spec.json outdir
import sys,os
sys.path.insert(0,os.environ['DBK']); from lib import *
spec=json.load(open(sys.argv[-2])); out=sys.argv[-1]; os.makedirs(out,exist_ok=True)
SRC='/var/home/ben/Projects/Dustwake/dustwake/art/placeholders/'
S=spec.get('scale',1.0); data=[]
for f in spec['files']:
    reset(); load(SRC+f); stem=f[:-4]
    for name,(g,objs) in parts_of(stem).items():
        me=merged_local(g,objs); mn,mx=bbox(me)
        data.append(dict(id=stem+'::'+name,verts=[tuple(v.co*S) for v in me.vertices],polys=[tuple(p.vertices) for p in me.polygons],mn=tuple(mn*S),mx=tuple(mx*S)))
reset()
data.sort(key=lambda d:-(d['mx'][1]-d['mn'][1]))
tot=sum((d['mx'][0]-d['mn'][0]+.1)*(d['mx'][1]-d['mn'][1]+.1) for d in data)
gap=spec.get('gap',0.08)*S
W=1e9 if len(data)==1 else max(math.sqrt(tot)*1.5, max(d['mx'][0]-d['mn'][0] for d in data)*1.2)
x=y=rowh=0; man=[]
for d in data:
    w=d['mx'][0]-d['mn'][0]; h=d['mx'][1]-d['mn'][1]
    if len(data)==1: off=(0.0,0.0,0.0)
    else:
        if x>0 and x+w>W: x=0; y+=rowh+gap; rowh=0
        off=(x-d['mn'][0], y-d['mn'][1], -d['mn'][2]); x+=w+gap; rowh=max(rowh,h)
    me=bpy.data.meshes.new(d['id']); me.from_pydata([Vector(v)+Vector(off) for v in d['verts']],[],d['polys']); me.update()
    ob=bpy.data.objects.new(d['id'],me); bpy.context.scene.collection.objects.link(ob)
    man.append(dict(id=d['id'],off=off,mn=[d['mn'][i]+off[i] for i in range(3)],mx=[d['mx'][i]+off[i] for i in range(3)]))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(out,'sheet.glb'),export_format='GLB',use_selection=True)
json.dump(dict(scale=S,parts=man,files=spec['files']),open(os.path.join(out,'manifest.json'),'w'))
print('SHEET parts',len(man),'faces',sum(len(o.data.polygons) for o in bpy.data.objects))
