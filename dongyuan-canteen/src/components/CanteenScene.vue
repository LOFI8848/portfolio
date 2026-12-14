<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { TresCanvas } from '@tresjs/core'
import { ACESFilmicToneMapping, PCFShadowMap, DirectionalLight, RepeatWrapping } from 'three'
import CameraRig from './CameraRig.vue'
import StallCounter from './StallCounter.vue'
import DiningTable from './DiningTable.vue'
import { focusStall, orbitBy, resetView, zoomBy } from '../composables/camera'
import { makeFloorShade, makeFloorTexture, makeTileTexture, makeWallTexture, makeWallLogo } from '../utils/textures'

const emit = defineEmits(['select', 'hover'])
const props = defineProps({
  stalls: { type: Array, default: () => [] },
  selectedId: { type: String, default: null },
  hoveredId: { type: String, default: null },
  filter: { type: String, default: '全部' },
})

const host = ref(null)
const dragging = ref(false)
let lastX = 0
let lastY = 0
let moved = 0
let suppressUntil = 0
let hitStall = false

const floorTex = makeFloorTexture()
const wallTex = makeWallTexture()
wallTex.wrapS = wallTex.wrapT = RepeatWrapping
const logo = makeWallLogo()
const tileTex = makeTileTexture()
const floorShade = makeFloorShade()

const keyLight = new DirectionalLight('#fff2dc', 1.3)
keyLight.position.set(2.5, 3.95, 2.5)
keyLight.target.position.set(0, 0, -5)
keyLight.castShadow = true
keyLight.shadow.mapSize.set(2048, 2048)
keyLight.shadow.bias = -0.0006
keyLight.shadow.normalBias = 0.03
const sc = keyLight.shadow.camera
sc.left = -21
sc.right = 21
sc.top = 22
sc.bottom = -22
sc.near = 0.5
sc.far = 34

const fill = new DirectionalLight('#c9dcef', 0.22)
fill.position.set(-9, 3.2, 8)

const tableRows = [-3.6, 0.2, 4.0]
const tableCols = [-13.4, -8.6, -3.1, 3.1, 8.6, 13.4]
const tables = []
tableRows.forEach((z, r) => {
  tableCols.forEach((x, c) => {
    tables.push({ id: `${r}-${c}`, x, z, rot: (r + c) % 2 === 0 ? 0.35 : -0.2, seed: r * 4 + c })
  })
})

const strips = [-9.2, -5.4, -1.6, 2.2, 6, 8.8]
const pendants = []
;[-9.4, -3.1, 3.1, 9.4].forEach(function (x) {
  ;[-1.2, 3.2].forEach(function (z) {
    pendants.push({ x: x, z: z })
  })
})

function onPick(id) {
  hitStall = true
  if (performance.now() < suppressUntil) return
  emit('select', id)
}

function onHover(id) {
  emit('hover', id)
}

function onDown(e) {
  if (e.button !== 0) return
  dragging.value = true
  moved = 0
  lastX = e.clientX
  lastY = e.clientY
}

function onMove(e) {
  if (!dragging.value) return
  const dx = e.clientX - lastX
  const dy = e.clientY - lastY
  lastX = e.clientX
  lastY = e.clientY
  moved += Math.abs(dx) + Math.abs(dy)
  if (moved > 4) orbitBy(dx, dy)
}

function onUp() {
  if (!dragging.value) return
  dragging.value = false
  if (moved > 8) suppressUntil = performance.now() + 220
}

function onWheel(e) {
  e.preventDefault()
  zoomBy(e.deltaY)
}

function onClick() {
  setTimeout(() => {
    if (!hitStall) {
      emit('select', null)
      resetView()
    }
    hitStall = false
  }, 30)
}

onMounted(() => {
  document.addEventListener('keydown', onKey)
  host.value?.addEventListener('wheel', onWheel, { passive: false })
})
onUnmounted(() => {
  document.removeEventListener('keydown', onKey)
  host.value?.removeEventListener('wheel', onWheel)
})
function onKey(e) {
  if (e.key === 'Escape') {
    emit('select', null)
    resetView()
  }
}

