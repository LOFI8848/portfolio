# 海口经济学院 · 总平面图三维沙盘

把学校官网的《总体平面图 Master Plan》还原成写实风格的 WebGL 交互沙盘。

![白天全景](预览-白天全景.png)

## 跑起来

```bash
npm install
npm run dev      # http://127.0.0.1:5188
npm run build    # 产物在 dist/
```

技术栈：Three.js 0.169 + Vite，单页 `index.html` + `main.js`，无后端。
`dist/` 是已构建好的生产版，可直接部署到任意静态托管。

## 布局还原

按总平图 1px ≈ 0.56 m 换算：

- **北侧**：标准田径场
- **中部**：教学行政核心（图书馆 / 行政楼 / 第一教学楼 / 电子信息大楼）
- **南部**：密集宿舍区（南院 / 东院）
- **西侧**：城市道路 + 村落保留地 + 景观湖

## 特性

- 程序化建筑立面窗格 + 夜景窗光
- 水面波纹、实例化植被
- 5 个视角预设切换
- 3 个时段（昼 / 昏 / 夜）
- 图层开关、悬停建筑信息

## 目录

```
index.html          入口
main.js             场景引擎（建筑/道路/植被/水体/时段/交互）
dist/               生产构建产物
预览-白天全景.png    预览图
预览-夜晚全景.png
```

## 踩过的坑

1. **ShapeGeometry 朝向**：在 XY 平面 `rotateX(-π/2)` 会翻转 z，传入世界坐标需取 `-z`，
   否则田径场和湖会镜像错位。
2. **数组当对象读**：建筑数据是数组 `[x,y,w,h,f,type,name]`，却按对象属性 `o.w` 读取 → NaN →
   `BoxGeometry` 半径为 NaN → 建筑全部不渲染。`forEach` 时必须先映射成对象。
3. **旋转顺序**：`rotateOnWorldAxis` 之后再设 `rotation.x` 会覆盖前述旋转（欧拉角重算）——
   必须先设 `rotation.x` 再 `rotateOnWorldAxis`。
4. **夜景地面偏亮**：ACES tone mapping 下，night 时段需把 `grassMat.color` 压到 `0x3a4a58`、
   黄昏压到 `0x9a8f76`，否则夜景地面仍然发亮。

## 性能

SwiftShader 软件渲染约 2.2–2.9 FPS（纯 CPU，不代表真实 GPU 表现）。
树冠 `IcosahedronGeometry` 的 `detail` 从 2 降到 1 提升有限，保留 `detail=1`。

## 验证方式

用 `puppeteer-core` 抓 console 错误（定位到 `computeBoundingSphere` NaN 那类静默失败）。
脚本必须放在项目目录内（`node_modules` 所在），放 `/tmp` 会 `MODULE_NOT_FOUND`。
这套「无头截图 + 控制台抓错」流程对 WebGL 项目很有效。
