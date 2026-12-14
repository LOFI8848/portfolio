# -*- coding: utf-8 -*-
"""
高山村 — 从卫星影像提取三维要素
输出：buildings.json（建筑体块）、water.json（水体）、scene.json（元数据）
坐标系：局部米制，原点在影像中心，x 向东，z 向南
"""
import json, os, math
import numpy as np
import cv2
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')
ROOT = os.path.dirname(HERE)

meta = json.load(open(os.path.join(DATA, 'meta.json'), encoding='utf-8'))
sat = meta['sat']
im = np.asarray(Image.open(sat['path']).convert('RGB'))
H, W = im.shape[:2]

LAT_MID = (sat['lat_min'] + sat['lat_max']) / 2.0
M_PER_DEG_LON = 111320.0 * math.cos(math.radians(LAT_MID))
M_PER_DEG_LAT = 110540.0
WIDTH_M = (sat['lon_max'] - sat['lon_min']) * M_PER_DEG_LON
HEIGHT_M = (sat['lat_max'] - sat['lat_min']) * M_PER_DEG_LAT
MX = WIDTH_M / W
MZ = HEIGHT_M / H
print(f'影像 {W}x{H}  覆盖 {WIDTH_M:.0f}m x {HEIGHT_M:.0f}m  分辨率 {MX:.3f} x {MZ:.3f} m/px')


def to_local(px, py):
    """像素 -> 局部米制（原点=影像中心，x 东，z 南）"""
    return px * MX - WIDTH_M / 2.0, py * MZ - HEIGHT_M / 2.0


# ---------------- 特征分解 ----------------
f = im.astype(np.float32)
R, G, B = f[:, :, 0], f[:, :, 1], f[:, :, 2]
exg = 2 * G - R - B
gray = cv2.cvtColor(im, cv2.COLOR_RGB2GRAY).astype(np.float32)
hsv = cv2.cvtColor(im, cv2.COLOR_RGB2HSV)
sat_c = hsv[:, :, 1].astype(np.float32)
hue = hsv[:, :, 0].astype(np.float32)

mean = cv2.blur(gray, (9, 9))
sq = cv2.blur(gray * gray, (9, 9))
lstd = np.sqrt(np.maximum(sq - mean * mean, 0))

# 边缘密度：建成区纹理破碎、边缘密集；农田/水面平滑
edges = cv2.Canny(gray.astype(np.uint8), 55, 165)
edens = cv2.blur(edges.astype(np.float32) / 255.0, (19, 19))
print('边缘密度分位:', {q: round(float(np.percentile(edens, q)), 3) for q in (50, 70, 80, 90, 95)})

# 植被：过剩绿指数（实测村中屋顶 ExG≈24、农田≈42，取 30 为界）
veg = (exg > 30).astype(np.uint8)
veg = cv2.morphologyEx(veg, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
veg = cv2.morphologyEx(veg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))

# 水体：湖面在影像中极光滑（实测九牧湖 lstd≈0.5）
water = ((lstd < 2.5) & (gray > 70)).astype(np.uint8)
water = cv2.morphologyEx(water, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
water = cv2.morphologyEx(water, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
water[veg > 0] = 0
nw, lw, sw, _ = cv2.connectedComponentsWithStats(water, 8)
water_keep = np.zeros_like(water)
for i in range(1, nw):
    a = sw[i, cv2.CC_STAT_AREA]
    if a < 8000:
        continue
    region = (lw == i).astype(np.uint8)
    cnts, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        continue
    c = max(cnts, key=cv2.contourArea)
    per = cv2.arcLength(c, True)
    compact = 4 * np.pi * a / (per * per + 1e-6)
    if compact < 0.10:          # 细长条 = 水田/沟渠，剔除
        continue
    water_keep[lw == i] = 255
water = water_keep
print(f'水体像素占比 {100*(water>0).mean():.1f}%')

# 建成区：非植被、低饱和（屋顶多为灰/白/砖红但饱和度不高）、非水体、纹理破碎
bld = ((veg == 0) & (water == 0) & (sat_c < 90) & (gray > 38) &
       (edens > 0.13)).astype(np.uint8) * 255
bld = cv2.morphologyEx(bld, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8), iterations=1)
bld = cv2.morphologyEx(bld, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8), iterations=1)
print(f'建成区像素占比 {100*(bld>0).mean():.1f}%')

# 只保留村庄一带的成片建成区（剔除散点）
nb, lb, sb, _ = cv2.connectedComponentsWithStats(bld, 8)
bld2 = np.zeros_like(bld)
for i in range(1, nb):
    a = sb[i, cv2.CC_STAT_AREA]
    if a < 350:
        continue
    bld2[lb == i] = 255
