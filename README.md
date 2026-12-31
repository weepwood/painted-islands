# 浮光画屿 · Painted Islands

[**打开交互画廊**](https://weepwood.github.io/painted-islands/) · [本地图片 3D 方案与实测](docs/IMPORT_3D_PLAN.md) · [四画三维纵深与验收](docs/DEPTH_PLAN.md) · [多角度对照](outputs/Depth-overview.jpg) · [场景设计与导出指南](docs/rendering.md) · [部署记录](https://github.com/weepwood/painted-islands/actions/workflows/pages.yml)

用 Three.js、WebGL 2 和 Web Audio 把四幅油画绘制成可交互的笔触粒子。默认镜头进入画中，星空、山脊与近处的水面都由粒子铺到视口四边。缩小可看浮岛全貌。拖动画面绕过《星月夜》的柏树和钟楼，从背坡看村庄的窗灯。按右方向键，当前视角里的笔触会沿弧线散开，逐片落成修拉《大碗岛的星期天下午》的草地、阳伞和游人。

画面会根据作品气质加入克制的近景笔触和远景空气透视。星月夜是旋涡流光，大碗岛是点彩光斑，灯塔是海雾横扫，罗讷河是金色波光。静置片刻后镜头才会轻轻呼吸，拖动、缩放或按键会立即让位。页面的画框铭牌、进度线、按钮和弹窗会随作品切换深蓝金、绿金、海雾青铜或金蓝主题。粗指针设备使用更小的前景实例预算，减少动态效果会关闭这些运动。

[![《星月夜》四个方向的离屏粒子渲染，依次为 0°、90°、180° 和 270°](docs/starry-night.jpg)](https://weepwood.github.io/painted-islands/)

## 体验

建景较慢时，页面会提示正在准备哪一幅画。遮罩、原图加载失败或无法启动 WebGL 2 时，可以重试、直接看静态原画或从画廊切换作品。重试仍失败会自动展示静态原画，内置 JPG 损坏时改用独立缩图。静态浏览保留切画、轮播、画廊和本地导入。点「重试浮岛」或按 **V** 可尝试恢复粒子视图。

四座浮岛和本地导入都支持水平 360° 环绕。拖过《大碗岛》的阳伞，可以看见身后的游人、河岸和帆船。绕到《翁弗勒尔灯塔》的侧面，可以从木桩间望向海面。俯看《罗讷河上的星夜》，岸灯、平铺水面的金光、泊船和岸边的两个人各在不同距离。画作背面的景物按原作风格补绘。按 **V** 可以随时切回原画粒子。

想看村庄背面的灯火，点 360° 旁的「视角」，选择「背坡灯火」，也可以直接按 **3**。选取会停止自动环绕和轮播，恢复默认的沉浸取景，之后仍可拖动和缩放。只想看看预览时，按 Escape 或点面板外即可返回，原来的播放状态会保留。

| 操作 | 功能 |
| --- | --- |
| 360° 按钮或 O | 当前浮岛自动环绕，24 秒一圈。再按一次停在当前方向 |
| 视角或数字键 1–4 | 当前浮岛四向取景。依次为 0°、90°、180°、270°，预览随画作切换 |
| 拖动 | 浮岛横向连续旋转，垂直方向调整俯仰。原画模式保留小幅转动 |
| A 和 D | 向左或向右转 15°，按住 Shift 每次转 90° |
| 放大后拖动 | 平移画面。按住 Shift 拖动可在放大状态下继续旋转浮岛 |
| 滚轮或双指缩放 | 以指针或双指中点为中心放大，最高 2.45 倍。缩至 0.73 可看完整浮岛 |
| 双击或 R | 镜头复位 |
| ← 和 → | 切换画作 |
| V | 浮岛与原画粒子视图互换 |
| G | 浏览全部作品 |
| 空格或播放键 | 启动轮播，暂停或继续当前动画。按钮获得键盘焦点时，空格操作该按钮 |
| 转场时拖动底部细线 | 停在对应进度，反复查看笔触运动。按空格继续。选回出发画可以原路倒放。日景 2.15 秒，夜景旋涡 2.3 秒，原画 1.15 秒，入夜 2.1 秒，减少动态时淡化 0.32 秒 |
| 右上角声波按钮 | 开关环境声。默认静音，转场风声与光效使用同一时间曲线 |
| 导入 | 读取本地 JPG、PNG 或 WebP 并进入三维浮岛。图片只在当前页面中使用，刷新后清除 |

## 把自己的图片变成浮岛

点右上角的导入按钮，选择一张图片。默认镜头会裁切画面铺满视口。先按 **A** 或 **D** 转 15° 看前后景错开，再按 **2** 看侧面、**3** 看推绘的背面。缩到 **0.73** 看岛沿和整体纵深。按 **V** 可在完整原画粒子与浮岛之间切换。

这套自动估深适合轮廓清楚、主体与背景有色差的图片。人物、建筑和地面按图像线索分层，被挡住的部分从相邻区域补色。单图无法确定真实距离和背面，细线、倒影和复杂纹理有时会分到错误的层。无需下载模型，离线 HTML 可直接导入。单个文件上限 64 MiB、4800 万像素。页面保留缩小后的副本，累计上限 64 MiB。

[四幅原作重新导入的六个视角](outputs/Import-paintings.jpg) · [风景、人物、建筑与抽象图](outputs/Import-examples.jpg) · [内置河面与灯束](outputs/Import-light.jpg)

## 环绕与切画对照

[大碗岛的九个机位](outputs/View-garden.jpg) · [伞下人物](outputs/View-figures.jpg) · [灯塔](outputs/View-beacon.jpg) · [罗讷河](outputs/View-river.jpg) · [星月夜](outputs/View-starry.jpg)

[粒子转场关键帧](outputs/Transition-keyframes.jpg) · [旧版与新版对照](outputs/Transition-comparison.jpg) · [环绕审计](docs/VIEW_QUALITY_PLAN.md) · [转场取舍](docs/TRANSITION_PLAN.md)

## 本地运行

使用 Node.js 24 和 npm。粒子视图需要 WebGL 2。图像、遮罩和字体随项目提供，无需 API 密钥或原始视频。

```sh
git clone https://github.com/weepwood/painted-islands.git
cd painted-islands
npm ci
npm run dev
```

在浏览器里打开终端显示的本地地址。执行 `npm test` 检查分层、三维结构和镜头行为，`npm run build` 生成静态站点，`npm run preview` 预览构建结果。

`npm run offline` 会在本地生成内嵌资源的 `outputs/Painted-Islands.html`。构建两种版本后，运行 `npm run check:artifacts` 检查离线引用、内嵌资源和体积预算。在站点地址或离线 HTML 路径后加 `?profile=1`，打开控制台查看每次建景及首次绘制提交的分段耗时。

执行 `npm run depth` 并按终端提示打开本地导出页，可重新渲染四幅画各五个机位并查看测量结果。执行 `npm run quality` 可按新机位导出 36 张环绕图和 28 张切画帧。静帧、视频和离线文件按需生成，详见[导出指南](docs/rendering.md#静帧视频与离线导出)。

## 项目结构

[2026-12-31 项目审查与下一轮建议](docs/REVIEW_2026-12-31.md) 汇总了两档建景与渲染实测、已知风险、测试盲区和工程化优先级。

| 路径 | 内容 |
| --- | --- |
| [src/import/](src/import/) | 本地图读取、估深、三维采样、补绘与视角预览 |
| [src/starry/](src/starry/) | 《星月夜》的地形、村庄、柏树和环形星空 |
| [src/worlds/](src/worlds/) | 三座河海浮岛的地形、水面、建筑、树木、人物、船和穹顶 |
| [src/](src/) | 笔触采样、着色器、镜头、后期、音效及交互 |
| [public/artworks/](public/artworks/) | 四幅画的本地图片 |
| [public/fallback/](public/fallback/) | 原图损坏时使用的四幅独立缩图 |
| [public/reliefs/](public/reliefs/) | 浮岛的取色图、分层遮罩和深度图 |
| [scripts/](scripts/) | 生成分层、离线打包和逐帧渲染工具 |
| [tests/](tests/) | Node.js 自动化测试 |

## GitHub Pages

[发布工作流](.github/workflows/pages.yml)在提交到 `main` 或向它发起拉取请求时安装依赖、测试并构建。只有 `main` 的成功构建会将 `dist/` 发布到 GitHub Pages。也可以从 Actions 页面手动运行工作流。

在自己的仓库部署时，在 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**。Vite 使用相对路径，可直接在项目子目录加载资源。

## 素材与署名

原画为文森特·梵高的《星月夜》《罗讷河上的星夜》和乔治·修拉的《大碗岛的星期天下午》《翁弗勒尔灯塔》。项目沿用的原画图片来源记录为 Wikimedia Commons。《星月夜》还使用参考视频的局部画面。其余三幅旧视频分层保留供对照，原视频未随仓库发布。复用图像和衍生素材前请分别核实使用授权。

Three.js、Manrope 和 Cormorant Garamond 的版权与许可信息见 [NOTICES.txt](public/NOTICES.txt)。
