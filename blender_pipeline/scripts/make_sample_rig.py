"""產生符合規格的範例角色 .blend：骨架、掛點、8 段動作與 HIT 標記。用來驗證管線，也可當新角色的起始檔。

  blender -b --python blender_pipeline/scripts/make_sample_rig.py -- 輸出.blend
  python blender_pipeline/scripts/make_sample_rig.py 輸出.blend
"""
import math
import sys
from pathlib import Path

import bpy

BONES = {  # name: (head, tail, parent)
    "hips": ((0, 0, 0.9), (0, 0, 1.05), None), "chest": ((0, 0, 1.05), (0, 0, 1.5), "hips"), "head": ((0, 0, 1.5), (0, 0, 1.8), "chest"),
    "arm_R": ((-0.24, 0, 1.42), (-0.26, 0, 1.14), "chest"), "hand_R": ((-0.26, 0, 1.14), (-0.27, 0, 0.86), "arm_R"),
    "arm_L": ((0.24, 0, 1.42), (0.26, 0, 1.14), "chest"), "hand_L": ((0.26, 0, 1.14), (0.27, 0, 0.86), "arm_L"),
    "leg_R": ((-0.12, 0, 0.9), (-0.12, 0, 0.46), "hips"), "foot_R": ((-0.12, 0, 0.46), (-0.12, 0, 0.0), "leg_R"),
    "leg_L": ((0.12, 0, 0.9), (0.12, 0, 0.46), "hips"), "foot_L": ((0.12, 0, 0.46), (0.12, 0, 0.0), "leg_L"),
}
BLOCKS = {  # bone: (size, center)
    "hips": ((0.36, 0.22, 0.18), (0, 0, 0.95)), "chest": ((0.46, 0.27, 0.42), (0, 0, 1.28)), "head": ((0.23, 0.25, 0.3), (0, 0, 1.65)),
    "arm_R": ((0.14, 0.15, 0.28), (-0.27, 0, 1.28)), "hand_R": ((0.12, 0.13, 0.28), (-0.28, 0, 1.0)), "arm_L": ((0.14, 0.15, 0.28), (0.27, 0, 1.28)), "hand_L": ((0.12, 0.13, 0.28), (0.28, 0, 1.0)),
    "leg_R": ((0.16, 0.18, 0.44), (-0.12, 0, 0.68)), "foot_R": ((0.14, 0.17, 0.46), (-0.12, -0.01, 0.23)), "leg_L": ((0.16, 0.18, 0.44), (0.12, 0, 0.68)), "foot_L": ((0.14, 0.17, 0.46), (0.12, -0.01, 0.23)),
}
D = math.radians
CLIPS = {  # name: (frames, hit, {frame_fraction: {bone: x_rotation_deg}})
    "Idle": (60, None, {0: {}, 0.5: {"chest": 3, "arm_R": 5, "arm_L": 5}, 1: {}}),
    "Run": (20, None, {0: {"leg_R": 45, "leg_L": -45, "arm_R": -40, "arm_L": 40}, 0.5: {"leg_R": -45, "leg_L": 45, "arm_R": 40, "arm_L": -40}, 1: {"leg_R": 45, "leg_L": -45, "arm_R": -40, "arm_L": 40}}),
    "Attack": (24, 0.4, {0: {}, 0.25: {"arm_R": 150, "chest": -15}, 0.4: {"arm_R": 50, "chest": 25}, 1: {}}),
    "Cast": (24, 0.45, {0: {}, 0.45: {"arm_R": 95, "arm_L": 95, "chest": 10}, 1: {}}),
    "Ult": (57, 0.62, {0: {}, 0.2: {"leg_R": 40, "leg_L": 40, "chest": 30}, 0.5: {"arm_R": 170, "arm_L": 160, "chest": -25}, 0.62: {"arm_R": 45, "arm_L": 45, "chest": 40}, 1: {}}),
    "Hit": (13, None, {0: {}, 0.3: {"chest": -28, "head": -18}, 1: {}}),
    "Block": (18, None, {0: {}, 0.3: {"arm_R": 100, "arm_L": 100, "chest": 12}, 1: {}}),
    "KO": (39, None, {0: {}, 0.4: {"chest": -30}, 1: {"hips": 85, "chest": 15}}),
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else sys.argv[1:]
    out = Path(argv[0]).resolve()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps = 30
    arm = bpy.data.objects.new("Armature", bpy.data.armatures.new("Armature"))
    sc.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for n, (h, t, par) in BONES.items():
        b = arm.data.edit_bones.new(n)
        b.head, b.tail = h, t
        if par:
            b.parent = arm.data.edit_bones[par]
    bpy.ops.object.mode_set(mode="OBJECT")

    mat = bpy.data.materials.new("Body")
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.35, 0.08, 0.06, 1)
    bsdf.inputs["Metallic"].default_value = 0.6
    bsdf.inputs["Roughness"].default_value = 0.4
    bsdf.inputs["Emission Color"].default_value = (1, 0.12, 0.05, 1)
    bsdf.inputs["Emission Strength"].default_value = 0.25

    verts, faces, groups = [], [], {}
    def block(bone, size, c):
        i = len(verts)
        for x in (-0.5, 0.5):
            for y in (-0.5, 0.5):
                for z in (-0.5, 0.5):
                    verts.append((c[0] + x * size[0], c[1] + y * size[1], c[2] + z * size[2]))
        faces.extend([tuple(i + k for k in f) for f in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))])
        groups.setdefault(bone, []).extend(range(i, i + 8))
    for b, (s, c) in BLOCKS.items():
        block(b, s, c)
    block("hand_R", (0.05, 1.1, 0.09), (-0.28, -0.62, 0.86))  # 向前的長劍
    me = bpy.data.meshes.new("Body")
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    ob = bpy.data.objects.new("Body", me)
    sc.collection.objects.link(ob)
    for b, idx in groups.items():
        ob.vertex_groups.new(name=b).add(idx, 1.0, "REPLACE")
    ob.parent = arm
    ob.modifiers.new("Armature", "ARMATURE").object = arm

    def empty(name, loc, bone=None):
        e = bpy.data.objects.new(name, None)
        e.empty_display_size = 0.08
        sc.collection.objects.link(e)
        if bone:
            e.parent, e.parent_type, e.parent_bone = arm, "BONE", bone
            bpy.context.view_layer.update()
            e.matrix_world = e.matrix_world.Translation(loc)
        else:
            e.location = loc
    empty("Weapon_R", (-0.28, 0, 0.86), "hand_R")
    empty("Weapon_L", (0.28, 0, 0.86), "hand_L")
    empty("VFX_Origin", (-0.28, -1.1, 0.86), "hand_R")
    empty("Hit_Center", (0, 0, 1.12))
    empty("Camera_Ult_Anchor", (1.25, -2.5, 0.55))

    arm.animation_data_create()
    for name, (frames, hit, keys) in CLIPS.items():
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        arm.animation_data.action = act
        for f, pose in keys.items():
            for pb in arm.pose.bones:
                pb.rotation_mode = "XYZ"
                pb.rotation_euler = (D(pose.get(pb.name, 0)), 0, 0)
                pb.keyframe_insert("rotation_euler", frame=1 + round(f * frames))
        if hit:
            act.pose_markers.new("HIT").frame = 1 + round(hit * frames)
    arm.animation_data.action = bpy.data.actions["Idle"]
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(out))
    print(f"已建立 {out}")


if __name__ == "__main__":
    main()
