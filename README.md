# 黄宇顺 · 作品集

城乡规划在读，做的是**用真实地理数据驱动的规划表达**——实景三维、现状/规划图、村庄调研工具。
这里的每个项目都能复现或直接打开查看，不是效果图。

在线版本：

- 作品集主页（WorkBuddy 资料库）：https://www.workbuddy.cn/space/d/PnBGfJQPhyMXBTqPVRat4R
- 高山村实景三维（已上线）：https://fa2d69faf1aa4311a45a3915ace6bd71.app.workbuddy.host

---

## 项目一览

| 目录 | 内容 | 技术 | 运行方式 |
|---|---|---|---|
| [`gaoshan-3d/`](gaoshan-3d) | 高山村实景三维模型：卫星影像贴图地形 + 1291 个建筑体块 + 真实路网 + 水体 + 4263 株植被 | Three.js r160，纯静态 | 起本地 HTTP 服务 |
| [`gaoshan-aerial/`](gaoshan-aerial) | 高山村大鸟瞰影像图：21 个脚本从高德 z18 真实瓦片合成，66 个校读地名 | Python + PIL/OpenCV | 脚本复现 |
| [`gaoshan-maps/`](gaoshan-maps) | 村域综合现状图 / 产业现状图（HTML 交互版 + 静态预览） | HTML + 高德数据 | 直接打开 |
| [`gaoshan-plans/`](gaoshan-plans) | 村庄用地分析图 + 城乡规划图三个方案 | 公示牌底图去畸变 → 图生图 → 制图版面 | 直接看图 |
| [`hkec-campus-3d/`](hkec-campus-3d) | 海口经济学院总平面图 → 写实 WebGL 三维沙盘 | Three.js + Vite | `npm i && npm run dev` |
| [`jingyanggang/`](jingyanggang) | 景阳冈「三碗不过冈」程序化叙事场景，20 步循环 | Three.js r169（已 vendor） | 起本地 HTTP 服务 |
| [`dongyuan-canteen/`](dongyuan-canteen) | 东苑食堂三维站点 + 菜品台账采集工具 | Vue 3 + Vite | `npm i && npm run dev` |
| [`shenyuan-paitu/`](shenyuan-paitu) | 深渊牌途游戏美术：黑暗哥特油画体系 v1/v2 + 再设计规范 | ImageGen + 规范文档 | 打开画廊页 |
| [`portfolio/`](portfolio) | 个人作品集与简历（HTML） | HTML/CSS | 直接打开 |

在线链接（外部平台，未随仓库托管）：

- 720云全景：https://www.720yun.com/vr/d73jt5hOvm3
- 豆包对话存档：https://www.doubao.com/thread/xjkHmXo88Y6Re4Iq3

---

## 几个共同点

**数据真实**。三维场景的地形、路网、水体都来自真实地理数据（高德卫星瓦片、AWS Terrarium DEM、OpenStreetMap），
管线内做了 GCJ-02 ↔ WGS-84 双向换算对齐；鸟瞰图上的 66 个地名是逐块校读出来的，不虚构地物。

**可复现**。`gaoshan-3d/scripts/` 和 `gaoshan-aerial/scripts/` 是完整生产管线，改 bbox 参数就能换一块地。

**拒绝玩具感**。输出目标是写实渲染而非方块体素——这是与 [arnis](https://github.com/louis-e/arnis) 的主要区别，
保留了它的「真实数据驱动 + 脚本化」哲学，替换了输出形态。

---

## 目录约定

```
.
├─ gaoshan-3d/         高山村实景三维
├─ gaoshan-aerial/     高山村大鸟瞰影像图
├─ gaoshan-maps/       村域现状图
├─ gaoshan-plans/      村庄规划图成果
├─ hkec-campus-3d/     海经院三维沙盘
├─ jingyanggang/       景阳冈叙事场景
├─ dongyuan-canteen/   东苑食堂工具
├─ shenyuan-paitu/     深渊牌途美术
└─ portfolio/          作品集与简历
```

每个目录都有自己的 README，说明数据来源、运行方法和踩过的坑。

---

## 凭据说明

仓库内**不含任何 API Key**。`gaoshan-3d/web/app.js` 里的高德凭据已替换为占位符，
需要「高德地图对照」面板时自行填入（申请地址 https://lbs.amap.com/ ，注意选「Web端(JS API)」类型）。

## 数据合规

地图类产出全部使用境内合规数据源（高德），未使用境外瓦片服务。鸟瞰图图面注明了数据源、坐标系与采集时间。
