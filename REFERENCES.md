# 溪畔营地的视觉参考

树木与溪畔场景采用独立编写的 Three.js 生成器。下表列出的项目用于对照方法。素材库另行收录的 CC0 道具见 README.md。

| 参考 | 观察 | 本项目的选择 |
| --- | --- | --- |
| [TheMIU · Stylized Fluffy Tree Shader](https://github.com/TheMIU/Stylized-Fluffy-Tree-Shader) | Godot 用朝向控制和透明度裁切表现蓬松树叶。 | 在有空间厚度的枝簇上放置不规则笔触。用一套亮暗分色统一树与地表。 |
| [Godot Ghibli Watercolor Grass 的着色器](https://github.com/Lnnnnnnl/godot-ghibli-watercolor-grass/blob/main/skills/godot-ghibli-watercolor-grass/resources/shaders/wind_grass_wave.gdshader) | 根据场景坐标读取草地颜色，单片草的笔触只做局部明暗变化。 | 用程序计算的同一片地表明暗决定草根和草丛颜色。草尖、小块苔斑沿用松树色板。 |
| [2Retr0 · GodotGrass](https://github.com/2Retr0/GodotGrass#environmental-factors) | 空间上相邻的草叶具有相近的朝向、高度、弯曲度。 | 按位置成组改变草的高度和方向，草丛之间保留短草地。 |
| [Erkaman · gl-rock](https://github.com/Erkaman/gl-rock#explanation) | 在圆润体上选取局部平面削切，保留部分自然弧面。 | 在溪石顶面和局部侧面做削切，切面按来光分色，石缝和顶面铺少量苔斑。 |
| [Three.js 草与水场景](https://github.com/boona13/threejs-grass-water-shaders) | 地表高度、坡度和水边的植被分布可协同控制。 | 将草、溪石和水流放在同一条有高差的河道坐标上，局部留出水面。 |

这些参考是独立项目。它们和用户截图中的树没有已知的共同生成器。

## 白狼的造型和动作

- 对照 [Khronos Fox](https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox) 的材质分区、关节和 Survey、Walk、Run 三组动作。该示例的原模型标注为 CC0，绑定、动画和转换部分标注为 CC BY 4.0。这里用顶点色画白狼的眉线、颈毛和背部明暗，轮廓和动作均由本项目生成。没有嵌入示例的模型、纹理或动画数据。
- 参考 [Three.js 动画混合示例](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_blending.html) 对待机、行走、奔跑之间的权重切换。这里由实际走过的距离决定步态进度，转身、嗅闻和张望的权重分别平滑变化。

## 森林的配色基准

用户指定的参考是白底的溪畔营地，画面左侧为橙红白桦，右侧为深青绿的松树和暖色帐篷。以朝光的金橙和背光的酒红区分叶簇，松针从青黑过渡到黄绿，草地沿用营地的苔绿。树林按树种混合少量不同的中间色。比较时先看 09:00 的全景，再看 15:37 的受光面。换季应另存配色，避免用全局去色或加灰来覆盖默认色板。


## 金穗原野的耕地与田界

使用用户分享的竖幅画面和麦田土径小样对照机位、色彩与远近层次。图像只用于观察。天空、海湾、麦穗、道路、树木和山城来自项目的程序化生成器。

- [南唐斯国家公园的农田及林地景观评估](https://www.southdowns.gov.uk/app/uploads/2015/03/ILCA-Appendix-K-Mixed-Farmland-and-Woodland-Vale.pdf) 提供树篱、零星乔木和田块尺度的参考。保留田埂间的视线缺口。
- [美国农业部自然资源保护局介绍草沟](https://www.nrcs.usda.gov/state-offices/indiana/news/ask-the-indiana-nrcs-expert-grassed-waterways)。在汇水低处留草，作物退到两侧。
- [英国农业与园艺发展委员会的谷物倒伏介绍](https://ahdb.org.uk/knowledge-library/an-introduction-to-lodging-in-cereals)。麦田中加入成簇低伏与倾斜的植株，风吹过时仍保留这些局部差异。
- [英国农业环境措施中的可耕地边缘](https://www.gov.uk/find-funding-for-land-or-farms/ahw11-cultivated-areas-for-arable-plants) 为路边的低草和未播种区域提供参考。

这些资料用于景观布置，未引入站外美术文件。

### 连片植被与场景分级

- [Sucker Punch 环境负责人 Joanna Wang](https://blog.playstation.com/?p=333111) 介绍《对马岛之魂》的区域配色、减少纹理噪声和草浪的整体运动。在原野保留大片相近色调，把碎笔触和明暗对比集中在田界与受光的麦穗上。
- [《孤岛惊魂 5》的环境制作](https://blog.playstation.com/?p=199418) 参照湿度和地貌选草。草沟与坡顶分别选择低伏草本和干燥麦地。
- [AMD GPUOpen 的草地渲染示例](https://gpuopen.com/learn/mesh_shaders/mesh_shaders-procedural_grass_rendering/) 说明随距离减少茎叶时维持覆盖的方法。[Unity 的 LOD Group 文档](https://docs.unity3d.com/6000.0/Documentation/Manual/class-LODGroup.html) 说明投影比例与过渡区间。
- [GPU Gems 第 7 章](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-7-rendering-countless-blades-waving-grass) 介绍多方向交叉植被和受风弯曲。项目通过 Three.js 实例批次、折面插值与世界风场实现，纹理由项目笔刷生成。
