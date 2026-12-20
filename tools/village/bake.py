"""Cycles contact shading and GLB export. Use --draft for a small CPU proof."""
import bpy
from mathutils import Vector
import os
import sys

draft = '--draft' in sys.argv
out = os.path.dirname(bpy.data.filepath)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.render.compositor_device = 'CPU'
cycles = scene.cycles
cycles.use_denoising = True
cycles.denoiser = 'OPENIMAGEDENOISE'
if not draft:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA'):
        prefs.compute_device_type = backend
        prefs.get_devices()
        for dev in prefs.devices:
            dev.use = dev.type == backend
        gpu = [dev.name for dev in prefs.devices if dev.use]
        if gpu:
            print('Cycles:', backend, gpu)
            break
    else:
        raise RuntimeError('No NVIDIA GPU found')
    cycles.device = 'GPU'
    cycles.denoising_use_gpu = True


def material(name, source, socket, distance=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    shader = tree.nodes.get('Principled BSDF')
    node = tree.nodes.new(source)
    if source == 'ShaderNodeAmbientOcclusion':
        node.samples = 3 if draft else 16
        node.inputs['Distance'].default_value = distance
        shader = tree.nodes.new('ShaderNodeEmission')
        tree.links.new(shader.outputs[0], tree.nodes.get('Material Output').inputs[0])
    else:
        node.layer_name = 'Paint'
        shader.inputs['Roughness'].default_value = .62
    tree.links.new(node.outputs['Color'], shader.inputs[socket])
    return m


def bake_parts(objects, path, distance):
    bpy.ops.object.select_all(action='DESELECT')
    ao = material('Contact', 'ShaderNodeAmbientOcclusion', 'Color', distance)
    paint = material('Paint', 'ShaderNodeVertexColor', 'Base Color')
    # Separate the parts during baking. A shadow of a closed lid must never stay
    # on an open chest, nor a neighbouring prop's shadow under changing sunlight.
    layout = {o: (o.location.copy(), o.rotation_euler.copy()) for o in objects}
    for i, obj in enumerate(objects):
        obj.location = (i*6, 0, 0)
        obj.select_set(True)
        obj.data.materials.append(ao)
        attrs = obj.data.color_attributes
        attrs.new(name='Occlusion', type='FLOAT_COLOR', domain='POINT')
        attrs.active_color = attrs['Occlusion']
    bpy.context.view_layer.objects.active = objects[0]
    cycles.samples = 2 if draft else 32
    bpy.ops.object.bake(type='EMIT', target='VERTEX_COLORS', use_clear=True)
    for obj in objects:
        mesh = obj.data
        attrs = mesh.color_attributes
        values = [v.color[0] for v in attrs['Occlusion'].data]
        print(obj.name, 'AO range', min(values), max(values), 'mean', sum(values)/len(values))
        if max(values) - min(values) < .01:
            raise RuntimeError('Empty AO bake on ' + obj.name)
        for v, amount, glow in zip(attrs['Paint'].data, values, mesh.attributes['_GLOW'].data):
            # Warm the deepest crevices and protect the lamp glass.
            amount = (1 - min(1, max(0, amount))) * (1-glow.value)
            r, g, b = v.color[:3]
            v.color = r*(1-.46*amount), g*(1-.57*amount), b*(1-.49*amount), 1
        attrs.remove(attrs['Occlusion'])
        attrs.active_color = attrs['Paint']
        mesh.materials[0] = paint
        obj.location, obj.rotation_euler = layout[obj]

    if path is None:  # Caller attaches textures before export.
        return

    # Preserve each local pivot and the two custom scalar attributes. The game
    # uses the mesh data directly. The node transforms are for the display only.
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB',
                              use_selection=True, export_materials='NONE', export_attributes=True, export_vertex_color='ACTIVE',
                              export_active_vertex_color_when_no_material=True, export_animations=False)


if __name__ == '__main__':
    bake_parts(list(scene.objects), os.path.join(out, 'village.glb'), .235)
    if '--no-render' in sys.argv:
        sys.exit(0)

    # Studio proof of the actual export meshes.
    world = bpy.data.worlds.new('Apricot')
    scene.world = world
    world.color = (.56, .69, .84)
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, -.005))
    floor = bpy.data.materials.new('Seafoam')
    floor.use_nodes = True
    floor.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = (.25, .48, .49, 1)
    bpy.context.object.data.materials.append(floor)


    def point(obj, p):
        obj.rotation_euler = (Vector(p)-obj.location).to_track_quat('-Z', 'Y').to_euler()


    for xyz, power, size, c in [((-4, -4.5, 7), 900, 4, (1, .79, .62)), ((3, 3, 5), 1150, 3, (1, .9, .66)),
                                ((3, -4, 3), 360, 4, (.77, .86, 1))]:
        bpy.ops.object.light_add(type='AREA', location=xyz)
        light = bpy.context.object
        light.data.energy, light.data.size, light.data.color = power, size, c
        point(light, (0, 0, .75))
    bpy.ops.object.camera_add(location=(.05, -10, 5.1))
    scene.camera = cam = bpy.context.object
    point(cam, (-.15, 0, 1.4))
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 7.21
    scene.view_settings.exposure = -.52
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.render.resolution_x, scene.render.resolution_y = 3200, 2320
    scene.render.resolution_percentage = 28 if draft else 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = os.path.join(out, 'village.png')
    cycles.samples = 6 if draft else 128
    cycles.max_bounces = 5
    cycles.adaptive_threshold = .012
    bpy.ops.render.render(write_still=True)
