"""One cell of a lossy WebP atlas replaced, and not one pixel of the others changed.

A lossy file that is opened and saved again loses a little everywhere. This goes into the VP8 key frame itself: every
macroblock outside the cell keeps its own modes and coefficients, the cell's macroblocks are coded anew, and both bool-coded
partitions are written out again with the file's own probabilities. The transparency is a lossless chunk of its own.
Needs a cell on the 16 px grid whose first and last 16 px columns are clear (black) before and after: the neighbours are
predicted from them. replace() checks the result by decoding it.
"""
import base64, io, struct, zlib
import numpy as np
from PIL import Image

# the constant tables of the format (RFC 6386): intra 4 x 4 mode contexts, default token probabilities, their update probabilities, quantiser steps
_T = zlib.decompress(base64.b85decode(''.join('''
c-pO#X;f3^7KZm}0Z9ZQKnR2>1`-lNK#j~(R0I)0phggDu?UfC9T0G!QrB@prB3BKaADcvge_5V1jPviv1n<fhy#d#QuQKNKxEAD-Ebl~{GiKrt$x3rv)3Nqz0a%llNO||UZ0bkb3weZaIH&FT+z(E
5t67`c}qRLsj`OaG{c+}CheGW1)X|2-6Eob>F+F-><gxHW%c{m%t99r(;fK}e+>>W(@#mcZ$Nn-$s518c%F^1LuSc>o$-
mwPVAp`HDUANRjkm6>C%%+X8ZHnalRYneD`jq{#UaF%<PbY$&AC(xc|x*O|?tKlja&&Jweg5anXUn&M6|JQidyk!ph<jI_=hUp{4Zpb%u#~Ow7LzI=KidYXo1GtdVf-FZemS{T$7t3tr1S*`lNrsm-
D=M{9}9`$TNKm~Ec+D}ya42>HsL#S~$Y0=q!VW#(d;Lu(4#lrG(R&3I0Rze#wU#B0hVQF)^M506$Ya9QQM-|kdn8{K48^6D_j1;kyS!gInZduyqdD`EsTy9(+#f?U4<+q@aVK&&<)LSK-JiI~BA!o!
Ub&b}?<^K_+kB|2D>XbSDe+A@Y^RF<8C%&LIv{Kt%F@1LSlnLZZ+d}1&96f6qK<?-lgdu!Q_MXpB1CG6(O!V(wS#1g%DBUXu*i@61kxzjk)SRtv_I0LWYeM(6cm6_-
@M{_8tK4D_IYm$d^1I68K^K)@*Pz{gIV0yWGC12L%a|`Ni+01P@X;fCGqp4dHGldm`>?qUPKQY4AhJ>;VL}e&nAd0cGpCOfaluA75j8#50LQa_nHz*@Sim~IriFb-glB_9;iks)Q08dz*C=8vu!BvD
u$}lgQZm`tLjX#+?(J<XBgo#P`)EQY}D`Q<#Qt6*irKo_RmuO>5mEeh$OfM6vR9eqA6Ra^aayW(uVoa%DFo*4C*HbprH<%l;&iWZAP>8cJ*YUkFf0}7fw#36fh$G<SCLELGV*!-
UcUX&A)sj#n3Pp@AuQQ&nXRRwnmIIilK5gqx<dKGZ8<|CI_hP2=j!&`MnY+!>zCpCqdCQg!c6#5>=ZUxPZxNQ@=1kg_uG|S&t<adhQ2cBhcH5KgnCF|tkk)@@VCY_k0$r^oOo;@?S=lm^@#6ya$#iu
3?5(KTXJiIU{6>WRl8X@=-G!2kuF+>jd^1*JDE{r*>@-~B$u~ONA>mN`gKcT+)*_loRwCCo%Ogm@+>`BKYAZuuTA5`D{rnrT$ZKL2-
)zmHJ!bS{$)*N=75F3_3;bhGxkH888VS6<=^c7ekA^>%ZG544Sc{MvvG@Vh@tnX*+uo|0+EK0=!!z&pS6w80u`7e92N4-AAM8gREd++Ge2h9?5{M<rQMbmS@Y`-hhbAv4t+J;LX-fQ}LcJP?-
|~mhTTN%urLRz(Op_r;fx0vf=eGBt_ErKTHr1h9nraw^Mh5C55s_n7+5fM({OZyC@ACY&2&<Y-
oqc*((S!xMX5T+>vgs&l#<2t4sHuf$=ko4$<+G>gjv6DETzYr*#^7DG9ozI;`SA9;N;NJ?|9z;s3f)yZFcuzrS9rDm_hE;h`%t^4<cjm%=v6O~%z1OQvZhQk=GIPmV=X$N#xHiX${TJFR`Y~2y`@Kp
YFP0gdi{pTkg>NLy=W)UKJ1dbybje2I~-Q)`-%ul-
~9%)z93Mz<eI$V32Gs9kfVA{5BIPE^g)1~*g4dqVI^fi{@Z<2rp6+}mY(t}gH>v;5Spy%$c2uRs2#`R`jrn#h{(>^_d|7>W#xrc3|y<wOkvR}Z)haisTMV&%2FclOqUy-
)eWd^*x{ypq;T_z!I5@$XK35OjJ0^f;U((O@Bwmf*mEuRmuaz!+$WZ)7|BrYKQw|KixB=--(8FPH>Ee9=64mLjojkbKV5D+gRbI!E?JF-
&UY1}$2gY!a_G*@{vXuI3s$r#>K>sp>M+N!qpwe0>^(oc?x|1vs_qOvRb$5Nn>{7vLrrS52;SV7Ti8=P>`>e~*w{s^<-oz`ipMo*_?WGi7rraGrD`5_h<vH|<sPw%4bs~FYnAA~YBY=cPtWnw=-
%*{&j!%rdZOPSi~1CAYKTc)(;lI^2bx`^cPJk`Byjh<dPVhJ;)isK$nQFOMRPEusP9R9JL(tt*gM;&#pZ6s2o5ThTJw9YwOyqeLFK3veOha$Qj032MKqvA`6%nCM~2B&V`fk(M?Qu~y9)jF_k_e&MY
r-paQjgAkn%%yGFvm*!&@cE<P?KrS0**-
{}TtTSuu8(W9vKGL2DlxW&9gDl*+Y%?eg~{k#c#Dazs|L$&OKLQIbN8+K_6@(yB4$`I9F9PV4{Z8z6B=rBG>CJg60z`~&((RH(=URVm2JAfrajEZ0&miAqvbwW`{@$}yE9&t!14SvAJZ4Sj6lv8C40
)f=Zzp;E^i7)~%UrqN7H&CKX@b8`m6!qSpyWo=_?$C}8tci?cijy%4Tz**?x;yP*a6wy>ScMnf5Zy#Sj{{Zo{=`#Xn1_jRwnH@T3PFVQdh{&kV=1Jy9$1GU5C~k3lLZUQj+47aiDQRoJ&e(`=-
kP~1YuDcI_8-bUtOL5B2jf5=C_shrU;u_N0gS*HXkY@SU<PzB2L@PxB{0DXtic9s!46n35!hf44!{8}I06s&-~<A21|hhBD@=mPFa<;~72LobJirsYz#DwQAH*;n0wD-
y!EBfV;Sd2)Fc0QK48+3c@C7V}ct`*#B*8LR4l5xUQXmc1!PoE&;IIWUVJGZ@y^swDAP4f`dpH8e;UpBoX*dU$;0j!aa<~oEPy@A44^N;8THz09hfe5)K~TY`m_BBRnP3de8v8#mu|Em
'''.split())))
BM = np.frombuffer(_T[:900], np.uint8).reshape(10, 10, 9).tolist()
COEF = np.frombuffer(_T[900:1956], np.uint8).reshape(4, 8, 3, 11)
UPD = np.frombuffer(_T[1956:3012], np.uint8).reshape(4, 8, 3, 11).tolist()
DCQ = list(_T[3012:3140]); ACQ = list(struct.unpack('<128H', _T[3140:3396]))
BTREE = [0, 1, -1, 2, -2, 3, 4, 6, -3, 5, -4, -5, -6, 7, -7, 8, -8, -9]
BAND = [0, 1, 2, 3, 6, 4, 5, 6, 6, 6, 6, 6, 6, 6, 6, 7, 0]
ZIG = [0, 1, 4, 8, 5, 2, 3, 6, 9, 12, 13, 10, 7, 11, 14, 15]
CAT = [[173, 148, 140], [176, 155, 140, 135], [180, 157, 141, 134, 130], [254, 254, 243, 230, 196, 177, 153, 140, 133, 130, 129]]


