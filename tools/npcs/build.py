"""Author Sprout Village's four jointed characters in Blender. All profiles in mm, Y up, +Z front."""
from math import cos, sin, pi, tau, exp
from pathlib import Path
import sys

import bpy
from mathutils import Vector
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'village'))
import geometry as geo
from geometry import (at, origin, strip, prism, box, pipe, leaf, turn, star, bead,
                      tint, gold, honey, bright, pearl, bark, timber, oak)

out = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
ink, chestnut, butter, melon, rose = 0x41212a, 0x793d29, 0xffe6aa, 0xff9074, 0xe94958
sides = (-1, 1)


def angles(n):
    return [i*tau/n for i in range(n)]


def loft(profile, c, n=20, warp=None, **kw):
    """One closed skin, with independently swept width, depth and centre at each station."""
    rows = []
    for j, (y, w, d, *offset) in enumerate(profile):
        x, z = (offset + [0, 0])[:2]
        ring = []
        for a in angles(n):
            p = x+w*sin(a), y, z+d*cos(a)
            ring.append(warp(*p, a, j) if warp else p)
        rows.append(ring)
    strip(rows, c, **kw)


def oval(p, radii, c, n=10, m=6, outline=False, light=0, rot=origin):
    w, h, d = radii
    with at(p, rot):
        ts = [(i/m-.5)*(pi-.19) for i in range(m+1)]
        loft([(h*sin(t), w*cos(t), d*cos(t)) for t in ts],
             [tint(c, .93+.26*sin(t)) for t in ts], n, outline=outline, light=light)


def part(name, joint='body', pivot=origin, parent=origin, window=(360, 720)):
    # Only skin loops receive front-projected paint. Back loops sample the fur swatch.
    key = name + '_' + joint
    px, py, pz = pivot
    geo.verts[:] = [((x-px)/1000, (y+pz)/1000, (z-py)/1000) for x,y,z in geo.verts]
    geo.finish(key, tuple((k-p)/1000 for k,p in zip(pivot,parent)))
    obj = bpy.data.objects[key]
    if joint == 'head':
        mesh = obj.data
        uv = mesh.uv_layers.new(name='Face')
        for f in mesh.polygons:
            is_skin = all(i < skin_end for i in f.vertices)
            for i in f.loop_indices:
                x, y, z = mesh.vertices[mesh.loops[i].vertex_index].co
                coord = (.055, .945)
                if is_skin:
                    bottom, size = window
                    coord = (.5+x*1000/size, (z*1000+py-bottom)/size) if f.center.y < 0 else (.96, .12)
                    if name == 'ribbit' and f.center.y >= 0:
                        coord = (.5+x, (.012+.124*(z*1000+py-450)/540))
                uv.data[i].uv = coord
        image = bpy.data.images.load(str(out / (name + '.png')))
        image.pack()
        image.use_fake_user = True
        image.name = name


def face(profile, deformation=None):
    global skin_end
    # Broader at the cheek than the brow, turn back towards the jaw under the chin.
    loft(profile, [tint(0xffffff, min(1, .70+j*.085)) for j in range(len(profile))],
         48, deformation)
    skin_end = len(geo.verts)


def boots(x, shade=chestnut):
    for s in sides:
        with at((s*x, 0, 0), (0, s*.17, 0)):
            loft([(0,63,85,0,20),(8,74,98,0,22),(22,76,100,0,22),
                  (31,74,99,0,22),(49,73,94,0,21),(68,66,79,0,10),
                  (83,62,64),(100,70,69),(114,70,68),(119,62,62),(175,54,55)],
                 [ink,ink,bark,shade,shade,tint(shade,1.2),chestnut,shade,oak,bark,bark], 14)
            prism((0,94,69),[(0,11),(-11,0),(0,-11),(11,0)],6,gold,outline=False)


def sprout(p, size=1):
    with at(p):
        pipe([(0,-16*size,0),(0,8*size,0)],3*size,0x729438,5,outline=False)
        for s in sides:
            leaf(origin, s*.88, 29*size, 11*size, 0x9ad44b if s==1 else 0xc9e760, .13)


