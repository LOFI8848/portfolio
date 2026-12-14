import io

p = 'src/components/CanteenScene.vue'
s = io.open(p, encoding='utf-8').read()

s = s.replace("""const pendants = []
;[-9.4, -3.1, 3.1, 9.4].forEach(function (x) {
  ;[-3.6, 0.2, 4.0].forEach(function (z) {
    pendants.push({ x: x, z: z })
  })
})""", """const pendants = []
;[-9.4, -3.1, 3.1, 9.4].forEach(function (x) {
  ;[-1.2, 3.2].forEach(function (z) {
    pendants.push({ x: x, z: z })
  })
})""")

s = s.replace(""":position="[p.x, 4.05, p.z]"\n        :intensity="30"\n        :distance="13\"""",
              """:position="[p.x, 3.02, p.z]"\n        :intensity="22"\n        :distance="11\"""")

s = s.replace('<TresMesh :position="[0, 4.86, 0]">', '<TresMesh :position="[0, 4.34, 0]">')
s = s.replace('<TresCylinderGeometry :args="[0.008, 0.008, 1.12, 6]" />',
              '<TresCylinderGeometry :args="[0.008, 0.008, 2.16, 6]" />')
s = s.replace('<TresMesh :position="[0, 4.28, 0]" cast-shadow>', '<TresMesh :position="[0, 3.16, 0]" cast-shadow>')
s = s.replace('<TresCylinderGeometry :args="[0.1, 0.34, 0.3, 20, 1, true]" />',
              '<TresCylinderGeometry :args="[0.09, 0.3, 0.26, 20, 1, true]" />')
s = s.replace('<TresMesh :position="[0, 4.16, 0]">', '<TresMesh :position="[0, 3.02, 0]">')

io.open(p, 'w', encoding='utf-8').write(s)
print('ok')
