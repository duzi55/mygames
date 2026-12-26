# 林间集的目录与依赖约定

主线保存源码、素材、缩略图和机器可读索引。默认构建向 `dist/` 写入分包网页，需要单文件时再导出到 `dist-offline/`。两种输出共用同一套素材、交互、光照和场景实现。构建产物由 Git 忽略。

## 源码怎么放

| 目录 | 职责 | 修改入口 |
| --- | --- | --- |
| [src/core](src/core) | 运行时、装配、资源释放、后处理和网页加载 | [main.js](src/core/main.js) 协调切场和绘制，[resources.js](src/core/resources.js) 回收网格、材质和实例缓冲，[assemble.js](src/core/assemble.js) 处理单件边界与生命周期 |
| [src/lighting](src/lighting) | 主光、局部光、阴影、时间和拖动太阳 | [light.js](src/lighting/light.js)、[local-lights.js](src/lighting/local-lights.js)、[shadows.js](src/lighting/shadows.js)、[day.js](src/lighting/day.js)、[solar.js](src/lighting/solar.js) |
| [src/environment](src/environment) | 地形、水、生态、草地、云雾和风 | [land.js](src/environment/land.js)、[habitat.js](src/environment/habitat.js)、[grassland.js](src/environment/grassland.js)、[wind.js](src/environment/wind.js) |
| [src/camera](src/camera) | 自由视角、自动漫步、跟随和构图 | [free-camera.js](src/camera/free-camera.js)、[walk.js](src/camera/walk.js)、[roam.js](src/camera/roam.js)、[framing.js](src/camera/framing.js) |
| [src/materials](src/materials) | 共享笔刷、色板、着色器、批量绘制、边缘覆盖 | [brush.js](src/materials/brush.js)、[batches.js](src/materials/batches.js)、[coverage.js](src/materials/coverage.js)、[fringe.js](src/materials/fringe.js) |
| [src/scenes](src/scenes) | 每个场景的入口、布局、特有行为和场景配置 | 每个场景在自己的目录中导出 `index.js`。四季过渡见 [shrine](src/scenes/shrine)，森林步道和白狼行为见 [forest](src/scenes/forest) |
| [src/ui](src/ui) | 场景模板、样式、输入、取景控件、场景选择和配乐界面 | [page.html](src/ui/page.html)、[scene.css](src/ui/scene.css)、[controls.js](src/ui/controls.js)、[input.js](src/ui/input.js) |

共享模块通过参数接收地形、相机和行为，不能直接导入特定场景。单个场景不能引入另一场景的实现。共用的河床与溪流装配放在 [stream.js](src/environment/stream.js)。每个场景自行选择生境和地被，保留巨木森径的苔蕨林下层与溪畔营地的开阔草甸。

