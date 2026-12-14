# -*- coding: utf-8 -*-
"""
生成前端所需数据：压缩影像、高程图、几何数据
输出到 web/data/
"""
import json, os, math
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')
ROOT = os.path.dirname(HERE)
WEB = os.path.join(ROOT, 'web')
WDATA = os.path.join(WEB, 'data')
os.makedirs(WDATA, exist_ok=True)

meta = json.load(open(os.path.join(DATA, 'meta.json'), encoding='utf-8'))
sat, dm = meta['sat'], meta['dem']
scene = json.load(open(os.path.join(DATA, 'scene.json'), encoding='utf-8'))

LAT_MID = (sat['lat_min'] + sat['lat_max']) / 2.0
M_PER_DEG_LON = 111320.0 * math.cos(math.radians(LAT_MID))
M_PER_DEG_LAT = 110540.0
WIDTH_M = (sat['lon_max'] - sat['lon_min']) * M_PER_DEG_LON
HEIGHT_M = (sat['lat_max'] - sat['lat_min']) * M_PER_DEG_LAT

# ---------------- 1. 影像压缩 ----------------
im = Image.open(sat['path']).convert('RGB')
W, H = im.size
TW = 2560
im_small = im.resize((TW, round(TW * H / W)), Image.LANCZOS)
im_small.save(os.path.join(WDATA, 'sat.jpg'), quality=84, optimize=True, progressive=True)
sz = os.path.getsize(os.path.join(WDATA, 'sat.jpg')) / 1e6
print(f'影像 {im_small.size} -> {sz:.2f} MB')

# ---------------- 2. 高程图 ----------------
dem = np.load(os.path.join(DATA, f"dem_z{dm['z']}.npy")).astype(np.float32)
dem = cv2.medianBlur(dem, 5)
dem = np.clip(dem, 0.0, 40.0)
dh, dw = dem.shape

GW, GH = 640, 542
gx = np.linspace(sat['lon_min'], sat['lon_max'], GW)
gy = np.linspace(sat['lat_max'], sat['lat_min'], GH)
GX, GY = np.meshgrid(gx, gy)


def wgs2gcj(lon, lat):
    A, EE = 6378245.0, 0.00669342162296594323

    def tlat(x, y):
        r = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * math.sqrt(abs(x))
        r += (20.0 * math.sin(6.0 * x * math.pi) + 20.0 * math.sin(2.0 * x * math.pi)) * 2 / 3
        r += (20.0 * math.sin(y * math.pi) + 40.0 * math.sin(y / 3 * math.pi)) * 2 / 3
        r += (160.0 * math.sin(y / 12 * math.pi) + 320 * math.sin(y * math.pi / 30)) * 2 / 3
        return r

    def tlon(x, y):
        r = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * math.sqrt(abs(x))
        r += (20.0 * math.sin(6.0 * x * math.pi) + 20.0 * math.sin(2.0 * x * math.pi)) * 2 / 3
        r += (20.0 * math.sin(x * math.pi) + 40.0 * math.sin(x / 3 * math.pi)) * 2 / 3
        r += (150.0 * math.sin(x / 12 * math.pi) + 300.0 * math.sin(x / 30 * math.pi)) * 2 / 3
        return r

    dlat = tlat(lon - 105.0, lat - 35.0)
    dlon = tlon(lon - 105.0, lat - 35.0)
    rl = lat / 180.0 * math.pi
    m = 1 - EE * math.sin(rl) ** 2
    sm = math.sqrt(m)
    dlat = (dlat * 180.0) / ((A * (1 - EE)) / (m * sm) * math.pi)
    dlon = (dlon * 180.0) / (A / sm * math.cos(rl) * math.pi)
    return lon + dlon, lat + dlat