def medallion(p, r, c, emblem=False):
    with at(p):
        with at(origin, (pi/2,0,0)):
            turn(origin,[(-r*.35,r*.87),(-r*.16,r),(r*.08,r),(r*.19,r*.88),
                         (r*.19,r*.76),(r*.14,r*.70)],
                 [bark,honey,gold,bright,gold,c],18,outline=False,light=.08)
        if emblem:
            sprout((0,-3,r*.2), r/38)
        else:
            prism((0,0,r*.17),star(r*.59),6,bright,outline=False,light=.25)


def arm(name, s, pivot, cloth, cuff, paw, holding=False):
    x, y, z = pivot
    with at((s*x,y,z), (-.74 if holding else -.22,0,s*(.31 if holding else .42))):
        loft([(-143,53,58),(-134,71,73),(-121,74,74),(-111,73,74),
              (-101,70,70),(-54,74,77),(-18,71,73),(14,62,66),(39,43,46),(49,17,21)],
             [bark,cuff,tint(cuff,1.3),cuff,tint(cloth,.68),cloth,cloth,tint(cloth,1.12),cloth,cloth],14)
        oval((0,-157,4),(64,72,62),paw,14,8,True)
        oval((-s*42,-145,38),(27,37,30),paw,8,5)
    if name == 'digby' and holding:
        shovel()
    part(name,'armL' if s>0 else 'armR',(s*x,y,z))


def shovel():
    # D grip, brass ferrules and a folded, polished steel scoop.
    with at((264,255,149), (0, .16, -.18)):
        turn(origin,[(-115,18),(-91,17),(-86,13),(105,13),(109,18),(129,18)],
             [ink,gold,oak,timber,gold,honey],10)
        pipe([(-7,116,0),(-46,149,0),(-49,183,0),(-40,190,0),(40,190,0),
              (49,183,0),(46,149,0),(7,116,0)],12,0x465267,8)
        with at((0,190,0),(0,0,pi/2)):
            turn(origin,[(-45,13),(-39,16),(39,16),(45,13)],[honey,oak,timber,honey],9)
        rows = []
        for y,w,d in [(-225,3,6),(-210,35,13),(-174,71,23),(-129,81,23),(-94,82,21),(-87,74,20)]:
            rows.append([(0,y,d),(w*.8,y,d*.47),(w,y,0),(w,y,-9),(0,y,d-12),(-w,y,-9),(-w,y,0),(-w*.8,y,d*.47)])
        strip(rows,[0xf6fcff,0xb1c4d7,0x8097b3,0xaec7db,0xebf5fa,0x637389])
        pipe([(0,-152,26),(0,-91,21),(0,-70,0)],12,0x607490,7,outline=False)
        bead((0,-108,33),8,gold)