新地形先铺手绘底层，再按生境覆盖草和林下植物。共享的 [地表材质](src/materials/terrain.js) 负责大色块、交错干笔和太阳受光。[地表](src/environment/terrain.js) 提供网格和三角面高度查询，[土径](src/environment/painted-trail.js) 提供多笔路线、路宽、两侧草带和植被避让查询。路色直接写入同一地表，转身、拉远或降低草密度时仍能看见完整笔触。已有的专属生态地表可继续使用。接入方法见 [手绘地表与土径](README.md#手绘地表与土径)。

近处与远处共享地形和主光。[远坡底色](src/materials/slope-wash.js) 在地形创建时按米布置笔触，每一笔在落点取高度、坡向与色阶，再用和路径共用的 [干笔](src/materials/dry-stroke.js) 整笔铺开。局部肌理与跨坡笔触随像素覆盖面积连续过滤。[短草](src/environment/field-grass.js) 集中在一个网格内，画路和清空时只调整需要显示的三角形索引。同一批几何也供太阳投影使用。无风时无需持续重绘。

路径系统将走向与画法分开。[trail-field.js](src/environment/trail-field.js) 从有序笔画计算累计长度、沿线坐标、到中线的距离和方向侧别。[trail-styles.js](src/environment/trail-styles.js) 保存可扩展的色板、笔触和路边生境参数。[trail-paint.js](src/materials/trail-paint.js) 依落点选色，完整的大笔触可以跨过路缘。[painted-trail.js](src/environment/painted-trail.js) 组合三者并在实际三角面上种植。[素材库操作](library/ui/trail-controls.js) 只负责落笔、撤回和读写配方。场景无需引入界面或复制路面画法。

## 素材与预览

- [library/catalog.js](library/catalog.js) 登记稳定 ID、种类、参数、来源和许可。[library/scenes.js](library/scenes.js) 登记场景名称、引用、种植与布局。它们在首页加载，保持纯数据和轻量函数。
- [library/create.js](library/create.js) 提供公开的异步 `createAsset(id, params)`。选择树木、植物、动物、自然、营地、天空、山门或[山城建筑](presets/风格化的房屋/README.md)时才加载 [对应分类](library/builders)。浏览器复用成功导入的模块。失败后保留缩略图和参数，允许重试，也可以打开同类其他素材。再次失败可手动刷新。
- [library/levels](library/levels/README.md) 为每个三维条目自动生成中远景。网页构建按素材 ID 和层级各出一个按需模块，`createThumbnail(id, level, params)` 复用原件的锚点、色板、材质与共享光照。近景和普通场景不主动请求分级数据。
- [潮汐海岸](src/environment/coast.js) 在 `createAsset(id, params, site)` 的第三个参数里接收岸线和地形函数。游戏中的坐标原点位于平均海平面，素材库通过 `site.preview` 选择局部展示。使用示例见 [海岸接入](README.md#将潮汐海岸接到已有地形)。
- [library/models](library/models) 放多处复用的实体造型。[library/scenery.js](library/scenery.js) 让山门同步调用同一套树形与岩石生成器。新增造型只写一份，预览和场景按需引用，避免场景打包整个分类。
- [树木预设](presets/风格化的树) 只负责树种和长势。共享树叶、草叶与岩面笔触放在材料目录。树冠移动和停步保持同一批实例，巨木森径使用固定于枝条的双面叶簇。
- [library/stage.js](library/stage.js) 复用预览渲染器。关闭或切换时释放旧模型，丢弃过期异步结果。[library/ui](library/ui) 只负责目录、预览和导航，场景界面在 `src/ui/`。

[麦田林缘](src/scenes/hedgerow/index.js)向[麦田地表](src/environment/field-ground.js)和[按距离分档的植被](src/environment/vegetation.js)传入种植表、高程和路径。

## 新增一个场景

1. 在 [场景目录](library/scenes.js) 登记 ID、名称、引用与简介。网页和离线播放器从目录生成下拉列表。
2. 创建 `src/scenes/<id>/index.js`，导出同步的 `build(season, request)`，异步加载完成后可用可选的 `request` 请求重绘。返回值按需包含 `brush`、`shadowSpan`、`flow(seconds)`、`animate(seconds, camera)`、`seasonPaint`。可选的 `view` 描述构图与交互能力，例如 `homeTilt`、`shadowSpan`、`daylight`。沉浸式路径导出 `floorY` 和 `pathCamera`。场景模块只在调用构建函数时创建场景。
3. 在 [离线注册表](src/scenes/registry.js) 注册模块。网页构建会替换静态注册表，由 [加载器](src/core/web-loader.js) 并行导入共享运行时和指定场景。跨目录的独占依赖在 [网页构建](scripts/web.mjs) 的 `sceneOwners` 声明。
4. 生成缩略图，构建并运行测试。网页兼容 `#scene/<id>`、`scene.html?preset=<id>` 和 `scenes/<id>.html`。部署子目录由模板中的基准路径处理。

## 新增一种素材

在目录中登记参数和来源，复用或扩展对应分类生成器，并在使用场景的 `refs` 登记。新建分类还需在 `library/create.js` 登记动态加载函数，并在 `scripts/web.mjs` 的 `categoryOwners` 声明独占依赖。外部模型继续走 KayKit 加载和重绘流程。运行 `npm run build`，新增条目与变更的生成器会自动更新三档预览和中远景三维数据。

## 验证和发布

```sh
npm run build
npm test
node scripts/check-flight.mjs
node scripts/check-floor.mjs stable
node scripts/check-giants.mjs
node scripts/check-coast.mjs
npm run build:offline -- giants shrine coast
node scripts/check-giants.mjs --offline
node scripts/check-coast.mjs --offline
npm run test:golden
```

更新缩略图可运行 `node scripts/thumbs.mjs tree.redwood giants`，随后重新构建。默认构建校验目录、素材来源、场景引用和打包依赖，测试核对网页与离线注册、分类模块失败恢复、预览、光照、季节和配乐。分包节省传输量，帧时间与显存另按 [性能计划](PERFORMANCE.md) 测量。

GitHub Pages 发布 `dist/`。日常工作使用短期任务分支，验证、合并和清理按 [AGENTS.md](AGENTS.md) 执行。主线保持可构建，离线文件按需导出。

## 录制组件

登记到场景注册表的场景与素材库预览共用[本机录制组件](docs/recorder.md)。新场景沿用现有入口即可。独立生成器可用 [bindRecorder](src/ui/record-button.js) 绑定按钮，用 [sceneCapture](src/camera/capture.js) 提供相机和光照适配器。[轨迹](src/camera/take.js)与[编码](src/core/record.js)独立于具体模型。

脚本录制和预览共用相机副本与时间轴。需要自动换季时，场景的 `seasonPaint.capture()` 返回 `{ initial, sample, restore }`，由场景自身实现可反向拖动的季节混合。已有的自由视角、跟随、漫游和其他自定义效果可以直接走场景实录。共享运行时在场景完成最后一次绘制后同步采集画布，工具栏位于画布之外。

## 田野和山城

[金穗原野](src/scenes/golden-field/index.js) 把路径、生态、天际和村镇组装在一套米制坐标中。路面、麦田根部、树木和相机共用地形三角形上的插值高度。山城的砌体、台阶、占地和通道来自 [hamlet](library/models/hamlet)，通过种植点回调接入[分级植被](src/environment/vegetation.js)。地形按 [田界和草沟](src/scenes/golden-field/country.js) 留出未耕地，地平线网格接续可行走区的边界顶点。

[大田种植](src/environment/wheat-field.js)由场景传入地形、路线、播种遮罩、倒伏程度与田外取高函数。近景按 4 米网格加载素材库的穗形和叶面，中景由疏穗、折叶与[多向麦丛](src/environment/grain-stands.js)交叠。后者的弯曲面使用[透明笔触](src/materials/grain-stand.js)，田界用稀疏穗，内部用连片笔触。每层都在世界坐标播种，距离只影响显示范围和层间过渡。镜头转动与操作停止均不改变笔触方向、风相和种子。地表保留底色，地表之外的扩展网格按实际三角形取高。

[多向草丛](src/environment/grass-fans.js) 负责麦田和草坡的分区、视锥裁剪和索引切换。每簇包含根点、高度、朝向、宽度、坡度和四个绘画参数。细分网格的边中点与对角线先收拢到简化网格，附加叶片收窄，之后才切换批次。草坡和麦田分别提供叶形、颜色和种植范围。连绵草甸的 `sow` 可选传入 `tint(colour, x, z, tone)` 按生境修改线性色，保留共享的受光和遮挡。

场景给 `fieldVegetation` 传入 `{impostors:true}` 后，远景使用素材库采集的多角度植被贴图。同一株树的近中远档共享根点，在预计进入可见范围前准备模型，交接时按覆盖率混合树叶与树干。投影相机始终使用同一株树的简化实体，玩家转身和退回时保留已经加载的图集。整片植被随场景退出统一释放。未带图集的开发入口可以沿用简化模型。

大面积静态网格完成绘制和播种后可以使用 [visibleIndices](src/core/visible-indices.js)。只用于顶点已在世界坐标的索引网格，先更新建筑细节，再按整个三角形的包围盒裁剪。光源仍读取完整的投影几何。独立天空相机共享主相机投影偏移，天空先绘制，清除深度后再绘近处几何。录制及文件播放也要保留这两步。
