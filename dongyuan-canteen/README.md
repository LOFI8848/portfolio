# 东苑食堂 · 三维档口导览

用 Vue 3 + TresJS 的声明式写法做的食堂场景：点档口 → 相机推近 → 右侧出现档口信息面板和菜单卡片。
没有引入 tvt.js 整仓（380MB、无 npm 包），只取了它同一套技术栈，业务面板用普通 Vue 组件写。

## 跑起来

```bash
npm install
npm run dev      # http://127.0.0.1:5178
npm run build    # 产物在 dist/
```

Node ≥ 20。当前依赖：vue 3.5 / three 0.187 / @tresjs/core 5.12 / vite 8。

## 交互

| 操作 | 结果 |
|---|---|
| 点击档口 | 相机推到档口前，右侧面板展开 |
| 悬停档口 / 左侧列表行 | 地面排队线亮起，双向联动 |
| 拖动 / 滚轮 | 绕场旋转、缩放（带阻尼，自动夹紧在室内，不会穿墙） |
| Esc / 点空白 / 复位视角 | 回到全场视图 |
| 分类 chip | 对应档口地面线常亮标记 |
| 菜单卡片 + | 加入「我的餐盘」，底部汇总金额 |
| 刷新排队 / 自动轮询 | 每 12 秒拉一次排队人数，右上角显示「x 秒前更新」 |
| 窄屏（<900px） | 面板变底部抽屉，左侧列表变底部横条，单指拖动旋转 |
| 刷新排队 / 自动轮询 | 每 12 秒拉一次排队人数，右上角显示「x 秒前更新」 |
| 窄屏（<900px） | 面板变底部抽屉，左侧列表变底部横条，单指拖动旋转 |

## 目录

```
src/
  data/stalls.js            8 个档口的坐标、营业时间、排队、评分、菜单 —— 接真实数据只改这个文件
  components/
    CanteenScene.vue        TresCanvas、房间、灯光、档口循环、指针与拾取
    StallCounter.vue        单个档口：柜台/玻璃/灯箱/招牌/托盘/背板 + 不可见拾取盒
    DiningTable.vue         餐桌 + 4 把餐椅（数据驱动摆放）
    StallPanel.vue          右侧信息面板与菜单卡片（纯 DOM/CSS）
    CameraRig.vue           从 Tres 上下文取相机，逐帧应用阻尼后的机位
  composables/camera.js     机位目标、聚焦档口、夹角约束、阻尼插值
  composables/useCanteen.js 数据层：异步拉取 + 12s 轮询排队 + 队列状态分级
  composables/useCanteen.js 数据层：异步拉取 + 12s 轮询排队 + 队列状态分级
  utils/textures.js         全部程序化贴图：水磨石地面、瓷砖、招牌、灯箱菜单、排队线
```

## 几个实现要点

**拾取用独立包围盒，不对模型做 raycast。**
每个档口在柜台上叠了一个 `opacity=0` 的盒子接 `@click` / `@pointerenter`，模型面数再多也不影响点击精度，坐标还能单独给运营改。

**档口是声明式的。**
`<StallCounter v-for="s in stalls">` 一行铺开 8 个档口，招牌和菜单灯箱都是 canvas 贴图，改 `stalls.js` 里的文字价格即时生效，不用出图。

**面板不是 3D 里的 HTML，是 DOM 抽屉。**
侧栏要滚动、要 hover、要做价格排版，塞进 `Cientos <Html>` 反而难维护。3D 只负责「点了谁」，DOM 负责「显示什么」。真正的 3D 锚定标签（比如排队人数气泡）再上 `Html` 更合适。

**相机自己写，没用 OrbitControls。**
聚焦档口要同时改位置和朝向，还要被墙壁/天花夹住，自己维护一份 `{r, theta, phi, target}` 目标值 + 指数阻尼最省事，也避免了控制器和手动动画打架。

**画面靠贴图和灯光，不靠模型。**
地面是程序化水磨石，台面是瓷砖贴图，招牌和菜单是 canvas 生成的灯箱；灯光用 1 盏带阴影的平行光 + 8 盏吊灯点光，ACES tone mapping。没有后处理，桌面端跑满帧。

## 数据链路

页面不再直接 import 静态数组，走的是 `useCanteen()`：

- `fetchCanteen()`：模拟 480ms 延迟返回档口与食堂信息，首屏期间显示进入动画；
- `pollQueues()`：每 12 秒对排队人数做一次随机游走，模拟真实波动；
- `queueLevel()`：按人数分「空闲 / 适中 / 排队」三档，面板和标签都用它取色。

接后端时只改 `fetchCanteen` 和 `pollQueues` 两个函数体，组件不用动：

```js
export async function fetchCanteen() {
  const res = await fetch('/api/canteen/3f')
  return await res.json()   // { stalls, meta, serverTime }
}
```

## 数据链路

页面不再直接 import 静态数组，走的是 `useCanteen()`：

- `fetchCanteen()`：模拟 480ms 延迟返回档口与食堂信息，首屏期间显示进入动画；
- `pollQueues()`：每 12 秒对排队人数做一次随机游走，模拟真实波动；
- `queueLevel()`：按人数分「空闲 / 适中 / 排队」三档，面板和标签都用它取色。

接后端时只改 `fetchCanteen` 和 `pollQueues` 两个函数体，组件不用动：

```js
export async function fetchCanteen() {
  const res = await fetch('/api/canteen/3f')
  return await res.json()   // { stalls, meta, serverTime }
}
```

## 换成真实数据要改的地方

1. `src/data/stalls.js`：档口名称、`code`、`x` 坐标、营业时间、菜单（名称/价格/单位/辣度/月售）。
2. 排队人数、评分、今日出餐如果来自接口，在 `App.vue` 里把 `stalls` 换成 `ref` 并在 `onMounted` 拉数据即可，场景会因为 props 变化自动重建。
3. 真实场景模型（GLB）接入时，把柜台那段换成 `<primitive :object="gltf.scene" />`，保留不可见拾取盒。

## 验收记录

用 Edge 无头 + SwiftShader 跑过一遍（`npm run shot`）：

- 3D 点击命中正确档口，面板标题与数据一致
- Esc 关闭、列表进入、加菜、分类筛选均正常
- 排队刷新后总数变化（50 → 51），「x 秒前更新」同步走
- 移动端 420×850：列表变底部横条、点横条弹出底部抽屉（top 313 / height 527），面板打开时横条自动隐藏
- 控制台无 JS 错误

截图在 `shots/`：`home.png`（全场）、`click-3d.png`（点档口后）、`panel.png`（面板 + 餐盘）、`mobile-home.png` / `mobile-panel.png`（移动端）。