def digby():
    name = 'digby'
    boots(101)
    blue, denim = 0x4878a0, 0x284064
    loft([(102,128,112),(126,191,151),(163,219,168),(239,231,182),
          (288,223,174),(314,210,165),(318,209,164),(366,192,158),(446,141,120),(500,110,100)],
         [denim,denim,blue,blue,blue,denim,0xe9ac68,butter,butter,honey],24)
    for s in sides:
        for side in sides:
            path = [(96,286,154),(108,334,150),(117,376,139),(124,415,126),
                    (126,439,103),(122,455,68),(120,458,0)]
            rows = [[(s*x+dx,y,side*(z+dz)-s*dx*.45) for dx,dz in
                     [(-28,11),(28,11),(28,-12),(-28,-12)]] for x,y,z in path]
            strip(rows,[denim,blue,blue,blue,denim,denim,denim],outline=False)
            for line in (-18,18):
                pipe([(s*x+line,y,side*(z+12)-s*line*.45) for x,y,z in path[:5]],2,0xe6b773,4,outline=False)
            if side>0:
                bead((s*100,322,170),23,gold,12,light=.17)
    box((0,308,168),(170,105,32),blue,9,16)
    box((0,350,184),(147,8,6),0x88b0bf,outline=False)
    loft([(192,230,181),(197,235,186),(242,235,187),(249,229,181)],
         [ink,timber,chestnut,bark],24,outline=False)
    box((0,220,189),(111,84,21),gold,7,13)
    box((0,220,200),(74,46,6),bark,2,6,outline=False)
    box((29,220,207),(40,10,8),bright,outline=False)
    with at((-173,206,139),(0,-.61,-.12)):
        box(origin,(133,143,63),chestnut,12,18)
        box((0,27,34),(137,72,26),oak,9,16)
        box((0,3,49),(34,57,15),bark,4,7)
        bead((0,-7,59),11,gold)
    part(name)
    face([(470,64,80),(483,145,141),(502,207,182),(531,260,212),
          (574,304,237),(618,324,249),(661,327,250),(705,317,238),
          (755,297,225),(798,273,211),(840,237,183),(875,165,121),(904,55,46)],
         lambda x,y,z,a,j:(x,y,z+48*exp(-(x/110)**2-((y-667)/75)**2)*max(0,cos(a))))
    oval((0,685,296),(61,41,39),0xf88c76,18,9)
    oval((-16,701,329),(13,8,5),0xffe4bb,8,4,light=.3)
    # Domed hard hat. The brim sweeps up over the eyes and falls at the temples.
    def brim(x,y,z,a,j):
        return x, y+max(0,cos(a))**2 * (100 if j<6 else 45 if j==6 else 0), z
    loft([(709,295,244),(715,337,299),(727,349,313),(740,345,310),
          (750,308,261),(782,300,254),(856,285,239),(928,236,200),
          (977,164,140),(1000,89,76),(1006,23,21)],
         [bark,honey,gold,bright,0xf29323,0xffb032,0xffae21,0xffb92b,0xffd456,bright,gold],32,brim)
    loft([(760,310,265),(768,312,265),(811,302,257),(817,294,250)],
         [bark,oak,chestnut,ink],32,lambda x,y,z,a,j:(x,y+76*max(0,cos(a))**2,z))
    for s in sides:
        for a in (.65,1.26,1.87,2.48):
            with at((s*306*sin(a),788+76*max(0,cos(a))**2,262*cos(a)),(0,s*a,0)):
                bead(origin,11,gold)
    with at((0,901,245), (pi/2-.1,0,0)):
        turn(origin,[(-67,76),(-4,98),(17,98),(27,89),(29,72),(21,65),(36,54),(42,25)],
             [ink,bark,honey,gold,bright,honey,0xffdf91,0xfff4bf],24)
    oval((0,905,281),(60,60,19),0xffce5a,16,7,light=.32)
    oval((-19,925,299),(17,17,5),0xffffff,9,5,light=.75)
    part(name,'head',(0,485,0))
    for s in sides:
        arm(name,s,(205,392,28),butter,0xd18a48,0xb46b46,s>0)


def mantle(name, base, mid, edge, gap, bottom):
    # Open front, turned-back lining and a scalloped, gold-bound hem.
    # Each row goes around the outside, then back along the lining.
    profile = [(bottom,325,244,gap),(bottom+9,333,249,gap),(bottom+29,329,244,gap-.03),
               (bottom+35,326,241,gap-.04),(310,281,225,gap*.72),
               (382,250,204,gap*.44),(427,231,188,.14),(475,170,146,.08),(519,110,100,.06)]
    colors = [base,edge,bright,base,mid,mid,base,mid,base]
    def panel(y,w,d,g,a,inset=0):
        fold = (1-cos(9*a))*max(0,410-y)/47
        return ((w+fold-inset)*sin(a), y+cos(a)*14+5*cos(6*a), (d+fold-inset)*cos(a))
    rows = []
    for y,w,d,g in profile:
        aa = [g+(tau-2*g)*i/32 for i in range(33)]
        rows.append([panel(y,w,d,g,a) for a in aa]+[panel(y,w,d,g,a,16) for a in reversed(aa)])
    strip(rows, colors)
    for s in sides:
        pipe([panel(y,w,d,g,s*g) for y,w,d,g in profile[:6]],7,edge,6,outline=False)
    # Shoulder yoke with a low point below the clasp.
    loft([(371,254,192),(382,277,216),(399,277,217),(405,274,215),(442,238,196),(496,185,162),(532,90,90)],
         [base,honey,bright,base,mid,mid,base],30,
         lambda x,y,z,a,j:(x,y+(32*abs(sin(a)) if j<5 else 0),z))
    for a in (0,pi):
        with at((0,399,217*cos(a)),(0,a,0)):
            medallion(origin,53,0x207c70 if name=='ribbit' else 0xea7d23, name=='ribbit')


