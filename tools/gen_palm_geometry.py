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
            'life': [(368, 428), (338, 452), (317, 482), (303, 517), (296, 556), (295, 600), (300, 640), (312, 680), (328, 704)],
            'head': [(435, 403), (400, 413), (360, 426), (320, 441), (280, 458), (240, 477), (200, 499), (160, 528)],
            'heart': [(104, 456), (150, 448), (190, 437), (230, 423), (265, 410), (300, 397), (335, 386), (365, 380)],
            'fate': [(262, 702), (265, 640), (268, 580), (272, 520), (276, 466)],
            'sun': [(202, 590), (208, 540), (214, 490), (218, 452)],
            'health': [(255, 690), (220, 640), (180, 585), (140, 520)],
            'marriage': [(130, 436), (103, 433)],
            'girdle': [(325, 372), (270, 398), (210, 405), (170, 400)],
            'wrist': [[(395, 713), (300, 720), (170, 712)], [(390, 745), (290, 752), (170, 744)]],
        },
        'labels': {'life': (350, 650), 'head': (205, 540), 'heart': (145, 472), 'fate': (250, 680), 'sun': (238, 512),
                   'health': (132, 592), 'marriage': (80, 420), 'girdle': (262, 422), 'wrist': (290, 735)},
        'mounts': {'venus': (385, 600, 55, 80), 'jupiter': (385, 385, 35, 22), 'saturn': (300, 375, 32, 20),
                   'apollo': (228, 395, 32, 20), 'mercury': (148, 432, 28, 18), 'luna': (160, 640, 45, 60),
                   'mars1': (415, 470, 32, 22), 'mars2': (135, 525, 30, 28), 'plain': (255, 605, 35, 30)},
        'fingers': (295, 200), 'thumb': (525, 430), 'shape': (290, 800),
    },
    'palmFemale33': {
        'file': 'palm-female-33',
        'lines': {
            'life': [(350, 448), (325, 475), (305, 510), (294, 550), (289, 595), (287, 640), (292, 680), (304, 710)],
            'head': [(410, 428), (370, 442), (330, 460), (290, 482), (250, 506), (215, 532), (185, 560)],
            'heart': [(102, 496), (138, 485), (178, 470), (218, 455), (258, 439), (298, 423), (332, 410), (360, 402)],
            'fate': [(250, 712), (252, 650), (255, 590), (258, 530), (262, 490)],
            'sun': [(190, 610), (196, 560), (202, 510), (206, 478)],
            'health': [(240, 700), (205, 650), (165, 595), (130, 545)],
            'marriage': [(126, 478), (101, 474)],
            'girdle': [(310, 404), (260, 432), (200, 440), (160, 438)],
            'wrist': [[(395, 722), (280, 733), (160, 722)], [(385, 745), (270, 754), (160, 744)]],
        },
        'labels': {'life': (338, 660), 'head': (195, 582), 'heart': (138, 508), 'fate': (238, 690), 'sun': (228, 548),
                   'health': (122, 612), 'marriage': (76, 462), 'girdle': (250, 458), 'wrist': (280, 742)},
        'mounts': {'venus': (375, 610, 55, 80), 'jupiter': (365, 405, 35, 22), 'saturn': (288, 395, 32, 20),
                   'apollo': (218, 418, 32, 20), 'mercury': (145, 470, 26, 18), 'luna': (160, 650, 45, 60),
                   'mars1': (400, 485, 30, 22), 'mars2': (130, 560, 28, 28), 'plain': (250, 630, 35, 30)},
        'fingers': (280, 230), 'thumb': (505, 440), 'shape': (280, 810),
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
