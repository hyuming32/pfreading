"""Generate src/palm-geometry.json: palm atlas overlay aligned to each real-hand base.

Hand outline comes from separating skin from the plain gray background; finger/thumb
anchors come from MediaPipe Hand Landmarker; the palm creases were traced by hand on
contrast-enhanced crops of each photo (coordinates below are in source-image pixels).
"""
import json
import numpy as np
from PIL import Image, ImageFilter

ROOT = __file__.rsplit('/tools/', 1)[0]
BOX = (10, 12, 335, 502)  # palmAtlasPresets x, y, w, h in src/ui.mjs

HANDS = {
    'palmMale38': {
        'file': 'palm-male-38',
        'lines': {
            'life': [(232, 428), (262, 452), (283, 482), (297, 517), (304, 556), (305, 600), (300, 640), (288, 680), (272, 704)],
            'head': [(165, 403), (200, 413), (240, 426), (280, 441), (320, 458), (360, 477), (400, 499), (440, 528)],
            'heart': [(496, 456), (450, 448), (410, 437), (370, 423), (335, 410), (300, 397), (265, 386), (235, 380)],
            'fate': [(338, 702), (335, 640), (332, 580), (328, 520), (324, 466)],
            'sun': [(398, 590), (392, 540), (386, 490), (382, 452)],
            'health': [(345, 690), (380, 640), (420, 585), (460, 520)],
            'marriage': [(470, 436), (497, 433)],
            'girdle': [(275, 372), (330, 398), (390, 405), (430, 400)],
            'wrist': [[(205, 713), (300, 720), (430, 712)], [(210, 745), (310, 752), (430, 744)]],
        },
        'labels': {'life': (250, 650), 'head': (395, 540), 'heart': (455, 472), 'fate': (350, 680), 'sun': (362, 512),
                   'health': (468, 592), 'marriage': (520, 420), 'girdle': (338, 422), 'wrist': (310, 735)},
        'mounts': {'venus': (215, 600, 55, 80), 'jupiter': (215, 385, 35, 22), 'saturn': (300, 375, 32, 20),
                   'apollo': (372, 395, 32, 20), 'mercury': (452, 432, 28, 18), 'luna': (440, 640, 45, 60),
                   'mars1': (185, 470, 32, 22), 'mars2': (465, 525, 30, 28), 'plain': (345, 605, 35, 30)},
        'fingers': (305, 200), 'thumb': (75, 430), 'shape': (310, 800),
    },
    'palmFemale33': {
        'file': 'palm-female-33',
        'lines': {
            'life': [(250, 448), (275, 475), (295, 510), (306, 550), (311, 595), (313, 640), (308, 680), (296, 710)],
            'head': [(190, 428), (230, 442), (270, 460), (310, 482), (350, 506), (385, 532), (415, 560)],
            'heart': [(498, 496), (462, 485), (422, 470), (382, 455), (342, 439), (302, 423), (268, 410), (240, 402)],
            'fate': [(350, 712), (348, 650), (345, 590), (342, 530), (338, 490)],
            'sun': [(410, 610), (404, 560), (398, 510), (394, 478)],
            'health': [(360, 700), (395, 650), (435, 595), (470, 545)],
            'marriage': [(474, 478), (499, 474)],
            'girdle': [(290, 404), (340, 432), (400, 440), (440, 438)],
            'wrist': [[(205, 722), (320, 733), (440, 722)], [(215, 745), (330, 754), (440, 744)]],
        },
        'labels': {'life': (262, 660), 'head': (405, 582), 'heart': (462, 508), 'fate': (362, 690), 'sun': (372, 548),
                   'health': (478, 612), 'marriage': (524, 462), 'girdle': (350, 458), 'wrist': (320, 742)},
        'mounts': {'venus': (225, 610, 55, 80), 'jupiter': (235, 405, 35, 22), 'saturn': (312, 395, 32, 20),
                   'apollo': (382, 418, 32, 20), 'mercury': (455, 470, 26, 18), 'luna': (440, 650, 45, 60),
                   'mars1': (200, 485, 30, 22), 'mars2': (470, 560, 28, 28), 'plain': (350, 630, 35, 30)},
        'fingers': (320, 230), 'thumb': (95, 440), 'shape': (320, 810),
    },
}

