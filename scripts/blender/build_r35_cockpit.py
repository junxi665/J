import bpy, math, os
from mathutils import Vector

# Nissan GT-R R35 inspired, game-scale cockpit assembly.
# Coordinates: X=vehicle width, Y=up, Z=forward(-Z).
OUT = os.environ.get("COCKPIT_OUT", "/tmp/R35_Cockpit.glb")
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)

def mat(name, color, metallic=0.0, rough=0.45, coat=0.0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1)
    m.use_nodes=True
    bs=m.node_tree.nodes.get("Principled BSDF")
    bs.inputs["Base Color"].default_value=(*color,1)
    bs.inputs["Metallic"].default_value=metallic
    bs.inputs["Roughness"].default_value=rough
    bs.inputs["Coat Weight"].default_value=coat
    return m

leather=mat("R35_Charcoal_Leather",(0.025,0.032,0.043),0.05,0.72)
soft=mat("R35_SoftTouch_Dashboard",(0.045,0.052,0.064),0.02,0.62)
carbon=mat("R35_Carbon_Fiber",(0.012,0.017,0.024),0.38,0.3,0.35)
alloy=mat("R35_Brushed_Aluminum",(0.34,0.38,0.43),0.82,0.24)
black=mat("R35_Gloss_Black",(0.008,0.011,0.016),0.25,0.18,0.6)
red=mat("R35_Stitching_Red",(0.55,0.018,0.025),0.05,0.55)
glass=mat("R35_Mirror_Glass",(0.36,0.48,0.58),0.88,0.12)
windshield=mat("R35_Windshield_Tint",(0.16,0.22,0.28),0.0,0.08)
windshield_bs=windshield.node_tree.nodes.get("Principled BSDF")
windshield_bs.inputs["Alpha"].default_value=0.055
windshield_bs.inputs["Metallic"].default_value=0.08
screen=mat("R35_Display_Glass",(0.006,0.018,0.025),0.25,0.12)
rubber=mat("R35_Rubber",(0.012,0.014,0.018),0.0,0.92)
white=mat("R35_Gauge_Marks",(0.82,0.88,0.93),0.15,0.35)
amber=mat("R35_Amber_Indicators",(0.95,0.22,0.025),0.1,0.3)
display_glow=mat("R35_Display_Graphics",(0.02,0.72,0.92),0.0,0.28)
display_bs=display_glow.node_tree.nodes.get("Principled BSDF")
display_bs.inputs["Emission Color"].default_value=(0.015,0.48,0.72,1)
display_bs.inputs["Emission Strength"].default_value=1.8

def finish(o,name,ma,bevel=0):
    o.name=name
    if ma:o.data.materials.append(ma)
    if bevel:
        mod=o.modifiers.new("Precision_Rounded_Edges","BEVEL"); mod.width=bevel; mod.segments=3
        o.modifiers.new("Weighted_Corner_Normals","WEIGHTED_NORMAL")
    return o

def cube(name, loc, scale, ma, bevel=0.03, rot=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o=bpy.context.object; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if rot:o.rotation_euler=rot
    return finish(o,name,ma,bevel)

def cyl(name,loc,radius,depth,ma,rot=(math.pi/2,0,0),verts=32):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    return finish(bpy.context.object,name,ma,0.008)

def torus(name,loc,major,minor,ma,rot=(math.pi/2,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=48,minor_segments=12,location=loc,rotation=rot)
    return finish(bpy.context.object,name,ma)

def uv(name,loc,scale,ma):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,location=loc)
    o=bpy.context.object;o.scale=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,name,ma)

def extruded_profile(name, profile, half_width, ma, bevel=0.025):
    verts=[(-half_width,y,z) for y,z in profile]+[(half_width,y,z) for y,z in profile]
    n=len(profile)
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]
    for i in range(n):
        j=(i+1)%n
        faces.append((i,j,n+j,n+i))
    mesh=bpy.data.meshes.new(name+"_Mesh"); mesh.from_pydata(verts,[],faces); mesh.materials.append(ma)
    obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj)
    if bevel:
        mod=obj.modifiers.new("Dashboard_Soft_Edges","BEVEL"); mod.width=bevel; mod.segments=4
        obj.modifiers.new("Dashboard_Weighted_Normals","WEIGHTED_NORMAL")
    return obj

