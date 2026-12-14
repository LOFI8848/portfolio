import io

def load(p):
    return io.open(p, encoding='utf-8').read()

def save(p, s):
    io.open(p, 'w', encoding='utf-8').write(s)

# --- 地面边缘压暗纹理 ---
p = 'src/utils/textures.js'
s = load(p)
s += '''
export function makeFloorShade() {
  const size = 256
  const [c, g] = canvas(size, size)
  g.clearRect(0, 0, size, size)
  const edge = 0.42
  const grads = [
    [0, 0, size, 0],
    [size, 0, size, size],
    [size, size, 0, size],
    [0, size, 0, 0],
  ]
  grads.forEach(function (v) {
    const grd = g.createLinearGradient(v[0], v[1], v[2], v[3])
    grd.addColorStop(0, 'rgba(24,17,11,' + edge + ')')
    grd.addColorStop(0.22, 'rgba(24,17,11,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, size, size)
  })
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  return t
}
'''
save(p, s)

# --- 场景：吊灯 + 地面压暗 ---
p = 'src/components/CanteenScene.vue'
s = load(p)

s = s.replace(
    "import { makeFloorTexture, makeTileTexture, makeWallTexture, makeWallLogo } from '../utils/textures'",
    "import { makeFloorShade, makeFloorTexture, makeTileTexture, makeWallTexture, makeWallLogo } from '../utils/textures'")
s = s.replace("const tileTex = makeTileTexture()", "const tileTex = makeTileTexture()\nconst floorShade = makeFloorShade()")

old_lamps = """const lamps = [
  { p: [-7.2, 4.2, -5.6], i: 46 },
  { p: [7.2, 4.2, -5.6], i: 46 },
  { p: [-7.2, 4.2, 1.8], i: 38 },
  { p: [7.2, 4.2, 1.8], i: 38 },
  { p: [0, 4.2, 6.4], i: 30 },
]"""
new_lamps = """const pendants = []
;[-9.4, -3.1, 3.1, 9.4].forEach(function (x) {
  ;[-3.6, 0.2, 4.0].forEach(function (z) {
    pendants.push({ x: x, z: z })
  })
})"""
if old_lamps not in s:
    print('MISS lamps')
s = s.replace(old_lamps, new_lamps)

old_lights = """      <TresPointLight
        v-for="(l, i) in lamps"
        :key="i"
        :position="l.p"
        :intensity="l.i"
        :distance="24"
        :decay="2"
        :color="'#ffd9a8'"
      />"""
new_lights = """      <TresPointLight
        v-for="(p, i) in pendants"
        :key="'pl-' + i"
        :position="[p.x, 4.05, p.z]"
        :intensity="30"
        :distance="13"
        :decay="2"
        :color="'#ffce96'"
      />

      <!-- 吊灯 -->
      <TresGroup v-for="(p, i) in pendants" :key="'pd-' + i" :position="[p.x, 0, p.z]">
        <TresMesh :position="[0, 4.86, 0]">
          <TresCylinderGeometry :args="[0.008, 0.008, 1.12, 6]" />
          <TresMeshStandardMaterial color="#2a2520" :roughness="0.5" :metalness="0.4" />
        </TresMesh>
        <TresMesh :position="[0, 4.28, 0]" cast-shadow>
          <TresCylinderGeometry :args="[0.1, 0.34, 0.3, 20, 1, true]" />
          <TresMeshStandardMaterial
            color="#39322b"
            :side="2"
            :roughness="0.42"
            :metalness="0.6"
          />
        </TresMesh>
        <TresMesh :position="[0, 4.16, 0]">
          <TresSphereGeometry :args="[0.075, 16, 12]" />
          <TresMeshStandardMaterial
            color="#fff0d2"
            :emissive="'#ffc27a'"
            :emissive-intensity="3.2"
            :roughness="0.4"
          />
        </TresMesh>
      </TresGroup>

      <!-- 地面边缘压暗 -->
      <TresMesh :position="[0, 0.02, 0]" :rotation="[-Math.PI / 2, 0, 0]">
        <TresPlaneGeometry :args="[34, 24]" />
        <TresMeshBasicMaterial :map="floorShade" :transparent="true" :depth-write="false" />
      </TresMesh>"""
if old_lights not in s:
    print('MISS lights')
s = s.replace(old_lights, new_lights)
save(p, s)
print('done')
