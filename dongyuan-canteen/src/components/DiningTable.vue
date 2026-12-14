<script setup>
import { computed } from 'vue'

const props = defineProps({
  x: { type: Number, default: 0 },
  z: { type: Number, default: 0 },
  rot: { type: Number, default: 0 },
  seed: { type: Number, default: 0 },
})

const stoolAngles = [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2]
const hasTray = computed(() => props.seed % 3 !== 0)
const trayColor = computed(() => ['#f3efe4', '#e8e2d4', '#d9cfc0'][props.seed % 3])
</script>

<template>
  <TresGroup :position="[x, 0, z]" :rotation="[0, rot, 0]">
    <!-- 桌面 -->
    <TresMesh :position="[0, 0.74, 0]" cast-shadow receive-shadow>
      <TresCylinderGeometry :args="[0.76, 0.76, 0.055, 40]" />
      <TresMeshStandardMaterial color="#8a6340" :roughness="0.44" :metalness="0.04" />
    </TresMesh>

    <!-- 桌柱 -->
    <TresMesh :position="[0, 0.37, 0]" cast-shadow>
      <TresCylinderGeometry :args="[0.07, 0.07, 0.72, 16]" />
      <TresMeshStandardMaterial color="#3d3a36" :roughness="0.4" :metalness="0.55" />
    </TresMesh>

    <!-- 桌脚 -->
    <TresMesh :position="[0, 0.02, 0]">
      <TresCylinderGeometry :args="[0.34, 0.36, 0.04, 28]" />
      <TresMeshStandardMaterial color="#2f2c29" :roughness="0.45" :metalness="0.5" />
    </TresMesh>

    <!-- 餐盘 -->
    <TresMesh v-if="hasTray" :position="[0.16, 0.79, 0.1]">
      <TresCylinderGeometry :args="[0.17, 0.15, 0.02, 24]" />
      <TresMeshStandardMaterial :color="trayColor" :roughness="0.3" />
    </TresMesh>

    <!-- 餐椅 -->
    <TresGroup v-for="(a, i) in stoolAngles" :key="i" :rotation="[0, a, 0]">
      <TresGroup :position="[0, 0, 1.12]">
        <TresMesh :position="[0, 0.44, 0]" cast-shadow receive-shadow>
          <TresCylinderGeometry :args="[0.19, 0.18, 0.05, 24]" />
          <TresMeshStandardMaterial color="#7b593a" :roughness="0.5" />
        </TresMesh>
        <TresMesh :position="[0, 0.21, 0]" cast-shadow>
          <TresCylinderGeometry :args="[0.035, 0.035, 0.42, 12]" />
          <TresMeshStandardMaterial color="#3d3a36" :roughness="0.4" :metalness="0.5" />
        </TresMesh>
        <TresMesh :position="[0, 0.015, 0]">
          <TresCylinderGeometry :args="[0.17, 0.18, 0.03, 20]" />
          <TresMeshStandardMaterial color="#2f2c29" :roughness="0.5" :metalness="0.4" />
        </TresMesh>
      </TresGroup>
    </TresGroup>
  </TresGroup>
</template>