# 把 GCJ-02 网格点转成 WGS-84 后到 DEM 上采样
dem_lat = np.linspace(dm['lat_max'], dm['lat_min'], dh)
dem_lon = np.linspace(dm['lon_min'], dm['lon_max'], dw)
hf = np.zeros((GH, GW), np.float32)
for j in range(GH):
    for i in range(GW):
        wlon, wlat = GX[j, i], GY[j, i]
        glon, glat = wgs2gcj(wlon, wlat)
        wlon = wlon - (glon - wlon)
        wlat = wlat - (glat - wlat)
        fx = (wlon - dm['lon_min']) / (dm['lon_max'] - dm['lon_min']) * (dw - 1)
        fy = (dm['lat_max'] - wlat) / (dm['lat_max'] - dm['lat_min']) * (dh - 1)
        fx = min(max(fx, 0), dw - 1.001)
        fy = min(max(fy, 0), dh - 1.001)
        x0, y0 = int(fx), int(fy)
        ax, ay = fx - x0, fy - y0
        hf[j, i] = (dem[y0, x0] * (1 - ax) * (1 - ay) + dem[y0, x0 + 1] * ax * (1 - ay) +
                    dem[y0 + 1, x0] * (1 - ax) * ay + dem[y0 + 1, x0 + 1] * ax * ay)

hf = cv2.GaussianBlur(hf, (0, 0), 1.2)
hmin, hmax = float(hf.min()), float(hf.max())
print(f'地形高程 {hmin:.2f} ~ {hmax:.2f} m')
hm8 = np.clip((hf - hmin) / max(hmax - hmin, 1e-6) * 255.0, 0, 255).astype(np.uint8)
Image.fromarray(hm8, 'L').save(os.path.join(WDATA, 'heightmap.png'))

# ---------------- 3. 建筑 ----------------
blds = json.load(open(os.path.join(DATA, 'buildings.json'), encoding='utf-8'))
rng = np.random.default_rng(20260916)
out_b = []
for b in blds:
    a = b['a']
    if a < 22:
        continue
    # 檐口高度：高山村以 1~2 层民居为主，单层约 3.2~4.2 m
    if a > 1500:            # 大棚/厂房
        h = 3.4
    elif a > 600:           # 公共建筑
        h = 6.2
    elif a > 250:           # 两层
        h = 5.4
    elif a > 90:            # 单层带阁楼
        h = 4.1
    else:                   # 单层民居
        h = 3.4
    h += float(rng.uniform(-0.35, 0.85))
    r, g, bl = b['roof']
    out_b.append({'p': b['p'], 'h': round(h, 2), 'c': [int(r), int(g), int(bl)], 'a': a})
print(f'建筑体块 {len(out_b)}')

# ---------------- 4. 水体 ----------------
waters = json.load(open(os.path.join(DATA, 'water.json'), encoding='utf-8'))
MX = WIDTH_M / W
MZ = HEIGHT_M / H
out_w = []
for w in waters:
    pts = [[round(px * MX - WIDTH_M / 2, 2), round(py * MZ - HEIGHT_M / 2, 2)] for px, py in w['px']]
    if len(pts) < 3:
        continue
    out_w.append({'p': pts, 'a': round(w['area'] * MX * MZ, 1)})
print(f'水体 {len(out_w)}')

# ---------------- 4.5 道路（OSM 实测路网，arnis 同源数据源） ----------------
# OSM 为 WGS-84，卫星影像为 GCJ-02，需先做坐标加密偏移再落到像素网格
ROAD_W = {
    'motorway': 26.0, 'trunk': 22.0, 'primary': 17.0, 'secondary': 13.0,
    'tertiary': 10.0, 'residential': 6.5, 'unclassified': 5.0,
    'service': 4.0, 'track': 3.0, 'footway': 2.0, 'path': 2.0, 'cycleway': 2.5,
}
osm_path = os.path.join(DATA, 'osm_roads.json')
out_r = []
if os.path.exists(osm_path):
    osm = json.load(open(osm_path, encoding='utf-8'))
    MGN = 60.0                      # 允许中心线略微出界，保证跨界道路连续
    for e in osm.get('elements', []):
        hw = e.get('tags', {}).get('highway')
        wdt = ROAD_W.get(hw)
        if wdt is None:
            continue
        pts = []
        for g in e.get('geometry', []):
            glon, glat = wgs2gcj(g['lon'], g['lat'])
            px = (glon - sat['lon_min']) / (sat['lon_max'] - sat['lon_min']) * W
            py = (sat['lat_max'] - glat) / (sat['lat_max'] - sat['lat_min']) * H
            x = px * MX - WIDTH_M / 2
            z = py * MZ - HEIGHT_M / 2
            if (-WIDTH_M / 2 - MGN < x < WIDTH_M / 2 + MGN and
                    -HEIGHT_M / 2 - MGN < z < HEIGHT_M / 2 + MGN):
                pts.append([round(x, 2), round(z, 2)])
            elif pts:                       # 断开成多段，避免跨越全图的假连线
                if len(pts) >= 2:
                    out_r.append({'p': pts, 'w': wdt, 'k': hw,
                                  'n': e.get('tags', {}).get('name', '')})
                pts = []
        if len(pts) >= 2:
            out_r.append({'p': pts, 'w': wdt, 'k': hw,
                          'n': e.get('tags', {}).get('name', '')})