class Dec:
    def __init__(s, b):
        s.b, s.p, s.v, s.r, s.n, s.log = b, 2, (b[0] << 8 | b[1]) if len(b) > 1 else b[0] << 8, 255, 0, None

    def get(s, pr):
        sp = 1 + ((s.r - 1) * pr >> 8); big = sp << 8
        if s.v >= big: bit = 1; s.r -= sp; s.v -= big
        else: bit = 0; s.r = sp
        while s.r < 128:
            s.v <<= 1; s.r <<= 1; s.n += 1
            if s.n == 8: s.n = 0; s.v |= s.b[s.p] if s.p < len(s.b) else 0; s.p += 1
        if s.log is not None: s.log.append((bit, pr))
        return bit

    def lit(s, n):
        v = 0
        for _ in range(n): v = v << 1 | s.get(128)
        return v

    def flagged(s, n):   # an optional signed value
        if not s.get(128): return 0
        v = s.lit(n); return -v if s.get(128) else v


class Enc:
    def __init__(s): s.o, s.r, s.bot, s.c = bytearray(), 255, 0, 24

    def put(s, bit, pr):
        sp = 1 + ((s.r - 1) * pr >> 8)
        if bit: s.bot += sp; s.r -= sp
        else: s.r = sp
        while s.r < 128:
            s.r <<= 1
            if s.bot >> 31 & 1: s.carry()
            s.bot = s.bot << 1 & 0xffffffff; s.c -= 1
            if not s.c: s.o.append(s.bot >> 24); s.bot &= 0xffffff; s.c = 8

    def carry(s):
        i = len(s.o) - 1
        while i >= 0 and s.o[i] == 255: s.o[i] = 0; i -= 1
        s.o[i] += 1

    def done(s):
        c, v = s.c, s.bot
        if v >> (32 - c) & 1: s.carry()
        v = v << (c & 7) & 0xffffffff; c >>= 3
        for _ in range(c): v = v << 8 & 0xffffffff
        for _ in range(4): s.o.append(v >> 24 & 255); v = v << 8 & 0xffffffff
        return bytes(s.o)


