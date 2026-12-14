<script setup>
import { onMounted, onUnmounted } from 'vue'
import { useTresContext } from '@tresjs/core'
import { camState, stepCamera } from '../composables/camera'

let raf = 0
let last = 0

onMounted(() => {
  const ctx = useTresContext()
  if (window.innerWidth < 900) {
    Object.assign(camState.goal, { r: 13, phi: 1.46, ty: 1.95 })
  }
  last = performance.now()
  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    stepCamera(ctx.camera.activeCamera.value, dt)
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)
})

onUnmounted(() => cancelAnimationFrame(raf))
</script>

<template>
  <TresPerspectiveCamera :fov="50" :near="0.1" :far="140" />
</template>