def bar_between(name,a,b,r,ma):
    a,b=Vector(a),Vector(b); d=b-a
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d.length,location=(a+b)/2)
    o=bpy.context.object;o.rotation_mode='QUATERNION';o.rotation_quaternion=Vector((0,0,1)).rotation_difference(d.normalized())
    return finish(o,name,ma,0.006)

# Floor pan and center tunnel
cube("R35_Cabin_Floor",(0,0.20,0.05),(1.72,0.12,3.35),leather,0.08)
cube("R35_Center_Tunnel",(0,0.43,-0.05),(0.34,0.42,2.05),soft,0.12)
cube("R35_Center_Tunnel_Carbon_Inlay",(0,0.66,-0.20),(0.28,0.035,1.28),carbon,0.025)

# Dashboard sweeps, instrument binnacle, and passenger fascia
extruded_profile("R35_Dashboard_Main",[(0.70,-0.86),(1.035,-0.98),(1.075,-1.39),(0.72,-1.39)],0.86,soft,0.035)
cube("R35_Dashboard_Carbon_Band",(0,1.08,-1.17),(1.55,0.025,0.30),carbon,0.02)
cube("R35_Dashboard_Lower",(0,0.69,-1.02),(1.54,0.08,0.29),leather,0.04)
cube("R35_Glovebox",(0.60,0.79,-1.005),(0.40,0.10,0.10),soft,0.04)
# Driver instrument binnacle
cube("R35_Instrument_Cluster_Hood",(-0.36,1.14,-1.04),(0.56,0.15,0.22),black,0.065)
cube("R35_Instrument_LCD",(-0.36,1.17,-0.91),(0.52,0.13,0.014),screen,0.02)
# Gauge rings and needles, front-facing toward driver (-Z)
for x,rad in [(-0.53,0.105),(-0.28,0.105)]:
    torus("R35_Analog_Gauge_Ring",(x,1.17,-0.89),rad,0.009,alloy)
    cyl("R35_Gauge_Face",(x,1.17,-0.895),rad*0.86,0.008,black)
    bar_between("R35_Gauge_Needle",(x,1.17,-0.88),(x+0.035,1.215,-0.88),0.004,red)
# Outer circular turbine vents at both dashboard ends.
for side in [-1,1]:
    torus("R35_Outer_Air_Vent_Ring",(side*0.72,0.90,-0.91),0.067,0.010,alloy)
    cyl("R35_Outer_Air_Vent_Core",(side*0.72,0.90,-0.914),0.056,0.012,black)
    for vane in range(6):
        a=math.tau*vane/6
        bar_between("R35_Outer_Air_Vent_Vane",(side*0.72,0.90,-0.904),(side*0.72+math.cos(a)*0.045,0.90+math.sin(a)*0.045,-0.904),0.003,alloy)
# Three center vents and climate controls
for x in [-0.04,0.12,0.28]:
    cube("R35_Center_Vent",(x,0.88,-0.91),(0.12,0.04,0.03),black,0.012)
for x in [-0.08,0.12,0.32]:
    cyl("R35_Climate_Dial",(x,0.77,-0.91),0.045,0.035,alloy)
# Start stop button
cyl("R35_Engine_Start_Button",(0.47,0.91,-0.91),0.035,0.025,red)

# Steering wheel: left hand drive, authentic three-spoke GT wheel
torus("R35_Steering_Wheel_Rim",(-0.36,1.045,-0.48),0.185,0.019,leather)
cyl("R35_Steering_Wheel_Hub",(-0.36,1.045,-0.48),0.060,0.050,black)
cube("R35_Steering_Spoke_Top",(-0.36,1.15,-0.48),(0.03,0.11,0.03),alloy,0.01)
for side in [-1,1]:
    bar_between("R35_Steering_Spoke",( -0.36,1.045,-0.48),(-0.36+side*0.14,0.995,-0.48),0.016,alloy)
    cube("R35_Steering_Button_Pod",(-0.36+side*0.105,1.045,-0.455),(0.06,0.05,0.022),black,0.012)
# Paddle shifters
for side in [-1,1]:
    cube("R35_Paddle_Shifter",(-0.36+side*0.25,1.08,-0.40),(0.025,0.16,0.025),alloy,0.012)

