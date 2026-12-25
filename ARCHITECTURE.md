# 林间集 · 模块化架构与长期演进规划

本文档说明「林间集」从单体离线 HTML 向**按分类拆分、按需加载、面向 GitHub Pages 与长期演进的现代化静态站点架构**改造后的设计原则、目录边界与扩展规范。

## 一、核心设计原则

1. **源码与构建产物解耦**：Git 主线只追踪源码、轻量化缩略图、少量基础静态资源与元数据索引 `library/manifest.json`，不再提交 20 MB+ 的编译后单体 HTML，避免历史膨胀与拉取卡顿。
2. **首屏零 3D、按分类懒加载**：
   - 图库首页（`dist/index.html`）只加载目录 UI、外部缓存样式、字体、横幅与场景封面图，禁止引入 Three.js、场景逻辑或任何 3D 生成器。
   - **场景级拆分**：进入某场景时只请求共享运行时与该场景模块（`js/scenes/<id>-*.js`）及对应配乐。
   - **素材分类级拆分**：预览单件 3D 素材时，只动态加载对应分类的生成器块（`js/assets/<category>-*.js`），例如查看树木不再下载白狼、山门或 KayKit 营地模型。
3. **构建期依赖隔离门禁**：`scripts/web.mjs` 在每次构建时读取 esbuild `metafile`，强制检查首页、每个场景、每个素材分类的完整依赖闭包，防止隐式跨分类耦合回流。
4. **双形态统一源码**：线上 GitHub Pages（`npm run build` / `npm run build:web` → `dist/`）与按需离线单文件（`npm run build:offline` → `dist-offline/`）共用同一套源码与样式模板。

## 二、源码目录分层

```text
mygames/
├─ build.mjs                   # 默认构建入口：校验 manifest + 构建模块化 dist/
├─ library/
│  ├─ catalog.js               # 素材元数据、分类与参数范围定义（单一事实源）
│  ├─ scenes.js                # 场景清单、种植表与场景引用关系
│  ├─ manifest.json            # 构建自动生成的纯 JSON 跨会话/跨工具索引
│  ├─ create.js                # 统一异步素材工厂 createAsset(id, params)，按分类动态导入
│  ├─ assemble.js              # 通用模型居中、包围盒与资源释放装配器
│  ├─ scenery.js               # 场景内同步构建辅助（供山门等单帧装配复用）
│  ├─ builders/                # 按素材分类拆分的 3D 生成器（对应独立 ESM 分包）
│  │  ├─ tree.js               # 树木（tree / signature / highland / longleaf）
│  │  ├─ plant.js              # 花草与草地刷（plant / grassland）
│  │  ├─ animal.js             # 动物（wolf）
│  │  ├─ nature.js             # 山石与水（rock / water）
│  │  ├─ camp.js               # 露营装备与 KayKit CC0 道具（tent / fire / gltf）
│  │  ├─ sky.js                # 云雾（cloud）
│  │  └─ shrine.js             # 山门建筑（shrine）
│  ├─ stage.js                 # 素材库 3D 单件预览舞台（按需动态加载）
│  ├─ local-lights.js          # 局部点/线光源管理器
│  ├─ music.js                 # 音频播放与场景配乐持久化
│  ├─ views.js                 # 正式站公开浏览统计
│  ├─ kaykit/                  # CC0 道具网格与风格化重绘管线
│  ├─ thumbs/                  # 场景与素材 WebP 缩略图
│  ├─ music/                   # 场景配乐 MP3
│  └─ ui/                      # 图库壳层（page.html / app.js / style.css / loading.js / icons.js）
├─ src/
│  ├─ main.js                  # 共享 3D 场景运行时（相机、交互、光照、风场、后处理）
│  ├─ web-loader.js            # Pages 轻量级场景加载器（并行加载共享+目标场景模块）
│  ├─ page.html                # 场景页面语义化 HTML 模板（无内联样式）
│  ├─ ui/scene.css             # 场景 UI 独立样式表（构建时压缩并生成内容哈希）
│  ├─ plans/                   # 按场景拆分的入口计划（giants / forest / camp / trees / meadow / shrine）
│  ├─ plans.js                 # 仅离线导出与源码级测试使用的同步场景注册表
│  └─ *.js                     # 各场景专属与共用图形模块（光照、地形、草地、水体、山门、白狼等）
├─ presets/风格化的树/          # 核心风格化树种、主光与深度阴影着色器
└─ scripts/
   ├─ web.mjs                  # 模块化 Pages 构建与依赖隔离校验
   ├─ offline.mjs              # 按需单文件离线导出器（输出到被忽略的 dist-offline/）
   ├─ serve.mjs                # 零依赖本地静态预览服务（npm run preview）
   ├─ manifest.mjs             # manifest 校验与生成
   ├─ scene-template.mjs       # 场景 HTML 模板渲染辅助
   ├─ serve-dist.mjs           # Playwright 本地路由 dist/ 公共辅助
   ├─ thumbs.mjs / cover.mjs   # 缩略图与首页横幅生成脚本
   └─ check-*.mjs              # 浏览器像素级、交互级、性能与分包回归测试
```

