# 单件素材的分级缩略图

每件三维素材只有一份原始配方和造型。构建从这份原件派生中景和远景，同时输出三张透明背景的 WebP，供清单、工具或界面显示。音乐沿用原有封面。

| 层级 | 透明预览尺寸 | 实时渲染使用的内容 |
| --- | --- | --- |
| `near` 近景 | 564 × 466 | `createAsset` 的完整模型与动作 |
| `middle` 中景 | 282 × 233 | 保留主要枝条、叶簇、造型和材质分区 |
| `far` 远景 | 141 × 117 | 合并细节，优先保留轮廓、层次、色板与受光方向 |

## 新增一个素材

1. 在 [catalog.js](../catalog.js) 登记 ID、类别、生成器类型、参数及来源。沿用现有生成器时只写原素材。引入新的模型结构时先让 [createAsset](../create.js) 能正常生成和回收原件。
2. 执行 `npm run build`。构建检查每一项的配方、生成器依赖和预览文件，缺图或来源变动时重画该项。网页产物在 `dist/`。独立离线包用 `npm run build:offline`。
3. 打开素材库中的单件预览，点击右下角的近景、中景、远景。三档沿用同一机位和手动光向。转到背面或上方再切换，检查树梢、薄边、足底和留空处。可运行 `npm run test:levels -- tree.pine` 单独验证一件，省略 ID 则检查全库。

构建在本地使用 Chromium。可以设置 `CHROME_BIN` 指定可执行文件，或预装 Playwright 的 Chromium。没有网络请求依赖。构建缓存位于 `node_modules/.cache/grove-levels/`，缓存键来自生成代码。提交目录、源码、索引和 WebP，保留缓存与编译网页在本地。需要手动重画某一项时用 `node scripts/thumbs.mjs tree.pine`，只重画中远景可用 `npm run build:levels -- tree.pine`。

## 取用

静态预览从 [manifest.json](../manifest.json) 的 `assets[].thumbnails` 读取。旧字段 `thumbnail` 仍指向原件预览。WebP 记录固定预览时刻，不能替代实时受光的对象。

```js
import {createThumbnail} from './library/create.js'

const oak = await createThumbnail('tree.oak', 'middle', {wind: .3})
oak.root.position.set(2, 0, -1)
scene.add(oak.root)

// 把投影物与局部灯加入场景已有的阴影和灯光收集器。
shadows.attach(scene, 32)
lamps.attach(scene)

// 每帧按需更新。
oak.update?.(elapsed, camera)
lamps.update()
shadows.update()
renderer.render(scene, camera)

// 移除后刷新收集器。
oak.dispose()
shadows.attach(scene, 32)
lamps.attach(scene)
```

返回的 `root`、`content`、`bounds`、`recipe`、`update` 和 `dispose` 与原件接口一致，另有 `level` 标记。三档使用同一原点、包围盒和尺寸。相同档位的多个实例共享不可变几何与纹理，保留独立变换和风力参数。最后一个实例移除时释放共享资源。

- **网页默认配方**按 ID 和层级取用 `js/levels/` 的独立模块。打开首页、查看原件都不会下载中远景数据。不同素材引用相同笔刷贴图时，构建工具将它们提取成共享模块。离线单文件已打包这些数据，按需创建对象。
- **自定义配方**若只改变风力、播放速度、流速或灯光强度，继续用预生成数据。改变种子、树高、挂果量等造型参数，或直接使用未接入构建插件的 ESM 源码时，首次请求会临时构造一次原件，派生两档后立即释放。并发请求复用同一次计算，保留最近四组配方数据。大量使用的固定变体可单独登记，避免在游戏内首次生成。
- **场景接入**由调用方选择层级。素材库不会主动跟踪镜头高度或创建地图事件。可参考[麦田林缘](../../src/scenes/hedgerow/index.js)如何使用[植被分级](../../src/environment/vegetation.js)。设置 `startupTrees` 的场景从自身引用中提取树木远景数据，写到场景目录的 `canopies.json`。靠近时按屏幕大小与距离分批补齐中近景，过渡期间保留前一档轮廓。
- **导出预览**时，录制工具会把所选档位写入 HTML 的 `view.level`。单文件播放器根据配方还原该档。早期文件未指定档位时打开原件。单独保存的 JSON 配方仍然只描述原素材。

## 生成和光照

- [树冠](crowns.js)从原件的叶片位置、法线、笔刷方向、笔触种子与色板取样。按空间分组，保留主干、主要枝条和挂果位置。[簇状笔刷](../../src/materials/leaf-clusters.js)记录颜料和局部表面方向，运行时再用场景太阳和阴影图决定明暗。[田埂灌丛](../models/hedgerow.js)三档沿用相同根部、分枝与叶团位置。
- [网格简化](reduce.js)保留法线、颜色、UV、发光等顶点属性。小物件优先保留门板、细杆等独立轮廓。草地减少每簇草叶数量，弧形叶片减少轴向分段。[还原](restore.js)时重新绑定共享光照、风、水流和局部灯光。改光不重新生成模型。
- [山城建筑](../../presets/风格化的房屋/README.md)沿用生成器给出的 `userData.lod` 索引范围，再简化网格并重算法线，保留细长顶饰和支架。墙面、屋瓦和地表笔触沿原有方向取样。与实体共用顶点的 `userData.draft` 用于筛选投影面，避免每一笔装饰都在墙面投影。新增房型可复用这些约定。
- [手绘土径](../../src/environment/painted-trail.js) 使用 `RG8` 数据纹理记录离路线的距离和左右侧，编译与还原均保留两个独立通道。切换细节等级或录制时沿用同一组笔画。回到近景可以继续绘制和撤销。叠在地形上的长路可把笔触分栏存放，路面和草根取色共用同一采样函数。
- [潮汐海岸](../../src/environment/coast.js)三档从素材库预览用的局部海岸生成，保留浪高、流速和太阳方向。`RGBA8` 数据纹理逐通道降采样，透明通道里的笔刷数据独立保留。需要完整地形、海平面锚点和随距离变化的海浪时，使用 [createAsset 的地形参数](../../README.md#将潮汐海岸接到已有地形)。
- [动态云](clouds.js)从原件的笔触位置、法线、含水量和三维密度场派生两档。细长的卷云笔触保留得更密，防止远景出现断带。显示时继续使用[云层材质](../../src/materials/cloud-paint.js)和[天气变化](../../src/environment/cloud-weather.js)，可以调整云量、厚度和阴影浓度。`sky.fair` 的原始配方将阴影浓度设为零，保留昼夜色温。提高浓度后可观察太阳方向造成的明暗变化。
- 中远景适合显示。白狼选取睁眼的姿态，篝火保留火苗和局部光源，省去持续更新的动作与火星模拟。需要完整行为时使用近景。刚性关节角色可以像[白狼](../builders/animal.js)一样设置 `content.userData.thumbnailPose`，让眼睛、嘴线等零件分别简化后再合并。新增骨骼蒙皮、特殊动画、全新材质或新的笔刷编码时，应在 [compile.js](compile.js) 和 [restore.js](restore.js) 接入对应数据并添加用例。当前支持库中已有的网格、自定义着色器、实例笔触与发光精灵。
- 运行 `npm run bench:levels` 在相同机位下测量三档几何、阴影、帧间隔和释放情况。具体方法与机器限制见[性能记录](../../PERFORMANCE.md)。
