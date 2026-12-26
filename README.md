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
| **金穗原野** (`golden-field`) | 穿过长穗麦田和草沟，走向海湾与红瓦山城。默认自由视角，保留自动漫步 | [进入场景](https://duzi55.github.io/mygames/scenes/golden-field.html) · [场景源码](src/scenes/golden-field/index.js) · [实拍](library/thumbs/golden-field.webp) |
| **巨木森径** (`giants`) | 第一人称红杉林道漫步、空气透视、生境地被与蕨苔岩 | [进入场景](https://duzi55.github.io/mygames/scenes/giants.html) · [实拍图集](docs/giants/portrait.jpg) |
| **长风海岸** (`coast`) | 沿海岸走近浪线，观察远海、涌浪、白沫与退水后的湿沙 | [场景源码](src/scenes/coast/index.js) |
| **四季山门** (`shrine`) | 春花/夏荫/秋枫/冬雪实时平滑换季、唐破风山门与夜间暖灯 | [进入场景](https://duzi55.github.io/mygames/scenes/shrine.html) |
| **溪畔营地** (`camp`) | 风格化溪流、暖光帐篷、跳动篝火、灯串与连绵草甸 | [进入场景](https://duzi55.github.io/mygames/scenes/camp.html) |
| **秋日森径** (`forest`) | 32 株多树种批量种植、白狼自主探索与跟随漫步 | [进入场景](https://duzi55.github.io/mygames/scenes/forest.html) |
| **风格化的树** (`trees`) | 橙叶白桦与青松双树形态、枝层与风动观察 | [进入场景](https://duzi55.github.io/mygames/scenes/trees.html) |
| **麦田林缘** (`hedgerow`) | 沿小径接近田埂灌丛和树林，观察同一株植被的三档细节 | [进入场景](https://duzi55.github.io/mygames/scenes/hedgerow.html) |
| **溪石与草** (`meadow`) | 削面苔岩、河道笔触与动态水流高光 | [进入场景](https://duzi55.github.io/mygames/scenes/meadow.html) |

| ![四季山门](library/thumbs/shrine.webp) | ![巨木森径](docs/giants/landscape.jpg) | ![秋日森径](library/thumbs/forest.webp) |
| :---: | :---: | :---: |
| 四季山门 | 巨木森径（WebGL 实拍） | 秋日森径 |

## 核心特性

- **统一手绘渲染风格**时，以成组的色块和笔触塑造体积，结合色板查表（`DataTexture`）与世界空间法线表现冷暖变化。
- **实时动态光照系统**：所有场景与 3D 素材接入同一套太阳方向、昼夜天空色、实时深度阴影图以及最多 5 组局部点/线光源（灯笼、帐篷、篝火），可随时拖动太阳验证五向受光与投影。
- **67 件素材**包含树木、花草与草地刷、白狼、手绘地表与土径、山石与水体、露营道具、流云与动态云层、山门建筑、[山城建筑](presets/风格化的房屋/README.md)及 6 首场景纯音乐。
- **61 件三维素材**各有近、中、远三张[分级缩略图](library/levels/README.md)。打开单件预览，可以在同一机位和光照下切换三档，旋转、俯视、拖动太阳、调参、换种子和导出 JSON 配方。
- **多角度远景贴图**覆盖 18 种树和田埂灌丛。构建时从每件原素材采集笔触、法线和深度，场景实时计算光照与投影。在单件预览中点「贴图」。
- **网页按需加载**图库、共享 3D 运行时、9 个独立场景（`js/scenes/*.js`）、8 个三维分类（`js/assets/*.js`）以及每件素材的中景和远景（`js/levels/*.js`）。构建期间校验模块依赖。详见[架构说明](ARCHITECTURE.md)。

## 快速开始

需要 Node.js 22 或更高版本：

```sh
npm ci
# 首次构建需本地 Chrome 或 Chromium，可用 CHROME_BIN 指定路径
npm run build         # 校验索引并构建模块化站点至 dist/
npm run preview       # 启动本地预览服务 (http://127.0.0.1:4173/)
npm test              # 运行 Playwright 浏览器回归测试
npm run test:golden   # 从素材库打开金穗原野，检查自由视角、触摸、沿路漫步和光照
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

### 金穗原野

网页入口为 `#scene/golden-field` 或 `scenes/golden-field.html`。运行 `npm run build:offline -- golden-field` 可额外得到含场景切换的离线页。场景默认 09:00，自由视角起步，无配乐。

- 用 WASD 移动，拖动鼠标环顾，按住 Shift 加速。Q 下降，E 上升，Home 回到本次接管的位置。手机以左手摇杆移动、右手拖动画面环顾，用上下箭头升降。
- F 在自由视角和小径漫步间切换，H 隐藏或恢复界面。沿径漫步可以用进度条定位，从任意位置再次进入自由视角。
- 沿路下降，越过断续的灌木田界便到农舍，继续沿石阶走进城门。面向山城时从农舍前左转，穿过田埂，沿草沟下坡可到海湾。

[种植器](src/environment/wheat-field.js) 复用素材库 `plant.golden-ears` 的穗形、叶面和颜料，`plant.golden-awns` 仍作为另一种长草独立保留。[田块](src/scenes/golden-field/country.js) 决定地表底色、局部倒伏和留草地带。麦秆沿世界风场摆动，设置无风可静看。近处能分辨单穗和折叶，中远处的[麦丛](src/environment/grain-stands.js)由弯曲、有厚度的交叉笔触组成，从侧面和上方都能看到高低。草沟、树根和路边各自留出草本生长带。

从小路下到第一间木棚，向左前方穿过矮篱，就能走到城墙下的果林。站在果林边往回看，可以比较脚边的坡草、田埂和远处的麦浪。

城墙下的[草坡](src/scenes/golden-field/pasture.js)复用金芒野草的笔触和低矮的连绵草甸。远处每丛草有三个方向的带纹理曲面。走近后，弧度和独立长叶逐渐显现。草冠与地表共用根点，转身和停下时草叶保持朝向。田埂以内留下矮草和荆棘，越过篱带才种高麦。

栎树、圆柏、苹果树和田埂灌丛使用[多角度植被贴图](library/levels/README.md)。远处从相邻角度采样深度、色板和法线，按场景光照着色。接近时提前加载枝叶，在同一位置逐渐交叠到中景与原件。树的投影固定使用同一套简化树冠与枝干，光向变化时重新计算。

### 手绘地表与土径

在「地形与山水 → 地形刷」可分别打开 [手绘地表](src/environment/terrain.js)（`nature.painted-ground`）和 [手绘土径](src/environment/painted-trail.js)（`nature.painted-trail`）。

**先看地形**

手绘地表默认展示 72 米的金色旷野。样地跨度可调到 8 至 160 米，也可以切换成林间草坡。拖动转向，用滚轮或双指拉近。把短草点缀调成 0，可单独检查底色与坡面的笔触。风力默认为 0。

| 观看距离 | 地表上的内容 | 调整方法 |
| --- | --- | --- |
| 脚边 | 土色与草色的交界、断笔、独立草丛和石根接触色 | 调整土色占比、路宽与两边草密度 |
| 坡面 | 依据局部坡度转向的宽笔，疏密成组的短草 | 调整笔触大小与短草点缀 |
| 远处 | 保留丘陵上的大片赭黄、橄榄色或绿色，把过细的纹理交给多级纹理过滤 | 用同一张地表拉远检查，避免移动相机时重新撒草 |

地形、场景草甸和路径共享局部坐标。密草与麦田可用 `trail.clearance` 划出留白，避免整片地按相同密度播种。给建筑基脚、石块和灌丛加土色时可调用 `ground.underpaint?.(x,z,radius)`，半径用地形局部单位。此笔只有接触处的颜色，正式阴影由场景主光投射。

**再画路线**

打开手绘土径，点「刷路」后在坡面拖动。第一笔替换示例，接着可以补画分岔，松手后生成两侧草簇。点「完成」恢复转动和缩放。支持触屏、撤回、清空和恢复默认。左右按每笔从起点到终点的行进方向区分，转动相机不会交换两边。路宽按水平投影计量，可调 0.35 至 3 米。两边草密度各为 0 至 100%，风力为 0 时停止自然摆动。

三种路径样式共用路线。切换时保留路宽、左右草密度和种子，每块地表上的多笔路线一起切换。

| 样式 | 配方编号与代码 | 用途 |
| --- | --- | --- |
| 麦田土径（默认） | 0 · `wheat` | 大块浅赭和沙色交叠，碎石与干笔穿过草缘 |
| 林下苔径 | 1 · `woodland` | 冷褐碎石、苔色和蕨草，分散的短笔触 |
| 原野浅径 | 2 · `downland` | 金黄地表上的浅色土路，尘土与枯草接入远坡 |

点「下载配方」保存路线和参数，在另一台设备或下次打开时点「导入」选择这个 JSON。导入后可继续补画，撤回一次可还原导入前的路径和参数。文件保存在本地。默认示例和自画路线都会导出 `paths`，每一笔是一串有序的 `[x, z]` 坐标。场景复用时将路线和地形放在相同的局部 XZ 坐标系里，`metresPerUnit` 表示每个场景单位对应的米数，默认为 1。

```js
import {paintedTerrain} from './src/environment/terrain.js'
import {paintedTrail} from './src/environment/painted-trail.js'

const ground = paintedTerrain({
  bounds: [-4, -4, 4, 4], segments: [96, 96],
  floorY: (x, z) => .24 * Math.sin(x - .4*z),
  groundStyle: 0, strokeScale: 1, ochre: 34, shortGrass: 0, seed: 712
})
scene.add(ground.mesh)
const paths = [[[1, 4], [0, 2], [-1, 1], [-.5, -1], [1, -4]]]
const trail = paintedTrail(ground, paths, {trailWidth: 1.2, leftGrass: 45, rightGrass: 86})
// 也可传入已画的配方 paintedTrail(ground, saved.paths, saved.params)
trail.setParams({trailWidth: .9, leftGrass: 0})
trail.setPaths([...paths, [[-1, 1], [-3, .25], [-4, -1]]])
trail.setStyle('woodland')  // 切回麦田土径用 'wheat'
const spot = trail.pointAt(.45, .7)  // 沿路径走到 45%，向右偏 0.7 米
shadows.attach(scene, 14)
```

- 复用远坡时给 `paintedTerrain` 传入 `{groundStyle:1, plotSize:72, shortGrass:58}`，再用 `trail.setStyle('downland')`。样地跨度按 X 轴换算米数。场景若已有自己的比例，显式设置 `metresPerUnit` 优先。场景省略两者时，每个局部单位为 1 米。
- 已有高度网格可直接用 [terrainMaterial](src/materials/terrain.js)，传入同一份 `bounds`、`floorY` 和 `metresPerUnit`。复用刷路时提供 `{mesh, bounds, metresPerUnit, heightAt}`，让 `heightAt(x,z)` 返回实际三角面上的局部高度，地形范围外返回 `null`。地形函数应能在地块外延一小段距离，供跨越边缘的宽笔取样。
- `trail.pointAt(fraction, offset)` 按笔画顺序累计水平长度，不计算两笔之间的空隙。偏移按米计，左负右正，返回地形局部三维坐标，空路线和地形外返回 `null`。沿路运镜时使用连续的单笔路线。
- `trail.clearance(x,z)` 返回到路缘的有符号水平距离，单位为米，路内为负。这个查询用于附近的植被避让，超过距路中线 2.6 米的范围后取饱和值。交叉处按最近一笔的路段判断。
- 同一地表用一个土径图层容纳多笔。调整路径或草丛分布后重新调用场景的 `shadows.attach`，移动太阳和相机时只需正常更新光影。清空路线用 `trail.setPaths([])`，卸下整层用 `trail.dispose()`。整体销毁地形时也可直接 `disposeObject(ground.mesh)`。
- 先运行 `npm run build`，再用 `node scripts/check-trail.mjs` 验证素材库操作、配方复用、单侧清空、交叉口与坡面贴合。

**扩展新的路面画法**

1. 在 [trail-styles.js](src/environment/trail-styles.js) 末尾追加样式，指定唯一的 `key` 和中文名。保持已有顺序，配方中的 `pathStyle` 编号从 0 开始。素材库菜单和清单会读取同一份定义。
2. 分别设定土底、踩踏面、草缘、外围地表和石屑的色板，再指定主笔角度、散布、笔触尺度、边缘起伏和石屑量。草丛高度、叶色、草种比例独立调整，无需改路线计算。
3. [trail-paint.js](src/materials/trail-paint.js) 按每笔的落点选色，再把整笔画到地表。对已有自定义曲线的场景也可直接调用 `trailInk`，用 `site(x,z)` 提供到边界的有符号局部距离 `edge`、干土地表权重 `dry` 和可选的落叶比例 `litter`。返回 `null` 可跳过落点。`stoneAt` 给出石屑位置，`scumble(x,z,h)` 让真实草根与底色衔接。统一由场景光源处理明暗和投影。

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
- 场景纯音乐（`music.steps`、`music.brook`、`music.leaves`、`music.wheat-steps`、`music.shells`、`music.pine-wind`）由 Sound 生成。字体子集 Ma Shan Zheng 遵循 [SIL OFL](library/ui/OFL.txt)。Three.js 遵循 MIT 许可。