# Gear selector, leather boot, and console switch bank
cube("R35_Gear_Selector_Base",(0.02,0.72,-0.10),(0.32,0.12,0.43),black,0.05)
bar_between("R35_Gear_Selector_Stem",(0.02,0.77,-0.10),(0.02,0.94,-0.18),0.028,alloy)
uv("R35_Gear_Knob",(0.02,0.95,-0.18),(0.075,0.055,0.065),leather)
for x in [-0.10,0.02,0.14]:
    cube("R35_Console_Switch",(x,0.77,0.18),(0.07,0.025,0.11),black,0.012)
# Cup holders
for x in [-0.22,0.22]:
    cyl("R35_Cup_Holder",(x,0.64,0.42),0.075,0.025,black,rot=(0,0,0))
# Handbrake
bar_between("R35_Handbrake",(0.30,0.55,0.18),(0.30,0.70,0.42),0.025,leather)

# Sport seats with bolsters, headrests, and red stitching
for x,side in [(-0.40,"Driver"),(0.40,"Passenger")]:
    cube("R35_"+side+"_Seat_Base",(x,0.42,0.28),(0.58,0.22,0.82),leather,0.12, (math.radians(-5),0,0))
    cube("R35_"+side+"_Seat_Back",(x,0.79,0.66),(0.60,0.86,0.28),leather,0.14, (math.radians(-9),0,0))
    cube("R35_"+side+"_Seat_Center_Insert",(x,0.80,0.49),(0.32,0.64,0.035),soft,0.07, (math.radians(-9),0,0))
    for s in [-1,1]:
        cube("R35_"+side+"_Seat_Bolster",(x+s*0.235,0.78,0.48),(0.10,0.68,0.18),black,0.05, (math.radians(-9),0,0))
    cube("R35_"+side+"_Headrest",(x,1.22,0.77),(0.34,0.26,0.22),leather,0.09)
    # Red seam accents along the seat edges
    for s in [-1,1]:
        bar_between("R35_"+side+"_Red_Stitch",(x+s*0.25,0.54,0.12),(x+s*0.25,1.08,0.62),0.004,red)

# Door cards, arm rests, handles, and trim on both sides
for side in [-1,1]:
    cube("R35_Door_Inner_Panel",(side*0.88,0.68,0.03),(0.08,0.48,1.55),leather,0.07)
    cube("R35_Door_Carbon_Trim",(side*0.82,0.88,-0.04),(0.025,0.07,1.28),carbon,0.02)
    cube("R35_Door_Armrest",(side*0.80,0.62,-0.02),(0.10,0.07,0.62),soft,0.035)
    bar_between("R35_Door_Handle",(side*0.70,0.87,-0.44),(side*0.70,0.87,-0.18),0.018,alloy)
    # Side mirror stalks and mirror housings, aligned to the driver view
    bar_between("R35_Side_Mirror_Stalk",(side*0.79,1.16,-0.95),(side*0.98,1.20,-1.18),0.014,black)
    cube("R35_Side_Mirror_Housing",(side*1.00,1.22,-1.22),(0.15,0.08,0.19),black,0.035, (0,math.radians(-8*side),0))
    cube("R35_Side_Mirror_Glass",(side*1.00,1.22,-1.12),(0.115,0.052,0.008),glass,0.012)

# Subtle tinted windshield plane; low alpha preserves the live road view.
windshield_mesh=bpy.data.meshes.new("R35_Windshield_Glass_Mesh")
windshield_mesh.from_pydata([(-0.88,1.00,-1.38),(0.88,1.00,-1.38),(0.82,1.50,-1.18),(-0.82,1.50,-1.18)],[],[(0,1,2,3)])
windshield_mesh.materials.append(windshield)
windshield_obj=bpy.data.objects.new("R35_Windshield_Glass",windshield_mesh)
bpy.context.collection.objects.link(windshield_obj)

# Slim windshield pillars and header, kept narrow to preserve the driver sightline.
for side in [-1,1]:
    bar_between("R35_A_Pillar_Inner",(side*0.90,0.98,-1.25),(side*0.90,1.50,-1.12),0.008,leather)

# Interior rear-view mirror at upper center; reflective surface faces rearward (+Z)
bar_between("R35_Rearview_Mirror_Stem",(0,1.47,-0.53),(0,1.46,-0.48),0.010,alloy)
cube("R35_Rearview_Mirror_Housing",(0,1.46,-0.43),(0.25,0.06,0.04),black,0.022)
cube("R35_Rearview_Mirror_Glass",(0,1.46,-0.405),(0.21,0.04,0.006),glass,0.008)

