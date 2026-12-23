# blender -b -P apply.py -- sheetdir textured.glb outdir
import sys,os
sys.path.insert(0,os.environ['DBK']); from lib import *
sd,tex,out=sys.argv[-3:]; os.makedirs(out,exist_ok=True)
man=json.load(open(os.path.join(sd,'manifest.json'))); S=man['scale']; SRC='/var/home/ben/Projects/Dustwake/dustwake/art/placeholders/'
reset(); load(tex)
bakes=[o for o in bpy.data.objects if o.type=='MESH']
# pull per-part geometry (verts, faces with uv+material) as plain data using bmesh face centroid test
pieces={}
for p in man['parts']:
    mn=Vector(p['mn'])-Vector((.002,.002,.002))*S; mx=Vector(p['mx'])+Vector((.002,.002,.002))*S
    for ob in bakes:
        bm=bmesh.new(); bm.from_mesh(ob.data); bm.transform(ob.matrix_world)
        kill=[f for f in bm.faces if not all(mn[i]<=f.calc_center_median()[i]<=mx[i] for i in range(3))]
        bmesh.ops.delete(bm,geom=kill,context='FACES')
        if bm.faces:
            off=Vector(p['off']); bm.transform(Matrix.Translation(-off)); bm.transform(Matrix.Scale(1.0/S,4))
            me=bpy.data.meshes.new(p['id']); bm.to_mesh(me); me.materials.clear()
            for m in ob.data.materials: me.materials.append(m)
            pieces.setdefault(p['id'],[]).append(me)
        bm.free()
print('PIECES',{k:sum(len(m.polygons) for m in v) for k,v in pieces.items()})
keepmats=list(bpy.data.materials)
for f in man['files']:
    stem=f[:-4]
    # stash baked meshes, rebuild scene from source
    names=[k for k in pieces if k.startswith(stem+'::')]
    stash=[(k,pieces[k]) for k in names]
    for k,v in stash:
        for me in v: me.use_fake_user=True
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    load(SRC+f)
    pp=parts_of(stem)
    for name,(g,objs) in pp.items():
        pid=stem+'::'+name
        if pid not in pieces: print('NO BAKE for',pid); continue
        for o in objs: bpy.data.objects.remove(o)
        for i,me in enumerate(pieces[pid]):
            ob=bpy.data.objects.new(name+'_baked',me); bpy.context.scene.collection.objects.link(ob)
            ob.parent=g; ob.matrix_parent_inverse=Matrix.Identity(4)
    bpy.ops.object.select_all(action='SELECT')
    tris=sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH')
    bpy.ops.export_scene.gltf(filepath=os.path.join(out,f),export_format='GLB',export_extras=True,export_cameras=True,export_image_format='JPEG',export_jpeg_quality=88)
    print('WROTE',f,'meshfaces',tris)
