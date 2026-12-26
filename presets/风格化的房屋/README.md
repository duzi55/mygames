# 风格化的房屋与塔楼

要一栋红瓦石屋，从 `house.farm` 开始。要一座尖顶钟塔，用 `house.belfry`。要复现有山坡和 36 处建筑的整组构图，用 `house.hilltown`。三者共用一套石墙、瓦片、木作笔触和实时光照。

| [红瓦石屋](../../library/thumbs/house.farm.webp) | [尖顶钟塔](../../library/thumbs/house.belfry.webp) | [赤瓦山城](../../library/thumbs/house.hilltown.webp) |
| --- | --- | --- |
| ![红瓦石屋](../../library/thumbs/house.farm.webp) | ![尖顶钟塔](../../library/thumbs/house.belfry.webp) | ![赤瓦山城](../../library/thumbs/house.hilltown.webp) |

## 下次可以直接这样说

> 请读取 `presets/风格化的房屋/README.md`，沿用红瓦石屋的造型和笔触，生成一栋稍宽、屋脊略高的两层石屋。用 `house.farm`，种子 827，宽度 1.15，纵深 0.95，屋顶高度 1.20。保留青绿木窗、厚瓦檐和门廊。右前方来光，背光石墙要能看清笔触。输出透明建筑 PNG 和可复用的 JSON 配方。只处理建筑，先给我看样张。

要做塔楼，也可以直接用这一句。

> 请读取 `presets/风格化的房屋/README.md`，用 `house.belfry` 和种子 281 生成同款钟塔，整体加高 15%，左侧来光。保留深拱窗、铜钟和塔尖风向标。输出 PNG 和 JSON 配方，先给我看单体。

换房型时，替换编号、种子和比例即可。只有红瓦石屋可以单独调屋脊高度。要换层数、开间或尖顶轮廓，请在指令里写出结构需求，按本文末尾的「制作新房型」处理。

## 在素材库里选样

