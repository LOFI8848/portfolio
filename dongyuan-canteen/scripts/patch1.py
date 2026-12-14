import io

def load(p):
    return io.open(p, encoding='utf-8').read()

def save(p, s):
    io.open(p, 'w', encoding='utf-8').write(s)

# 1. 地面更冷一点
p = 'src/utils/textures.js'
s = load(p)
s = s.replace("g.fillStyle = '#b5ac9a'", "g.fillStyle = '#ada598'")
save(p, s)

# 2. 柜台改用瓷砖
p = 'src/components/StallCounter.vue'
s = load(p)
s = s.replace(
    "import { makeMarkerTexture, makeMenuTexture, makeSignTexture } from '../utils/textures'",
    "import { makeMarkerTexture, makeMenuTexture, makeSignTexture, makeTileTexture } from '../utils/textures'")
s = s.replace("const markerTex = makeMarkerTexture(accent)",
              "const markerTex = makeMarkerTexture(accent)\nconst tileTex = makeTileTexture()")
s = s.replace('<TresMeshStandardMaterial color="#5d4231" :roughness="0.72" :metalness="0.05" />',
              '<TresMeshStandardMaterial :map="tileTex" :roughness="0.4" :metalness="0.05" />')
save(p, s)

# 3. 场景：移除吊牌、墙裙瓷砖、立柱浅灰
p = 'src/components/CanteenScene.vue'
s = load(p)
start = s.find('      <!-- 分区吊牌 -->')
end = s.find('      <!-- 餐桌 -->')
if start != -1 and end != -1 and start < end:
    s = s[:start] + s[end:]

s = s.replace("""const hangSigns = [
  { x: -9, tex: makeHangSign('熱菜區', 'A01 – A05') },
  { x: 0, tex: makeHangSign('小吃區', 'A06') },
  { x: 9, tex: makeHangSign('輕食 · 飲品', 'A07 – A08') },
]
""", "")
s = s.replace("import { makeFloorTexture, makeWallTexture, makeWallLogo, makeHangSign } from '../utils/textures'",
              "import { makeFloorTexture, makeTileTexture, makeWallTexture, makeWallLogo } from '../utils/textures'")
s = s.replace("const logo = makeWallLogo()", "const logo = makeWallLogo()\nconst tileTex = makeTileTexture()")
s = s.replace('<TresMeshStandardMaterial color="#6a4b36" :roughness="0.6" />',
              '<TresMeshStandardMaterial :map="tileTex" :roughness="0.38" :metalness="0.05" />')
s = s.replace('<TresMeshStandardMaterial color="#cbc2ae" :roughness="0.82" />',
              '<TresMeshStandardMaterial color="#d3d0c6" :roughness="0.75" />')
save(p, s)

print('patched', 'hangSigns' in load(p))