bld = bld2

mask = (bld > 0).astype(np.uint8)

# ---------------- 分水岭分割成单体建筑 ----------------
dist = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
seed_k = np.ones((13, 13), np.uint8)
peaks = ((dist >= cv2.dilate(dist, seed_k) - 0.01) & (dist > 2.2)).astype(np.uint8)
npk, labels = cv2.connectedComponents(peaks, 8)
markers = np.zeros((H, W), np.int32)
markers[peaks > 0] = labels[peaks > 0] + 1
markers[mask == 0] = 1
print(f'种子点 {npk-1}')

bgr = cv2.cvtColor(im, cv2.COLOR_RGB2BGR)
ws = cv2.watershed(bgr, markers)

# ---------------- 输出多边形 ----------------
buildings = []
for i in range(2, ws.max() + 1):
    region = (ws == i).astype(np.uint8)
    if region.sum() < 55:
        continue
    cnts, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        continue
    c = max(cnts, key=cv2.contourArea)
    area_px = cv2.contourArea(c)
    if area_px < 55:
        continue
    eps = 0.02 * cv2.arcLength(c, True)
    ap = cv2.approxPolyDP(c, eps, True)
    if len(ap) < 3:
        continue
    ys, xs = np.where(region > 0)
    roof = im[ys, xs].mean(0)
    pts = [list(to_local(float(p[0][0]) + 0.5, float(p[0][1]) + 0.5)) for p in ap]
    area_m2 = area_px * MX * MZ
    buildings.append({
        'p': [[round(a, 2), round(b, 2)] for a, b in pts],
        'a': round(float(area_m2), 1),
        'roof': [int(roof[0]), int(roof[1]), int(roof[2])],
    })

print(f'建筑单元 {len(buildings)}')

# ---------------- 水体多边形 ----------------
waters = []
nw2, lw2, sw2, _ = cv2.connectedComponentsWithStats(water, 8)
for i in range(1, nw2):
    if sw2[i, cv2.CC_STAT_AREA] < 900:
        continue
    region = (lw2 == i).astype(np.uint8)
    cnts, _ = cv2.findContours(region, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        continue
    c = max(cnts, key=cv2.contourArea)
    ap = cv2.approxPolyDP(c, 0.012 * cv2.arcLength(c, True), True)
    if len(ap) < 3:
        continue
    pts = [[round(p[0][0] + 0.5, 2), round(p[0][1] + 0.5, 2)] for p in ap]
    waters.append({'px': pts, 'area': int(sw2[i, cv2.CC_STAT_AREA])})
print(f'水体 {len(waters)} 块')

# 植被掩膜导出（供三维端程序化种树）
Image.fromarray((veg * 255)).save(os.path.join(DATA, 'mask_veg.png'))
Image.fromarray(bld).save(os.path.join(DATA, 'mask_build.png'))
Image.fromarray(water).save(os.path.join(DATA, 'mask_water.png'))

with open(os.path.join(DATA, 'buildings.json'), 'w', encoding='utf-8') as fo:
    json.dump(buildings, fo, ensure_ascii=False)
with open(os.path.join(DATA, 'water.json'), 'w', encoding='utf-8') as fo:
    json.dump(waters, fo, ensure_ascii=False)

scene = {
    'name': '高山村',
    'lon_min': sat['lon_min'], 'lon_max': sat['lon_max'],
    'lat_min': sat['lat_min'], 'lat_max': sat['lat_max'],
    'img_w': W, 'img_h': H,
    'width_m': round(WIDTH_M, 1), 'height_m': round(HEIGHT_M, 1),
    'm_per_px_x': MX, 'm_per_px_z': MZ,
    'sat_zoom': sat['z'],
    'buildings': len(buildings), 'water_bodies': len(waters),
}
with open(os.path.join(DATA, 'scene.json'), 'w', encoding='utf-8') as fo:
    json.dump(scene, fo, ensure_ascii=False, indent=1)
print('scene.json 写出')

# 可视化
vis = im.copy()
overlay = vis.copy()
overlay[ws > 1] = (overlay[ws > 1] * 0.45 + np.array([255, 60, 20]) * 0.55).astype(np.uint8)
overlay[water > 0] = (overlay[water > 0] * 0.35 + np.array([20, 110, 255]) * 0.65).astype(np.uint8)
Image.fromarray(overlay).resize((1200, int(1200 * H / W)), Image.LANCZOS).save(
    os.path.join(ROOT, 'exp3_segmentation.png'))
print('done')
