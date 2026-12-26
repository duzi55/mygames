# 林间集 · 光源与素材接入约定

**场景决定光从哪里来，素材决定在这束光下呈现什么颜色。** 新建、改造或引入的三维素材都遵循这个约定，包括程序化生成、Blender 导出和 CC0 模型。以[溪畔营地](library/thumbs/camp.webp)的色板、分簇和笔触为美术基准。

最简单的验收方法是固定机位、季节、种子和上午九点，把太阳从画面左侧拖到右侧。受光面应换边，投影应落到光源的反方向。树形、木纹、斑点和季节色保持稳定。

## 素材里放什么

| 层次 | 应保存或计算的内容 | 应避免的做法 |
| --- | --- | --- |
| 模型与纹理 | 几何、法线、固有色、木纹、叶脉、手绘笔触、材质分区 | 把朝左高光、朝右阴面、树影或屋檐投影烘进贴图、顶点色或生成器 |
| 着色器 | 用世界空间法线、当前光向和遮挡决定亮暗，按材质色板分档 | 在创建模型时用固定向量计算最终颜色，或只给全画面叠一层黄蓝色 |
| 场景 | 共用一套太阳方向、天空色、时间和遮挡数据。局部光源由场景管理 | 每棵树、每扇门各建一盏太阳，或让季节预设覆盖用户的光向 |
| 自发光与接触细节 | 火焰和灯芯可自发光。缝隙与根部可保留少量无方向接触暗色 | 用发光贴图假装照亮周围物体，用固定黑斑代替地面投影 |

导入外部模型时先检查底色图。若原图带有方向性阴影，优先取未打光的底色或重新绘制，再做风格化。保留来源和许可证。卡片可以使用带光照的渲染截图，场景必须引用同一个可重新打光的三维素材。

## 接入顺序

1. **复用现有场景控制。** [src/lighting/day.js](src/lighting/day.js) 管时间，[src/lighting/solar.js](src/lighting/solar.js) 管太阳拖动。[light.js](src/lighting/light.js) 保存共享状态。已有场景不要重复创建控制器。新场景在 [src/core/main.js](src/core/main.js) 的装配和渲染循环里接入。
2. **给材质传入当前光向。** Three.js 的 ShaderMaterial 复用 `uniforms: {...light}`，保留每个 uniform 对象的引用。光向 `beam` 从表面指向光源，使用世界坐标，Y 轴向上。法线也要变换到世界空间，包含模型旋转与非均匀缩放。朝向镜头的叶片用真实叶簇法线，避免转镜头时光跟着转。
3. **区分受光、接收阴影和投射阴影。** 三者分别验证。普通表面先用法线和光向选取色阶，再用 `illuminate` 处理树影与昼夜。树冠专用的 `leafLight` 已包含自遮挡，避免二次压暗。投影由 [shadows.js](src/lighting/shadows.js) 单独处理。
4. **接入单件预览。** 同时检查 [library/stage.js](library/stage.js) 和 [library/ui/app.js](library/ui/app.js)。新增类型需要让预览启用共享光源和太阳控件。拖光时只更新光向及必要的阴影，不重建模型、不换种子。换种子后保留手动光向，关闭时释放实例并复位。
5. **复用生成器。** 素材经 [createAsset](library/create.js) 或已有批量生成器进入场景，分类、参数与来源登记在 [catalog.js](library/catalog.js)。用同一材质重新渲染缩略图。交付前检查[性能计划](PERFORMANCE.md)。

### 方向与时间

以下代码用于已经初始化的 Three.js 场景。完整项目已有这些调用，独立接入时才需要自行装配。每个页面的光照状态共享，同时显示不同光向的多个视图时应隔离状态。

```js
import {light, setHour, setSunDirection} from './src/lighting/light.js'
import {treeShadows} from './src/lighting/shadows.js'

const shadows = treeShadows(renderer)
light.enabledForest.value = 1
setHour(9)
shadows.attach(scene, 32)  // 模型装配后调用，32 是覆盖范围，单位为米

// 来自太阳拖动或测试。传入非零向量，不能在渲染循环中写死。
function aimSun(direction) {
  setSunDirection(direction)
  request()
}
function renderFrame() {
  shadows.update()
  renderer.render(scene, camera)
}
```

这里的 `request()` 指宿主已有的按需重绘函数，暂停动画时也要响应打光。调用 `setSunDirection()` 可恢复跟随时间。增删投影物后重新调用 `attach`，销毁场景时调用 `shadows.dispose()`。渲染前先完成模型变换，再更新阴影。

