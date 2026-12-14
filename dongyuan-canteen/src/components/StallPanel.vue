<script setup>
import { computed } from 'vue'
import { queueLevel } from '../composables/useCanteen'

const props = defineProps({
  stall: { type: Object, required: true },
})
defineEmits(['close', 'add'])

const ql = computed(() => queueLevel(props.stall.queue))
</script>

<template>
  <aside class="panel" :style="{ '--accent': stall.accent }">
    <button class="close" aria-label="关闭" @click="$emit('close')">×</button>

    <div class="panel-head">
      <div class="eyebrow">
        <span class="code">{{ stall.code }}</span>
        <span class="cat">{{ stall.category }}</span>
        <span class="dot"></span>
        <span class="live">营业中</span>
        <span class="qlevel" :class="ql.key">{{ ql.label }}</span>
      </div>
      <h2>{{ stall.name }}</h2>
      <p class="desc">{{ stall.desc }}</p>

      <div class="meta">
        <div>
          <b>{{ stall.rating.toFixed(1) }}</b>
          <span>评分</span>
        </div>
        <div>
          <b>{{ stall.queue }}</b>
          <span>排队 · {{ ql.hint }}</span>
        </div>
        <div>
          <b>{{ stall.daily }}</b>
          <span>今日出餐</span>
        </div>
      </div>

      <div class="tags">
        <span v-for="t in stall.tags" :key="t">{{ t }}</span>
      </div>
    </div>

    <div class="signature">
      <span class="sg-label">招牌</span>
      <strong>{{ stall.signature }}</strong>
      <span class="sg-hint">点单率最高</span>
    </div>

    <div class="menu">
      <div class="menu-head">
        <h3>今日菜单</h3>
        <span>{{ stall.menu.length }} 款 · 现点现做</span>
      </div>

      <ul class="dish-list">
        <li v-for="m in stall.menu" :key="m.name" class="dish">
          <div class="dish-main">
            <div class="dish-name">
              {{ m.name }}
              <i v-if="m.spicy" class="heat" :title="`辣度 ${m.spicy}`">
                <b v-for="n in m.spicy" :key="n"></b>
              </i>
              <em v-if="m.tag" class="badge">{{ m.tag }}</em>
            </div>
            <div class="dish-sub">月售 {{ m.sold }} 份</div>
          </div>
          <div class="price">
            <span class="cny">¥</span>{{ m.price }}<small v-if="m.unit">{{ m.unit }}</small>
          </div>
          <button class="add" aria-label="加入餐盘" @click="$emit('add', m)">+</button>
        </li>
      </ul>
    </div>

    <div class="panel-foot">
      <div class="hours">
        <span>营业时间</span>
        <b>{{ stall.hours }}</b>
      </div>
      <button class="primary" @click="$emit('add', stall.menu[0])">加入今日菜单</button>
    </div>
  </aside>
</template>

<style scoped>
.panel {
  position: absolute;
  top: 18px;
  right: 18px;
  bottom: 18px;
  width: 372px;
  display: flex;
  flex-direction: column;
  background: #fbf7ef;
  border-radius: 20px;
  border: 1px solid rgba(60, 46, 32, 0.08);
  box-shadow: 0 24px 60px -18px rgba(20, 14, 8, 0.55), 0 2px 8px rgba(20, 14, 8, 0.12);
  overflow: hidden;
  color: #2b241d;
  font-family: "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
}

.close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 10px;
  background: rgba(43, 36, 29, 0.06);
  color: #6b5f52;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
  transition: background 0.18s;
  z-index: 2;
}
.close:hover {
  background: rgba(43, 36, 29, 0.12);
}

.panel-head {
  padding: 22px 22px 16px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0));
}

.eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  letter-spacing: 0.04em;
  color: #8b7d6d;
}

.code {
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--accent);
  color: #fff8ee;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.cat {
  color: #7a6c5c;
}

.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #3f9b63;
  margin-left: 2px;
}

.live {
  color: #3f9b63;
}

.qlevel {
  margin-left: auto;
  margin-right: 30px;
  font-size: 10px;
  letter-spacing: 0.06em;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid transparent;
}
.qlevel.low {
  color: #2f7d52;
  background: rgba(63, 155, 99, 0.12);
  border-color: rgba(63, 155, 99, 0.24);
}
.qlevel.mid {
  color: #96651a;
  background: rgba(186, 117, 23, 0.12);
  border-color: rgba(186, 117, 23, 0.24);
}
.qlevel.high {
  color: #a5382c;
  background: rgba(194, 65, 12, 0.12);
  border-color: rgba(194, 65, 12, 0.26);
}