def read_block(d, P, ctx, n):
    """-> coefficients in scan order, without the zeros after the last"""
    out = [0] * n; p = P[BAND[n]][ctx]
    while n < 16:
        if not d.get(p[0]): break
        while not d.get(p[1]):
            out.append(0); n += 1; p = P[BAND[n]][0]
            if n == 16: break
        if n == 16: break
        nxt = P[BAND[n + 1]]
        if not d.get(p[2]): v = 1; p = nxt[1]
        else:
            if not d.get(p[3]): v = 2 if not d.get(p[4]) else 3 + d.get(p[5])
            elif not d.get(p[6]): v = 5 + d.get(159) if not d.get(p[7]) else 7 + 2 * d.get(165) + d.get(145)
            else:
                b1 = d.get(p[8]); c = 2 * b1 + d.get(p[9 + b1]); v = 0
                for t in CAT[c]: v = v * 2 + d.get(t)
                v += 3 + (8 << c)
            p = nxt[2]
        out.append(-v if d.get(128) else v); n += 1
    while out and not out[-1]: out.pop()
    return out


def write_block(e, P, ctx, n, co):
    p = P[BAND[n]][ctx]; fresh = True
    while n < 16:
        if fresh:
            if n >= len(co): e.put(0, p[0]); return
            e.put(1, p[0])
        v = co[n]; n += 1
        if not v: e.put(0, p[1]); p = P[BAND[n]][0]; fresh = False; continue
        e.put(1, p[1]); a = abs(v); nxt = P[BAND[n]]; fresh = True
        if a == 1: e.put(0, p[2]); q = nxt[1]
        else:
            e.put(1, p[2]); q = nxt[2]
            if a < 5:
                e.put(0, p[3]); e.put(a > 2, p[4])
                if a > 2: e.put(a - 3, p[5])
            elif a < 11:
                e.put(1, p[3]); e.put(0, p[6]); e.put(a > 6, p[7])
                if a < 7: e.put(a - 5, 159)
                else: e.put(a - 7 >> 1, 165); e.put(a - 7 & 1, 145)
            else:
                e.put(1, p[3]); e.put(1, p[6]); c = 3 if a >= 67 else 2 if a >= 35 else 1 if a >= 19 else 0
                e.put(c >> 1, p[8]); e.put(c & 1, p[9 + (c >> 1)]); r = a - 3 - (8 << c)
                for i, t in enumerate(CAT[c]): e.put(r >> len(CAT[c]) - 1 - i & 1, t)
        e.put(v < 0, 128); p = q


