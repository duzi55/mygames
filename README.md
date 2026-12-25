# 林间集 · 自然素材库

![溪畔营地](library/thumbs/camp.webp)

[打开场景集](https://duzi55.github.io/mygames/) 或进入[素材库](https://duzi55.github.io/mygames/#assets/tree)。线上首页只加载目录、字体、横幅和场景封面。点击场景或三维预览后加载对应模块，音频按需请求。GitHub Pages 部署 `npm run build:web` 生成的 `dist/` 目录。保留站点子路径下的相对资源地址，不能只上传其中的 HTML。

离线使用时，下载仓库根目录的 [index.html](index.html) 后直接用浏览器打开。图库、模型、贴图和场景已打包，无需启动服务。3D 预览需 WebGL 2。[demo.html](demo.html) 单独进入秋日森径。图库按分类和子类浏览，支持搜索、收藏、旋转预览、调整参数和下载 JSON 配方。收藏只存于当前浏览器。

## 浏览统计

[正式站](https://duzi55.github.io/mygames/) 的场景集标题下显示全站累计访问次数，每张卡片显示对应场景的浏览次数。打开或刷新网站记一次访问。每次进入场景并成功显示首帧记一次浏览。仅在目录间切换、预览素材、调光或换季不增加次数。统计从上线开始，不回填历史，也不区分独立访客。

[library/views.js](library/views.js) 异步请求免注册的 [CountAPI](https://github.com/syntaxerror019/countapi)。请求只使用公开的站点或场景计数键，不带 Cookie、访客标识或来源页面地址。服务仍可看到网络请求的 IP 地址和站点域名。计数器公开可写，数据仅供参考。服务不可用时保留原有文案，不轮询或自动重试。离线文件和其他域名的预览不请求统计服务。

## 场景按需加载

在线版进入场景时只请求公共渲染模块、选中场景的入口和依赖，以及该场景选择的音乐。在同一场景窗口切换时，浏览器复用已加载的模块。进度条按就绪模块数量、场景生成、首帧绘制分段推进，百分比表示准备进度。加载失败可重试，顶部可返回目录。离线单文件仍内嵌所有资源，按选择创建场景。

新增场景在 `library/scenes.js` 登记，创建 `src/plans/<场景 ID>.js` 并在 `src/plans.js` 注册离线入口。运行 `npm run build` 更新索引，再用 `npm run build:web` 生成在线版。在线构建从 esbuild 的实际依赖关系提取每个入口需要的文件，检查是否混入其他场景的专用模块。共用模型通过 `library/assemble.js` 和按需导入的生成器组装。避免在公共渲染循环中导入整个素材库。

使用 `node scripts/check-web.mjs` 在模拟的 Pages 路径上检查首屏、延迟加载、首帧完成和返回目录。设定 `LOADING_SHOT` 可保存等待山门模块时的截图。

## 在另一个会话里复用

> 请先核对 duzi55/mygames 仓库 main 最新提交与当前工作区的差异，保留未推送的改动。读取 AGENTS.md、LIGHTING.md、PERFORMANCE.md、library/catalog.js 和 library/scenes.js。沿用溪畔营地的配色和笔触，复用现有素材 ID。所有新增或改造的三维素材接入共享光源，禁止画死方向性明暗与投影。固定九点换向验光，并说明性能测试结果。

[光源与素材接入](LIGHTING.md) · [性能预算和测试计划](PERFORMANCE.md)

### 换电脑或换对话

Mac、Windows 和云工作区各有本地副本，共享版本以 GitHub 的 main 为准。[项目约定](AGENTS.md#多对话交接)要求每个对话开工检查版本，验证后推送独立分支。关掉电脑或对话不影响已触发的[云端检查与合并](https://github.com/duzi55/mygames/actions/workflows/integrate.yml)。未推送的修改、以前下载的 HTML 和其他电脑上的本地文件不会自动同步。

| 推送方式 | GitHub 上的处理 |
| --- | --- |
| 仓库所有者 duzi55 常规推送到 `feat/**`、`fix/**`、`chore/**`、`ready/**` | 按队列与最新 main 试合并，重新构建并检查产物一致性。通过预览、光照、山门四季、局部灯光和配乐测试后自动合并 |
| `draft/**` 和其他前缀、非所有者、强推或删除 | 不自动合并 |
| 修改 `.github/` | 只测试，需要单独审查 |
| 冲突、失败、测试后源分支或主线变动 | 停止本次合并。检查运行日志，整合最新源码后重新推送，临时故障可重跑原任务 |

云端在隔离的只读任务中测试，写入任务重新核对两个提交号和待合并文件树。优先快进，有分叉时保留两个父提交。自动合并成功后，若 Pages 可用，会触发独立的网页发布流程。代码进入 main 和网页部署是两个状态。

本地完整复测使用 Node.js 22、`npm ci`、`npm run build` 和 `npm test`。浏览器可通过 `CHROME_BIN` 指定，未安装时可运行 `npx playwright install chromium`。

开工和交付时由对话运行 `npm run sync:status`。命令查询 origin 的全部分支，按需刷新远端跟踪记录，列出本地改动、未推送提交和未进入 main 的分支。它按 Git 提交历史判断，不改工作文件、不提交、不推送、不合并，也看不到其他工作区未推送的内容。常规构建和离线页面不会触发此命令。

GitHub 以推送分支里的工作流为准。旧分支缺少 `.github/workflows/integrate.yml` 时，先把最新主线合进任务分支，或从最新主线新建 `ready/` 分支接入旧提交。旧对话若还没有检查命令，可先执行下面两行，读取最新规则并保留当前工作。只有本地没有待保留的改动且历史允许快进时，才直接快进到相应版本。

```sh
git fetch origin 'refs/heads/*:refs/remotes/origin/*'
git show origin/main:AGENTS.md
```

[跨会话 JSON 索引](library/manifest.json) · [项目约定](AGENTS.md) · [配色和技术参考](REFERENCES.md) · [树木与场景细节](presets/风格化的树/README.md) · [素材目录](library/catalog.js) · [场景配方](library/scenes.js)

[library/manifest.json](library/manifest.json) 每次构建时自动生成。可直接按 id 查默认参数、参数范围、缩略图、引用它的场景和森林种植位置。要改配置，请编辑 library/catalog.js 和 library/scenes.js，再构建。

## 复用接口

在项目中从 library/create.js 导入 createAsset。每个实例单独拥有模型与材质，返回 root、bounds、recipe、update 和 dispose。调用方负责挂到 Three.js 场景、设置变换、传入以秒为单位的时间和相机、移除时释放资源。

```js
import {createAsset} from './library/create.js'
const apple = await createAsset('tree.apple', {height: 4, radius: 1.8, fruit: 28, seed: 891})
apple.root.position.set(2, 0, -1)
scene.add(apple.root)
// 动态素材每帧调用 asset.update?.(seconds, camera)
// 移除时调用 apple.dispose()
```

卡片复制素材编号。详情复制或下载 {id, version, params}，再调用 createAsset(ref.id, ref.params)。配方保留参数，模型实现随仓库更新。复现旧实现需同时保留 Git 提交号。森林中的树批量绘制，种植表与单株预览共用 forestTrees 和 treeRow。完整场景的风场和时间由 presets/风格化的树/wind.js 的 wind、clock 统一驱动。独立生成的植被使用自身的 wind 参数，时间仍共用 clock.value。

## 独立打光

双树、森林、溪畔营地和四季山门默认收起太阳。点右上角时间，再点「手动打光」，即可拖动太阳。点「完成打光」或按 Esc 收起手柄，保留当前光向。支持打光的单件预览可点「打光」切换。以上方为后方、下方为前方，绕中心改变方向，向中心拖高、向外拖低。双击复位。时间滑杆独立控制昼夜。单株预览换种子保留当前光向。

复用树木时，在场景装配完成后建立光照深度图。每次添加或删除树后重新调用 attach。下例的 32 表示以原点附近为中心、覆盖 32 米的投影范围。每个场景使用自己的页面或 iframe，共享光照状态在当前页面内生效。

```js
import { light, setHour, setSunDirection } from './presets/风格化的树/light.js'
import { treeShadows } from './presets/风格化的树/shadows.js'
const shadows = treeShadows(renderer)
light.enabledForest.value = 1
shadows.attach(scene, 32)
setHour(9)
setSunDirection({ x: 1, y: 0.8, z: -0.3 }) // 右后方来光
// 每帧渲染场景前调用。光向和树木变换相同时复用深度图。
shadows.update()
renderer.render(scene, camera)
// setSunDirection() 恢复跟随时间，销毁场景时调用 shadows.dispose()
```

构建后运行 `node scripts/check-light.mjs`，会锁定清晨九点和镜头，拖动太阳并检查左右两侧的树冠、树干、投影以及顺光和逆光的像素亮度。

## 构建

使用 Node.js 22 或更高版本，安装锁定依赖后运行构建。

```sh
npm ci
npm run build
```

改造型后可在有 Playwright 和 Chromium 的开发环境中执行以下步骤。脚本使用 CHROME_BIN 指定浏览器路径，默认尝试 /usr/bin/chromium。只更新一项可指定素材 ID。场景缩略图从 demo.html 渲染，需要先构建一次。

```sh
node scripts/thumbs.mjs tree.apple
node scripts/cover.mjs
npm run build
```

不带 ID 运行 scripts/thumbs.mjs 可更新全部缩略图。新增树种时在 library/catalog.js 定义稳定 ID、分组和默认值，在 presets/风格化的树/forest.js 登记色板和树型。新场景的引用清单在 library/scenes.js，装配入口为 src/main.js。图库按哈希路由访问，例如 #asset/tree.apple、#scenes 和 #scene/camp。

图库既支持浏览器中的链接和后退操作，也支持内嵌预览。内嵌时通过页面内部的记录返回上一级，避免修改宿主页面的地址。构建后运行 `node scripts/check-previews.mjs`，可在 Playwright 和 Chromium 中检查两种环境下的旋转、换种子、关闭和连续切换。

## 来源

程序化树、草、白狼等使用本项目的生成器。四个木制道具来自 Kay Lousberg 的 [KayKit Medieval Hexagon Pack 1.0](https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0/tree/84fa4e91af6a88989be7c99e0891cede11f2ca38/addons/kaykit_medieval_hexagon_pack/Assets/gltf/decoration/props)，保留 [CC0 许可](library/kaykit/LICENSE.txt)。Ma Shan Zheng 字体子集使用 [SIL OFL](library/ui/OFL.txt)，Three.js 使用 MIT 许可。

独轮车、橡木桶、木柴堆和小水桶在 [共享加载流程](library/kaykit/load.js) 中应用[营地风格材质](library/kaykit/paint.js)。保留原模型的网格和 UV 分区，用模型局部坐标绘制木纹、铁箍和水面，补上提手、绳索和铆钉。直接使用 `createAsset("camp.pail")` 等接口即可取得处理过的模型。

## 灯具与营火

「山门建筑 → 门楼」的唐破风山门（`shrine.gate`）、木格石灯（`shrine.lantern`）和「露营」的暖光帐篷（`camp.tent`）提供「灯光强度」滑块，范围 0 到 2，默认 1。拖到 0 可熄灯，拖动时保持机位和太阳方向。篝火（`camp.fire`）的光照随火焰高度与节奏变化。

四季山门和溪畔营地引用同一套灯具和照明代码。进入场景后把时间调到 21:00，可观察屋檐、门柱、石阶、帐布和水面上的暖色。和其他参数一样，预览滑块只修改当前配方，可下载 JSON 或在 `createAsset` 中传入 `{lightPower: .65}`。自行装配场景时见 [局部光源](LIGHTING.md#局部光源)。

## 拍照和场景音乐

进入任意场景，点击右下方的取景框图标或按 H，顶部导航、光照手柄和场景控件会一起隐藏。仍可拖动和缩放取景。轻点画面、按 H 或 Esc 可恢复界面。

点击场景卡片即开始循环播放。左上角可直接暂停和播放。点唱片展开播放器，可切歌、拖动进度、选择曲目和调节音量。每个场景独立记住曲目和音量。退出场景时停止，再次进入自动播放。直接打开独立页面若被浏览器拦截，轻点画面或按播放键即可开始。

「素材库 → 音乐」支持试听、收藏和下载 MP3。三段 36 秒的轻快纯音乐由 Sound 生成，首尾做了短淡入淡出。构建时曲目嵌入各个独立 HTML，可离线使用。默认配乐如下。

| 素材编号 | 曲名 | 默认场景 ID |
| --- | --- | --- |
| `music.steps` | 山门小调 | shrine |
| `music.brook` | 溪畔晴日 | camp、meadow |
| `music.leaves` | 叶间圆舞 | forest、trees |

音频素材调用 `await createAsset('music.steps')` 后使用返回的 `element` 播放，结束时调用 `dispose()` 释放。执行 `node scripts/check-soundtrack.mjs` 检查离线试听、隐藏界面和跨场景保存。

## 四季山门

打开 [index.html](index.html)，在「场景集」中选择「四季山门」，或直接打开 [shrine.html](shrine.html)。默认是秋景。点击右上角风力下方的「春、夏、秋、冬」即可换季。切换约需 1.4 秒，视角、缩放和风力保持不变。过渡中可以再次选择季节。系统开启「减少动态效果」时直接切换。旧链接 `#scene/shrine-green` 仍可进入夏景，原有的两份收藏会合并到 `#scene/shrine`。

默认从石阶下仰看，取景随窗口尺寸调整，树冠和草地边缘自然留白。「回到全景」切换白底微缩视图。双击或 Home 回到阶前，H 隐藏或显示界面。四季共用营地的光照和风力控制，默认上午九点，可拖动太阳，山门画面省略了云。

- `library/scenes.js` 的 `shrinePlan()` 记录四季共用的树木与建筑摆位，`src/shrine.js` 装配地面、笔触、花草与模型。使用和 `createAsset` 共用的同步程序化入口，保留离线单帧出图。
- `src/shrine-seasons.js` 按素材 ID 分配色阶。同种树共用底色，春季高干羽叶树根据枝梢位置渐变出浅粉花色。拖动太阳只改变明暗，花簇位置保持不变。换季时由顶点着色器混合两季的笔触颜色，冬季同步改变瓦面和石阶的霜雪覆盖。
- `tree.longleaf` 是高干羽叶树。树干沿垂直中轴逐渐收细，连续法线表现圆截面，枝梢叠加弧形长叶。参数为树高、冠幅、密度、青绿叶色开关、种子和风力。生成器在 `presets/风格化的树/longleaf.js`。
- 「山门建筑 → 铺地」中的苔青石地板 `shrine.paving` 和双层苔石阶 `shrine.stairs` 共用 `src/shrine-stone.js`。平台、阶面和引路石采用错缝铺排，复用营地的笔刷遮罩绘制石材色块、磨损和苔斑。
- `shrine.gate`、`shrine.lantern`、`shrine.fox` 由 `src/shrine-kit.js` 程序化生成。根据用户提供的两张山门截图搭建，纹样、石像和笔触为重新绘制的近似造型。建筑、石阶和石狐共用场景主光与实时阴影图。未导入原图、外部模型或 UE 材质。

更新相关预览时执行以下命令。

```sh
npm run build
node scripts/thumbs.mjs tree.longleaf shrine.gate shrine.paving shrine.stairs shrine.lantern shrine.fox shrine
node scripts/thumbs.mjs music.steps music.brook music.leaves
npm run build
node scripts/check-shrine.mjs
```

## 自由视角

六个场景都可以点「自由视角」或按 F 切换。巨木森径保持离地高度，能离开小径穿行。其余场景可朝视线方向飞行。自由镜头不提供树木和建筑碰撞。按 Home 或双击画面可以回到接管时的位置。

- 桌面用 WASD 前后左右移动，拖动鼠标环顾，滚轮前进或后退。按 Q 下降、E 上升，按住 Shift 加速。
- 触屏用左下摇杆平移，另一指在画面上拖动环顾，按住右侧箭头升降。
- 按 H 隐藏界面，轻点画面或再按 H 恢复。点「返回原视角」、按 F 或退出取景后按 Esc，恢复先前的漫步、自动旋转或原镜头。

运行 `node scripts/check-flight.mjs` 可验证六个场景的相机变换、自动运镜恢复、双指操作与取景切换。

## 巨木森径

WebGL 实拍 · [入口竖屏](docs/giants/portrait.jpg) · [入口横屏](docs/giants/landscape.jpg) · [漫步至 51%](docs/giants/bend.jpg) · [侧向仰视](docs/giants/bough.jpg)

在[场景集进入巨木森径](https://duzi55.github.io/mygames/#scene/giants)，或离线打开仓库的 index.html，选择「巨木森径」。默认站在林道上，拖动环顾，滚轮、W / S、方向键上下或底部进度条控制前后位置。播放键自动漫步，按 H 隐藏界面，轻点恢复。右上角可调时间、风力和太阳方向。本场景静音。

[巨杉](https://duzi55.github.io/mygames/#asset/tree.redwood)、[金芽松](https://duzi55.github.io/mygames/#asset/tree.sun-pine)、[雾蓝冷杉](https://duzi55.github.io/mygames/#asset/tree.mist-fir) 使用 [highland.js](presets/风格化的树/highland.js) 的三种树形。巨杉的主干固定在竖直中轴，金芽松保留层间空隙，雾蓝冷杉的短枝向下倾斜。生成器共用主光、深度图与笔触。默认机位的树木位置见 [giantPlan](library/scenes.js)。

巨木森径所有树冠和上面三种树的素材预览，都把双面笔触沿枝条铺开，叶簇各有固定的倾角。绕树观察时能看到前后遮挡和侧面，风力调为 0% 可观察静止姿态。其他场景沿用各自的笔触朝向。所有场景共用的树冠绘制器在拖动、自动运镜、自由移动和停下时都保持同一批叶簇。

修改后运行以下命令重新生成素材、场景缩略图并验证两个入口。测试用浏览器本地加载构建输出，不产生线上访问统计。

```sh
npm run build
node scripts/thumbs.mjs tree.redwood tree.sun-pine tree.mist-fir giants
npm run build
npm run build:web
node scripts/check-giants.mjs
node scripts/check-giants.mjs --web
node scripts/check-floor.mjs stable
```

[蕨苔岩](https://duzi55.github.io/mygames/#asset/nature.fern-rock) 的裸岩、地衣、苔垫和蕨叶使用同一岩面采样。可在素材库调整覆盖程度、风力与种子。生成缩略图时可追加 `nature.fern-rock`。形态参考包括[美国国家公园管理局的苔藓](https://www.nps.gov/romo/learn/nature/mosses_liverworts.htm)和[地衣](https://www.nps.gov/romo/learn/nature/lichens.htm)说明，以及[佐治亚大学的岩生蕨类介绍](https://fieldreport.caes.uga.edu/publications/B987-2/native-plants-for-georgia-part-ii-ferns/)。场景和预览全部由程序生成。

按竖幅参考的比例，巨木森径每个局部绘制单位对应 3.1 米，入口视线离地约 1.59 米。场景沿下坡延伸，人物位置用 1.70 米标尺校验，在 9:16 画面中约占高度的 7.3%。标尺仅用于测试。近景左、右主树的主干直径分别约为 2.95 米和 2.64 米，根盘另向外延展。相机测试还检查两树中心位置和干径投影，避免主树和后排树在画面里一样粗。

### 草地地形刷

在素材库的「花草 → 地被」里可以旋转、缩放两种草地，试打光，改草高、密度、明度、种子和风力。风力 0% 时草叶静止，关闭自动旋转后，静止的预览只在交互时重绘。

- [风草地](https://duzi55.github.io/mygames/#asset/plant.wind-grass) 保留逐叶的弯曲、扭转和色差，适合看清近处单叶。
- [连绵草甸](https://duzi55.github.io/mygames/#asset/plant.meadow-wash) 用连续起伏的草面和相互搭接的草簇表现大面积地被。每簇共享底色，在顶缘分出不同高度的草尖。「连片程度」控制起伏和合并程度。溪畔营地在开阔处铺这种草，保留原来的野花和短草层。

**生境控制**　[树冠范围](src/habitat.js) 与地形共同决定种植位置。营地避开水面、石块、帐篷、地毯、火堆和活动区。巨木森径用较矮的风草地填林窗，根盘和林下以苔斑、落针、蕨类和酢浆草为主，参考[美国国家公园管理局对红杉林下层的记录](https://www.nps.gov/places/000/founders-grove.htm)。湿润程度由程序近似，种植分布不随日照方向变化。

场景实拍 · [溪畔营地](docs/giants/camp-bank.jpg) · [营地俯视](docs/giants/camp-top.jpg) · [巨木林下](docs/giants/understory.jpg) · [林地俯视](docs/giants/woodland.jpg)

同一坡地的素材对照试种（仅供比较，正式场景按生境分布） · [风草地](docs/giants/blades.jpg) · [连绵草甸](docs/giants/meadow.jpg) · [起风](docs/giants/breeze.jpg) · [反向](docs/giants/reverse.jpg) · [俯视](docs/giants/above.jpg) · [左光](docs/giants/left.jpg) · [右光](docs/giants/right.jpg)

场景通过 [grassland.js](src/grassland.js) 调用刷子。传入地形高度和 0 到 1 的连续覆盖权重，可用距道路、岩面或水面的距离控制留白。坐标和高度均使用场景绘制单位。两款刷子使用独立种子，场景统一控制风、日照和时钟。林地同时绘制地表和草叶，见 [giants.js](src/plans/giants.js)。已有地表可以单独调用 sow 叠加草簇，见 [camp.js](src/plans/camp.js) 和 [campGrass](src/land.js)。

```js
import {meadowWash} from './src/grassland.js'
const field=meadowWash({seed:961,fusion:.85})
const grassY=field.surface(floorY,cover)
// 生成地面网格时取 grassY(x,z) 和 field.tint(x,z,baseColor,cover(x,z))。
// 用 litSolids() 完成地面批次后将该网格交给刷子。
field.paintGround(groundMesh)
const updateGrass=field.sow({bounds:[-20,-40,20,29],floorY:grassY,mask:cover})
// 在场景的 animate 回调中，镜头位姿确定后调用 updateGrass(eye)。
```

草叶与地面共享太阳和深度图。树影沿叶面插值。草丛投影采用静止轮廓近似，随太阳换向，不随相机转动或叶尖摆动重画。远处逐步减少几何量并补偿宽度，继续保留地表笔触和风。视锥筛选与远处宽度补偿分别参考 [GrassFlow](https://bolt-scripts.github.io/GrassFlowDocs/) 和 [AMD GPUOpen](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/)，实现使用 WebGL 2 实例化绘制。

```sh
node scripts/thumbs.mjs plant.wind-grass plant.meadow-wash nature.fern-rock
npm run build
node scripts/thumbs.mjs giants camp
npm run build
node scripts/check-grass-assets.mjs
node scripts/check-floor.mjs
WIDE=1 node scripts/check-floor.mjs ridge reverse slope light wind
CAMP=1 WIDE=1 node scripts/check-floor.mjs bank slope ridge light wind
node scripts/check-floor.mjs bench
```

用 `FLOOR_SHOTS` 指定截图目录。性能模式预热两帧后连续移动 20 帧，输出提交和同步读回耗时（毫秒）、主画面调用数、总三角形数及其中的草叶三角形数。同步读回会等待 GPU 完成，软件渲染器数据不代表手机帧率。