h2 {
  margin: 12px 0 6px;
  font-size: 25px;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.desc {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: #7b6d5d;
}

.meta {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  margin-top: 16px;
  padding: 12px 0;
  border-top: 1px solid rgba(60, 46, 32, 0.08);
  border-bottom: 1px solid rgba(60, 46, 32, 0.08);
}

.meta div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.meta b {
  font-size: 19px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.meta span {
  font-size: 11px;
  color: #94867a;
}

.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 12px;
}

.tags span {
  font-size: 11px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(60, 46, 32, 0.055);
  color: #6f6152;
}

.signature {
  margin: 4px 18px 0;
  padding: 12px 14px;
  border-radius: 13px;
  background: color-mix(in srgb, var(--accent) 9%, #fff);
  border: 1px solid color-mix(in srgb, var(--accent) 22%, transparent);
  display: flex;
  align-items: baseline;
  gap: 10px;
}

.sg-label {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  padding: 2px 6px;
  border-radius: 5px;
  background: var(--accent);
  color: #fff;
}

.signature strong {
  font-size: 15px;
  font-weight: 600;
  color: color-mix(in srgb, var(--accent) 78%, #2b241d);
}

.sg-hint {
  margin-left: auto;
  font-size: 11px;
  color: #a1907e;
}

.menu {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 16px 18px 0;
}

.menu-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 8px;
}

.menu-head h3 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 600;
}

.menu-head span {
  font-size: 11px;
  color: #a1907e;
}

.dish-list {
  list-style: none;
  margin: 0;
  padding: 0 0 8px;
  overflow-y: auto;
  scrollbar-width: thin;
}

.dish {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: 10px;
  padding: 11px 10px;
  border-radius: 12px;
  transition: background 0.16s;
}

.dish:hover {
  background: #fff;
}

.dish + .dish {
  border-top: 1px solid rgba(60, 46, 32, 0.07);
  border-radius: 0;
}

.dish-name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
}

.heat {
  display: inline-flex;
  gap: 2px;
}

.heat b {
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #d1583a;
}

.badge {
  font-style: normal;
  font-size: 10px;
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--accent);
  color: #fff;
  letter-spacing: 0.03em;
}

.dish-sub {
  margin-top: 3px;
  font-size: 11px;
  color: #a1907e;
}

.price {
  font-size: 17px;
  font-weight: 600;
  color: #8f3b1c;
  font-variant-numeric: tabular-nums;
}

.price .cny {
  font-size: 11px;
  margin-right: 1px;
}

.price small {
  font-size: 10px;
  font-weight: 400;
  color: #a1907e;
  margin-left: 2px;
}

.add {
  width: 26px;
  height: 26px;
  border-radius: 9px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  background: color-mix(in srgb, var(--accent) 8%, #fff);
  color: var(--accent);
  font-size: 15px;
  line-height: 1;
  cursor: pointer;
  transition: all 0.16s;
}

.add:hover {
  background: var(--accent);
  color: #fff;
}

.panel-foot {
  padding: 14px 18px 18px;
  border-top: 1px solid rgba(60, 46, 32, 0.08);
  background: rgba(255, 255, 255, 0.6);
}

.hours {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #94867a;
  margin-bottom: 10px;
}

.hours b {
  font-weight: 500;
  color: #5f5346;
}

.primary {
  width: 100%;
  padding: 12px;
  border: 0;
  border-radius: 12px;
  background: var(--accent);
  color: #fff9f0;
  font-size: 13.5px;
  font-weight: 500;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: filter 0.16s;
}

.primary:hover {
  filter: brightness(1.08);
}
</style>

<style>
@media (max-width: 900px) {
  .panel {
    top: auto !important;
    left: 10px !important;
    right: 10px !important;
    bottom: 10px !important;
    width: auto !important;
    max-height: 62vh;
    border-radius: 20px;
  }
  .panel .menu {
    padding-top: 10px;
  }
  .panel .dish-list {
    max-height: 26vh;
  }
}
</style>
