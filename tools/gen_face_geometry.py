"""Generate src/face-geometry.json: atlas overlay geometry aligned to each real-photo base.

Landmarks come from MediaPipe Face Landmarker (478 points) run on assets/face/*.webp;
hairline and ears are found by scanning pixels around those landmarks.
Usage: python3 tools/gen_face_geometry.py landmarks.json  (see tools/README section in PR)
"""
import json, sys
import numpy as np
from PIL import Image

ROOT = __file__.rsplit('/tools/', 1)[0]
PRESETS = {  # must match faceAtlasPresets in src/ui.mjs
    'male38': ('male-38', -36, 14, 432, 395),
    'female33': ('female-33', -22, 0, 404, 442),
    'male48': ('male-48', -36, 14, 432, 395),
    'male62': ('male-62', -36, 14, 432, 395),
}
OVAL = [10,338,297,332,284,251,389,356,454,323,361,288,397,365,379,378,400,377,152,148,176,149,150,136,172,58,132,93,234,127,162,21,54,103,67,109]
REYE = [33,246,161,160,159,158,157,173,133,155,154,153,145,144,163,7]
LEYE = [362,398,384,385,386,387,388,466,263,249,390,373,374,380,381,382]
RBROW = [46,53,52,65,55,107,66,105,63,70]
LBROW = [285,295,282,283,276,300,293,334,296,336]
LIPS = [61,185,40,39,37,0,267,269,270,409,291,375,321,405,314,17,84,181,91,146]
LIPLINE = [61,78,191,80,81,82,13,312,311,310,415,308,291]

def scan(name, P):
    im = Image.open(f'{ROOT}/assets/face/{name}.webp').convert('RGB')
    A = np.asarray(im).astype(float); W, H = im.size; lum = A.mean(axis=2)
    p = lambda i: P[i]
    cx = (p(33)[0] + p(263)[0]) / 2
    brow_y = np.mean([p(i)[1] for i in [105,334,66,296,107,336]])
    ref = np.median(lum[int(p(10)[1])-3:int(p(10)[1])+3, int(cx)-5:int(cx)+5])
    xl, xr = p(127)[0], p(356)[0]
    hair = []
    for x in np.linspace(xl + 0.1*(xr-xl), xr - 0.1*(xr-xl), 13):
        xi = int(round(x)); y = int(brow_y - 0.03*H)
        while y > 5 and lum[y-2:y+1, xi-1:xi+2].mean() > ref*0.62: y -= 1
        hair.append([x, y])
    bg = np.median(np.concatenate([A[5:40,5:40].reshape(-1,3), A[5:40,W-40:W-5].reshape(-1,3)]), axis=0)
    ears = {}
    for side, key, edge_i in [(-1,'L',234),(1,'R',454)]:
        edge = p(edge_i)[0]; pts = []
        for y in np.linspace(brow_y - 0.05*H, p(2)[1] + 0.05*H, 16):
            yi = int(y); last = None
            for k in range(int(0.16*W)):
                xx = int(edge) + side*(4+k)
                if xx < 1 or xx >= W-1: break
                c = A[yi, xx]
                if np.abs(c-bg).sum() < 40 or (c.mean() < 60 and k > 6): break
                if c[0] > c[2] + 12 and c.mean() >= 60: last = xx
            if last is not None and abs(last-edge) > 0.02*W: pts.append([last, y])
        ears[key] = dict(edge=edge, pts=pts)
    return W, H, cx, brow_y, hair, ears