print(f'道路 {len(out_r)} 段')

# 路面栅格掩码：避免树木长在马路上
roadm = np.zeros((H, W), np.uint8)
for r in out_r:
    tp = int(max(2, round(r['w'] / MX)))
    for i in range(len(r['p']) - 1):
        x0 = int((r['p'][i][0] + WIDTH_M / 2) / MX)
        y0 = int((r['p'][i][1] + HEIGHT_M / 2) / MZ)
        x1 = int((r['p'][i + 1][0] + WIDTH_M / 2) / MX)
        y1 = int((r['p'][i + 1][1] + HEIGHT_M / 2) / MZ)
        cv2.line(roadm, (x0, y0), (x1, y1), 1, tp)

# ---------------- 5. 树木 ----------------
veg = np.asarray(Image.open(os.path.join(DATA, 'mask_veg.png')).convert('L'))
bldm = np.asarray(Image.open(os.path.join(DATA, 'mask_build.png')).convert('L'))
watm = np.asarray(Image.open(os.path.join(DATA, 'mask_water.png')).convert('L'))

# 村落绿化：宅基地之间/巷道旁的散生树。村内空地 ExG 与屋顶接近，无法按色彩区分，
# 因此用"建成区膨胀范围 - 建筑 - 水体"作为可栽植区。
k9 = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
near = cv2.dilate((bldm > 0).astype(np.uint8), k9, iterations=3)   # 约 ±27px ≈ 15m
yard = (bldm == 0) & (watm == 0) & (near > 0)

usable = ((veg > 128) & (bldm == 0) & (watm == 0)) | yard
usable &= (roadm == 0)
step_px = max(2, int(6.0 / MX))
trees = []
ys, xs = np.nonzero(usable)
# 建成区外 5.5%、村内小院 4.5% 的概率抽样
p = np.where(yard[ys, xs], 0.140, 0.055)
pick = rng.random(ys.size) < p
ys, xs = ys[pick], xs[pick]
for y, x in zip(ys, xs):
    if y % step_px or x % step_px:
        continue
    tx, tz = x * MX - WIDTH_M / 2, y * MZ - HEIGHT_M / 2
    # 村内树略小，更像庭院果树
    lo, hi = (0.5, 1.05) if yard[y, x] else (0.75, 1.75)
    trees.append([round(tx, 1), round(tz, 1), round(float(rng.uniform(lo, hi)), 2)])
print(f'树木 {len(trees)}')

# ---------------- 6. 输出 ----------------
payload = {
    'meta': {
        'name': '高山村',
        'width': round(WIDTH_M, 1), 'height': round(HEIGHT_M, 1),
        'lon': [sat['lon_min'], sat['lon_max']],
        'lat': [sat['lat_min'], sat['lat_max']],
        'dem': [round(hmin, 2), round(hmax, 2)],
        'zoom': sat['z'],
        'tileCount': scene['buildings'],
    },
    'buildings': out_b,
    'waters': out_w,
    'roads': out_r,
    'trees': trees,
}
js = 'window.SCENE=' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';'
with open(os.path.join(WDATA, 'scene.js'), 'w', encoding='utf-8') as f:
    f.write(js)
print(f'scene.js {os.path.getsize(os.path.join(WDATA, "scene.js"))/1e6:.2f} MB')
print('done')
