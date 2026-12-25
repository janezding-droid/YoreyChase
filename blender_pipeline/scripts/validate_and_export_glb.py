"""檢查掛點、動作、面數與材質，正規化比例後匯出 Draco .glb。

Blender CLI：
  blender -b source_blends/yourui.blend --python blender_pipeline/scripts/validate_and_export_glb.py -- --char yourui
bpy 模組（免安裝 Blender 本體）：
  python blender_pipeline/scripts/validate_and_export_glb.py --blend source_blends/yourui.blend --char yourui
"""
import argparse
import json
import shutil
import struct
import subprocess
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ANCHORS = ("Weapon_R", "Weapon_L", "VFX_Origin", "Hit_Center", "Camera_Ult_Anchor")
CLIPS = ("Idle", "Attack", "Cast", "Ult", "Hit", "Block", "KO", "Run")
ROOT = Path(__file__).resolve().parents[2]


class Report:
    def __init__(self):
        self.errors, self.warnings = [], []

    def error(self, m):
        self.errors.append(m)

    def warn(self, m):
        self.warnings.append(m)


def meshes():
    return [o for o in bpy.context.scene.objects if o.type == "MESH" and not o.hide_render]


def triangle_count(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    n = 0
    for o in objs:
        ev = o.evaluated_get(dg)
        m = ev.to_mesh()
        m.calc_loop_triangles()
        n += len(m.loop_triangles)
        ev.to_mesh_clear()
    return n


def bounds(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    lo, hi = Vector((1e9,) * 3), Vector((-1e9,) * 3)
    for o in objs:
        ev = o.evaluated_get(dg)
        for c in ev.bound_box:
            w = ev.matrix_world @ Vector(c)
            lo, hi = Vector(map(min, lo, w)), Vector(map(max, hi, w))
    return lo, hi


def rest_pose(on):
    for a in bpy.data.armatures:
        a.pose_position = "REST" if on else "POSE"
    bpy.context.view_layer.update()


def hit_fraction(action):
    a, b = action.frame_range
    m = next((x for x in action.pose_markers if x.name.upper() == "HIT"), None)
    return None if m is None or b <= a else round((m.frame - a) / (b - a), 4)


def validate(args, rep):
    objs = meshes()
    if not objs:
        rep.error("場景中沒有可匯出的網格")
        return {}
    arms = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    if len(arms) != 1:
        rep.error(f"需要恰好 1 個骨架，目前 {len(arms)} 個")
    names = {o.name for o in bpy.context.scene.objects if o.type == "EMPTY"} | {b.name for r in arms for b in r.data.bones}
    for a in ANCHORS:
        if a not in names:
            rep.error(f"缺少掛點 {a}")
    clips = {}
    for c in CLIPS:
        act = bpy.data.actions.get(c)
        if act is None:
            rep.error(f"缺少動作片段 {c}")
            continue
        if act.frame_range[1] - act.frame_range[0] < 2:
            rep.error(f"動作 {c} 沒有有效影格")
        h = hit_fraction(act)
        if h is not None:
            clips[c] = {"hit": h}
        elif c in ("Attack", "Cast", "Ult"):
            rep.warn(f"動作 {c} 沒有 HIT 標記，將使用預設命中點")
    tris = triangle_count(objs)
    if tris > args.max_tris:
        rep.error(f"三角面 {tris} 超過上限 {args.max_tris}")
    mats = {s.material for o in objs for s in o.material_slots if s.material}
    if len(mats) > 3:
        rep.error(f"材質 {len(mats)} 個，最多 3 個")
    elif len(mats) > 1:
        rep.warn(f"材質 {len(mats)} 個，建議合併為 1 個")
    for m in mats:
        if not m.node_tree:
            continue
        for n in m.node_tree.nodes:
            if n.type == "TEX_IMAGE" and n.image and max(n.image.size) > 2048:
                rep.error(f"貼圖 {n.image.name} 尺寸 {tuple(n.image.size)} 超過 2048")
    for o in objs:
        if any(abs(s - 1) > 1e-3 for s in o.scale):
            rep.warn(f"{o.name} 尚未套用縮放")
    deform = sum(b.use_deform for r in arms for b in r.data.bones)
    if deform > 64:
        rep.warn(f"變形骨骼 {deform} 根，建議 64 以內")
    return {"triangles": tris, "materials": len(mats), "bones": deform, "clips": clips}


def normalize(height):
    """以上層空物件縮放與落地，不動到骨架與動畫曲線。"""
    rest_pose(True)
    lo, hi = bounds(meshes())
    h = hi.z - lo.z
    k = height / h if height else 1.0
    root = bpy.data.objects.new("CharacterRoot", None)
    bpy.context.scene.collection.objects.link(root)
    for o in [o for o in bpy.context.scene.objects if o.parent is None and o is not root and o.type in {"MESH", "ARMATURE", "EMPTY"}]:
        o.parent = root
    root.scale = (k, k, k)
    root.location = (0, 0, -lo.z * k)
    rest_pose(False)
    return round(h, 3), round(k, 4)


def read_glb_json(path):
    b = path.read_bytes()
    magic, _, _ = struct.unpack_from("<III", b, 0)
    n, _ = struct.unpack_from("<II", b, 12)
    assert magic == 0x46546C67, "不是合法的 GLB"
    return json.loads(b[20 : 20 + n])


def export(args, out):
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out), export_format="GLB", export_yup=True, export_apply=False,
        export_animations=True, export_animation_mode="ACTIONS", export_force_sampling=True, export_optimize_animation_size=True,
        export_skins=True, export_influence_nb=4, export_cameras=False, export_lights=False,
        export_draco_mesh_compression_enable=not args.no_draco, export_draco_mesh_compression_level=6,
    )


