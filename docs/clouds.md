# 程序化云层

在素材库的「天气 → 云雾」里，晴日积云（4729）保留厚涂色块，阔笔积云（1307）使用宽笔和短收笔，素白浮云（2108）默认没有方向性明暗。六件素材的编号与参数见[素材表](../README.md#动态云层)。原来的 `sky.cloud` 仍然负责场景中的拖动送风。

素材预览里的「录制」会保留蓝天背景、视角、光向、云的生长进度和自动聚散开关。风力为零时仍可移动太阳或镜头。导出的预览 HTML 可在本地重新打开。详见[录制说明](recorder.md)。

## 一片天空

`createCloudSky` 生成面向世界坐标 −Z 的一片远景。适合地面机位，单位为米。`seed` 控制云团、间距、前后排布与生命期。`air` 决定可以出现哪些云层。`style` 统一所有积云的画法，选 `impasto` 或 `swept`。高空卷云按高空条件单独生成。

```js
import {createCloudSky} from './library/cloud-sky.js'
import {cloudProfiles} from './src/environment/cloud-layers.js'

const clouds = await createCloudSky({
  air: cloudProfiles.sun, seed: 4729, style: 'impasto'
})
// 将原有天空背景置于 clouds.scene，近景单独保留透明背景。
groundScene.background = null
function render(seconds) {
  const far = clouds.update(seconds, camera, {shade: .75, coverage: 1, cycle: true})
  const previous = renderer.autoClear
  try {
    renderer.autoClear = true
    renderer.render(clouds.scene, far)
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(groundScene, camera)
  } finally {
    renderer.autoClear = previous
  }
}
// 切换天气可在旧天空仍可见时先构建下一片天空。离开时调用 clouds.dispose()。
```

两次绘制共享太阳方向和时间。`skyCamera` 保留透视机位、父级变换和取景偏移，将远景的近、远裁面设为 1,200 米和 72,000 米。若用近裁面不足 1 米的地面相机同时画几公里外的云，相邻笔触可能落进同一个深度值，移动时明暗交替。独立的深度范围能缓解这个问题。单件预览使用正交相机。

单件通过 `createAsset(id, params)` 生成。`cloudSpan` 以千米输入，`tall` 和 `depth` 控制垂直与纵深比例，`billow` 控制隆起。云底中央为模型原点。`update(seconds, camera, weather)` 传累计秒数。天气系统可以持续更新以下参数。

| `weather` 字段 | 作用 |
| --- | --- |
| `wind` | 0 至 1。0 停止形变和生命周期，0.3 对应标准播放速度。时钟按相邻调用的时间差积分。 |
| `velocity` | `{x, z}` 为世界坐标米每秒。单独控制水平位移。省略则单件停驻。 |
| `coverage` | 0 至 1。云量下降先让干燥区域变薄，降至零完全消散。 |
| `shade` | 0 至 1。0 保留轮廓与动画，统一以单色受昼夜色温影响。 |
| `opticalDepth` | 改变太阳光穿过密度场时的衰减。单色时不影响颜色。 |
| `cycle` | 单件默认关闭。开启后返回事件的 `index`、`age`、`duration`、`coverage`。 |

整片天空的 `update` 接受 `shade`、`coverage` 和 `cycle`，默认开启聚散。各层按自己的 `wind` 平流，位移和云团形变独立。`seconds` 为场景时间，暂停时保持不变，变速时连续累加。上一片云完全消散才重置路径。每次事件时长有种子扰动，单片内部另有七个连续插值的生长区域。演示时间经过压缩，不能当作实测云寿命。

## 云是如何衔接的

晴日积云有多个从相近高度起升的云峰。背后较低的云肩从峰间露出，前面的卷曲小云团挡住部分交界。峰顶留有深浅不同的开口。它们共用同一份三维密度场，太阳照进缝隙时会改变相邻团块间的遮光。远处的浅积云有自己的位置与生命周期。

阔笔积云把成组的笔向和云体局部法线结合。每一笔在投影前检查两端后方的云体密度和当前含水量，缺少支撑的一端收短。即使原本藏在内部的云面在消散过程中露出来，也会收成短而圆的笔形。笔向与形状由种子决定，转动相机时连续变化。

每片云一次实例化绘制。每个实例容纳 128 笔，笔触位置、法线、形状和颜料参数各存一份。笔刷纹理只存覆盖率和颜料纹理，不记录光照方向。光源、风力、云量、聚散与阴影变化都复用原有几何和纹理。

## 天气条件和边界

[云层判定](../src/environment/cloud-layers.js)是面向绘画场景的中纬度简化模型。高度是相对当地地面的米数，气温和露点用摄氏度，气压用 hPa，分层平流用米每秒。返回的 `lcl` 是估计抬升凝结高度处的状态，`layers` 列出有生成条件的层。没有达到条件时允许晴空。

| 环境 | 判定与用途 |
| --- | --- |
| 近地对流 | 从 `temperature`、`dewPoint` 和 `pressure` 计算干绝热抬升至饱和的位置。`thermal` 是气块比同高度环境暖的初始温差，`lapse` 是环境温度递减率（K/km）。气块需有正浮力且凝结高度低于 `cap`。之后按饱和湿绝热递减率每 20 米积分，至浮力消失、逆温盖或模拟高度上限。 |
| 浅积云与发展中的积云 | 同一层中的积云共享云底。`observedBase` 可把通过抬升判定的积云校准到实测云底。80 米为这套素材的最小成云厚度，620 米为切换浅、深轮廓的绘画阈值。两者都属于 Cu。 |
| 稳定低层 | `sheet` 提供 `base`、`depth`、水面相对湿度 `rh`（%）和逆温温差 `inversion`。此模型在低层饱和且有逆温盖时选择层云 St，抑制同一低层的热对流。碎云可作为母云解体时的独立素材。 |
| 高空冰云 | `upper` 提供 `base`、`depth`、`temperature`、冰面相对湿度 `rhi`（%）以及已有冰晶 `iceSeeded`。示例只模拟 −35°C 及以下、冰面过饱和且已有冰晶时的卷云生长。低空是否有积云独立计算。 |

`amount` 控制布置密度。高空湿度、逆温、上升温差、范围和各层风是示例输入。这里没有实时联网取天气，未模拟夹卷、降水、深对流或跨独立云片及地面的投影。阈值和简化气柱只供生成美术素材，无法用于预报。

### 观测例子

| 配置 | 观测依据 | 云类与云底 |
| --- | --- | --- |
| `sun` | 构图用示例，24°C、露点 20°C | 只生成积云，估计约 506 米 |
| `shallow` | [CYCX，22/16，SCT025，CU4](https://github.com/clarkevanswx/SynopticMet1/blob/fdc1621e2e1cc831c69bf7cc26c91bdb591ac5eb/Lab%201/sample_surface.txt#L852) | 浅积云 762 米 |
| `layers` | [CYOW，25/12，FEW050 FEW260，CU1CI1](https://github.com/clarkevanswx/SynopticMet1/blob/fdc1621e2e1cc831c69bf7cc26c91bdb591ac5eb/Lab%201/sample_surface.txt#L358) | 积云 1,524 米，卷云约 7,925 米。两层同一时刻存在。 |
| `veils` | [CYVC，23/13，FEW250，CI2](https://github.com/clarkevanswx/SynopticMet1/blob/fdc1621e2e1cc831c69bf7cc26c91bdb591ac5eb/Lab%201/sample_surface.txt#L665) | 卷云 7,620 米 |
| `sheet` | [CYRA，11/08，OVC014，ST8](https://github.com/clarkevanswx/SynopticMet1/blob/fdc1621e2e1cc831c69bf7cc26c91bdb591ac5eb/Lab%201/sample_surface.txt#L901) | 层云约 427 米 |
| `dry` | 干燥示例，28°C、露点 8°C、抬升上限 1,420 米 | 未到凝结高度，晴空 |

表中观测云底由百英尺换算，1 英尺为 0.3048 米。气温、露点和云类来自同一份机场报文。预览使用这些观测的部分字段，云层厚度、覆盖和风随示例设定。

### 计算和分类依据

- [世界气象组织 BUFR 表 020012](https://github.com/wmo-im/BUFR4/blob/6a993796bf2661deb9cfe4da25435d5870566b20/BUFRCREX_CodeFlag_en_20.csv#L396-L434)区分卷云、层云和积云，记录了同底不同发展程度的积云组合。
- [MetPy 的干绝热、湿绝热与抬升凝结高度算法](https://github.com/Unidata/MetPy/blob/db468230546b0f2b382d23ef13a5088fc498398c/src/metpy/calc/thermo.py#L468-L744)和[测试值](https://github.com/Unidata/MetPy/blob/db468230546b0f2b382d23ef13a5088fc498398c/tests/calc/test_thermo.py#L452-L456)用于检验近似计算。此处用恒定干空气比热与简化饱和水汽压公式，结果有小幅差异。
- [NCAR 收录的 Thompson 微物理方案](https://github.com/NCAR/ccpp-physics/blob/548151595de61e77777fa80fb0eb9c5569140460/physics/docs/pdftxt/THOMPSON.txt#L20)说明已有冰晶在冰面过饱和时的凝华生长。[分层辐射云方案](https://github.com/NCAR/ccpp-physics/blob/548151595de61e77777fa80fb0eb9c5569140460/physics/Radiation/radiation_clouds.F90#L70-L85)说明按层处理湿度与云量的做法。

运行 `npm run test:clouds` 检查这些判定、六种素材的受光和资源释放，以及两种积云的连续帧。