def ribbit():
    name = 'ribbit'
    merlot, red, lime = 0x802039, 0xc53142, 0x9ec746
    boots(109)
    loft([(102,156,139),(134,208,171),(162,239,191),(216,254,207),(284,245,205),
          (358,219,182),(441,168,153),(500,132,117)],
         [0x596b28,0x739136,0x829935,0xf8c585,butter,pearl,butter,bark],26)
    for y,z in [(222,206),(281,205),(336,192)]:
        bead((0,y,z),14,chestnut,10)
    mantle(name,merlot,red,gold,.68,134)
    for s in sides:
        with at((s*64,454,210),(0,.18*s,s*.12)):
            # Pinched silk bow with one darker pleat.
            with at(origin,(0,0,-s*pi/2)):
                loft([(-58,14,15),(-39,29,29),(12,55,37),(42,59,38),(55,47,26)],
                     [merlot,0xee373d,rose,0xf95545,red],12)
            oval((-s*18,0,34),(31,6,6),merlot,7,4)
        for i in range(1,6):
            a = i*.127+.11
            bead((268*sin(a)*s,394+i*7,218*cos(a)+8),15, gold,8,light=.14)
        with at((s*194,234,191),(-.14,s*.60,-s*.22)):
            pipe([(0,-44,0),(0,0,4),(0,54,0)],4,gold,5,outline=False)
            for j in range(3):
                for k in sides:
                    leaf((0,-39+j*30,3), k*.86, 36, 12, bright, .1)
    oval((0,454,247),(38,40,33),0xfd5c48,12,7,True)
    part(name)
    # Twin orbital ridges emerge from the face in a continuous saddle.
    def brows(x,y,z,a,j):
        ridge = exp(-((abs(x)-157)/106)**2)
        weight = max(0,(y-691)/175)
        return (x*(1+.03*exp(-((y-811)/54)**2)), y+weight*ridge*74 + min(1,weight**2)*exp(-(x/115)**2)*92 - weight**2*ridge*17,
                z+max(0,cos(a))*weight*ridge*58)
    face([(463,76,76),(482,173,146),(515,251,194),(546,310,225),(578,342,244),
          (616,355,256),(650,353,258),(680,342,256),(719,319,249),(762,309,239),(802,301,221),
          (842,271,194),(867,246,155),(882,206,112),(889,164,63),(892,106,25),(893,53,10)],brows)
    # Drop the monocle below the eye as in the journal. The centre is open.
    with at((152,753,249),(0,.29,0)):
        pipe([(83*sin(a),83*cos(a),0) for a in angles(32)+[tau]],10,gold,7,outline=False,light=.12)
        pipe([(73*sin(a),73*cos(a),3) for a in angles(32)+[tau]],3,chestnut,4,outline=False)
        pipe([(84*sin(a),84*cos(a),9) for a in [-1.38,-1.13,-.88,-.63,-.38]],4,bright,5,outline=False,light=.35)
    chain = [(233,740,227),(227,700,225),(225,650,218),(230,595,202),
             (231,550,170),(219,510,138),(173,485,121)]
    pipe(chain,4,honey,5,outline=False)
    for a,b in zip(chain,chain[1:]):
        for i in range(3):
            bead(Vector(a).lerp(Vector(b),i/3),10,gold,7,light=.13)
    # Soft contact shade at the saddle. The brim rolls up clear of both brows.
    for i,(x,z,y) in enumerate(geo.verts[:skin_end]):
        k = exp(-((x+12)/191)**4-(z/170)**4)*max(0,min(1,(y-885)/67))
        r,g,b = geo.colors[i]
        geo.colors[i] = (r*(1-.26*k),g*(1-.17*k),b*(1-.18*k))
    with at((-12,1000,-10),(0,0,pi/36)):
        loft([(-36,76,77),(-19,114,116),(-4,167,164),(2,190,189),(10,197,192),
              (18,195,189),(23,184,182),(21,170,165),(14,149,135),(13,116,109),
              (34,115,111),(136,146,141),(152,147,142),(162,138,135),(163,119,116)],
             [ink,bark,chestnut,0x7d4734,0x96553a,0x884733,0x70342a,bark,ink,ink,
              bark,0x63352b,0x834933,0x5c3029,0x51272b],40)
        turn(origin,[(37,123),(42,130),(74,139),(80,134)],[honey,gold,gold,bright],32,outline=False)
        prism((0,58,135), star(22),8,bright,outline=False)
    part(name,'head',(0,490,0))
    for s in sides:
        arm(name,s,(231,376,82),merlot,gold,lime)