打开[山城建筑](https://duzi55.github.io/mygames/#assets/house)，点一件建筑，拖动旋转，滚轮或双指缩放。用「换一组」找喜欢的细节，记住种子，再单独调整比例。拖动太阳检查石墙、屋檐和窗洞的受光。

点「下载配方」保存 JSON，或点「复制参数引用」留给下一次生成。素材库保存的是模型参数。要同时保留出图机位、光向和透明设置，使用下面的命令。

## 从项目根目录直接出图

首次使用需要 Node.js 22 或更高版本。在有 `package.json` 的目录运行 `npm ci`。已有项目依赖时可以跳过。脚本优先使用 `CHROME_BIN` 指定的浏览器或系统的 `/usr/bin/chromium`。没有可用浏览器时运行 `npx playwright install chromium`。

```sh
# 已确认的红瓦石屋
node scripts/render-house.mjs house.farm

# 复现上面的新石屋，去掉庭院和背景
node scripts/render-house.mjs house.farm --seed 827 --width 1.15 --depth 0.95 --roofHeight 1.2 --cutout --name farmhouse-827

# 拉高钟塔，从左侧打光
node scripts/render-house.mjs house.belfry --tall 1.15 --light left --name tower-left

# 山城全景，以及适合与原画叠合的透明建筑层
node scripts/render-house.mjs house.hilltown
node scripts/render-house.mjs house.hilltown --view reference --cutout --name town-reference
```

每条命令都在 `dist-offline/houses/` 下写一张 PNG 和一份同名 JSON。默认文件名是素材编号，重复使用同名会覆盖之前的结果。用 `--name` 区分版本，名称里不用写路径或扩展名。出图不需要启动网站，不会改写素材库缩略图。

### 读回配方

```sh
# 完整复用上一次的模型和出图设置
node scripts/render-house.mjs dist-offline/houses/farmhouse-827.json --name farmhouse-replay

# 只换光向，保留造型、笔触和机位
node scripts/render-house.mjs dist-offline/houses/farmhouse-827.json --light back --name farmhouse-back
```

从素材库下载的文件也可以直接替换命令中的 JSON 路径。命令行选项优先于配方，不填的参数沿用该房型的默认值。下面的配方可以另存为 `stone-house.json`，运行 `node scripts/render-house.mjs stone-house.json --name stone-house`。

```json
{
  "id": "house.farm",
  "version": 1,
  "params": { "seed": 827, "width": 1.15, "depth": 0.95, "roofHeight": 1.2 },
  "render": { "view": "default", "light": "right", "cutout": true }
}
```

## 选择房型和参数

| 素材编号 | 默认种子 | 造型与用途 |
| --- | ---: | --- |
| `house.farm` | 115 | 两层石屋，带门廊、百叶窗、老虎窗、烟囱和窗台花箱。适合近景。 |
| `house.barn` | 671 | 木板谷仓，双坡瓦顶、木梁和对开门。适合山脚或院落。 |
| `house.belfry` | 281 | 主钟塔，带拱形钟窗、铜钟、曲面尖顶和风向标。 |
| `house.chapel` | 163 | 石砌礼堂，带圆形花窗、扶壁和后侧小塔。 |
| `house.gate` | 354 | 拱券城门，门洞贯通。适合连接城墙和台阶。 |
| `house.hilltown` | 568 | 已排布的山城，包含主堡、塔楼、礼堂、民居、谷仓、围墙及坡地。 |

| 参数 | 范围和步长 | 用法 |
| --- | --- | --- |
| `seed` | 1–999999，整数 | 改变瓦片错落、石块、木作等细节。山城的建筑数量和布局保持固定。 |
| `width` | 0.60–1.45，步长 0.05 | 整体沿 X 轴缩放。 |
| `tall` | 0.60–1.40，步长 0.05 | 整体沿 Y 轴缩放，包含屋顶。 |
| `depth` | 0.60–1.50，步长 0.05 | 整体沿 Z 轴缩放。 |
| `roofHeight` | 0.65–1.45，步长 0.05 | 仅 `house.farm`。抬高或压低屋脊，烟囱与老虎窗随之调整，墙高不变。 |

所有比例默认是 1。数值按[素材目录](../../library/catalog.js)的步长取整并限制在范围内。复现时以导出的 JSON 为准。想让谷仓显得低而宽，可以先试 `width=1.2`、`tall=0.85`。想完整放大建筑，三个轴用同一比例。

### 机位与光照

- `--light right` 是默认的右前光。保持上午九点，还可以用 `left`、`front`、`back`、`top` 检查左、前、后、顶光。换光时保持模型和种子不变。
- `--cutout` 导出透明建筑。单栋石屋省去院地，山城保留围墙和石阶，坡地只参与遮挡，避免露出埋在地下的墙脚。
- 山城默认全景为 2400 × 1302。加上 `--view reference` 使用原图的 1373 × 1824 竖幅机位，右侧民居按画框裁切。需要完整轮廓时用默认全景加 `--cutout`。叠合时保持整张画布，不要自动裁掉透明留白。
- 模型和绘制选项分开保存。素材库的三维预览使用正交相机，命令出图使用[透视机位](render.js)。同一配方复现同一造型，不同浏览器的抗锯齿边缘可能略有差异。

## 在 Three.js 里复用三维模型

在项目已有的浏览器模块里调用 [createAsset](../../library/create.js)。以下示例的导入路径相对项目根目录。宿主已经提供 `scene`、`camera`、`renderer`、`lamps` 和 `shadows`，复用[共享光照](../../LIGHTING.md)。

```js
import {createAsset} from './library/create.js'

const ref = {id: 'house.farm', params: {seed: 827, width: 1.15, depth: 0.95, roofHeight: 1.2}}
const house = await createAsset(ref.id, ref.params)
house.root.position.set(0, 0, 0)
house.root.rotation.y = -Math.PI / 8
scene.add(house.root)
lamps.attach(scene)
shadows.attach(scene, 32)

function draw(seconds) {
  house.update?.(seconds, camera)
  lamps.update()
  shadows.update()
  renderer.render(scene, camera)
}

function removeHouse() {
  house.dispose()
  lamps.attach(scene)
  shadows.attach(scene, 32)
}
```

宿主在绘制前调用 `draw`，退出时调用 `removeHouse`。已有渲染循环只需并入对应步骤。模型底部居中，Y 轴向上，正门朝局部 +Z。示例的 32 米投影范围适合原点附近的单栋石屋。整座默认山城可用 98 米，多栋建筑按总范围设置，全部加入后再统一收集光源和投影物。只把 `params` 传给生成器，`render` 留给出图脚本。

## 制作新房型

1. **先确定体块和开间。** 在[石屋](../../library/models/hamlet/farm.js)或[通用民居与谷仓](../../library/models/hamlet/dwelling.js)基础上做新入口。先定面宽、进深、檐高，再画门窗。内部建模尺寸以米为单位，与上面的整体缩放比例分开。新房型保留独立编号，避免覆盖原有石屋。
2. **做出门窗厚度。** [墙面生成器](../../library/models/hamlet/wall.js)的 `facade(m, width, bays, h, ink)` 在局部立面上开洞。每个洞口依次填写水平中心、底边高、宽、高、类型。例子 `[0, 0.30, 1.40, 2.20, 'door']` 是正中的门，`[-2, 3.05, 0.85, 1.20, 'arch']` 是左上拱窗。洞口留出窗台和过梁的位置。
3. **打破过于笔直的轮廓。** [瓦顶](../../library/models/hamlet/tiles.js)从屋檐向脊线逐层搭接，瓦口有厚度，脊线略起伏。主塔沿用[钟塔造型](../../library/models/hamlet/belfry.js)的深窗、木架、铜钟和收分尖顶。远处小塔可选尖顶、细尖顶或圆顶。
4. **让笔触跟着表面走。** 红瓦偏赭红，石墙用暖灰和淡米色，门窗用深木色和低饱和青绿，塔顶用深紫灰。[厚涂笔触](../../library/models/hamlet/impasto.js)贴合屋面和墙面，瓦片沿坡向排，石墙用长短不同的碎笔。檐下与窗洞保留接触暗色，亮面、背光冷色和投影交给[建筑材质](../../src/materials/house-paint.js)与场景主光。
5. **排布和验收。** [山城布局](../../library/models/hamlet/settlement.js)的每一行依次记录类型、X、Z、绕 Y 轴的弧度、缩放和局部选项。修改顺序时同步核对[挡墙与台阶](../../library/models/hamlet/stonework.js)引用的地块下标。检查塔尖剪影、屋顶穿插、门槛落地、城门通行和五向换光。背光时要分得清石墙、窗洞和木框。

### 从单层民居和小塔开始组合

新建布局时，可参考下面两条记录。它们供 `settlement.js` 内部使用，不能直接填入素材库的 `params`。

```js
const lots = [
  ['farm', -8, 4, -0.25, 1, {w: 7.6, d: 5.4, h: 3.3, rise: 1.65, story: false, porch: true, flue: false}],
  ['turret', 2, -3, 0, 1, {w: 2.3, h: 7.5, cap: 3.2, hood: 'needle'}]
]
```

第一栋面宽 7.6 米、进深 5.4 米、檐高 3.3 米，屋脊比屋檐高 1.65 米。关掉二层窗和烟囱，保留门廊。布局中的 `farm` 使用通用民居，`hero` 才是近景的精细红瓦石屋。第二栋用 `cap` 控制塔顶高度，`hood` 可选 `spire`（尖顶）、`needle`（细尖顶）或 `cupola`（圆顶）。[地块函数](../../library/models/hamlet/terraces.js)按建筑位置计算落地高度。

新增永久房型时，在[素材目录](../../library/catalog.js)登记编号、默认参数和来源，在[建筑生成器](../../library/builders/house.js)调用的 [settlement.js](../../library/models/hamlet/settlement.js) 中补齐 `plans`、`describe` 与单体分发，并在[出图预设](render.js)补上单体机位。运行 `npm run build` 自动生成[中远景模型及三档预览](../../library/levels/README.md)，再用 `node scripts/check-architecture.mjs` 验证目录。可用 `npm run test:levels -- house.farm` 单独检查一栋石屋。仅制作一次性变体时，保存配方即可。
