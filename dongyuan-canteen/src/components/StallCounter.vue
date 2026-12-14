<script setup>
import { computed } from 'vue'
import { makeMarkerTexture, makeMenuTexture, makeSignTexture, makeTileTexture } from '../utils/textures'

const props = defineProps({
  stall: { type: Object, required: true },
  hovered: Boolean,
  selected: Boolean,
  marked: Boolean,
})

const emit = defineEmits(['select', 'hover'])

const accent = props.stall.accent
const signTex = makeSignTexture(props.stall)
const menuTex = makeMenuTexture(props.stall)
const markerTex = makeMarkerTexture(accent)
const tileTex = makeTileTexture()
const glow = computed(() => (props.hovered || props.selected ? 1 : 0))

const foodColors = ['#c9552f', '#d8a13a', '#7f9c4a', '#b8825a']
const trayX = [-0.95, -0.32, 0.32, 0.95]
</script>

<template>
  <TresGroup :position="[stall.x, 0, -8.25]">
    <!-- 柜台主体 -->
    <TresMesh :position="[0, 0.5, 0]" cast-shadow receive-shadow>
      <TresBoxGeometry :args="[2.9, 1, 1.25]" />
      <TresMeshStandardMaterial :map="tileTex" :roughness="0.4" :metalness="0.05" />
    </TresMesh>

    <!-- 台面 -->
    <TresMesh :position="[0, 1.04, 0.02]" cast-shadow receive-shadow>
      <TresBoxGeometry :args="[3.02, 0.09, 1.38]" />
      <TresMeshStandardMaterial color="#e3dccd" :roughness="0.34" :metalness="0.04" />
    </TresMesh>

    <!-- 踢脚 -->
    <TresMesh :position="[0, 0.07, 0.64]">
      <TresBoxGeometry :args="[2.9, 0.14, 0.04]" />
      <TresMeshStandardMaterial color="#2c2723" :roughness="0.5" />
    </TresMesh>

    <!-- 玻璃挡板 -->
    <TresMesh :position="[0, 1.4, 0.56]">
      <TresBoxGeometry :args="[2.72, 0.52, 0.02]" />
      <TresMeshPhysicalMaterial
        color="#cfe0e6"
        :transparent="true"
        :opacity="0.16"
        :roughness="0.06"
        :metalness="0"
      />
    </TresMesh>

    <!-- 玻璃压条 -->
    <TresMesh :position="[0, 1.66, 0.56]">
      <TresBoxGeometry :args="[2.76, 0.035, 0.05]" />
      <TresMeshStandardMaterial color="#a9a49a" :roughness="0.3" :metalness="0.7" />
    </TresMesh>

    <!-- 菜品托盘 -->
    <TresMesh
      v-for="(x, i) in trayX"
      :key="i"
      :position="[x, 1.13, 0.06]"
      cast-shadow
    >
      <TresCylinderGeometry :args="[0.26, 0.22, 0.11, 20]" />
      <TresMeshStandardMaterial color="#b6b9bd" :roughness="0.38" :metalness="0.72" />
    </TresMesh>
    <TresMesh
      v-for="(x, i) in trayX"
      :key="`f-${i}`"
      :position="[x, 1.19, 0.06]"
    >
      <TresCylinderGeometry :args="[0.21, 0.21, 0.03, 20]" />
      <TresMeshStandardMaterial :color="foodColors[i]" :roughness="0.55" />
    </TresMesh>

    <!-- 档口背板 -->
    <TresMesh :position="[0, 2.28, -0.42]" cast-shadow receive-shadow>
      <TresBoxGeometry :args="[2.92, 2.5, 0.1]" />
      <TresMeshStandardMaterial color="#d3cbba" :roughness="0.82" />
    </TresMesh>

    <!-- 档口隔断 -->
    <TresMesh :position="[1.47, 1.35, -0.1]" cast-shadow>
      <TresBoxGeometry :args="[0.07, 2.7, 1.5]" />
      <TresMeshStandardMaterial color="#4b3b2c" :roughness="0.6" />
    </TresMesh>

    <!-- 菜单灯箱 -->
    <TresMesh :position="[0, 2.36, 0.64]">
      <TresBoxGeometry :args="[2.62, 1.14, 0.06]" />
      <TresMeshStandardMaterial color="#3a342d" :roughness="0.6" />
    </TresMesh>
    <TresMesh :position="[0, 2.36, 0.68]">
      <TresPlaneGeometry :args="[2.5, 1.04]" />
      <TresMeshStandardMaterial
        :map="menuTex"
        :emissive="'#fff3df'"
        :emissive-map="menuTex"
        :emissive-intensity="0.5"
        :roughness="0.85"
      />
    </TresMesh>

    <!-- 招牌 -->
    <TresMesh :position="[0, 3.22, 0.6]">
      <TresBoxGeometry :args="[2.72, 0.62, 0.1]" />
      <TresMeshStandardMaterial color="#332e29" :roughness="0.65" />
    </TresMesh>
    <TresMesh :position="[0, 3.22, 0.66]">
      <TresPlaneGeometry :args="[2.62, 0.55]" />
      <TresMeshStandardMaterial
        :map="signTex"
        :emissive="'#ffffff'"
        :emissive-map="signTex"
        :emissive-intensity="0.85"
        :roughness="0.8"
      />
    </TresMesh>

    <!-- 招牌下方的暖光灯带 -->
    <TresMesh :position="[0, 2.9, 0.42]">
      <TresBoxGeometry :args="[2.6, 0.04, 0.1]" />
      <TresMeshStandardMaterial color="#ffd8a4" :emissive="'#ffc178'" :emissive-intensity="1.6" />
    </TresMesh>

    <!-- 地面排队线标记 -->
    <TresMesh :position="[0, 0.014, 0.34]" :rotation="[-Math.PI / 2, 0, 0]">
      <TresPlaneGeometry :args="[3.24, 2.0]" />
      <TresMeshBasicMaterial
        :map="markerTex"
        :transparent="true"
        :depth-write="false"
        :opacity="Math.max(glow, marked ? 0.55 : 0)"
      />
    </TresMesh>

    <!-- 拾取热区（不可见） -->
    <TresMesh
      :position="[0, 2, 0.2]"
      @click="emit('select', stall.id)"
      @pointerenter="emit('hover', stall.id)"
      @pointerleave="emit('hover', null)"
    >
      <TresBoxGeometry :args="[3.0, 3.9, 1.75]" />
      <TresMeshBasicMaterial :transparent="true" :opacity="0" :depth-write="false" />
    </TresMesh>
  </TresGroup>
</template>
