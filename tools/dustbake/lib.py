import bpy, bmesh, json, os, re, sys, math
from mathutils import Vector, Matrix
SKIP_ANC=('scr_','lmp_','bar_','cam_','hit_','prop_','pnl_','screens','window_glass')
GROUP_PRE=('ctl_','ndl_')
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def load(p): bpy.ops.import_scene.gltf(filepath=p)
def mat0(o): return o.data.materials[0] if o.data.materials else None
def special_mat(o):
    m=mat0(o)
    if not m: return False
    if m.blend_method in('BLEND',) and m.diffuse_color[3]<0.99: return True
    if m.use_nodes:
        b=m.node_tree.nodes.get('Principled BSDF')
        if b:
            c=b.inputs['Emission Color'].default_value
            if b.inputs['Emission Strength'].default_value>0 and (c[0]+c[1]+c[2])>0.01: return True
            if b.inputs['Alpha'].default_value<0.99: return True
    return False
def anc(o):
    while o: yield o; o=o.parent
def skipped(o, root_names=()):
    if o.type!='MESH': return True
    if special_mat(o): return True
    for a in anc(o):
        if a.name.startswith(SKIP_ANC) and a.parent is not None: return True
        if a.name.startswith(SKIP_ANC) and a.parent is None and not a.name.startswith('prop_') : return True
    return False
def group_of(o):
    for a in anc(o):
        if a.name.startswith(GROUP_PRE): return a
    r=o
    while r.parent: r=r.parent
    return r
def parts_of(stem):
    """-> {partid: (groupnode, [mesh objs])}"""
    out={}
    for o in bpy.data.objects:
        if o.type=='MESH' and not skipped(o):
            g=group_of(o); out.setdefault(g.name,(g,[]))[1].append(o)
    return out
def merged_local(g, objs):
    bm=bmesh.new(); inv=g.matrix_world.inverted()
    for o in objs:
        t=bmesh.new(); t.from_mesh(o.data); t.transform(inv@o.matrix_world)
        if (inv@o.matrix_world).determinant()<0: bmesh.ops.reverse_faces(t,faces=t.faces)
        me=bpy.data.meshes.new('tmp'); t.to_mesh(me); t.free(); bm.from_mesh(me); bpy.data.meshes.remove(me)
    me=bpy.data.meshes.new('part'); bm.to_mesh(me); bm.free(); return me
def bbox(me):
    vs=[v.co for v in me.vertices]
    return Vector((min(v.x for v in vs),min(v.y for v in vs),min(v.z for v in vs))),Vector((max(v.x for v in vs),max(v.y for v in vs),max(v.z for v in vs)))
