<script setup>
import { computed, ref } from 'vue'
import CanteenScene from './components/CanteenScene.vue'
import StallPanel from './components/StallPanel.vue'
import { categories } from './data/stalls'
import { useCanteen } from './composables/useCanteen'
import { focusStall, resetView } from './composables/camera'

const { stalls, meta, loading, updatedAt, now, refresh } = useCanteen()

const selectedId = ref(null)
const hoveredId = ref(null)
const filter = ref('全部')
const tray = ref([])
const toast = ref('')
let toastTimer = 0

const selected = computed(() => stalls.value.find((s) => s.id === selectedId.value) || null)
const totalQueue = computed(() => stalls.value.reduce((n, s) => n + s.queue, 0))
const totalDaily = computed(() => stalls.value.reduce((n, s) => n + s.daily, 0))
const avgWait = computed(() => Math.max(2, Math.round(2 + totalQueue.value / 6)))
const total = computed(() => tray.value.reduce((n, i) => n + i.price, 0))
const sinceUpdate = computed(() => {
  const s = Math.max(0, Math.round((now.value - updatedAt.value) / 1000))
  if (s < 5) return '刚刚更新'
  if (s < 60) return `${s} 秒前更新`
  return `${Math.floor(s / 60)} 分钟前更新`
})

function onSelect(id) {
  if (!id) {
    selectedId.value = null
    return
  }
  const stall = stalls.value.find((s) => s.id === id)
  if (!stall) return
  selectedId.value = id
  focusStall(stall)
}

function closePanel() {
  selectedId.value = null
  resetView()
}

function addToTray(dish, stall) {
  const owner = stall || selected.value
  tray.value.push({
    name: dish.name,
    price: dish.price,
    unit: dish.unit || '',
    stall: owner ? owner.name : '',
  })
  flash(`${dish.name} 已加入餐盘`)
}

function flash(text) {
  toast.value = text
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 1600)
}

function resetAll() {
  filter.value = '全部'
  closePanel()
}
</script>

<template>
  <div class="app" :class="{ 'has-panel': !!selected }">
    <CanteenScene
      :stalls="stalls"
      :selected-id="selectedId"
      :hovered-id="hoveredId"
      :filter="filter"
      @select="onSelect"
      @hover="hoveredId = $event"
    />
    <div class="vignette"></div>

    <header class="hud">
      <div class="brand">
        <div class="mark">东</div>
        <div class="brand-text">
          <h1>东苑食堂<span class="floor">3F</span></h1>
          <p>{{ meta.sub }} · 营业中 {{ meta.hours }}</p>
        </div>
      </div>

      <nav class="chips">
        <button
          v-for="c in categories"
          :key="c"
          :class="{ on: filter === c }"
          @click="filter = c"
        >
          {{ c }}
        </button>
      </nav>

      <div class="stats">
        <div>
          <b>{{ totalDaily }}</b>
          <span>今日出餐</span>
        </div>
        <div>
          <b>{{ avgWait }}<i>′</i></b>
          <span>平均等待</span>
        </div>
        <div class="live">
          <b><i class="pulse"></i>实时</b>
          <span>{{ sinceUpdate }}</span>
        </div>
      </div>
    </header>

    <transition name="fade">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>

    <div class="board">
      <div class="board-head">
        <h3>档口实时</h3>
        <span>{{ stalls.length }} 档 · {{ totalQueue }} 人排队</span>
      </div>
      <ul>
        <li
          v-for="s in stalls"
          :key="s.id"
          :class="{
            active: selectedId === s.id,
            hovered: hoveredId === s.id,
            muted: filter !== '全部' && s.category !== filter,
          }"
          @mouseenter="hoveredId = s.id"
          @mouseleave="hoveredId = null"
          @click="onSelect(s.id)"
        >
          <i class="swatch" :style="{ background: s.accent }"></i>
          <span class="bcode">{{ s.code }}</span>
          <span class="bname">{{ s.name }}</span>
          <span class="bq">{{ s.queue }}<i>人</i></span>
        </li>
      </ul>
      <div class="board-foot">
        <button class="ghost" @click="refresh">刷新排队</button>
        <button class="ghost" @click="resetAll">复位视角</button>
      </div>
    </div>

    <div class="hint">
      <span>拖动旋转</span>
      <span>滚轮缩放</span>
      <span>点击档口查看菜单</span>
      <span class="esc">Esc 返回</span>
    </div>

    <transition name="panel">
      <StallPanel
        v-if="selected"
        :key="selected.id"
        :stall="selected"
        @close="closePanel"
        @add="addToTray($event, selected)"
      />
    </transition>

    <transition name="fade">
      <div v-if="tray.length" class="tray">
        <span class="tray-label">我的餐盘</span>
        <span class="tray-count">{{ tray.length }} 道</span>
        <span class="tray-total">¥{{ total }}</span>
        <button @click="tray = []">清空</button>
      </div>
    </transition>

    <transition name="fade">
      <div v-if="loading" class="boot">
        <div class="boot-mark">东</div>
        <p>正在进入东苑食堂</p>
        <div class="boot-bar"><i></i></div>
      </div>
    </transition>
  </div>