def clover():
    name = 'clover'
    fur, ribbon = 0xffefd1, 0xef6d74
    boots(92,0xa05332)
    loft([(111,149,144),(130,219,186),(139,232,198),(151,231,196),(158,227,191),
          (176,219,183),(251,174,158),(335,168,152),(401,183,153),(477,119,108)],
         [0xd18446,0xe7a454,pearl,0xfeb751,butter,0xfff4cc,butter,butter,pearl,honey],32,
         lambda x,y,z,a,j: (x*(1+.042*cos(10*a)),y+6*cos(10*a),z*(1+.05*cos(10*a))))
    oval((0,206,-190),(78,78,74),fur,14,8,True)
    loft([(244,182,172),(248,187,176),(276,182,173),(284,179,169)], [bark,oak,timber,bark],24,outline=False)
    for back in sides:
        pipe([(x,y,back*z) for x,y,z in [(-144,427,82),(-99,384,140),(-50,347,155),
              (7,305,161),(68,259,170),(153,220,138),(181,222,81),(183,219,0)]],16,chestnut,7,outline=False)
    with at((142,218,170),(0,.41,.18)):
        box(origin,(160,133,68),timber,11,21)
        box((0,22,37),(163,88,32),oak,10,19)
        box((0,-12,55),(60,48,12),chestnut,4,7,outline=False)
        sprout((0,-7,66),1.14)
    # Crossed wrap and two loose forked scarf ends.
    for s in sides:
        with at((0,446+12*s,0),(.025,s*.15,s*.12)):
            loft([(-52,152,134),(-44,198,180),(-14,220,193),(14,216,192),(47,190,164),(50,132,120)],
                 [0xab3c4d,rose,ribbon,0xff9292,ribbon,rose],24)
    for a in (-.62,-1.15):
        with at((-148,443,-98),(.52,0,a)):
            prism(origin,[(-35,18),(-41,-117),(-65,-202),(-12,-179),(27,-209),
                          (44,-116),(25,12)],37,ribbon,7)
    part(name)
    face([(456,70,70),(470,152,135),(488,212,174),(516,254,205),(553,293,229),
          (596,310,240),(631,306,245),(671,285,240),(717,269,229),(754,260,213),
          (802,235,185),(838,201,150),(863,127,97),(872,45,39)],
         lambda x,y,z,a,j:(x+(7*sin(3*a)*exp(-((y-580)/68)**2)),y,z+14*max(0,cos(a))**6))
    for s in sides:
        # Long scooped ears. A raised ivory rim turns inward into a salmon lining.
        with at((s*116,803,-26),(-.24 if s<0 else -.06,0,-s*(.42 if s<0 else .21))):
            rows = []
            for w,h,z in [(36,145,-43),(77,194,-25),(87,202,7),(83,197,36),
                          (68,179,60),(55,145,65),(49,140,55),(35,128,42),(12,88,36),(5,9,34)]:
                rows.append([(w*cos(a)*(1+.14*sin(a)),177+h*sin(a),z+(22*sin(a)**2 if w>5 else 0)) for a in angles(24)])
            # Keep the ink on the outer ear. An inverted hull over the
            # concave pink lining would leave a black crease down the middle.
            strip(rows[:6],[0xe2b480,butter,fur,fur,0xfff5d9,butter],caps=False)
            # The back is a convex dome, including at the tip.
            start = len(geo.verts)
            strip([[(x*.06,177+(y-177)*.06,-51) for x,y,z in rows[0]],rows[0]],
                  [butter,0xe2b480],caps=False)
            geo.faces.append(tuple(reversed(range(start,start+24))))
            strip(rows[5:],[butter,0xe98970,0xffac91,0xf38b83,0xf38b83],outline=False,caps=False)
            geo.faces.append(tuple(range(len(geo.verts)-24,len(geo.verts))))
        for k in range(2):
            with at((s*(267-k*13),608-k*40,30),(0,0,-s*(1.84+.29*k))):
                loft([(-37,50,89),(6,50,81),(43,35,59),(68,12,32),(74,3,12)],
                     [butter,fur,fur,fur,butter],10,outline=False)
    for s in sides:
        with at((30*s,811,173),(-.18,0,s*.45)):
            loft([(-86,4,9,28*s,59),(-74,21,26,9*s,47),(-31,46,47,0,23),(20,34,33),(49,15,20)],
                 [0xeaae72,butter,fur,fur,fur],12,outline=False)
    pipe([(214*sin(a),822+17*cos(a),174*cos(a)) for a in angles(28)+[tau]],20,0x637b30,7,outline=False)
    for i,a in enumerate(angles(16)):
        with at((226*sin(a),826+19*cos(a),180*cos(a)),(-.21,a,.17)):
            for s in sides:
                leaf(origin,s*1.08,95,32,0x7baf39 if s==1 else 0xb2cf45,.19)
            if i in (0,2,14,4,12,8):
                with at((0,9,32),(-.14,0,.21*i)):
                    for t in angles(5):
                        with at(origin,(0,0,t)):
                            loft([(2,6,7),(27,25,18),(45,27,19),(60,21,14),(67,8,7)],
                                 [honey,rose,ribbon,0xff8790,0xffb49b] if i%4==0 else
                                 [gold,0xffd77c,pearl,fur,fur],7,outline=False)
                    bead((0,0,18),22,gold,10,light=.14)
    part(name,'head',(0,490,0))
    for s in sides:
        arm(name,s,(176,371,0),butter,0xec9860,fur)