# Pedal box and three drilled aluminum pedals
cube("R35_Footwell",( -0.35,0.45,-0.93),(0.55,0.10,0.62),black,0.04)
for x,y in [(-0.53,0.64),(-0.35,0.62),(-0.17,0.64)]:
    cube("R35_Aluminum_Pedal",(x,y,-0.98),(0.10,0.16,0.035),alloy,0.015, (math.radians(-12),0,0))


# OEM-layout detail pass: R35 GT-R inspired production-cabin controls and trim.
# These additions refine the original blockout without claiming an OEM CAD source.
# Instrument binnacle: large central tachometer with smaller speed/fuel gauges.
for gx, gy, gr in [(-0.36,1.215,0.137),(-0.535,1.215,0.071),(-0.185,1.215,0.071)]:
    torus("R35_Cluster_Precision_Bezel",(gx,1.17,-0.88),gr,0.008,alloy)
    cyl("R35_Cluster_Dial_Face",(gx,1.17,-0.885),gr*0.91,0.006,black)
    for tick in range(21):
        a=math.radians(-132 + tick*12.6)
        r0=gr*0.72; r1=gr*(0.83 if tick%5 else 0.91)
        p0=(gx+math.sin(a)*r0,1.17+math.cos(a)*r0,-0.875)
        p1=(gx+math.sin(a)*r1,1.17+math.cos(a)*r1,-0.875)
        bar_between("R35_Gauge_Tick",p0,p1,0.0028,white if tick%5 else alloy)
    bar_between("R35_Gauge_Pointer",(gx,1.17,-0.87),(gx+gr*0.48,1.17+gr*0.12,-0.87),0.004,red)
    cyl("R35_Gauge_Hub",(gx,1.17,-0.868),0.012,0.006,alloy)
# OEM-style central display surround and tactile control keys.
cube("R35_MFD_Surround",(0.06,1.005,-0.89),(0.265,0.17,0.022),alloy,0.02,(math.radians(-10),0,0))
cube("R35_MFD_Glass",(0.06,1.005,-0.868),(0.215,0.125,0.008),screen,0.01,(math.radians(-10),0,0))
# Subtle illuminated telemetry lines on the multifunction display.
for idx in range(3):
    cube("R35_MFD_Graphic_Line",(0.045,1.035-idx*0.035,-0.86),(0.13-idx*0.018,0.004,0.003),display_glow,0.001)
cube("R35_MFD_Graphic_Accent",(0.12,0.975,-0.86),(0.055,0.008,0.003),amber,0.001)
for side in [-1,1]:
    for idx in range(3):
        cyl("R35_MFD_Hardkey",(0.06+side*0.15,1.045-idx*0.045,-0.885),0.012,0.014,black)
# Three GT-R center stack rotary controls with knurled rings and inset faces.
for idx,x in enumerate([-0.08,0.12,0.32]):
    cyl("R35_Climate_Control_Bezel",(x,0.795,-0.905),0.061,0.028,alloy)
    cyl("R35_Climate_Control_Knob",(x,0.795,-0.884),0.047,0.026,black)
    cyl("R35_Climate_Control_Indicator",(x,0.795,-0.874),0.008,0.006,amber)
    for k in range(12):
        a=math.tau*k/12
        uv("R35_Climate_Knurl",(x+math.cos(a)*0.053,0.795+math.sin(a)*0.053,-0.884),(0.004,0.004,0.004),white)
# Steering wheel center medallion and tactile multifunction button clusters.
cyl("R35_Steering_Hub_Badge_Base",(-0.36,1.045,-0.444),0.043,0.012,alloy)
cyl("R35_Steering_Hub_Badge",(-0.36,1.045,-0.435),0.031,0.008,black)
bpy.ops.object.text_add(location=(-0.405,1.029,-0.424),rotation=(0,0,0))
wheel_logo=bpy.context.object; wheel_logo.name="R35_GT_R_Wheel_Logo"
wheel_logo.data.body="GT-R"; wheel_logo.data.size=0.034; wheel_logo.data.extrude=0.0008
wheel_logo.data.materials.append(red)
for side in [-1,1]:
    for row in range(2):
        for col in range(2):
            cube("R35_Steering_Multifunction_Key",
                 (-0.36+side*(0.12+col*0.025),1.045+0.018-row*0.027,-0.438),
                 (0.018,0.014,0.008),alloy,0.004)