</template>

<style scoped>
.app {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: #151110;
  font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
  color: #f4ece0;
}

.vignette {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(125% 95% at 50% 38%, transparent 42%, rgba(10, 7, 5, 0.62) 100%);
}

.hud {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  gap: 32px;
  padding: 20px 26px 44px;
  background: linear-gradient(180deg, rgba(12, 9, 7, 0.82), rgba(12, 9, 7, 0));
  pointer-events: none;
}

.hud > * {
  pointer-events: auto;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 0 0 auto;
}

.mark {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: linear-gradient(160deg, #c2410c, #8a2f0b);
  color: #fff3e2;
  font-size: 20px;
  font-weight: 600;
  letter-spacing: 0.02em;
  box-shadow: 0 6px 18px -6px rgba(194, 65, 12, 0.8);
}

.brand-text h1 {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 0.06em;
  display: flex;
  align-items: center;
  gap: 7px;
}

.floor {
  font-size: 10.5px;
  font-weight: 500;
  padding: 2px 6px;
  border-radius: 5px;
  background: rgba(244, 236, 224, 0.14);
  color: #e6d9c6;
  letter-spacing: 0.04em;
}

.brand-text p {
  margin: 4px 0 0;
  font-size: 11.5px;
  color: rgba(238, 228, 214, 0.72);
  letter-spacing: 0.03em;
}

.chips {
  display: flex;
  gap: 6px;
  flex: 1 1 auto;
  justify-content: center;
}

.chips button {
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid rgba(244, 236, 224, 0.16);
  background: rgba(244, 236, 224, 0.06);
  color: rgba(240, 230, 216, 0.78);
  font-size: 12px;
  font-family: inherit;
  letter-spacing: 0.04em;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: all 0.18s;
}

.chips button:hover {
  background: rgba(244, 236, 224, 0.14);
  color: #fff;
}

.chips button.on {
  background: #f6ecdc;
  border-color: #f6ecdc;
  color: #2b241d;
  font-weight: 500;
}

.stats {
  display: flex;
  gap: 26px;
  flex: 0 0 auto;
}

.stats div {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.stats b {
  font-size: 16px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: #f6ecdc;
}

.stats b i {
  font-style: normal;
  font-size: 11px;
  margin-left: 1px;
  opacity: 0.7;
}

.stats span {
  font-size: 10.5px;
  color: rgba(238, 228, 214, 0.6);
  letter-spacing: 0.04em;
}

.stats .live b {
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #9ad8b0;
}

.pulse {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4ec27f;
  box-shadow: 0 0 0 0 rgba(78, 194, 127, 0.55);
  animation: pulse 2.2s infinite;
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(78, 194, 127, 0.5);
  }
  70% {
    box-shadow: 0 0 0 7px rgba(78, 194, 127, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(78, 194, 127, 0);
  }
}

.board {
  position: absolute;
  left: 22px;
  bottom: 64px;
  width: 236px;
  padding: 12px 12px 10px;
  border-radius: 16px;
  background: rgba(22, 18, 15, 0.72);
  border: 1px solid rgba(244, 236, 224, 0.1);
  backdrop-filter: blur(14px);
  box-shadow: 0 18px 40px -20px rgba(0, 0, 0, 0.9);
}

.board-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 0 4px 8px;
  border-bottom: 1px solid rgba(244, 236, 224, 0.08);
}

.board-head h3 {
  margin: 0;
  font-size: 12.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.board-head span {
  font-size: 10px;
  color: rgba(238, 228, 214, 0.55);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.board ul {
  list-style: none;
  margin: 6px 0 0;
  padding: 0;
}

.board li {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 6px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.15s, opacity 0.2s;
}

.board li:hover,
.board li.hovered {
  background: rgba(244, 236, 224, 0.08);
}

.board li.active {
  background: rgba(194, 65, 12, 0.22);
}

.board li.muted {
  opacity: 0.32;
}

.swatch {
  width: 3px;
  height: 14px;
  border-radius: 2px;
  flex: 0 0 auto;
}

.bcode {
  font-size: 9.5px;
  color: rgba(238, 228, 214, 0.45);
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
}

.bname {
  font-size: 12px;
  color: rgba(246, 236, 220, 0.92);
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.bq {
  font-size: 11px;
  color: rgba(238, 228, 214, 0.66);
  font-variant-numeric: tabular-nums;
}

.bq i {
  font-style: normal;
  font-size: 9px;
  opacity: 0.6;
  margin-left: 1px;
}

.board-foot {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.ghost {
  flex: 1;
  padding: 7px;
  border-radius: 9px;
  border: 1px solid rgba(244, 236, 224, 0.12);
  background: transparent;
  color: rgba(240, 230, 216, 0.7);
  font-size: 11px;
  font-family: inherit;
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: all 0.15s;
}

.ghost:hover {
  background: rgba(244, 236, 224, 0.1);
  color: #fff;
}

.hint {
  position: absolute;
  left: 50%;
  bottom: 22px;
  transform: translateX(-50%);
  display: flex;
  gap: 14px;
  font-size: 11px;
  color: rgba(238, 228, 212, 0.62);
  letter-spacing: 0.05em;
  pointer-events: none;
}

.hint span {
  position: relative;
  padding-left: 10px;
}

.hint span::before {
  content: "";
  position: absolute;
  left: 0;
  top: 50%;
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: rgba(232, 220, 204, 0.35);
  transform: translateY(-50%);
}

.hint span:first-child {
  padding-left: 0;
}

.hint span:first-child::before {
  display: none;
}

.hint .esc {
  color: rgba(238, 228, 212, 0.4);
}

.tray {
  position: absolute;
  left: 50%;
  bottom: 62px;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 9px 10px 9px 18px;
  border-radius: 999px;
  background: rgba(246, 236, 220, 0.96);
  color: #2b241d;
  font-size: 12px;
  box-shadow: 0 14px 32px -14px rgba(0, 0, 0, 0.8);
}

.tray-label {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: #8b7d6d;
}

.tray-count {
  font-weight: 500;
}

.tray-total {
  font-weight: 600;
  color: #8f3b1c;
  font-variant-numeric: tabular-nums;
}

.tray button {
  border: 0;
  border-radius: 999px;
  padding: 5px 11px;
  background: rgba(43, 36, 29, 0.08);
  color: #6b5f52;
  font-size: 11px;
  font-family: inherit;
  cursor: pointer;
}

.tray button:hover {
  background: rgba(43, 36, 29, 0.16);
}

.toast {
  position: absolute;
  left: 50%;
  bottom: 118px;
  transform: translateX(-50%);
  padding: 7px 16px;
  border-radius: 999px;
  background: rgba(43, 36, 29, 0.82);
  border: 1px solid rgba(244, 236, 224, 0.14);
  font-size: 11.5px;
  letter-spacing: 0.04em;
  color: #f2e8da;
  backdrop-filter: blur(10px);
  pointer-events: none;
}

.boot {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  background: #151110;
  z-index: 30;
}

.boot-mark {
  width: 54px;
  height: 54px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  background: linear-gradient(160deg, #c2410c, #8a2f0b);
  color: #fff3e2;
  font-size: 24px;
  font-weight: 600;
}

.boot p {
  margin: 0;
  font-size: 12.5px;
  letter-spacing: 0.14em;
  color: rgba(238, 228, 214, 0.66);
}

.boot-bar {
  width: 132px;
  height: 2px;
  border-radius: 2px;
  background: rgba(244, 236, 224, 0.12);
  overflow: hidden;
}

.boot-bar i {
  display: block;
  width: 40%;
  height: 100%;
  border-radius: 2px;
  background: #c2410c;
  animation: slide 1.1s ease-in-out infinite;
}

@keyframes slide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(320%);
  }
}

.panel-enter-active,
.panel-leave-active {
  transition: opacity 0.28s ease, transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  transform: translateX(26px);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

@media (max-width: 1180px) {
  .stats {
    display: none;
  }
  .board {
    display: none;
  }
}

@media (max-width: 900px) {
  .hud {
    gap: 14px;
    padding: 14px 14px 40px;
    flex-wrap: wrap;
  }

  .mark {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    font-size: 17px;
  }

  .brand-text h1 {
    font-size: 15px;
  }

  .brand-text p {
    font-size: 10.5px;
  }

  .chips {
    order: 3;
    flex: 0 0 100%;
    justify-content: flex-start;
    overflow-x: auto;
    padding-bottom: 4px;
    scrollbar-width: none;
  }

  .chips::-webkit-scrollbar {
    display: none;
  }

  .chips button {
    flex: 0 0 auto;
    padding: 6px 12px;
    font-size: 11.5px;
  }

  .hint {
    display: none;
  }

  .toast {
    bottom: auto;
    top: 104px;
  }

  .tray {
    display: none;
  }

  .board {
    display: block;
    left: 10px;
    right: 10px;
    bottom: 10px;
    width: auto;
    padding: 8px;
    border-radius: 14px;
  }

  .board-head,
  .board-foot {
    display: none;
  }

  .board ul {
    display: flex;
    gap: 6px;
    margin: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .board ul::-webkit-scrollbar {
    display: none;
  }

  .board li {
    flex: 0 0 auto;
    display: grid;
    grid-template-columns: 3px auto;
    grid-template-rows: auto auto;
    gap: 1px 7px;
    padding: 8px 11px 8px 9px;
    background: rgba(244, 236, 224, 0.07);
  }

  .board li .swatch {
    grid-row: 1 / span 2;
    height: 100%;
  }

  .board li .bcode {
    display: none;
  }

  .board li .bname {
    font-size: 12px;
    max-width: 92px;
  }

  .board li .bq {
    font-size: 10px;
  }

  .has-panel .board {
    display: none;
  }
}
</style>
