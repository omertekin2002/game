"""Bake Cycles AO per articulated part, export npcs.glb, and render front + back studio portraits."""
import sys
from pathlib import Path
import bpy
from mathutils import Vector

here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent / 'village')]
from bake import bake_parts, scene, cycles, draft, out

parts = [o for o in scene.objects if o.type == 'MESH' and '_GLOW' in o.data.attributes]
bake_parts(parts, None, 0.085)
# The exported file keeps joint translations. Only separate the cast for the turntable.
for obj in parts:
    name, joint = obj.name.split('_')
    if joint == 'head':
        mat = obj.data.materials[0].copy()
        obj.data.materials[0] = mat
        nodes, links = mat.node_tree.nodes, mat.node_tree.links
        tex = nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images[name]
        links.new(tex.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
# Export with the painted faces and active colour set. The standard material
# multiplies these in glTF. Reproduce that multiply in the studio shader too.
bpy.ops.export_scene.gltf(filepath=str(Path(out) / 'npcs.glb'), export_format='GLB',
                          use_selection=True, export_attributes=True, export_vertex_color='ACTIVE',
                          export_animations=False)
for obj in parts:
    name, joint = obj.name.split('_')
    obj.location.x += dict(digby=-1.38, ribbit=-.46, clover=.46, hoot=1.38)[name]
    if joint == 'head':
        tree = obj.data.materials[0].node_tree
        nodes, links = tree.nodes, tree.links
        tex = next(n for n in nodes if n.type == 'TEX_IMAGE')
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = 1
        links.new(tex.outputs['Color'], mix.inputs[1])
        links.new(next(n for n in nodes if n.type == 'VERTEX_COLOR').outputs['Color'], mix.inputs[2])
        links.new(mix.outputs['Color'], nodes.get('Principled BSDF').inputs['Base Color'])
if '--no-render' in sys.argv:
    sys.exit(0)


def aim(target, subject):
    subject.rotation_euler = (Vector(target) - subject.location).to_track_quat('-Z', 'Y').to_euler()


def pedestal(x, y, r):
    for z, w, h, c in [(-.082, r, .106, (.035, .205, .206)),
                       (-.039, r + .002, .012, (.9, .49, .13)),
                       (-.018, r - .002, .036, (.75, .58, .37))]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=72, radius=w, depth=h, location=(x, y, z))
        o = bpy.context.object
        b = o.modifiers.new('Turned rim', 'BEVEL')
        b.width, b.segments = min(.012, h / 4), 3
        mat = bpy.data.materials.new('Lacquer')
        mat.use_nodes = True
        mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*c, 1)
        o.data.materials.append(mat)


# Turned display stands under each villager (studio layout only)
for sx in (-1.38, -0.46, 0.46, 1.38):
    pedestal(sx, 0.0, 0.36)

scene.world = bpy.data.worlds.new('Skylight')
scene.world.color = (.54, .69, .82)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.135))
floor = bpy.data.materials.new('Seafoam')
floor.use_nodes = True
floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.19, .39, .40, 1)
bpy.context.object.data.materials.append(floor)

for pos, power, size, c in [((-2.8, -4.2, 4.8), 420, 3.2, (1, .84, .65)),
                            ((1.8, 2.2, 3.8), 460, 2.6, (1, .90, .62)),
                            ((2.8, -3.5, 2.2), 210, 2.8, (.76, .87, 1))]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    light = bpy.context.object
    light.data.energy, light.data.size, light.data.color = power, size, c
    aim((0, 0, .52), light)

bpy.ops.object.camera_add(location=(0, -5.6, 1.08))
scene.camera = cam = bpy.context.object
aim((0, 0, .52), cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 3.95
scene.view_settings.exposure = -.42
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.resolution_x, scene.render.resolution_y = 3600, 1500
scene.render.resolution_percentage = 45 if draft else 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = str(Path(out) / 'npcs.png')
cycles.samples = 5 if draft else 96
cycles.max_bounces = 5
cycles.adaptive_threshold = .012
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.wm.save_as_mainfile(filepath=str(Path(out) / 'NPCs-Studio.blend'), compress=True)
bpy.ops.render.render(write_still=True)

# Second angle: back 3/4 view so capes, satchels, tails, straps & hats are inspected from behind too.
cam.location = (1.6, 5.2, 1.65)
aim((0, 0, .52), cam)
cam.data.ortho_scale = 4.15
scene.render.filepath = str(Path(out) / 'npcs_back.png')
cycles.samples = 4 if draft else 48
bpy.ops.render.render(write_still=True)
