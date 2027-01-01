"""Bake in isolation, then light the fitted kit with the original, packed hero."""
import sys
from math import pi
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

here = Path(__file__).resolve().parent
sys.path[:0] = [str(here), str(here.parent / 'village')]
# Start in CPU mode for a local production bake, then use the same AO
# settings as the GPU export. The optional draft render stays separate.
cpu = '--cpu-bake' in sys.argv
if cpu:
    sys.argv.append('--draft')
import bake
from bake import bake_parts, cycles, draft, out, scene

if cpu:
    bake.draft = False

parts = [o for o in scene.objects if o.type == 'MESH' and '_GLOW' in o.data.attributes]
for o in scene.objects:
    o.hide_render = o not in parts
bake_parts(parts, str(Path(out) / 'pip.glb'), .044)
if cpu or '--no-render' in sys.argv:
    sys.exit(0)


def aim(target, subject):
    subject.rotation_euler = (Vector(target) - subject.location).to_track_quat('-Z', 'Y').to_euler()


def pedestal(x, y, r):
    for z, w, h, c in [(-.082, r, .106, (.035, .205, .206)),
                       (-.039, r+.002, .012, (.9, .49, .13)),
                       (-.018, r-.002, .036, (.75, .58, .37))]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=w, depth=h, location=(x, y, z))
        o = bpy.context.object
        b = o.modifiers.new('Turned rim', 'BEVEL')
        b.width, b.segments = min(.012, h/4), 4
        mat = bpy.data.materials.new('Lacquer')
        mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (*c, 1)
        o.data.materials.append(mat)


objects = bpy.data.objects
body, shoulder, suit = [objects[name] for name in ('body', 'armR', 'tailoring')]
bag = objects['satchel']
for name in ('sleeve', 'paw', 'fist', 'potion'):
    objects[name].hide_render = True
    objects[name].hide_set(True)
for o in (body, shoulder, objects['armR_mesh'], suit, bag):
    o.hide_render = False
# Two angles on the same travelling clothes. The new sword is parented at
# the true grip in armR's local coordinates. A local Y twist shows the flat.
def mannequin(x, y, angle, shiny):
    root = bpy.data.objects.new('Pip', None)
    scene.collection.objects.link(root)
    root.location = (x, y, 0)
    root.rotation_euler.z = angle
    for src in [body, suit, bag, shoulder]:
        if shiny:
            obj = src.copy()
            scene.collection.objects.link(obj)
            if src == shoulder:
                child = objects['armR_mesh'].copy()
                scene.collection.objects.link(child)
                child.parent = obj
        else:
            obj = src
        obj.parent = root
        if src == shoulder:
            sw = objects['shinyTP' if shiny else 'steelTP']
            sw.hide_render = False
            sw.parent = obj
            sw.location = (-.05886, 0, -.12155)
            sw.rotation_euler = (Matrix.Rotation(1.98 if shiny else 2.09, 3, 'X')
                                 @ Matrix.Rotation(-.52, 3, 'Y')).to_euler()
    pedestal(x, y, .382)


mannequin(-.584, -.01, -.11, False)
mannequin(.55, .02, pi-.245, True)
for i, name in enumerate(['steelFP', 'shinyFP']):
    sword = objects[name]
    sword.hide_render = False
    sword.rotation_euler = (.24, -.07 if i else .07, .24)
    sword.location = ((i-.5)*.31, -.51, .026)
    pedestal(sword.location.x, sword.location.y, .111)

scene.world = bpy.data.worlds.new('Skylight')
scene.world.color = (.53, .69, .82)
bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.135))
floor = bpy.data.materials.new('Pond')
floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.15, .34, .35, 1)
bpy.context.object.data.materials.append(floor)
for pos, power, size, c in [((-1.8, -2.4, 3.6), 159, 2.2, (1, .83, .64)),
                            ((1, 1.1, 2.6), 205, 1.46, (1, .89, .58)),
                            ((1.7, -2, 1.55), 93, 2., (.76, .87, 1))]:
    bpy.ops.object.light_add(type='AREA', location=pos)
    light = bpy.context.object
    light.data.energy, light.data.size, light.data.color = power, size, c
    aim((0, 0, .39), light)
bpy.ops.object.camera_add(location=(0, -4, 1.96))
scene.camera = cam = bpy.context.object
aim((.0, -.083, .41), cam)
cam.data.type = 'ORTHO'
cam.data.ortho_scale = 2.37
scene.view_settings.exposure = -.38
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.render.resolution_x, scene.render.resolution_y = 3200, 2140
scene.render.resolution_percentage = 28 if draft else 100
scene.render.image_settings.file_format = 'PNG'
scene.render.filepath = '//pip.png'
cycles.samples = 5 if draft else 128
cycles.max_bounces = 5
cycles.adaptive_threshold = .012
bpy.ops.object.select_all(action='DESELECT')
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        a = area.spaces.active
        a.region_3d.view_perspective = 'CAMERA'
        a.overlay.show_overlays = False
        a.shading.type = 'MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(Path(out) / 'Pip-Studio.blend'), compress=True)
bpy.ops.render.render(write_still=True)