def tokens(mb, top, left, P, block):
    """walk one macroblock's 25 blocks with their contexts; block(probs, ctx, first, index) -> its length"""
    if mb['skip']:
        for a in (top, left):
            a[:8] = [0] * 8
            if not mb['b']: a[8] = 0
        return
    first, t = 0, 3
    if not mb['b']:
        top[8] = left[8] = int(block(P[1], top[8] + left[8], 0, 24) > 0); first, t = 1, 0
    for y in range(4):
        for x in range(4): top[x] = left[y] = int(block(P[t], top[x] + left[y], first, y * 4 + x) > first)
    for c in (0, 1):
        for y in range(2):
            for x in range(2):
                i, j = 4 + 2 * c + x, 4 + 2 * c + y
                top[i] = left[j] = int(block(P[2], top[i] + left[j], 0, 16 + 4 * c + y * 2 + x) > 0)


# ------------------------------------------------------------------ the cell's own macroblocks
def idct(c):
    m1 = lambda a: (a * 20091 >> 16) + a
    m2 = lambda a: a * 35468 >> 16
    t = [0] * 16; o = np.zeros((4, 4), int)
    for i in range(4):
        a, b = c[i] + c[8 + i], c[i] - c[8 + i]; e, d = m2(c[4 + i]) - m1(c[12 + i]), m1(c[4 + i]) + m2(c[12 + i])
        t[i * 4:i * 4 + 4] = a + d, b + e, b - e, a - d
    for i in range(4):
        a, b = t[i] + 4 + t[8 + i], t[i] + 4 - t[8 + i]; e, d = m2(t[4 + i]) - m1(t[12 + i]), m1(t[4 + i]) + m2(t[12 + i])
        o[i] = a + d >> 3, b + e >> 3, b - e >> 3, a - d >> 3
    return o


def iwht(c):
    t = [0] * 16; o = [0] * 16
    for i in range(4):
        a0, a1, a2, a3 = c[i] + c[12 + i], c[4 + i] + c[8 + i], c[4 + i] - c[8 + i], c[i] - c[12 + i]
        t[i], t[8 + i], t[4 + i], t[12 + i] = a0 + a1, a0 - a1, a3 + a2, a3 - a2
    for i in range(4):
        q = t[i * 4:i * 4 + 4]; dc = q[0] + 3; a0, a1, a2, a3 = dc + q[3], q[1] + q[2], q[1] - q[2], dc - q[3]
        o[i * 4:i * 4 + 4] = a0 + a1 >> 3, a3 + a2 >> 3, a0 - a1 >> 3, a3 - a2 >> 3
    return o


_F = np.linalg.inv(np.array([(idct([1 << 12 if i == k else 0 for i in range(16)]) / 4096).ravel() for k in range(16)]).T)
_W = np.linalg.inv(np.array([np.array(iwht([1 << 12 if i == k else 0 for i in range(16)])) / 4096 for k in range(16)]).T)


def quant(c, dc, ac, first=0, dead=0.42):
    q = [0] * 16
    for i in range(first, 16):
        s = dc if i == 0 else ac; v = abs(c[i]) / s; q[i] = int(min(2000, np.floor(v + (0.5 if i == 0 else dead)))) * (1 if c[i] >= 0 else -1)
    return q


def scan(q):
    o = [q[z] for z in ZIG]
    while o and not o[-1]: o.pop()
    return o


def predict(mode, top, left, n):
    """1: none of the edges, a true-motion guess; 2: from above; 3: from the left; 0: the mean"""
    if mode == 2: return np.tile(top[1:], (n, 1))
    if mode == 3: return np.tile(left[:, None], (1, n))
    if mode == 0: return np.full((n, n), (top[1:].sum() + left.sum() + n) >> (5 if n == 16 else 4))
    return np.clip(left[:, None] + top[None, 1:] - top[0], 0, 255)