function isMarked(stall) {
  return props.filter !== '全部' && stall.category === props.filter
}
</script>

<template>
  <div
    ref="host"
    class="scene"
    :class="{ grabbing: dragging }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointerleave="onUp"
    @click="onClick"
  >
    <TresCanvas
      :clear-color="'#151110'"
      :shadows="true"
      :tone-mapping="ACESFilmicToneMapping"
      :tone-mapping-exposure="1.02"
      :shadow-map-type="PCFShadowMap"
      :dpr="[1, 1.75]"
      render-mode="always"
    >
      <CameraRig />
      <primitive :object="keyLight" />
      <primitive :object="keyLight.target" />
      <primitive :object="fill" />
      <TresAmbientLight :intensity="0.18" :color="'#ffeed8'" />

      <TresPointLight
        v-for="(p, i) in pendants"
        :key="'pl-' + i"
        :position="[p.x, 2.4, p.z]"
        :intensity="19"
        :distance="9.5"
        :decay="2"
        :color="'#ffdcbb'"
      />

      <!-- 吊灯 -->
      <TresGroup v-for="(p, i) in pendants" :key="'pd-' + i" :position="[p.x, 0, p.z]">
        <TresMesh :position="[0, 4.0, 0]">
          <TresCylinderGeometry :args="[0.006, 0.006, 2.84, 6]" />
          <TresMeshStandardMaterial color="#2a2520" :roughness="0.5" :metalness="0.4" />
        </TresMesh>
        <TresMesh :position="[0, 2.52, 0]" cast-shadow>
          <TresCylinderGeometry :args="[0.07, 0.22, 0.2, 20, 1, true]" />
          <TresMeshStandardMaterial
            color="#5b4c3c"
            :side="2"
            :roughness="0.42"
            :metalness="0.6"
          />
        </TresMesh>
        <TresMesh :position="[0, 2.38, 0]">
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
      </TresMesh>


      <!-- 天花 -->
      <TresMesh :position="[0, 5.42, 0]" :rotation="[Math.PI / 2, 0, 0]" receive-shadow>
        <TresPlaneGeometry :args="[35, 25]" />
        <TresMeshStandardMaterial color="#302a25" :roughness="0.96" />
      </TresMesh>
      <!-- 地面 -->
      <TresMesh :rotation="[-Math.PI / 2, 0, 0]" receive-shadow>
        <TresPlaneGeometry :args="[35, 25]" />
        <TresMeshStandardMaterial :map="floorTex" :roughness="0.38" :metalness="0.06" />
      </TresMesh>

      <!-- 后墙 + 墙裙 -->
      <TresMesh :position="[0, 2.75, -11.95]" receive-shadow>
        <TresPlaneGeometry :args="[35, 5.5]" />
        <TresMeshStandardMaterial :map="wallTex" :roughness="0.92" />
      </TresMesh>
      <TresMesh :position="[0, 0.55, -11.9]">
        <TresBoxGeometry :args="[35, 1.1, 0.08]" />
        <TresMeshStandardMaterial :map="tileTex" :roughness="0.38" :metalness="0.05" />
      </TresMesh>
      <TresMesh :position="[0, 1.13, -11.88]">
        <TresBoxGeometry :args="[35, 0.05, 0.11]" />
        <TresMeshStandardMaterial color="#c9a877" :roughness="0.45" :metalness="0.3" />
      </TresMesh>

      <!-- 侧墙 -->
      <TresMesh :position="[-16.98, 2.75, 0]" :rotation="[0, Math.PI / 2, 0]" receive-shadow>
        <TresPlaneGeometry :args="[25, 5.5]" />
        <TresMeshStandardMaterial :map="wallTex" :roughness="0.92" />
      </TresMesh>
      <TresMesh :position="[16.98, 2.75, 0]" :rotation="[0, -Math.PI / 2, 0]" receive-shadow>
        <TresPlaneGeometry :args="[25, 5.5]" />
        <TresMeshStandardMaterial :map="wallTex" :roughness="0.92" />
      </TresMesh>
      <TresMesh :position="[0, 2.75, 11.95]" :rotation="[0, Math.PI, 0]" receive-shadow>
        <TresPlaneGeometry :args="[35, 5.5]" />
        <TresMeshStandardMaterial :map="wallTex" :roughness="0.92" />
      </TresMesh>

      <!-- 左墙主视觉 -->
      <TresMesh :position="[-16.9, 3.05, -0.5]" :rotation="[0, Math.PI / 2, 0]">
        <TresPlaneGeometry :args="[6.4, 2.12]" />
        <TresMeshStandardMaterial
          :map="logo"
          :emissive="'#ffffff'"
          :emissive-map="logo"
          :emissive-intensity="0.18"
          :roughness="0.85"
        />
      </TresMesh>

      <!-- 立柱 -->
      <TresMesh
        v-for="(c, i) in [[-7.6, -2.2], [-7.6, 5.4], [7.6, -2.2], [7.6, 5.4]]"
        :key="`col-${i}`"
        :position="[c[0], 2.75, c[1]]"
        cast-shadow
        receive-shadow
      >
        <TresBoxGeometry :args="[0.48, 5.5, 0.48]" />
        <TresMeshStandardMaterial color="#d3d0c6" :roughness="0.75" />
      </TresMesh>

      <!-- 天花横梁 + 灯带 -->
      <TresMesh v-for="(z, i) in strips" :key="`beam-${i}`" :position="[0, 5.28, z]">
        <TresBoxGeometry :args="[34.4, 0.16, 0.16]" />
        <TresMeshStandardMaterial color="#463f38" :roughness="0.7" :metalness="0.2" />
      </TresMesh>
      <TresMesh v-for="(z, i) in strips" :key="`strip-${i}`" :position="[0, 5.22, z]">
        <TresBoxGeometry :args="[29, 0.06, 0.3]" />
        <TresMeshStandardMaterial
          color="#fff8ea"
          :emissive="'#fff0d2'"
          :emissive-intensity="1.9"
          :roughness="0.6"
        />
      </TresMesh>

      <!-- 档口 -->
      <StallCounter
        v-for="s in stalls"
        :key="s.id"
        :stall="s"
        :hovered="hoveredId === s.id"
        :selected="selectedId === s.id"
        :marked="isMarked(s)"
        @select="onPick"
        @hover="onHover"
      />


      <!-- 排烟罩 -->
      <TresMesh :position="[0, 4.16, -9.15]" cast-shadow>
        <TresBoxGeometry :args="[34, 0.44, 0.52]" />
        <TresMeshStandardMaterial color="#5d5448" :roughness="0.44" :metalness="0.5" />
      </TresMesh>

      <!-- 餐桌 -->
      <DiningTable
        v-for="t in tables"
        :key="t.id"
        :x="t.x"
        :z="t.z"
        :rot="t.rot"
        :seed="t.seed"
      />

      <!-- 回收台 -->
      <TresGroup :position="[15.6, 0, 2.6]">
        <TresMesh :position="[0, 0.5, 0]" cast-shadow receive-shadow>
          <TresBoxGeometry :args="[1.5, 1, 4.6]" />
          <TresMeshStandardMaterial color="#4f5a4c" :roughness="0.6" />
        </TresMesh>
        <TresMesh :position="[0, 1.03, 0]" cast-shadow>
          <TresBoxGeometry :args="[1.62, 0.07, 4.72]" />
          <TresMeshStandardMaterial color="#cfcabb" :roughness="0.35" :metalness="0.15" />
        </TresMesh>
        <TresMesh :position="[-0.5, 1.32, 0]">
          <TresBoxGeometry :args="[0.5, 0.5, 0.06]" />
          <TresMeshStandardMaterial color="#e8e2d2" :roughness="0.5" />
        </TresMesh>
      </TresGroup>
    </TresCanvas>
  </div>
</template>

<style scoped>
.scene {
  position: absolute;
  inset: 0;
  cursor: grab;
  touch-action: none;
}
.scene.grabbing {
  cursor: grabbing;
}
.scene :deep(canvas) {
  display: block;
}
</style>