def outline(name):
    im = Image.open(f'{ROOT}/assets/palm/{name}.webp').convert('RGB')
    A = np.asarray(im.filter(ImageFilter.GaussianBlur(1.5))).astype(int)
    W, H = im.size
    bg = np.median(np.concatenate([A[5:60, 5:60].reshape(-1, 3), A[5:60, W-60:W-5].reshape(-1, 3)]), axis=0)
    skin = (np.abs(A - bg).sum(axis=2) > 45) & (A[:, :, 0] > A[:, :, 2] + 8)
    # walk the boundary: for each row the left/right extremes are not enough (fingers), so trace contour
    from collections import deque
    m = skin
    # keep largest component
    seen = np.zeros_like(m); best = None
    ys, xs = np.nonzero(m)
    start = (ys[len(ys)//2], xs[len(xs)//2])
    q = deque([start]); seen[start] = 1
    while q:
        y, x = q.popleft()
        for dy, dx in ((1,0),(-1,0),(0,1),(0,-1)):
            yy, xx = y+dy, x+dx
            if 0 <= yy < H and 0 <= xx < W and m[yy, xx] and not seen[yy, xx]:
                seen[yy, xx] = 1; q.append((yy, xx))
    m = seen.astype(bool)
    # Moore-neighbour contour trace
    yy, xx = np.nonzero(m)
    i = np.lexsort((xx, yy))[0]; s = (yy[i], xx[i])
    nb = [(-1,0),(-1,1),(0,1),(1,1),(1,0),(1,-1),(0,-1),(-1,-1)]
    cont = [s]; cur = s; d = 6
    for _ in range(20000):
        for k in range(8):
            dd = (d + k) % 8; y2, x2 = cur[0]+nb[dd][0], cur[1]+nb[dd][1]
            if 0 <= y2 < H and 0 <= x2 < W and m[y2, x2]:
                cur = (y2, x2); d = (dd + 5) % 8; break
        if cur == s: break
        cont.append(cur)
    pts = [(x, y) for y, x in cont]
    # crop at the bottom (sleeve/arm) and simplify
    pts = [p for p in pts if p[1] < 880]
    far = max(range(len(pts)), key=lambda i: (pts[i][0]-pts[0][0])**2 + (pts[i][1]-pts[0][1])**2)
    return rdp(pts[:far+1], 2.5)[:-1] + rdp(pts[far:], 2.5)

def rdp(pts, eps):
    if len(pts) < 3: return pts
    a, b = np.array(pts[0], float), np.array(pts[-1], float)
    ab = b - a; n = np.hypot(*ab) or 1
    dist = [abs(ab[0]*(p[1]-a[1]) - ab[1]*(p[0]-a[0])) / n for p in pts]
    i = int(np.argmax(dist))
    if dist[i] > eps: return rdp(pts[:i+1], eps)[:-1] + rdp(pts[i:], eps)
    return [pts[0], pts[-1]]

def build(cfg):
    x0, y0, bw, bh = BOX; W, H = 600, 900
    s = max(bw/W, bh/H); ox = x0 + (bw - W*s)/2; oy = y0 + (bh - H*s)/2
    T = lambda p: (round(ox + p[0]*s, 1), round(oy + p[1]*s, 1))
    f = lambda v: f'{v:g}'
    P = lambda p: ' '.join(f(v) for v in T(p))
    def smooth(pts):
        if len(pts) == 2: return f'M{P(pts[0])} L{P(pts[1])}'
        d = f'M{P(pts[0])}'
        for i in range(1, len(pts) - 1):
            mid = ((pts[i][0] + pts[i+1][0]) / 2, (pts[i][1] + pts[i+1][1]) / 2)
            d += f' Q{P(pts[i])} {P(mid) if i < len(pts) - 2 else P(pts[-1])}'
        return d
    lines = {}
    for key, pts in cfg['lines'].items():
        d = ' '.join(smooth(seg) for seg in pts) if key == 'wrist' else smooth(pts)
        lines[key] = [d, *T(cfg['labels'][key])]
    ol = outline(cfg['file'])
    return {
        'outline': 'M' + ' L'.join(P(p) for p in ol) + ' Z',
        'lines': lines,
        'mounts': {k: [*T(v[:2]), round(v[2]*s, 1), round(v[3]*s, 1)] for k, v in cfg['mounts'].items()},
        'fingers': list(T(cfg['fingers'])), 'thumb': list(T(cfg['thumb'])), 'shape': list(T(cfg['shape'])),
    }

if __name__ == '__main__':
    out = {k: build(v) for k, v in HANDS.items()}
    json.dump(out, open(f'{ROOT}/src/palm-geometry.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('wrote src/palm-geometry.json', {k: len(v['outline']) for k, v in out.items()})