def ensure_draco(out, rep):
    """桌面版 Blender 內建 Draco；pip 的 bpy 沒有附函式庫，改由 Node 腳本補壓縮。"""
    if "KHR_draco_mesh_compression" in read_glb_json(out).get("extensionsUsed", []):
        return
    node = shutil.which("node")
    if not node:
        rep.error("這個 Blender 沒有 Draco，也找不到 Node.js 可補壓縮。請改用桌面版 Blender 或加上 --no-draco")
        return
    r = subprocess.run([node, str(ROOT / "blender_pipeline/scripts/compress_draco.mjs"), str(out)], cwd=ROOT, capture_output=True, text=True)
    if r.returncode:
        rep.error(f"Draco 補壓縮失敗：{r.stderr.strip()[:300]}")
    else:
        rep.warn("Blender 內建 Draco 不可用，已由 compress_draco.mjs 補壓縮")


def verify(out, draco, rep):
    """讀回匯出結果，確認遊戲端真的拿得到需要的東西。"""
    g = read_glb_json(out)
    nodes = {n.get("name") for n in g.get("nodes", [])}
    anims = {a.get("name") for a in g.get("animations", [])}
    for a in ANCHORS:
        if a not in nodes:
            rep.error(f"匯出後的 .glb 遺失掛點 {a}")
    for c in CLIPS:
        if c not in anims:
            rep.error(f"匯出後的 .glb 遺失動作 {c}")
    if draco and "KHR_draco_mesh_compression" not in g.get("extensionsUsed", []):
        rep.error("Draco 壓縮未生效")


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [a for a in sys.argv[1:]]
    p = argparse.ArgumentParser(description="驗證並匯出角色 .glb")
    p.add_argument("--char", required=True, help="角色 id，例如 yourui")
    p.add_argument("--blend", help="以 bpy 模組執行時指定 .blend")
    p.add_argument("--out", default=str(ROOT / "public/assets/models"))
    p.add_argument("--height", type=float, default=1.8, help="目標身高（公尺），0 表示不縮放")
    p.add_argument("--max-tris", type=int, default=12000)
    p.add_argument("--no-draco", action="store_true")
    p.add_argument("--check-only", action="store_true")
    args = p.parse_args(argv)
    if args.blend:
        bpy.ops.wm.open_mainfile(filepath=str(Path(args.blend).resolve()))

    rep = Report()
    info = validate(args, rep)
    out = Path(args.out) / f"{args.char}.glb"
    if not rep.errors and not args.check_only:
        src_h, k = normalize(args.height)
        export(args, out)
        if not args.no_draco:
            ensure_draco(out, rep)
        verify(out, not args.no_draco, rep)
        info |= {"sourceHeight": src_h, "scale": k, "bytes": out.stat().st_size}
        out.with_suffix(".meta.json").write_text(json.dumps({"clips": info["clips"], "triangles": info["triangles"]}, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"char": args.char, "ok": not rep.errors, "errors": rep.errors, "warnings": rep.warnings, **info}, ensure_ascii=False, indent=2))
    sys.stdout.flush()
    if rep.errors:
        for f in (out, out.with_suffix(".meta.json")):
            if not args.check_only:
                f.unlink(missing_ok=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
