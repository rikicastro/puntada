"""Mercería fotografiada en un estudio virtual: Blender --background --python herramientas/merceria.py -- carpeta_salida [nombre]
Todo se modela y se ilumina aquí con la misma luz del tablero (arriba a la izquierda). Fondo transparente, sin sombra: la pone la web.
"""
import bpy, bmesh, math, sys, random
from mathutils import Vector
arg = sys.argv[sys.argv.index('--') + 1:]; SAL = arg[0]; SOLO = arg[1:] 
S = bpy.context.scene
def limpia():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.samples = 96; s.cycles.use_denoising = True; s.render.film_transparent = True
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
        for d in pr.devices: d.use = True
        s.cycles.device = 'GPU'
    except Exception as e: print('sin GPU', e)
    s.view_settings.view_transform = 'AgX' if False else 'Standard'
    w = bpy.data.worlds.new('m'); s.world = w; w.use_nodes = True; nt = w.node_tree
    bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); tc = nt.nodes.new('ShaderNodeTexCoord'); gr = nt.nodes.new('ShaderNodeTexGradient'); mp = nt.nodes.new('ShaderNodeMapping'); cr = nt.nodes.new('ShaderNodeValToRGB')
    # habitación: claro por la ventana (arriba izq.), oscuro al otro lado, para que el metal tenga qué reflejar
    mp.inputs['Rotation'].default_value = (0, 0, math.radians(-50)); cr.color_ramp.elements[0].position = .25; cr.color_ramp.elements[0].color = (.75, .78, .85, 1); cr.color_ramp.elements[1].position = .75; cr.color_ramp.elements[1].color = (.10, .09, .08, 1)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], gr.inputs['Vector']); nt.links.new(gr.outputs['Color'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = .7
    l = bpy.data.lights.new('v', 'AREA'); l.energy = 420; l.size = 2.6; o = bpy.data.objects.new('v', l); s.collection.objects.link(o); o.location = Vector((-.458, .598, .658)) * 8; o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; k = bpy.data.objects.new('c', c); s.collection.objects.link(k); k.location = (0, 0, 10); s.camera = k
    return s
def mat(color, metal=0., rug=.4, trans=0., capa=0., grano=0., alfa_ruido=None):
    m = bpy.data.materials.new('m'); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); nt = m.node_tree
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rug
    if 'Coat Weight' in b.inputs: b.inputs['Coat Weight'].default_value = capa
    if 'Transmission Weight' in b.inputs: b.inputs['Transmission Weight'].default_value = trans
    if alfa_ruido:
        tc = nt.nodes.new('ShaderNodeTexCoord'); ns = nt.nodes.new('ShaderNodeTexNoise'); mp = nt.nodes.new('ShaderNodeMapping'); cr = nt.nodes.new('ShaderNodeValToRGB'); esc, otro, estira = alfa_ruido
        ns.inputs['Scale'].default_value = esc; ns.inputs['Detail'].default_value = 5; mp.inputs['Scale'].default_value = estira; cr.color_ramp.elements[0].color = (*color, 1); cr.color_ramp.elements[1].color = (*otro, 1); cr.color_ramp.elements[0].position = .36; cr.color_ramp.elements[1].position = .66
        nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], ns.inputs['Vector']); nt.links.new(ns.outputs['Fac'], cr.inputs['Fac']); nt.links.new(cr.outputs['Color'], b.inputs['Base Color'])
    if grano:
        ns = nt.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 40; ns.inputs['Detail'].default_value = 6; bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = grano; bp.inputs['Distance'].default_value = .02
        nt.links.new(ns.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m
def objeto(nombre, me, m):
    o = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth = True
    return o
def torno(perfil, m, seg=128):
    bm = bmesh.new(); an = []
    for r, z in perfil: an.append([bm.verts.new((max(r, 1e-4) * math.cos(a), max(r, 1e-4) * math.sin(a), z)) for a in [2 * math.pi * i / seg for i in range(seg)]])
    for a, b in zip(an, an[1:]):
        for i in range(seg): bm.faces.new((a[i], a[(i + 1) % seg], b[(i + 1) % seg], b[i]))
    bm.faces.new(an[0]); bm.faces.new(list(reversed(an[-1]))); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('t'); bm.to_mesh(me); return objeto('t', me, m)
def tubo(pts, r, m, ciclo=False, radios=None):
    c = bpy.data.curves.new('c', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 8; c.use_fill_caps = True; s = c.splines.new('NURBS'); s.points.add(len(pts) - 1)
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radios[i] if radios else 1
    s.use_endpoint_u = not ciclo; s.use_cyclic_u = ciclo; s.order_u = 4; s.resolution_u = 24; o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); c.materials.append(m); return o
def foto(nombre, escala, giro=0., res=512):
    s = bpy.context.scene; s.camera.data.ortho_scale = escala; s.render.resolution_x = s.render.resolution_y = res; s.render.filepath = f'{SAL}/{nombre}.png'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    if giro:
        e = bpy.data.objects.new('e', None); s.collection.objects.link(e)
        for o in list(s.collection.objects):
            if o.type in ('MESH', 'CURVE') and not o.parent: o.parent = e
        e.rotation_euler.z = giro
    bpy.ops.render.render(write_still=True)
def boton(agujeros, m, borde, hilo, aro=.12, pr=None):
    pr = pr or [(0, .0), (1, .0), (1.02, .06), (1.0, .20), (.94, .235), (.86, .235), (.80, .20), (.74, .155), (.4, .14), (0, .14)]
    o = torno(pr, m); d = .21
    pos = [(d, d), (-d, d), (-d, -d), (d, -d)] if agujeros == 4 else [(d * 1.15, 0), (-d * 1.15, 0)]
    for x, y in pos:
        bpy.ops.mesh.primitive_cylinder_add(radius=.105, depth=2, location=(x, y, 0), vertices=48); c = bpy.context.object; mo = o.modifiers.new('b', 'BOOLEAN'); mo.object = c; mo.operation = 'DIFFERENCE'; c.hide_render = True
    h = mat(hilo, rug=.8, grano=.5); par = [(0, 2), (1, 3)] if agujeros == 4 else [(0, 1)]
    for n, (a, b) in enumerate(par):
        for k in (-.03, .0, .03):
            A, B = pos[a], pos[b]; q = Vector((A[1] - B[1], B[0] - A[0], 0)).normalized() * k * 1.4
            tubo([(A[0] + q.x, A[1] + q.y, -.1), (A[0] + q.x, A[1] + q.y, .14), (A[0] * .8 + q.x, A[1] * .8 + q.y, .2 + n * .04), (0 + q.x, q.y, .22 + n * .06), (B[0] * .8 + q.x, B[1] * .8 + q.y, .2 + n * .04), (B[0] + q.x, B[1] + q.y, .14), (B[0] + q.x, B[1] + q.y, -.1)], .03, h)
ACERO, LATON = ((.62, .62, .63), 1., .17), ((.78, .55, .24), 1., .22)
def alfiler(cabeza, giro, nombre):
    limpia(); me = mat(*ACERO); tubo([(0, 1.0, .20), (0, .3, .12), (0, -.35, .02), (0, -1.2, -.12)], .020, me, radios=[1, 1, .9, .05])
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.135, segments=64, ring_count=32, location=(0, 1.08, .20)); o = bpy.context.object; o.data.materials.append(mat(cabeza, rug=.12, capa=1.)); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; foto(nombre, 2.8, giro)
def imperdible(giro, nombre, metal):
    limpia(); m = mat(*metal); r = .034; n = 40
    muelle = [(.13 * math.cos(-math.pi / 2 - i / n * 4 * math.pi) - 1.02, .13 * math.sin(-math.pi / 2 - i / n * 4 * math.pi), .06 + i / n * .09) for i in range(n + 1)]
    tubo([(.9, -.17, .05), (0, -.17, .05), (-.8, -.145, .06)] + muelle + [(-.8, .17, .12), (0, .20, .10), (.86, .155, .09)], r, m)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); me = bpy.data.meshes.new('k'); bm.to_mesh(me); o = objeto('k', me, m); o.scale = (.34, .46, .13); o.location = (1.0, 0, .08); b = o.modifiers.new('b', 'BEVEL'); b.width = .12; b.segments = 10
    foto(nombre, 2.8, giro)