`attach(scene, span)` 的覆盖宽度要包含投影物和受光面。太阳相机沿光线的深度范围为 `max(80, 1.75 × span)` 米，宽场景中的塔楼和远处遮挡物也能进入深度图。`lightDepth` 通过 `shadowDepth` 把深度差换回米，三档素材共用这套换算。模型只有细节变化时，用原件的投影范围，避免切档时阴影精度改变。

### 非树材质的最小示例

下面是静态网格的 GLSL 片段，展示如何接入共享主光。顶点和片元阶段各自声明 `varying vec3 world, axis;`，片元着色器在主函数外插入项目的 `lightGLSL`。三个色阶使用线性 RGB。实例、蒙皮和风动模型另需把相应变换应用到法线与位置。

```glsl
// 顶点阶段
world = (modelMatrix * vec4(position, 1.)).xyz;
axis = normalize((vec4(normalMatrix * normal, 0.) * viewMatrix).xyz);
gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);

// 片元阶段。shadeColor、baseColor、litColor 由材质提供。
float facing = dot(normalize(axis), normalize(beam));
vec3 ink = mix(shadeColor, baseColor, smoothstep(-.35, -.15, facing));
ink = mix(ink, litColor, smoothstep(.38, .58, facing));
gl_FragColor = vec4(illuminate(ink, world, 0., facing), 1.);
#include <colorspace_fragment>
```

## 现有能力与补齐顺序

已纳入四季山门的共享光照实现。以下约定适用于所有新增和改造内容，旧素材仍需逐项核验。

- 双树、森林、营地和四季山门支持拖动太阳。树木、山门、岩石、暖光帐篷和篝火单件预览已启用控件，溪石与草场景目前未启用。部分旧石材仍在 [src/environment/land.js](src/environment/land.js) 里按固定方向算明暗，后续改造时要拆出法线和底色。
- 深度图收集带 `userData.treePart` 的树冠和枝干，以及带 `userData.solidOccluder = true` 的实体。实体投影优先使用 `userData.draft`，其次用 `userData.full` 或自身几何，见 [山门实现](library/models/shrine-kit.js)。仅设置 Three.js 的 `castShadow` 或加入 DirectionalLight 不能使自定义着色器自动投影。
- 灯笼与营火通过共享着色器照亮周围。接入局部照明时，显式传入位置、颜色、强度和范围，按距离和表面朝向计算，超出范围不参与着色。

## 局部光源

山门与营地分支已在 [src/lighting/local-lights.js](src/lighting/local-lights.js) 接入小范围光源。生成器在灯芯所在的局部坐标添加带有 `groveLight` 标记的 PointLight。用 `glowing()` 指定发光面，只标记灯纸和灯罩。火焰继续用独立的亮色网格，营火共用一盏跳动的灯，灯串每段使用一个线光源。火星和萤火虫只保留自身的亮色。

```js
import {localLights} from './src/lighting/local-lights.js'

const lamps = localLights()
lamps.attach(scene) // 装配完成或增删发光素材后重新收集
// 每帧更新完动画和模型位置后
lamps.update()
shadows.update()
renderer.render(scene, camera)
// 离开场景或关闭预览时
lamps.attach(null)
```

场景和单件预览都调用这组接口。位置、照射范围和灯串端点跟随世界矩阵，颜色和强度由光源提供。单个视图最多传入 5 组局部光，每个表面按距离和朝向取最强两组。超出范围的灯没有贡献。自定义材质通过 `illuminate` 接收局部光，可将世界空间法线作为第五个参数传入。局部灯不额外绘制阴影图，薄墙背面可能收到少量散射光。太阳及其深度图独立工作。

运行 `node scripts/check-local-lights.mjs`。固定机位、火焰和灯纸的自发光，单独开关周围的照明，对比 09:00 和 21:00 的相同画面。最后切到双树场景检查光源是否清空。设置 `LAMP_SHOTS` 可保存对照图。运行 `node scripts/check-shrine.mjs` 时同时检查有灯的阶面明暗变化和关灯后的太阳投影方向。

## 四季山门验收

- 保留一个场景、同一机位和种植位置。按树种切换固有色、花叶与积雪，季节与太阳分别控制。保留旧入口和收藏映射。
- 固定九点、暂停风动，分别测试左、右、前、后和顶光。检查门柱亮面、檐下遮挡、石狐体积、树冠和石阶投影。切换季节后重复，手动光向不应被重置。
- 转动相机后，世界空间光向保持不变。拖太阳时，时钟和模型参数保持不变。双击太阳恢复随时间变化。
- 运行 `npm run build`、`node scripts/check-light.mjs`、`node scripts/check-previews.mjs`。双树和预览回归通过后，用 `node scripts/check-shrine.mjs` 检查四季山门的五向光照、切季和资源复用。