def build(name, x0, y0, bw, bh, P):
    P = np.array(P)
    W, H, cx, brow_y, hair, ears = scan(name, P)
    s = max(bw/W, bh/H); ox = x0 + (bw - W*s)/2; oy = y0 + (bh - H*s)/2
    T = lambda pt: (round(ox + pt[0]*s, 1), round(oy + pt[1]*s, 1))
    p = lambda i: np.array(P[i])
    f = lambda v: f'{v:g}'
    pt = lambda q: f'{f(q[0])} {f(q[1])}'
    poly = lambda pts, close=False: 'M' + ' L'.join(pt(T(q)) for q in pts) + (' Z' if close else '')
    lm = lambda ids: [P[i] for i in ids]
    faceW = (p(454)[0] - p(234)[0]) * s
    k = faceW / 224  # relative to the line-art atlas face width
    hair_y = float(np.median([h[1] for h in hair[3:10]]))
    sub = p(2); chin = p(152)
    lerp = lambda a, b, t: np.array(a)*(1-t) + np.array(b)*t
    fh = brow_y - hair_y  # forehead height (px)
    # outline: hairline across the top, then the mesh oval down via the chin
    outline = poly(hair + lm(OVAL[7:29]) + [P[127]], close=True)
    def ear_path(e, side):
        if len(e['pts']) < 3: return ''
        ys = [q[1] for q in e['pts']]
        top = [e['edge'], min(ys) - 0.01*H]; bot = [e['edge'] + side*0.01*W, max(ys) + 0.01*H]
        return poly([top] + e['pts'] + [bot])
    ears_d = ' '.join(d for d in [ear_path(ears['L'], -1), ear_path(ears['R'], 1)] if d)
    brows_d = poly(lm(RBROW), True) + ' ' + poly(lm(LBROW), True)
    eyes_d = poly(lm(REYE), True) + ' ' + poly(lm(LEYE), True)
    d6 = 0.012*W
    nose_d = (f'M{pt(T([p(168)[0]-d6, p(168)[1]]))} L{pt(T(p(129)))} Q{pt(T([sub[0], sub[1]+0.03*H]))} {pt(T(p(358)))}'
              f' L{pt(T([p(168)[0]+d6, p(168)[1]]))}')
    mouth_d = poly(lm(LIPS), True) + ' ' + poly(lm(LIPLINE))
    eL = ears['L']['pts']; eR = ears['R']['pts']
    earL_x = min(q[0] for q in eL) if eL else p(234)[0]
    feat = {
        'ears': [ears_d, *T([earL_x - 0.035*W, p(1)[1] - 0.04*H])],
        'brows': [brows_d, *T([p(70)[0] - 0.05*W, p(70)[1]])],
        'eyes': [eyes_d, *T([p(33)[0] - 0.06*W, p(33)[1] + 0.012*H])],
        'nose': [nose_d, *T([p(358)[0] + 0.05*W, p(358)[1] + 0.01*H])],
        'mouth': [mouth_d, *T([p(291)[0] + 0.045*W, p(291)[1] + 0.008*H])],
    }
    up = lambda q, t: [q[0], q[1] - t]
    xr_t = p(356)[0]; xl_t = p(127)[0]
    pal = {
        'yintang': (lerp(p(107), p(336), .5) + [0, -0.004*H], 16, 11),
        'nosetip': (p(4) + [0, 0.004*H], 17, 10),
        'tianzhai': (lerp(lerp(p(334), p(296), .5), p(386), .5), 19, 8),
        'leitang': (p(374) + [0, 0.035*H], 19, 8),
        'nupu': (lerp(p(150), p(152), .25) + [0, -0.01*H], 18, 10),
        'yuwei': (lerp(p(263), p(356), .55), 15, 10),
        'shangen': (p(168), 15, 10),
        'yima': ([lerp([xl_t,0],[xr_t,0], .82)[0], hair_y + 0.35*fh], 17, 11),
        'guanlu': ([cx, brow_y - 0.55*fh], 17, 10),
        'tiancang': ([lerp(p(334), p(300), .6)[0], brow_y - 0.25*fh], 17, 10),
        'riyue': ([lerp([xl_t,0],[xr_t,0], .32)[0], hair_y + 0.28*fh], 20, 10),
    }
    palaces = {kk: [*T(v[0]), round(v[1]*k, 1), round(v[2]*k, 1)] for kk, v in pal.items()}
    mid_r = lerp(p(234), p(127), .5)
    moles = {
        'forehead': {
            'yintang': lerp(p(107), p(168), .5) + [-0.008*W, 0],
            'guanlu': [cx + 0.03*W, brow_y - 0.68*fh],
            'brow': p(105) + [0, 0.004*H],
            'browtail': p(70) + [-0.008*W, 0.006*H],
            'hairline': [cx + 0.05*W, hair_y + 0.04*fh + 0.01*H],
            'temple': [lerp([xl_t,0],[xr_t,0], .9)[0], hair_y + 0.25*fh],
        },
        'eyes': {
            'yuwei': lerp(p(263), p(356), .4) + [0, 0.02*H],
            'leitang': p(380) + [0, 0.03*H],
            'cheekbone': lerp(p(346), p(352), .5),
            'inner-eye': p(133) + [0.012*W, 0.004*H],
            'eyelid': p(159) + [0, -0.018*H],
            'cheek': lerp(p(50), p(234), .45) + [0, 0.03*H],
        },
        'nose-mouth': {
            'shangen': p(6) + [-0.008*W, 0],
            'nosetip': p(4) + [0, 0.012*H],
            'nostril': p(98) + [-0.006*W, 0],
            'philtrum': lerp(p(2), p(0), .5),
            'lip': p(0) + [0, 0.004*H],
            'mouthcorner': p(291) + [0.018*W, 0.002*H],
        },
        'ear-jaw': {
            'chin': lerp(p(17), p(152), .55),
            'earlobe': [eL[-1][0] + 0.012*W, eL[-1][1] - 0.005*H] if eL else p(234),
            'helix': [min(q[0] for q in eL) + 0.006*W, min(q[1] for q in eL) + 0.03*H] if eL else p(234),
            'jaw': lerp(p(397), p(365), .5) + [-0.012*W, 0],
            'tragus': p(454) + [0.008*W, 0],
            'earback': [max(q[0] for q in eR) - 0.008*W, eR[len(eR)//2][1] + 0.01*H] if eR else p(454),
        },
    }
    moles = {g: {i: list(T(v)) for i, v in d.items()} for g, d in moles.items()}
    Y = lambda y: T([0, y])[1]
    return {
        'outline': outline,
        'hairline': poly(hair),
        'dividers': [Y(brow_y), Y(sub[1])],
        'thirds': [Y((hair_y + brow_y)/2), Y((brow_y + sub[1])/2), Y((sub[1] + chin[1])/2)],
        'features': feat,
        'pupils': [list(T(p(468))), list(T(p(473)))],
        'palaces': palaces,
        'moles': moles,
    }

if __name__ == '__main__':
    L = json.load(open(sys.argv[1]))
    out = {key: build(name, x, y, w, h, L[name]['pts']) for key, (name, x, y, w, h) in PRESETS.items()}
    json.dump(out, open(f'{ROOT}/src/face-geometry.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('wrote src/face-geometry.json')
