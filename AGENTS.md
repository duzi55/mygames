# 林间集项目约定

## 多对话交接

本项目在多台电脑和多个独立工作区开发。验证后可在任务分支本地提交。每次推送前都需用户明确确认本次内容，之前对其他素材的确认仅限当次。用户要求暂不推送时，保留本地提交和预览。

1. 开工运行 `npm run sync:status`，核对本地改动、未推送提交、远端 main 和待合并分支。读取 `git show origin/main:AGENTS.md` 确认最新约定。检查失败时说明状态未知，保留本地工作。
2. 新任务从最新 origin/main 建独立分支，使用 `feat/`、`fix/`、`chore/` 或 `ready/` 加任务名。继续已有任务先核实归属和最新进度。旧分支缺少或落后于 origin/main 的 `.github/workflows/integrate.yml` 时，先合入最新主线或从主线新建 ready/ 分支整合旧任务，确保推送的提交包含当前工作流。工作区干净且仅落后时可快进。存在未交接的改动时先保护现场。不要在多台设备共用远端 work 分支。
3. 每次推送上述前缀都代表允许自动合并。检查差异，只提交本任务的源码、必要资源及对应产物。按改动范围构建、验证通过且用户确认后，显式推送独立分支。用户明确要求仅远端备份时才推送到 `draft/`。纯问答不创建空提交。
4. 推送后用 `git ls-remote origin refs/heads/<分支名>` 对照完整提交号，查看[云端检查](https://github.com/duzi55/mygames/actions/workflows/integrate.yml)。普通开发对话不得绕过测试直接推 main。运行结束后执行 `npm run sync:status`，以 `git merge-base --is-ancestor <本次提交号> origin/main` 的结果确认已合并。无需用户另行提醒。
5. 若出现冲突或测试失败，保留两边工作，在原任务分支排查。先整合源码和资源，重新运行 `npm run build` 更新索引和 `dist/` 并验证通过，禁止强推。修改 `.github/` 需要单独审查。无法安全判断时说明阻碍。
6. 交付时简报分支、短提交号、验证结果、是否推送、是否已入 main。若仍在排队或有未交接的改动，明确列出。网页部署另行确认。无需桌面弹窗、常驻同步或构建时联网。

7. 长期保留 main。用户要求清理分支时，先核实分支头已进入 origin/main，无开放 PR、运行中任务或其他工作区依赖，按已核实的提交号删除已完成任务分支。保留含未合并工作的分支，禁止改写主线。

## 固定目录

按 [ARCHITECTURE.md](ARCHITECTURE.md) 组织代码。src/ 下仅放 core、lighting、environment、camera、materials、scenes、ui 七个目录。新增场景使用 src/scenes/<id>/index.js，登记 library/scenes.js 与 src/scenes/registry.js。共享层禁止直接导入某一场景。复用模型放 library/models/，分类生成器放 library/builders/。树木预设保留树形，通用笔触使用 src/materials/brush.js。调整场景加载或输入时运行网页、离线和自由视角测试。

## 场景与素材

在本仓库做场景复刻、添加素材或调整风格时，先读 LIGHTING.md、PERFORMANCE.md、README.md、REFERENCES.md、presets/风格化的树/README.md 和 library/catalog.js。可先从 library/manifest.json 按 ID 查询分类、默认参数、预览路径与引用场景。场景的种植位置、素材 ID 与引用关系在 library/scenes.js。可直接查看 library/thumbs/camp.webp 和 library/thumbs/forest.webp 来对照已确认的画面。

- 本仓库所有场景和素材优先服务正常游戏尺度的三维体验。以玩家实际视角检查远景、走近过程和近处细节，保持笔触、比例与光照连贯。微缩景观和白底展示是可选的辅助预览，已有版本可以保留，新内容无需为微缩展示单独制作场景。
- 「溪畔营地」可作色板和笔触参考。白底展示时可让边缘的疏落笔触延伸到留白中。按任务范围布景，不擅自给其他场景添加海面、远山、硬切圆盘或悬崖。素材库封面的山林插画只用于导航。
- 新建或重做地形时，先画连续的手绘地表，再按生境铺草。地形默认使用 [手绘地表与土径](README.md#手绘地表与土径) 或现有的专属笔触材质。用大块固有色叠出层次，保留少量断笔和不规则边缘。裸土、草丛间隙、远景和转身后的坡面也要有笔触。土径与草丛的笔触方向分开设计，不能用光滑单色低模或均匀噪点作最终地面。用俯视、近景和侧向视角验收。
- “风格化的树”特指 tree.silver-birch 橙叶白桦与 tree.pine 青松。树冠成簇，亮面蜜金，暗面酒红或深青。森林、草地、溪流、岩石和帐篷使用同一绘画风格。避免全局去色、过饱和、草尖三角刺和塑料反光。默认光照 09:00。
- 所有新增或改造的三维素材与场景都遵守 [光照约定](LIGHTING.md)，包括 CC0 模型、建筑、树木、花草、岩石、水、动物与道具。素材提供固有色、笔触和法线，场景提供光源。禁止把固定方向的亮面、暗面、高光或投影烘进贴图、顶点色或生成器。自发光与无方向的局部接触暗色分开处理。
- 复用 src/lighting/light.js、src/lighting/shadows.js 和 src/lighting/solar.js。手动光向独立于时钟、季节和机位。固定九点、镜头、风和种子，验证左、右、前、后、顶光，分别检查材质受光和投影。树木用 userData.treePart，山门等实体投影用 userData.solidOccluder，参考 library/models/shrine-kit.js。单件预览和场景都要检查。
- 按 [性能计划](PERFORMANCE.md) 记录交互帧时间和绘制量。移动光源不重建模型，换季复用几何，同一画面共享主光和阴影图。未做真机测试时明确标注。
- 优先复用 library/create.js 的 createAsset(id, params)，或用 library/scenes.js 的 treeRow 构建批量森林。不要从编译 HTML 复制模型。保留已有 ID，单次调整用 params 覆盖，通用改动放在同一个生成器中。新素材登记分类、子类、参数、来源和预览。树木 → 果树的样例为 tree.apple。
- 引入 CC0 素材时，先按溪畔营地的色板、笔触和轮廓处理，再收录。保留来源与许可。把处理放在共享加载流程中，缩略图、实时预览和场景引用同一份成品。木制道具可参考 library/kaykit/paint.js。
- 白狼使用 animal.wolf。造型和姿态改 library/models/wolf.js，行为逻辑改 src/scenes/forest/instinct.js，接管与镜头改 src/camera/roam.js。造型仍在迭代。拖动场景中的云可以局部送风，松手后应停驻。
- 使用 Three.js、WebGL 2 与模块化 ESM 构建（架构边界见 [ARCHITECTURE.md](ARCHITECTURE.md)）。素材调整通过对话与代码完成，暂不加场景编辑器或常驻同步程序。默认构建用 `npm run build`（生成模块化 `dist/` 并更新 `library/manifest.json`，不提交编译后大体积 HTML 到 Git）；按需离线单文件导出用 `npm run build:offline`。新增素材放入对应分类的 `library/builders/<category>.js`，保持依赖隔离与现有场景入口。
