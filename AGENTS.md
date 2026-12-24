# 林间集项目约定

在本仓库做场景复刻、添加素材或调整风格时，先读 LIGHTING.md、PERFORMANCE.md、README.md、REFERENCES.md、presets/风格化的树/README.md 和 library/catalog.js。可先从 library/manifest.json 按 ID 查询分类、默认参数、预览路径与引用场景。场景的种植位置、素材 ID 与引用关系在 library/scenes.js。可直接查看 library/thumbs/camp.webp 和 library/thumbs/forest.webp 来对照已确认的画面。

- 默认风格以「溪畔营地」为准。白底微缩景观，边缘疏落的笔触延伸到留白中。不要额外加海面、远山、硬切圆盘或悬崖。素材库封面的山林插画只用于导航。
- “风格化的树”特指 tree.silver-birch 橙叶白桦与 tree.pine 青松。树冠成簇，亮面蜜金，暗面酒红或深青。森林、草地、溪流、岩石和帐篷使用同一绘画风格。避免全局去色、过饱和、草尖三角刺和塑料反光。默认光照 09:00。
- 所有新增或改造的三维素材与场景都遵守 [光照约定](LIGHTING.md)，包括 CC0 模型、建筑、树木、花草、岩石、水、动物与道具。素材提供固有色、笔触和法线，场景提供光源。禁止把固定方向的亮面、暗面、高光或投影烘进贴图、顶点色或生成器。自发光与无方向的局部接触暗色分开处理。
- 复用 presets/风格化的树/light.js、shadows.js 和 src/solar.js。手动光向独立于时钟、季节和机位。固定九点、镜头、风和种子，验证左、右、前、后、顶光，分别检查材质受光和投影。现有阴影收集器只支持树木，其他类型需显式接入。单件预览和场景都要检查。
- 按 [性能计划](PERFORMANCE.md) 记录交互帧时间和绘制量。移动光源不重建模型，换季复用几何，同一画面共享主光和阴影图。未做真机测试时明确标注。
- 跨对话先核对仓库、分支、提交号和工作区改动。同一路径在不同云工作区可能是独立副本。先合并源码与素材，再重新构建 index.html 等产物。保留未推送的工作，禁止用单方 HTML 覆盖另一版或强推。
- 优先复用 library/create.js 的 createAsset(id, params)，或用 library/scenes.js 的 treeRow 构建批量森林。不要从编译 HTML 复制模型。保留已有 ID，单次调整用 params 覆盖，通用改动放在同一个生成器中。新素材登记分类、子类、参数、来源和预览。树木 → 果树的样例为 tree.apple。
- 引入 CC0 素材时，先按溪畔营地的色板、笔触和轮廓处理，再收录。保留来源与许可。把处理放在共享加载流程中，缩略图、实时预览和场景引用同一份成品。木制道具可参考 library/kaykit/paint.js。
- 白狼使用 animal.wolf。造型和姿态改 src/wolf.js，行为逻辑改 src/instinct.js，接管与镜头改 src/roam.js。造型仍在迭代。拖动场景中的云可以局部送风，松手后应停驻。
- 使用 Three.js、WebGL 2 和可离线运行的 HTML。素材调整通过对话与代码完成，暂不加场景编辑器或常驻同步程序。编译用 npm run build，必要时按 README 先更新缩略图。保留现有场景入口。
