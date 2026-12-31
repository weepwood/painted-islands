# 浮光画屿 · Painted Islands

[**打开交互画廊**](https://weepwood.github.io/painted-islands/) · [场景设计与导出指南](docs/rendering.md) · [部署记录](https://github.com/weepwood/painted-islands/actions/workflows/pages.yml)

用 Three.js、WebGL 2 和 Web Audio 把四幅油画绘制成可交互的笔触粒子。默认镜头进入画中，星空、山脊与近处的水面都由粒子铺到视口四边。缩小可看浮岛全貌。拖动画面绕过《星月夜》的柏树和钟楼，从背坡看村庄的窗灯。按右方向键，笔触会从当前视角升起，聚成云团，再落入修拉的《大碗岛的星期天下午》。

[![《星月夜》四个方向的离屏粒子渲染，依次为 0°、90°、180° 和 270°](docs/starry-night.jpg)](https://weepwood.github.io/painted-islands/)

## 体验

《星月夜》支持水平 360° 环绕，桌面端约 78 万笔组成村庄、柏树、坡地、岩壁、环形远山和星空。背面的结构根据画作风格补绘。其余三幅作品使用可小角度转动的 2.5D 粒子浮雕。四幅作品均可切换到原画视图。

想看村庄背面的灯火，点 360° 旁的「视角」，选择「背坡灯火」，也可以直接按 **3**。选取会停止自动环绕和轮播，恢复默认的沉浸取景，之后仍可拖动和缩放。只想看看预览时，按 Escape 或点面板外即可返回，原来的播放状态会保留。

| 操作 | 功能 |
| --- | --- |
| 360° 按钮或 O | 《星月夜》浮岛自动环绕，24 秒一圈。再按一次停在当前方向 |
| 视角或数字键 1–4 | 《星月夜》浮岛四向取景。依次为正面星空 0°、西侧柏树 90°、背坡灯火 180°、东侧山脊 270° |
| 拖动 | 《星月夜》横向连续旋转，垂直方向调整俯仰。其他画作可小幅转动 |
| A 和 D | 《星月夜》向左或向右转 15°，按住 Shift 每次转 90° |
| 放大后拖动 | 平移画面。按住 Shift 拖动可在放大状态下继续旋转《星月夜》 |
| 滚轮或双指缩放 | 以指针或双指中点为中心放大，最高 2.45 倍。缩至 0.73 可看完整浮岛 |
| 双击或 R | 镜头复位 |
| ← 和 → | 切换画作 |
| V | 浮岛与原画粒子视图互换 |
| G | 浏览全部作品 |
| 空格或播放键 | 启动轮播，暂停或继续当前动画 |
| 转场时拖动底部细线 | 停在对应进度，反复查看笔触运动。按空格继续 |
| 右上角声波按钮 | 开关环境声。默认静音，转场风声与光效使用同一时间曲线 |
| 导入 | 读取本地 JPG、PNG 或 WebP。文件只在当前页面中使用，刷新后清除 |

## 本地运行

使用 Node.js 24 和 npm。浏览器需要支持 WebGL 2。图像、遮罩和字体随项目提供，无需 API 密钥或原始视频。

```sh
git clone https://github.com/weepwood/painted-islands.git
cd painted-islands
npm ci
npm run dev
```

在浏览器里打开终端显示的本地地址。执行 `npm test` 检查分层、三维结构和镜头行为，`npm run build` 生成静态站点，`npm run preview` 预览构建结果。

`npm run offline` 会在本地生成内嵌资源的 `outputs/Painted-Islands.html`。静帧、视频和离线文件按需生成，详见[导出指南](docs/rendering.md#静帧视频与离线导出)。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| [src/starry/](src/starry/) | 《星月夜》的地形、村庄、柏树和环形星空 |
| [src/](src/) | 笔触采样、着色器、镜头、后期、音效及交互 |
| [public/artworks/](public/artworks/) | 四幅画的本地图片 |
| [public/reliefs/](public/reliefs/) | 浮岛的取色图、分层遮罩和深度图 |
| [scripts/](scripts/) | 生成分层、离线打包和逐帧渲染工具 |
| [tests/](tests/) | Node.js 自动化测试 |

## GitHub Pages

[发布工作流](.github/workflows/pages.yml)在提交到 `main` 或向它发起拉取请求时安装依赖、测试并构建。只有 `main` 的成功构建会将 `dist/` 发布到 GitHub Pages。也可以从 Actions 页面手动运行工作流。

在自己的仓库部署时，在 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**。Vite 使用相对路径，可直接在项目子目录加载资源。

## 素材与署名

原画为文森特·梵高的《星月夜》《罗讷河上的星夜》和乔治·修拉的《大碗岛的星期天下午》《翁弗勒尔灯塔》。项目沿用的原画图片来源记录为 Wikimedia Commons。浮岛取色图来自参考视频的局部画面，原视频未随仓库发布。复用图像和衍生素材前请分别核实使用授权。

Three.js、Manrope 和 Cormorant Garamond 的版权与许可信息见 [NOTICES.txt](public/NOTICES.txt)。