# Aluminum paddle-shifter tips and dark mounting brackets.
for side in [-1,1]:
    cube("R35_Paddle_Shifter_Mount",(-0.36+side*0.235,1.085,-0.425),(0.018,0.075,0.018),black,0.006)
    cube("R35_Paddle_Shifter_Grip",(-0.36+side*0.25,1.09,-0.405),(0.018,0.105,0.012),alloy,0.006)
# GT-R selector surround, shift-position markings, and red engine start surround.
cube("R35_Shifter_Carbon_Surround",(0.02,0.745,-0.12),(0.39,0.055,0.52),carbon,0.045,(math.radians(-8),0,0))
for idx,txt in enumerate(["P","R","N","D"]):
    bpy.ops.object.text_add(location=(0.18,0.79,-0.20+idx*0.105),rotation=(math.pi/2,0,0))
    label=bpy.context.object; label.name="R35_Shift_Position_"+txt
    label.data.body=txt; label.data.size=0.035; label.data.extrude=0.0008
    label.data.materials.append(white)
cyl("R35_Start_Button_Bezel",(0.47,0.91,-0.91),0.052,0.025,alloy)
cyl("R35_Start_Button_Red_Lens",(0.47,0.91,-0.89),0.036,0.014,red)
# Seat sculpting: shoulder wings, thigh bolsters, center perforation channels.
for x,side in [(-0.40,"Driver"),(0.40,"Passenger")]:
    for s in [-1,1]:
        cube("R35_"+side+"_Shoulder_Wing",(x+s*0.255,0.92,0.68),(0.105,0.57,0.24),black,0.065,(math.radians(-10),0,0))
        cube("R35_"+side+"_Thigh_Bolster",(x+s*0.22,0.49,0.02),(0.13,0.13,0.66),black,0.055,(math.radians(-5),0,0))
    for row in range(5):
        for col in range(3):
            uv("R35_"+side+"_Seat_Perforation",
               (x+(col-1)*0.075,0.91-row*0.095,0.306),
               (0.006,0.006,0.003),alloy)
    cube("R35_"+side+"_Seat_Belt_Buckle",(x+0.31,0.56,0.03),(0.045,0.09,0.055),red,0.012)
# Door control clusters, recessed handles, window switches and speaker grilles.
for side in [-1,1]:
    cube("R35_Door_Window_Switch_Plate",(side*0.765,0.79,-0.12),(0.07,0.045,0.42),black,0.025)
    for idx in range(4):
        cube("R35_Door_Window_Switch",(side*0.725,0.82,-0.27+idx*0.09),(0.045,0.018,0.055),alloy,0.008)
    torus("R35_Door_Speaker_Ring",(side*0.77,0.53,0.56),0.105,0.008,alloy,rot=(0,math.pi/2,0))
    for idx in range(5):
        cube("R35_Door_Speaker_Slat",(side*0.77,0.53,0.49+idx*0.035),(0.012,0.006,0.15),black,0.003)
# Rear console trim and overhead map-light controls.
cube("R35_Overhead_Console",(0,1.405,-0.82),(0.34,0.045,0.20),black,0.035)
for x in [-0.095,0,0.095]:
    cube("R35_Overhead_Button",(x,1.38,-0.82),(0.055,0.012,0.065),alloy,0.01)
# Fine red stitch piping along dashboard leading edge.
for x in range(17):
    xx=-0.78+x*0.0975
    uv("R35_Dashboard_Red_Stitch",(xx,1.205,-1.405),(0.006,0.004,0.004),red)

# Remove lights/cameras; all geometry is optimized into one material-aware GLB.
for obj in list(bpy.context.scene.objects):
    if obj.type in {'LIGHT','CAMERA'}: bpy.data.objects.remove(obj,do_unlink=True)
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
# Apply transforms and modifiers for predictable mobile rendering.
for obj in bpy.context.selected_objects:
    if obj.type=='MESH':
        bpy.context.view_layer.objects.active=obj
        for mod in list(obj.modifiers):
            try: bpy.ops.object.modifier_apply(modifier=mod.name)
            except: pass
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
# Export binary glTF. Geometry is authored in Y-up coordinates, so skip Blender's Z-up conversion.
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_apply=True,export_yup=False,export_texcoords=True,export_normals=True,export_materials='EXPORT',export_cameras=False,export_lights=False)
print("R35_COCKPIT_EXPORTED",OUT,"objects",len(bpy.context.selected_objects))

# Build revision: cloud Blender execution.
