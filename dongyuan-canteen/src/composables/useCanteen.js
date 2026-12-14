import { onMounted, onUnmounted, ref } from 'vue'
import { stalls as seedStalls, canteenMeta as seedMeta } from '../data/stalls'

const LATENCY = 480
const POLL = 12000

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

function drift(value, min, max) {
  const step = Math.round((Math.random() - 0.42) * 3)
  return Math.min(max, Math.max(min, value + step))
}

function clone(list) {
  return list.map((s) => ({ ...s, menu: s.menu.map((m) => ({ ...m })) }))
}

export async function fetchCanteen() {
  await sleep(LATENCY)
  return {
    stalls: clone(seedStalls),
    meta: { ...seedMeta },
    serverTime: Date.now(),
  }
}

export async function pollQueues(stalls) {
  await sleep(220)
  return stalls.map((s) => ({
    id: s.id,
    queue: drift(s.queue, 0, 24),
    daily: s.daily + Math.round(Math.random() * 6),
  }))
}

export function queueLevel(n) {
  if (n <= 3) return { key: 'low', label: '空闲', hint: '随到随取' }
  if (n <= 8) return { key: 'mid', label: '适中', hint: '约 4 分钟' }
  return { key: 'high', label: '排队', hint: '建议错峰' }
}

export function useCanteen() {
  const stalls = ref([])
  const meta = ref(seedMeta)
  const loading = ref(true)
  const updatedAt = ref(0)
  const now = ref(Date.now())
  let pollTimer = 0
  let tickTimer = 0
  let alive = true

  async function load() {
    loading.value = true
    const data = await fetchCanteen()
    if (!alive) return
    stalls.value = data.stalls
    meta.value = data.meta
    updatedAt.value = data.serverTime
    loading.value = false
  }

  async function refresh() {
    if (!stalls.value.length) return
    const patch = await pollQueues(stalls.value)
    if (!alive) return
    const map = new Map(patch.map((p) => [p.id, p]))
    stalls.value = stalls.value.map((s) => {
      const p = map.get(s.id)
      return p ? { ...s, queue: p.queue, daily: p.daily } : s
    })
    updatedAt.value = Date.now()
  }

  onMounted(() => {
    load()
    pollTimer = setInterval(refresh, POLL)
    tickTimer = setInterval(() => (now.value = Date.now()), 1000)
  })

  onUnmounted(() => {
    alive = false
    clearInterval(pollTimer)
    clearInterval(tickTimer)
  })

  return { stalls, meta, loading, updatedAt, now, refresh, reload: load }
}