def code_cell(yuv, q, edges):
    """yuv: the cell's planes; edges(mx, my): which modes are safe there -> {(mx, my): macroblock}"""
    Y, U, V = yuv; n = Y.shape[0] // 16; rec = [np.full((p.shape[0] + 1, p.shape[1] + 1), b, int) for p, b in ((Y, 16), (U, 128), (V, 128))]
    out = {}
    for my in range(n):
        for mx in range(n):
            mb = {'b': 0, 'co': [[] for _ in range(25)]}; best = None
            for mode in edges(mx, my):
                R = rec[0]; t, l = R[my * 16, mx * 16:mx * 16 + 17], R[my * 16 + 1:my * 16 + 17, mx * 16]
                pr = predict(mode, t, l, 16); d = Y[my * 16:my * 16 + 16, mx * 16:mx * 16 + 16] - pr
                F = [_F @ d[b // 4 * 4:b // 4 * 4 + 4, b % 4 * 4:b % 4 * 4 + 4].ravel() for b in range(16)]
                y2 = quant(_W @ np.array([f[0] for f in F]), q['y2'][0], q['y2'][1], 0, 0.5); dcs = iwht([v * q['y2'][i > 0] for i, v in enumerate(y2)])
                co, r = [], np.zeros((16, 16), int)
                for b in range(16):
                    c = quant(F[b], *q['y1'], 1); co.append(scan(c)); w = [v * q['y1'][1] for v in c]; w[0] = dcs[b]
                    r[b // 4 * 4:b // 4 * 4 + 4, b % 4 * 4:b % 4 * 4 + 4] = idct(w)
                r = np.clip(pr + r, 0, 255); cost = ((r - Y[my * 16:my * 16 + 16, mx * 16:mx * 16 + 16]) ** 2).sum() + 40 * sum(len(c) for c in co)
                if best is None or cost < best[0]: best = (cost, mode, co, scan(y2), r)
            mb['y'] = best[1]; mb['co'][:16] = best[2]; mb['co'][24] = best[3]; rec[0][my * 16 + 1:my * 16 + 17, mx * 16 + 1:mx * 16 + 17] = best[4]; best = None
            for mode in edges(mx, my):
                cost, cos, rs = 0, [], []
                for k, P in ((1, U), (2, V)):
                    R = rec[k]; pr = predict(mode, R[my * 8, mx * 8:mx * 8 + 9], R[my * 8 + 1:my * 8 + 9, mx * 8], 8); src = P[my * 8:my * 8 + 8, mx * 8:mx * 8 + 8]; r = np.zeros((8, 8), int)
                    for b in range(4):
                        s = (slice(b // 2 * 4, b // 2 * 4 + 4), slice(b % 2 * 4, b % 2 * 4 + 4)); c = quant(_F @ (src - pr)[s].ravel(), *q['uv']); cos.append(scan(c))
                        r[s] = idct([v * q['uv'][i > 0] for i, v in enumerate(c)])
                    r = np.clip(pr + r, 0, 255); rs.append(r); cost += ((r - src) ** 2).sum()
                if best is None or cost < best[0]: best = (cost, mode, cos, rs)
            mb['uv'] = best[1]; mb['co'][16:24] = best[2]
            for k in (1, 2): rec[k][my * 8 + 1:my * 8 + 9, mx * 8 + 1:mx * 8 + 9] = best[3][k - 1]
            mb['skip'] = int(not any(mb['co'])); out[mx, my] = mb
    return out


def planes(rgb):
    R, G, B = (rgb[..., i].astype(float) for i in range(3)); h = lambda p: (p[::2, ::2] + p[1::2, ::2] + p[::2, 1::2] + p[1::2, 1::2]) / 4
    y = 16 + (65.738 * R + 129.057 * G + 25.064 * B) / 256; u = 128 + (-37.945 * R - 74.494 * G + 112.439 * B) / 256; v = 128 + (112.439 * R - 94.154 * G - 18.285 * B) / 256
    return [np.rint(p).astype(int) for p in (y, h(u), h(v))]


def recode(vp8, cell=None, rgb=None, finest=True):
    """the key frame again, with the macroblocks of cell = (x, y, size) coded from rgb (None: as they are)"""
    tag = vp8[0] | vp8[1] << 8 | vp8[2] << 16; n0 = tag >> 5; w, h = (struct.unpack('<H', vp8[i:i + 2])[0] & 0x3fff for i in (6, 8)); W, H = w + 15 >> 4, h + 15 >> 4
    d = Dec(vp8[10:10 + n0]); d.log = []; d.lit(2); seg = {'on': d.get(128), 'map': 0, 'abs': 0, 'q': [0] * 4, 'p': [255] * 3}
    if seg['on']:
        seg['map'] = d.get(128)
        if d.get(128): seg['abs'] = d.get(128); seg['q'] = [d.flagged(7) for _ in range(4)]; [d.flagged(6) for _ in range(4)]
        if seg['map']: seg['p'] = [d.lit(8) if d.get(128) else 255 for _ in range(3)]
    d.lit(10)
    if d.get(128) and d.get(128): [d.flagged(6) for _ in range(8)]
    parts = 1 << d.lit(2); base = d.lit(7); dq = [d.flagged(4) for _ in range(5)]; d.get(128); P = COEF.tolist()
    for t in range(4):
        for b in range(8):
            for c in range(3):
                for p in range(11):
                    if d.get(UPD[t][b][c][p]): P[t][b][c][p] = d.lit(8)
    use_skip = d.get(128); ps = d.lit(8) if use_skip else 0; head = d.log; d.log = None
    at = 10 + n0 + 3 * (parts - 1); tok = []
    for i in range(parts):
        o = 10 + n0 + 3 * i; n = (vp8[o] | vp8[o + 1] << 8 | vp8[o + 2] << 16) if i < parts - 1 else len(vp8) - at
        tok.append(Dec(vp8[at:at + n])); at += n
    mbs, nt = [], [[0] * 9 for _ in range(W)]; bt = [0] * (4 * W)
    for y in range(H):
        bl, nl = [0] * 4, [0] * 9
        for x in range(W):
            m = {'seg': 0, 'skip': 0, 'co': [[] for _ in range(25)]}
            if seg['map']: m['seg'] = 2 + d.get(seg['p'][2]) if d.get(seg['p'][0]) else d.get(seg['p'][1])
            if use_skip: m['skip'] = d.get(ps)
            m['b'] = int(not d.get(145))
            if not m['b']: m['y'] = (1 if d.get(128) else 3) if d.get(156) else 2 if d.get(163) else 0; bt[x * 4:x * 4 + 4] = bl[:] = [m['y']] * 4
            else:
                m['y'] = []
                for j in range(4):
                    for i in range(4):
                        p = BM[bt[x * 4 + i]][bl[j]]; k = BTREE[d.get(p[0])]
                        while k > 0: k = BTREE[2 * k + d.get(p[k])]
                        bt[x * 4 + i] = bl[j] = -k; m['y'].append(-k)
            m['uv'] = 0 if not d.get(142) else 2 if not d.get(114) else 1 if d.get(183) else 3
            def block(pr, ctx, first, i): m['co'][i] = read_block(tok[y % parts], pr, ctx, first); return len(m['co'][i])
            tokens(m, nt[x], nl, P, block); mbs.append(m)
    if cell:
        cx, cy, n = (v // 16 for v in cell); qi = [max(0, min(127, (q if seg['abs'] else base + q) if seg['on'] else base)) for q in seg['q']]
        best = min(range(4 if seg['map'] else 1), key=lambda i: qi[i]) if finest else 0; Q = lambda i: max(0, min(127, qi[best] + dq[i]))
        q = {'y1': (DCQ[Q(0)], ACQ[qi[best]]), 'y2': (DCQ[Q(1)] * 2, max(8, ACQ[Q(2)] * 155 // 100)), 'uv': (DCQ[min(117, Q(3))], ACQ[Q(4)])}
        safe = lambda mx, my: [2] if mx == n - 1 and my else [2] if mx == n - 1 else [3] if my == 0 or mx == 0 else [3, 2, 0, 1]
        for (mx, my), m in code_cell(planes(rgb), q, safe).items(): m['seg'] = best; mbs[(cy + my) * W + cx + mx] = m; m['skip'] = m['skip'] if use_skip else 0
    e = Enc(); [e.put(b, p) for b, p in head]; out = [Enc() for _ in range(parts)]; nt = [[0] * 9 for _ in range(W)]; bt = [0] * (4 * W)
    for y in range(H):
        bl, nl = [0] * 4, [0] * 9
        for x in range(W):
            m = mbs[y * W + x]; s = m['seg']
            if seg['map']: e.put(s >> 1, seg['p'][0]); e.put(s & 1, seg['p'][1 + (s >> 1)])
            if use_skip: e.put(m['skip'], ps)
            e.put(1 - m['b'], 145)
            if not m['b']:
                k = m['y']; e.put(k in (1, 3), 156); e.put(k == 1, 128) if k in (1, 3) else e.put(k == 2, 163); bt[x * 4:x * 4 + 4] = bl[:] = [k] * 4
            else:
                for j in range(4):
                    for i in range(4):
                        p = BM[bt[x * 4 + i]][bl[j]]; k = m['y'][j * 4 + i]
                        for node, bit in PATH[k]: e.put(bit, p[node])
                        bt[x * 4 + i] = bl[j] = k
            k = m['uv']; e.put(k != 0, 142)
            if k: e.put(k != 2, 114)
            if k in (1, 3): e.put(k == 1, 183)
            def block(pr, ctx, first, i): write_block(out[y % parts], pr, ctx, first, m['co'][i]); return len(m['co'][i])
            tokens(m, nt[x], nl, P, block)
    p0 = e.done(); ts = [o.done() for o in out]; tag = tag & 31 | len(p0) << 5
    return bytes([tag & 255, tag >> 8 & 255, tag >> 16]) + vp8[3:10] + p0 + b''.join(struct.pack('<I', len(t))[:3] for t in ts[:-1]) + b''.join(ts)


def _paths():
    o = {}
    def walk(node, path):
        for bit in (0, 1):
            k = BTREE[2 * node + bit]
            if k > 0: walk(k, path + [(node, bit)])
            else: o[-k] = path + [(node, bit)]
    walk(0, []); return o


PATH = _paths()


def chunks(b):
    o, p = [], 12
    while p < len(b): n = struct.unpack('<I', b[p + 4:p + 8])[0]; o.append((b[p:p + 4], b[p + 8:p + 8 + n])); p += 8 + n + (n & 1)
    return o


def replace(data, cell, art):
    """data: a lossy WebP with transparency; cell (x, y, size); art: an RGBA picture of that size -> the new file's bytes"""
    x, y, n = cell; old = np.array(Image.open(io.BytesIO(data)).convert('RGBA')); a = np.array(art); want = old.copy(); want[y:y + n, x:x + n] = a
    clear = a[..., 3] == 0
    assert clear[:, :16].all() and clear[:, -16:].all(), 'the cell needs clear sides'
    # clear pixels: the outline's colour where a macroblock has any art (no fringe), black elsewhere
    rgb = a[..., :3].copy(); ink = np.array([74, 40, 20], np.uint8); rgb[clear] = ink
    for j in range(0, n, 16):
        for i in range(0, n, 16):
            if clear[j:j + 16, i:i + 16].all(): rgb[j:j + 16, i:i + 16] = 0
    buf = io.BytesIO(); Image.fromarray(want).save(buf, 'WEBP', quality=10, alpha_quality=100, method=6); alph = dict(chunks(buf.getvalue()))[b'ALPH']
    body = b''
    for k, v in chunks(data):
        v = alph if k == b'ALPH' else recode(v, cell, rgb) if k == b'VP8 ' else v; body += k + struct.pack('<I', len(v)) + v + b'\0' * (len(v) & 1)
    new = b'RIFF' + struct.pack('<I', len(body) + 4) + b'WEBP' + body; got = np.array(Image.open(io.BytesIO(new)).convert('RGBA'))
    assert (got[..., 3] == want[..., 3]).all(), 'the transparency changed'
    out = np.ones(old.shape[:2], bool); out[y:y + n, x:x + n] = False; seen = out & (old[..., 3] > 0)
    bad = int((got[seen] != old[seen]).any(axis=-1).sum()); assert bad == 0, f'{bad} visible pixels outside the cell changed'
    return new