## 三、GitHub Pages 产物结构（`dist/`）

每次 `npm run build` 或 `npm run build:web` 都会重建干净的 `dist/`，由 `.github/workflows/mygames-pages.yml` 直接发布到 GitHub Pages：

```text
dist/
├─ index.html                  # 图库首页（~1.5 KB，无内联 CSS/3D）
├─ scene.html                  # 通用场景播放器（兼容 ?preset=<id>&season=... 与 iframe 嵌入）
├─ scenes/                     # 按场景分类的直达静态页面（每个 ~10 KB，共享全部缓存模块）
│  ├─ giants.html
│  ├─ forest.html
│  ├─ camp.html
│  ├─ trees.html
│  ├─ meadow.html
│  └─ shrine.html
├─ styles/
│  ├─ gallery-[hash].css       # 压缩且带内容哈希的图库样式（强缓存）
│  └─ scene-[hash].css         # 压缩且带内容哈希的场景样式（所有场景复用）
├─ js/
│  ├─ gallery-[hash].js        # 图库交互壳层（不含 Three.js）
│  ├─ scene-loader-[hash].js   # 场景按需加载引导器
│  ├─ scene-[hash].js          # 共享 3D 运行时
│  ├─ scenes/<id>-[hash].js    # 6 个独立场景分包
│  ├─ assets/<cat>-[hash].js   # 7 个独立素材分类分包
│  └─ chunks/part-[hash].js    # 自动提取的共享 ESM 块（Three.js、光照等）
├─ library/
│  ├─ manifest.json            # 线上可读的元数据索引
│  ├─ thumbs/*.webp            # 按需懒加载缩略图
│  ├─ music/*.mp3              # 按场景按需请求的音频
│  └─ ui/{forest.woff,cover.webp}
└─ licenses.txt
```

## 四、长期演进与扩展规范

### 1. 新增场景
1. 在 `library/scenes.js` 登记场景 ID、名称、引用素材和说明。
2. 新建 `src/plans/<id>.js` 并在 `src/plans.js` 登记（用于离线导出和源码测试）。
3. 在 `scripts/web.mjs` 的 `sceneOwners` 中声明新场景的独占模块，防止被其他场景意外引入。
4. 运行 `npm run build` 自动生成 `dist/js/scenes/<id>-*.js` 与 `dist/scenes/<id>.html`，再运行 `npm test` 验证。

### 2. 新增素材或新分类
- **归入现有分类**：在 `library/catalog.js` 登记 ID 与参数范围，在对应的 `library/builders/<category>.js` 添加构建逻辑。
- **新增 3D 分类**：在 `library/catalog.js` 的 `categories` 登记分类键，新建 `library/builders/<newCategory>.js`，并在 `library/create.js` 的 `loaders` 与 `scripts/web.mjs` 的 `categoryOwners` 注册。`scripts/manifest.mjs` 会自动校验每个非音频分类都存在对应的独立 builder 文件。

### 3. 离线发布策略
- 日常开发与 PR 不提交离线 HTML 到 Git。
- 需要本地离线包时运行 `npm run build:offline`（或 `node scripts/offline.mjs shrine giants` 生成指定单场景离线页），产物位于 gitignored 的 `dist-offline/`。
- 后续若对外分发稳定版本，可在 GitHub Release 工作流中自动运行 `npm run build:offline` 并将 `dist-offline/` 作为 Release 附件发布。

### 4. 后续长期规划建议
- **渲染性能优化**：按 [PERFORMANCE.md](PERFORMANCE.md) 推进白狼同骨节合批、草地与远景树冠 LOD，补齐真机（桌面核显 + 中端手机）帧率基线。
- **跨场景独立资源懒加载**：对未来可能引入的更大体积 glTF/纹理资源，延续 `library/builders/<category>.js` 的分包边界，必要时将二进制资产从 data URL 迁出为独立静态文件走 HTTP 缓存。
