import io

def patch(p, pairs):
    s = io.open(p, encoding='utf-8').read()
    for a, b in pairs:
        if a not in s:
            print('MISS', p, a[:50])
        s = s.replace(a, b)
    io.open(p, 'w', encoding='utf-8').write(s)

patch('src/components/CanteenScene.vue', [
    (':tone-mapping-exposure="1.1"', ':tone-mapping-exposure="1.02"'),
    ('<TresAmbientLight :intensity="0.3" :color="\'#ffe9cc\'" />',
     '<TresAmbientLight :intensity="0.18" :color="\'#ffeed8\'" />'),
    ("new DirectionalLight('#fff2dc', 1.05)", "new DirectionalLight('#fff2dc', 1.3)"),
    ('{ p: [-7.2, 4.0, -5.6], i: 26 }', '{ p: [-7.2, 4.2, -5.6], i: 46 }'),
    ('{ p: [7.2, 4.0, -5.6], i: 26 }', '{ p: [7.2, 4.2, -5.6], i: 46 }'),
    ('{ p: [-7.2, 4.0, 1.8], i: 22 }', '{ p: [-7.2, 4.2, 1.8], i: 38 }'),
    ('{ p: [7.2, 4.0, 1.8], i: 22 }', '{ p: [7.2, 4.2, 1.8], i: 38 }'),
    ('{ p: [0, 3.9, 6.4], i: 16 }', '{ p: [0, 4.2, 6.4], i: 30 }'),
    (':distance="19"', ':distance="24"'),
    ('<TresMeshStandardMaterial color="#3b332b" :roughness="0.96" />',
     '<TresMeshStandardMaterial color="#302a25" :roughness="0.96" />'),
    ('<TresMeshStandardMaterial :map="tileTex" :roughness="0.4" :metalness="0.05" />',
     '<TresMeshStandardMaterial :map="tileTex" :roughness="0.34" :metalness="0.05" />'),
])

patch('src/utils/textures.js', [
    ("g.fillStyle = '#ada598'", "g.fillStyle = '#9e9789'"),
    ("const grit = ['#9e9484', '#cdc4b2', '#8d8375', '#c2b8a5', '#80766a', '#aaa08e']",
     "const grit = ['#8d8375', '#bdb4a2', '#7d7365', '#b0a692', '#6f665a', '#99907e']"),
    ("g.fillStyle = '#dcd3c1'", "g.fillStyle = '#d6ccb8'"),
])
print('done')
