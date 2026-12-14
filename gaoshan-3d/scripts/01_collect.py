# -*- coding: utf-8 -*-
"""
高山村实景三维 — 数据采集
数据源：高德卫星影像（GCJ-02）+ AWS Terrarium DEM（WGS-84）
"""
import math, io, json, os, time, urllib.request
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, 'data')
os.makedirs(DATA, exist_ok=True)

UA = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Referer': 'https://www.amap.com/'}


def fetch_img(url, tries=4, headers=UA):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers=headers)
            raw = urllib.request.urlopen(req, timeout=30).read()
            return Image.open(io.BytesIO(raw))
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(1.2 * (i + 1))


# ---------- 瓦片数学 ----------
def ll2tile(lon, lat, z):
    n = 2.0 ** z
    x = (lon + 180.0) / 360.0 * n
    lr = math.radians(lat)
    y = (1.0 - math.log(math.tan(lr) + 1.0 / math.cos(lr)) / math.pi) / 2.0 * n
    return x, y


def tile2ll(x, y, z):
    n = 2.0 ** z
    lon = x / n * 360.0 - 180.0
    lat = math.degrees(math.atan(math.sinh(math.pi * (1.0 - 2.0 * y / n))))
    return lon, lat


# ---------- GCJ-02 <-> WGS-84 ----------
_A = 6378245.0
_EE = 0.00669342162296594323


def _out_of_china(lon, lat):
    return not (73.66 < lon < 135.05 and 3.86 < lat < 53.55)


def _tf_lat(x, y):
    r = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * math.sqrt(abs(x))
    r += (20.0 * math.sin(6.0 * x * math.pi) + 20.0 * math.sin(2.0 * x * math.pi)) * 2.0 / 3.0
    r += (20.0 * math.sin(y * math.pi) + 40.0 * math.sin(y / 3.0 * math.pi)) * 2.0 / 3.0
    r += (160.0 * math.sin(y / 12.0 * math.pi) + 320 * math.sin(y * math.pi / 30.0)) * 2.0 / 3.0
    return r


def _tf_lon(x, y):
    r = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * math.sqrt(abs(x))
    r += (20.0 * math.sin(6.0 * x * math.pi) + 20.0 * math.sin(2.0 * x * math.pi)) * 2.0 / 3.0
    r += (20.0 * math.sin(x * math.pi) + 40.0 * math.sin(x / 3.0 * math.pi)) * 2.0 / 3.0
    r += (150.0 * math.sin(x / 12.0 * math.pi) + 300.0 * math.sin(x / 30.0 * math.pi)) * 2.0 / 3.0
    return r


def wgs2gcj(lon, lat):
    if _out_of_china(lon, lat):
        return lon, lat
    dlat = _tf_lat(lon - 105.0, lat - 35.0)
    dlon = _tf_lon(lon - 105.0, lat - 35.0)
    rlat = lat / 180.0 * math.pi
    m = math.sin(rlat)
    m = 1 - _EE * m * m
    sm = math.sqrt(m)
    dlat = (dlat * 180.0) / ((_A * (1 - _EE)) / (m * sm) * math.pi)
    dlon = (dlon * 180.0) / (_A / sm * math.cos(rlat) * math.pi)
    return lon + dlon, lat + dlat


def gcj2wgs(lon, lat):
    wlon, wlat = lon, lat
    for _ in range(8):
        glon, glat = wgs2gcj(wlon, wlat)
        wlon += lon - glon
        wlat += lat - glat
    return wlon, wlat


# ---------- 区域定义（高德 GCJ-02）----------
LON0, LON1 = 110.4820, 110.4985
LAT0, LAT1 = 19.9988, 20.0112


def download_sat(z, tag):
    x0f, y0f = ll2tile(LON0, LAT1, z)
    x1f, y1f = ll2tile(LON1, LAT0, z)
    x0, y0 = int(x0f), int(y0f)
    x1, y1 = int(x1f), int(y1f)
    W, H = (x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256
    canvas = Image.new('RGB', (W, H))
    fails = 0
    for xi, x in enumerate(range(x0, x1 + 1)):
        for yi, y in enumerate(range(y0, y1 + 1)):
            s = 1 + (x + y) % 4
            url = f"https://webst0{s}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}"
            try:
                canvas.paste(fetch_img(url), (xi * 256, yi * 256))
            except Exception:
                fails += 1
    p = os.path.join(DATA, f'sat_z{z}.png')
    canvas.save(p)
    lon_a, lat_a = tile2ll(x0, y0, z)
    lon_b, lat_b = tile2ll(x1 + 1, y1 + 1, z)
    print(f'[sat z{z}] {p} {canvas.size}  lon {lon_a:.6f}~{lon_b:.6f}  lat {lat_b:.6f}~{lat_a:.6f}  fails={fails}')
    return dict(path=p, z=z, x0=x0, y0=y0, x1=x1, y1=y1, size=canvas.size,
                lon_min=lon_a, lon_max=lon_b, lat_min=lat_b, lat_max=lat_a)


def download_dem(z):
    """AWS Terrarium 高程瓦片"""
    # 用 WGS-84 范围
    wlon0, wlat0 = gcj2wgs(LON0, LAT0)
    wlon1, wlat1 = gcj2wgs(LON1, LAT1)
    x0f, y0f = ll2tile(wlon0 - 0.004, wlat1 + 0.004, z)
    x1f, y1f = ll2tile(wlon1 + 0.004, wlat0 - 0.004, z)
    x0, y0 = int(x0f), int(y0f)
    x1, y1 = int(x1f), int(y1f)
    W, H = (x1 - x0 + 1) * 256, (y1 - y0 + 1) * 256
    arr = np.zeros((H, W), dtype=np.float32)
    fails = 0
    for xi, x in enumerate(range(x0, x1 + 1)):
        for yi, y in enumerate(range(y0, y1 + 1)):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
            try:
                im = fetch_img(url, headers={'User-Agent': UA['User-Agent']}).convert('RGB')
                a = np.asarray(im).astype(np.float32)
                h = (a[:, :, 0] * 256.0 + a[:, :, 1] + a[:, :, 2] / 256.0) - 32768.0
                arr[yi * 256:(yi + 1) * 256, xi * 256:(xi + 1) * 256] = h
            except Exception:
                fails += 1
    np.save(os.path.join(DATA, f'dem_z{z}.npy'), arr)
    lon_a, lat_a = tile2ll(x0, y0, z)
    lon_b, lat_b = tile2ll(x1 + 1, y1 + 1, z)
    print(f'[dem z{z}] {arr.shape} 高程 {arr.min():.1f}~{arr.max():.1f} m  '
          f'lon {lon_a:.6f}~{lon_b:.6f}  lat {lat_b:.6f}~{lat_a:.6f}  fails={fails}')
    return dict(z=z, x0=x0, y0=y0, x1=x1, y1=y1, size=[W, H],
                lon_min=lon_a, lon_max=lon_b, lat_min=lat_b, lat_max=lat_a)


if __name__ == '__main__':
    meta = {'region_gcj02': [LON0, LAT0, LON1, LAT1]}
    meta['sat'] = download_sat(18, 'sat18')
    meta['dem'] = download_dem(15)
    with open(os.path.join(DATA, 'meta.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    print('meta saved')
