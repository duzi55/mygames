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