def aguja(giro, nombre):
    limpia(); m = mat(*ACERO); tubo([(0, -1.2, .03), (0, -.6, .05), (0, .4, .05), (0, .78, .05)], .034, m, radios=[.04, .75, 1, 1])
    n = 40; tubo([(.052 * math.sin(i / n * 2 * math.pi), .98 + .22 * math.cos(i / n * 2 * math.pi), .05) for i in range(n)], .022, m, True); foto(nombre, 2.8, giro)
T = {
 'boton-nacar': lambda: (limpia(), boton(4, mat((.80, .77, .70), rug=.16, capa=.8, alfa_ruido=(1.6, (.58, .62, .62), (1, 3, 1))), 0, (.62, .03, .03)), foto('boton-nacar', 2.3)),
 'boton-madera': lambda: (limpia(), boton(2, mat((.30, .13, .05), rug=.42, capa=.2, grano=.12, alfa_ruido=(2.2, (.50, .27, .12), (1, 9, 1))), 0, (.80, .74, .62)), foto('boton-madera', 2.3)),
 'boton-negro': lambda: (limpia(), boton(4, mat((.012, .012, .014), rug=.2, capa=.6), 0, (.75, .70, .60)), foto('boton-negro', 2.3)),
 'boton-rojo': lambda: (limpia(), boton(4, mat((.50, .012, .012), rug=.2, capa=.8), 0, (.8, .74, .62)), foto('boton-rojo', 2.3)),
 'boton-carey': lambda: (limpia(), boton(4, mat((.05, .018, .008), rug=.12, capa=1., alfa_ruido=(2.6, (.52, .20, .035), (1, 1, 1))), 0, (.06, .05, .05)), foto('boton-carey', 2.3)),
 'boton-azul': lambda: (limpia(), boton(2, mat((.02, .075, .28), rug=.24, capa=.6), 0, (.8, .74, .62)), foto('boton-azul', 2.3)),
 'boton-laton': lambda: (limpia(), torno([(0, 0), (1, 0), (1.03, .08), (.98, .2), (.9, .2), (.86, .14), (.78, .14), (.6, .22), (.3, .28), (0, .30)], mat(*LATON, grano=.18)), foto('boton-laton', 2.3)),
 'alfiler-1': lambda: alfiler((.80, .76, .66), math.radians(-32), 'alfiler-1'), 'alfiler-2': lambda: alfiler((.03, .10, .33), math.radians(28), 'alfiler-2'), 'alfiler-3': lambda: alfiler((.85, .42, .02), math.radians(-68), 'alfiler-3'),
 'imperdible-1': lambda: imperdible(math.radians(-24), 'imperdible-1', ACERO), 'imperdible-2': lambda: imperdible(math.radians(62), 'imperdible-2', LATON),
 **{f'aguja-{k}': (lambda k=k: aguja(math.radians(k * 45), f'aguja-{k}')) for k in range(8)},
}
for k, f in T.items():
    if not SOLO or k in SOLO: f()
