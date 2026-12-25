"""共用工具：遊戲座標 (x, 上 y, z) 與 Blender 座標 (x, -z, y) 的轉換、網格累積器。"""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
RAW = os.environ.get("YH_RAW", os.path.join(ROOT, "tools", "raw"))
os.makedirs(RAW, exist_ok=True)

def B(x, y, z):
    return Vector((x, -z, y))

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def srgb(h):
    if not isinstance(h, str): return tuple(h)
    h = h.lstrip("#"); h = "".join(q * 2 for q in h) if len(h) == 3 else h
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)

def image(name, arr, color=True):
    """arr: H×W×3 或 4，0..1（顏色圖為 sRGB 編碼值）。"""
    h, w = arr.shape[:2]
    a = np.ones((h, w, 4), np.float32)
    a[..., :arr.shape[2]] = arr
    im = bpy.data.images.new(name, w, h, alpha=arr.shape[2] == 4, float_buffer=False)
    im.colorspace_settings.name = "sRGB" if color else "Non-Color"
    im.pixels.foreach_set(np.clip(a[::-1], 0, 1).ravel())
    im.pack()
    return im

def material(name, base=(1, 1, 1), rough=.7, metal=0., emit=None, strength=1., tex=None, nrm=None, orm=None, etex=None, vcol=False, alpha=False, double=False):
    m = bpy.data.materials.new(name)
    if hasattr(m, "use_nodes"): m.use_nodes = True
    nt = m.node_tree
    p = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    p.inputs["Base Color"].default_value = (*base, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metal
    m.use_backface_culling = not double
    def img(i):
        n = nt.nodes.new("ShaderNodeTexImage"); n.image = i; return n
    if tex:
        t = img(tex)
        nt.links.new(t.outputs[0], p.inputs["Base Color"])
        if alpha: nt.links.new(t.outputs[1], p.inputs["Alpha"])
    if nrm:
        n = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(img(nrm).outputs[0], n.inputs[1]); nt.links.new(n.outputs[0], p.inputs["Normal"])
    if orm:
        s = nt.nodes.new("ShaderNodeSeparateColor")
        nt.links.new(img(orm).outputs[0], s.inputs[0])
        nt.links.new(s.outputs[1], p.inputs["Roughness"]); nt.links.new(s.outputs[2], p.inputs["Metallic"])
    if emit or etex:
        p.inputs["Emission Strength"].default_value = strength
        if etex: nt.links.new(img(etex).outputs[0], p.inputs["Emission Color"])
        else: p.inputs["Emission Color"].default_value = (*emit, 1)
    return m

class Mesh:
    """以頂點、面、UV、頂點色累積的網格。"""
    def __init__(self): self.v, self.f, self.uv, self.c, self.m = [], [], [], [], []; self.T = None
    def add(self, verts, faces, uvs, col, mat):
        if self.T: verts = [self.T(v) for v in verts]
        o = len(self.v); self.v += verts
        for f, u in zip(faces, uvs):
            self.f.append([i + o for i in f]); self.uv.append(u)
            self.c.append(col if not callable(col) else [col(verts[i]) for i in f]); self.m.append(mat)
    def build(self, name, mats, smooth=False):
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(B(*v)) for v in self.v], [], self.f); me.update()
        uv = me.uv_layers.new(name="UVMap")
        uv.data.foreach_set("uv", np.array([c for u in self.uv for c in u], np.float32).ravel())
        cl = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
        cols = []
        for f, c in zip(self.f, self.c):
            cols += ([(*c, 1)] * len(f)) if not isinstance(c, list) else [(*k, 1) for k in c]
        cl.data.foreach_set("color", np.array(cols, np.float32).ravel())
        for m in mats: me.materials.append(m)
        me.polygons.foreach_set("material_index", self.m)
        ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob)
        return ob

def export(path, **k):
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_apply=False, **k)
    print("wrote", path, os.path.getsize(path) // 1024, "KB")
