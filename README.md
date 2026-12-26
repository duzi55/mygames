# 林间集 · 程序化风格化自然素材库与实时三维场景集

![溪畔营地](library/thumbs/camp.webp)

基于 **Three.js + WebGL 2** 的程序化风格化自然素材库与实时三维场景集。无需外部贴图包或预烘焙光影，全部树木、草地、山石、水流、白狼与山门建筑均由程序化几何与自定义着色器实时绘制，支持 360° 手动拖光、昼夜切换、风场控制、四季变换与自由漫游。

全项目优先考虑玩家在正常游戏尺度下看到的画面，沿实际路线检查从远望到近看的变化。微缩景观和白底素材展示可保留为辅助预览。

- **在线体验**：[打开场景集](https://duzi55.github.io/mygames/) · [浏览素材库](https://duzi55.github.io/mygames/#assets/tree)
- **核心文档**：[架构与演进规划](ARCHITECTURE.md) · [光源与素材接入](LIGHTING.md) · [性能预算与实测](PERFORMANCE.md) · [视觉参考](REFERENCES.md) · [开发协作约定](AGENTS.md)

## 源码导航

| [运行核心](src/core) | [光照](src/lighting) | [生态环境](src/environment) | [相机](src/camera) | [共享材质](src/materials) | [场景](src/scenes) | [交互界面](src/ui) |
| --- | --- | --- | --- | --- | --- | --- |
| 渲染与释放 | 主光与阴影 | 地形、风和水 | 自由与自动 | 笔触与着色 | 布局与行为 | 输入与取景 |

[分类生成器](library/builders) 和 [共享模型](library/models) 同时服务素材预览与场景。新增场景、素材和离线入口请按[目录约定](ARCHITECTURE.md)执行。

## 场景一览

| 场景 | 亮点 | 在线直达 |
| --- | --- | --- |
| **巨木森径** (`giants`) | 第一人称红杉林道漫步、空气透视、生境地被与蕨苔岩 | [进入场景](https://duzi55.github.io/mygames/scenes/giants.html) · [实拍图集](docs/giants/portrait.jpg) |
| **长风海岸** (`coast`) | 沿海岸走近浪线，观察远海、涌浪、白沫与退水后的湿沙 | [场景源码](src/scenes/coast/index.js) |
| **四季山门** (`shrine`) | 春花/夏荫/秋枫/冬雪实时平滑换季、唐破风山门与夜间暖灯 | [进入场景](https://duzi55.github.io/mygames/scenes/shrine.html) |
| **溪畔营地** (`camp`) | 风格化溪流、暖光帐篷、跳动篝火、灯串与连绵草甸 | [进入场景](https://duzi55.github.io/mygames/scenes/camp.html) |
| **秋日森径** (`forest`) | 32 株多树种批量种植、白狼自主探索与跟随漫步 | [进入场景](https://duzi55.github.io/mygames/scenes/forest.html) |
| **风格化的树** (`trees`) | 橙叶白桦与青松双树形态、枝层与风动观察 | [进入场景](https://duzi55.github.io/mygames/scenes/trees.html) |
| **麦田林缘** (`hedgerow`) | 沿小径接近田埂灌丛和树林，观察同一株植被的三档细节 | [进入场景](https://duzi55.github.io/mygames/scenes/hedgerow.html) |
| **麦坡林缘** (`grove`) | 在同一机位观察三档植被，放大坡顶并拖动分隔线对照原件 | [进入对照](https://duzi55.github.io/mygames/scenes/grove.html) · [同场对照图](docs/grove/compare.webp) |
| **溪石与草** (`meadow`) | 削面苔岩、河道笔触与动态水流高光 | [进入场景](https://duzi55.github.io/mygames/scenes/meadow.html) |

| ![四季山门](library/thumbs/shrine.webp) | ![巨木森径](docs/giants/landscape.jpg) | ![秋日森径](library/thumbs/forest.webp) |
| :---: | :---: | :---: |
| 四季山门 | 巨木森径（WebGL 实拍） | 秋日森径 |

## 核心特性

- **统一手绘渲染风格**时，以成组的色块和笔触塑造体积，结合色板查表（`DataTexture`）与世界空间法线表现冷暖变化。
- **实时动态光照系统**：所有场景与 3D 素材接入同一套太阳方向、昼夜天空色、实时深度阴影图以及最多 5 组局部点/线光源（灯笼、帐篷、篝火），可随时拖动太阳验证五向受光与投影。
- **62 件素材**包含树木、花草与草地刷、白狼、山石与水体、露营道具、流云与动态云层、山门建筑、[山城建筑](presets/风格化的房屋/README.md)及 3 首场景纯音乐。
- **59 件三维素材**各有近、中、远三张[分级缩略图](library/levels/README.md)。打开单件预览，可以在同一机位和光照下切换三档，旋转、俯视、拖动太阳、调参、换种子和导出 JSON 配方。
- **多角度远景贴图**覆盖 18 种树和田埂灌丛。构建时从每件原素材采集笔触、法线和深度，场景实时计算光照与投影。在单件预览中点「贴图」，或[拖动分隔线对照原远景](https://duzi55.github.io/mygames/scenes/grove.html#impostor)。
- **网页按需加载**图库、共享 3D 运行时、9 个独立场景（`js/scenes/*.js`）、8 个三维分类（`js/assets/*.js`）以及每件素材的中景和远景（`js/levels/*.js`）。构建期间校验模块依赖。详见[架构说明](ARCHITECTURE.md)。

## 快速开始

需要 Node.js 22 或更高版本：

```sh
npm ci
# 首次构建需本地 Chrome 或 Chromium，可用 CHROME_BIN 指定路径
npm run build         # 校验索引并构建模块化站点至 dist/
npm run preview       # 启动本地预览服务 (http://127.0.0.1:4173/)
npm test              # 运行 Playwright 浏览器回归测试
npm run test:levels   # 检查全部三维素材的形状、光照和绘制量
```

- **构建 GitHub Pages 产物**：`npm run build:web`（自动由 `.github/workflows/mygames-pages.yml` 部署 `dist/`）。
- **按需生成单文件离线包**：`npm run build:offline`（输出到 `dist-offline/index.html`，也可传场景 ID 如 `node scripts/offline.mjs shrine giants` 生成独立离线场景页；离线大文件不纳入 Git 主线追踪）。
- **刷新素材/场景缩略图与封面**：
  ```sh
  node scripts/thumbs.mjs tree.apple   # 不带参数更新全部缩略图
  node scripts/cover.mjs
  npm run build
  ```
- 测试脚本可通过 `CHROME_BIN` 指定本地 Chrome/Chromium 路径，未安装时可执行 `npx playwright install chromium`。

## 场景交互说明

- 全部场景均可点击**自由视角**或按 `F` 切换。桌面用 `WASD` 移动、鼠标环顾、`Q`/`E` 升降、`Shift` 加速。触屏用摇杆平移、拖动环顾。按 `Home` 或双击复位，按 `Esc` 或 `F` 返回原视角。
- **手动打光**：点击右上角时间 →「手动打光」可拖动太阳方向，双击复位；时间滑杆独立控制昼夜。
- **四季山门**：右上角「春、夏、秋、冬」平滑切换季节（约 1.4 秒，保持机位与手动光向不变），支持「阶前仰望 / 回到全景」。
- **巨木森径**：默认沿红杉林道漫步，滚轮、`W`/`S` 或底部进度条控制前后位置，按 `H` 进入纯净取景模式。
- **长风海岸**从高处望向海湾。按 `W` / `S`、滚轮或拖动底部进度条前后移动，在约 95% 处沿岸看浪，拉到终点可站在水边看退潮。
- **纯净取景与配乐**：按 `H` 或点击取景框按钮隐藏全部界面（轻点画面、`H` 或 `Esc` 恢复）；左上角唱片可切歌、拖动进度与调节音量（每个场景独立记忆配置）。

## 作为素材库复用

[房屋与塔楼生成指南](presets/风格化的房屋/README.md)提供六种建筑预设、可复制的生成指令和配方示例。运行 `node scripts/render-house.mjs house.farm` 可在 `dist-offline/houses/` 生成石屋样张和 JSON 配方。

### 加载任意素材

从 [library/create.js](library/create.js) 导入 `createAsset`，按分类懒加载生成器并返回 `{root, bounds, recipe, update, dispose}`：

```js
import {createAsset} from './library/create.js'

const apple = await createAsset('tree.apple', {height: 4, radius: 1.8, fruit: 28, seed: 891})
apple.root.position.set(2, 0, -1)
scene.add(apple.root)
// 动态素材每帧调用 asset.update?.(seconds, camera)
// 移除时调用 asset.dispose()
```

全部素材 ID、参数范围、缩略图路径与场景引用关系由构建自动同步至 [library/manifest.json](library/manifest.json)，配置源在 [library/catalog.js](library/catalog.js) 与 [library/scenes.js](library/scenes.js)。

### 将潮汐海岸接到已有地形

[潮汐海岸](src/environment/coast.js)（`nature.coast`）可独立使用。默认提供远海、近浪和一段延伸到岸上 1.25 个单位的潮间带。海平面位于局部坐标 `y = 0`，沿 X 轴延伸，向 −Z 出海。`shore(x)` 返回海岸线的 Z 坐标。已有沙滩时，给海面传入相同的高程函数，设 `sand: false` 保留原地形。

```js
import {createAsset} from './library/create.js'

const shore = x => .4 * Math.sin(.8 * x)
const height = (x, z) => .07 * (z - shore(x))
const sea = await createAsset('nature.coast', {swell: 1, speed: 1, seed: 7321},
  {shore, height, sand: false})
scene.add(sea.root)
// 渲染前调用 sea.update(seconds, camera)，离场时调用 sea.dispose()
```

[长风海岸](src/scenes/coast/index.js)按每单位 4 米设置步行视角。远处在稀疏网格上采样笔触贴图，走近时按相机与海岸各段的距离增加几何细节。素材库使用 `{preview: true}` 预览一小段浪线。网页构建后运行 `node scripts/check-coast.mjs`，单文件构建 `npm run build:offline -- coast` 后可加 `--offline` 复测。

### 使用同一素材的中景和远景

在目录登记新素材后，运行 `npm run build` 即可生成三档预览和中、远景三维数据。原有 `createAsset` 仍然加载原件。展示列表可读取索引条目的 `thumbnails.near`、`thumbnails.middle` 和 `thumbnails.far`。需要旋转、换光或投影时，调用下面的接口。

```js
import {createThumbnail} from './library/create.js'

const pine = await createThumbnail('tree.pine', 'far', {wind: 0})
scene.add(pine.root)
// 可以把 'far' 换为 'middle' 或 'near'，三档共用种子和坐标原点。
// 移除时调用 pine.dispose()
```

场景自行决定何时请求某一档。缩略系统不会监听全局相机或注册地图事件。详见[生成规则、性能边界和新素材接入](library/levels/README.md)。

若清单中有 `impostor` 字段，还可以用 `await createThumbnail('tree.pine', 'impostor', {wind: 0})` 取多角度贴图。每棵树或每丛灌木用两个三角形。一段灌木一次提交，树种相同的实例共用图集。需将根对象交给场景的 `treeShadows` 收集器，以便遮挡和投影随太阳转动。

### 在麦坡上对照近、中、远景

[麦坡林缘](https://duzi55.github.io/mygames/scenes/grove.html)固定镜头和种子，关闭风动。三棵橙叶白桦距镜头约 11.8、29.2 和 77.6 米。默认使用游戏中的自动分档。点击「放大坡顶」再点「原件对照」，拖动分隔线或用左右方向键查看同一片树冠的差别。放大只裁切原画面，远景树会保持原档位。可以切换光照和档位，或保存 1920 × 1080 的 PNG。

点击「远景贴图」会自动进入[远景对照](https://duzi55.github.io/mygames/scenes/grove.html#impostor)。左侧沿用原来的自动分档，右侧仅把完全处在远景档的 13 棵树和 133 丛灌木换成多角度贴图。近景、中景以及两档交界处沿用同一批模型。切换时刻可以观察亮面和地面投影。再次点击「远景对照」可查看右侧整幅画面。

![麦坡林缘原远景模型与多角度贴图，对照坡顶树冠和田埂灌木](docs/grove/impostors.webp)

从[漫步入口](https://duzi55.github.io/mygames/scene.html?preset=grove)可沿同一条路走近树木。运行 `npm run build:offline -- grove` 可导出独立对照页 `dist-offline/scenes/grove.html`。网页和离线目录分别用 `node scripts/check-grove.mjs` 和 `node scripts/check-grove.mjs --offline` 验证。

### 接入共享主光与实时阴影

```js
import {light, setHour, setSunDirection} from './src/lighting/light.js'
import {treeShadows} from './src/lighting/shadows.js'

const shadows = treeShadows(renderer)
light.enabledForest.value = 1
shadows.attach(scene, 32)
setHour(9)
setSunDirection({x: 1, y: 0.8, z: -0.3})

// 每帧渲染前调用（光向与变换未变时自动复用深度图）
shadows.update()
renderer.render(scene, camera)
```

局部光源（灯笼、帐篷、篝火）接入见 [LIGHTING.md](LIGHTING.md#局部光源)。

### 动态云层

在「天气 → 云雾」选择素材，拖动太阳可以查看一片云内部的遮光。打开「自动聚散」可观察成云和消散。阴影浓度调到 0% 时使用单一颜色，轮廓和聚散继续变化，昼夜统一改变色温。35% 可保留浅阴影，100% 显示完整的明暗层次。浓度大于零时，可用云层厚度改变透光量。换种子保留这些参数。旧的 `sky.cloud` 继续用于场景里的拖动送风。

| 素材 | 编号 | 初始种子 | 跨度 | 初始阴影浓度 |
| --- | --- | ---: | ---: | ---: |
| 晴日积云 | `sky.cumulus` | 4729 | 3.6 km | 75% |
| 阔笔积云 | `sky.swept` | 1307 | 4.8 km | 95% |
| 天际层云 | `sky.stratus` | 578 | 7.2 km | 70% |
| 素白浮云 | `sky.fair` | 2108 | 1.8 km | 0% |
| 随风碎云 | `sky.fractus` | 6132 | 3.2 km | 35% |
| 羽状卷云 | `sky.cirrus` | 1827 | 6.4 km | 20% |

晴日积云用厚涂色块表现前后叠压的云峰。阔笔积云用宽笔扫出亮面，笔向随云团弯曲，触及外轮廓时收短。两种画法可分别调用，也可以在同一片天空里统一选择。每片云使用一张三维密度场计算实时内部遮光。当前没有向地面或其他独立云片投影。

```js
import {createAsset} from './library/create.js'
import {skyCamera} from './library/cloud-sky.js'

const cloud = await createAsset('sky.swept', {seed: 1307, cloudShade: .35})
cloud.root.position.set(-750, 506, -8670)
cloudScene.add(cloud.root)
const far = skyCamera(camera)

function drawSky(seconds) {
  skyCamera(camera, far)
  cloud.update(seconds, far, {
    wind: .3, coverage: 1, velocity: {x: 7, z: -1.5}
  })
  renderer.render(cloudScene, far)
}
// 离开时调用 cloud.dispose()
```

`cloudSpan` 以千米输入，模型单位为米，原点在云底中央。透视场景先用独立远景相机画云，再清深度画近景，避免公里外的笔触争抢深度。要按温度、露点、抬升和高空冰湿度生成整片天空，请看[天气配置、分层渲染与观测依据](docs/clouds.md)。用 `npm run test:clouds` 检查云形、受光、动态、天气条件和资源回收。

### 草地地形刷

[金穗长草甸](src/environment/golden-ears.js)（`plant.golden-ears`）在「花草 → 地被」中单独收录。用 `createAsset('plant.golden-ears', {earHeight:.21, sowing:1, seed:932, wind:.25})` 生成带交错麦粒和短芒的麦丛。可分别调节穗高、播种密度、种子和风力。

[金芒野草](src/environment/golden-awns.js)（`plant.golden-awns`）可在「花草 → 地被」中单独预览。用 `createAsset('plant.golden-awns', {grassHeight:.29, sowing:1, seed:407, wind:.25})` 生成一片金色长草。草高、播种密度和种子控制株形与分布，风力调为零时静止。

[src/environment/grassland.js](src/environment/grassland.js) 提供 `windGrass`（逐叶弯曲风草地）与 `meadowWash`（大面积起伏草甸）两种 WebGL 2 实例化地被刷，配合 [src/environment/habitat.js](src/environment/habitat.js) 按树冠开阔度与地形权重控制生境分布：

```js
import {meadowWash} from './src/environment/grassland.js'

const field = meadowWash({seed: 961, fusion: .85})
const grassY = field.surface(floorY, cover)
// 生成地面网格后交给刷子绘制地表笔触并播撒草簇
field.paintGround(groundMesh)
const updateGrass = field.sow({bounds: [-20, -40, 20, 29], floorY: grassY, mask: cover})
// 在每帧相机更新后调用 updateGrass(eye)
```

更多场景技术细节见 [presets/风格化的树/README.md](presets/风格化的树/README.md) 与 [docs/giants/](docs/giants/)。

## 来源与许可

- 程序化树木、草地、白狼、水体、岩石与山门建筑均由本项目着色器与几何生成器原创实现。
- 四件露营木制道具（独轮车、橡木桶、木柴堆、小水桶）基于 Kay Lousberg 的 [KayKit Medieval Hexagon Pack 1.0](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0)（[CC0 1.0](library/kaykit/LICENSE.txt)），经 [library/kaykit/paint.js](library/kaykit/paint.js) 重绘为营地手绘材质。
- 场景纯音乐（`music.steps`、`music.brook`、`music.leaves`）由 Sound 生成；字体子集 Ma Shan Zheng 遵循 [SIL OFL](library/ui/OFL.txt)；Three.js 遵循 MIT 许可。