def hoot():
    name = 'hoot'
    plum, grape, sienna = 0x482343, 0x804876, 0xaa5f39
    for s in sides:
        for i in (-1,0,1):
            with at((s*104+i*37,0,47),(0,i*.21,0)):
                loft([(0,20,64),(11,27,83),(25,29,86),(40,25,75),(56,16,43),(86,12,28)],
                     [bark,honey,gold,0xffb039,honey,oak],9)
        oval((s*105,71,0),(55,66,62),honey,10,6,True)
    loft([(44,85,83),(61,158,138),(92,206,173),(139,235,192),(222,244,207),
          (315,238,209),(414,208,185),(486,120,115),(530,98,100)],
         [bark,oak,0xcb7d44,0xf4b66b,butter,pearl,pearl,butter,honey],26)
    for j in range(3):
        for i in range(-1,2):
            with at((i*75,165+j*61,197+(j>0)*9-10*abs(i)),(0,i*.29,0)):
                prism(origin,[(-23,8),(0,-4),(23,8),(15,-9),(0,-18),(-15,-9)],8,
                      0xd99252,outline=False)
    mantle(name,plum,grape,gold,.64,131)
    part(name)
    face([(467,80,85),(485,161,127),(514,237,185),(554,307,230),(602,338,247),
          (660,341,250),(715,332,248),(778,311,231),(824,285,211),(867,237,179),
          (904,162,126),(922,63,55)],
         lambda x,y,z,a,j:(x*(1+.011*cos(j*2.4)*sin(a)**6),y,z))
    for s in sides:
        for k in range(2):
            with at((s*(177+56*k),815-49*k,37),(0,0,-s*(.85+.29*k))):
                loft([(-77,68,115),(5,84,120),(69,74,92),(120,49,70, -14*s,0),
                      (163,21,46,-39*s,0),(178,6,15,-59*s,0)],
                     [sienna,sienna,0xca7343,0xda8754,oak,chestnut],12)
        with at((s*121,712,251),(0,s*.264,0)):
            pipe([(102*cos(a),102*sin(a),0) for a in angles(32)+[tau]],12,0x542e27,7,outline=False)
            pipe([(101*cos(a),101*sin(a),11) for a in [1,1.32,1.64,1.96,2.28,2.6]],3,oak,4,outline=False)
            bead((104*s,0,7),13,gold)
        pipe([(s*218,712,225),(s*258,715,180),(s*313,737,65)],9,bark,6,outline=False)
    pipe([(-25,715,283),(0,728,289),(25,715,283)],9,chestnut,7,outline=False)
    loft([(604,5,8,0,264),(629,29,37,0,271),(664,45,47,0,273),(689,40,34,0,268),(702,16,24,0,258)],
         [honey,0xe98320,0xffad25,bright,gold],12)
    # The cap sits behind the ear tufts with the tassel falling over one temple.
    with at((0,893,-41),(.035,0,-.06)):
        loft([(-45,206,166),(0,198,165),(18,186,160),(72,162,144)],[ink,plum,grape,plum],20)
        with at((0,78,0),(pi/2,0,0)):
            prism(origin,[(0,232),(268,0),(0,-229),(-268,0)],34,plum,7)
        pipe([(0,104,0),(79,104,144),(126,88,161),(153,18,212)],8,gold,6,outline=False)
        with at((153,13,212)):
            turn(origin,[(-50,29),(-43,28),(-6,15),(1,21),(13,18),(21,10)],
                 [honey,gold,bright,honey,gold,bright],10)
    part(name,'head',(0,505,0))
    for s in sides:
        with at((s*237,396,75),(-.54 if s>0 else -.23,0,s*.31)):
            loft([(-210,25,37),(-164,65,77),(-77,83,91),(-22,79,83),(23,54,59),(35,24,21)],
                 [chestnut,timber,sienna,oak,sienna,chestnut],14)
            for j in range(3):
                with at((s*(30-24*j),-116,j*48-25),(.11*j,0,-s*.21)):
                    loft([(-153+14*j,5,8),(-121,27,26),(-84,42,41),(-29,37,45),(4,21,25)],
                         [bark,0x85432a,sienna,0xc8774a,sienna],9)
        if s==1:
            with at((202,265,233),(-.09,.34,-.18)):
                box(origin,(178,213,49),pearl,6,10)
                for z in (-31,31):
                    box((0,0,z),(197,229,17),0x22655e,6,11)
                box((93,0,0),(29,229,81),0x163d42,8,10)
                for k in sides:
                    box((-71,92*k,42),(40,33,7),gold,outline=False)
                    box((0,k*87,41),(109,5,5),0x97ad65,outline=False)
                sprout((0,-12,44),2.1)
                prism((-42,-119,0),[(-13,31),(13,31),(13,-29),(0,-17),(-13,-29)],7,rose)
                oval((78,-27,34),(39,60,29),sienna,10,6,True)
        part(name,'armL' if s>0 else 'armR',(s*237,396,75))


if __name__ == '__main__':
    for build in (digby, ribbit, clover, hoot):
        build()
    bpy.ops.wm.save_as_mainfile(filepath=str(out / 'npcs.blend'), compress=True)
