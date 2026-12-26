# 林间集 · 浏览器本机录制

## 使用

打开林间集首页、素材库或收藏页，点顶部绿色的「通用录制器」。也可以直接打开 `#recorder`。按分类或名称选取场景、三维素材，或点击「导入 HTML」选择兼容的预览文件。可直接把文件拖进选择窗口。可在 `#recorder/` 后加场景或素材编号直达取景器，例如 `#recorder/shrine`。固定机位对照页的「录制」会打开同一场景的三维播放器，视频不含对照用的滑块和标签。选择器沿用当前素材分类，会把最近使用的项目排在前面。离线总包 `dist-offline/index.html` 包含相同入口。

用桌面 Chrome 或 Edge 打开场景 HTML，在右下角点「录制」。素材详情里的入口在旋转与复位旁。从场景或素材详情进入时，面板会保留刚才的机位。可选「往返」填 30° 和 60°。时长 14 秒表示去、回各 7 秒。「持续旋转」可改圈数、每圈秒数或速度，负圈数反转。单向和往返的速度是平均角速度。

### 先设计镜头，再预览和录制

在取景区拖动旋转，滚轮推拉，右键或 Shift 配合拖动平移，触屏可用双指。场景可点「自由视角」在原地环顾，按 WASD 移动，Q 下降，E 上升，Shift 加速。「复位」或 Home 回到打开面板时的机位。

- 找好位置后选「固定机位」或「持续旋转」。环绕视角围绕焦点旋转，自由视角从当前站位向四周看。勾选「循环预览」可以连续检查运动衔接。
- 想从一个机位移动到另一个机位时，依次点「设为起点」、移动镜头、「设为终点」。面板会切到「运镜脚本」。水平角会保留实际转过的圈数。
- 想自己控制路线时，先定好开始位置和时长，再点「记下运镜」。拖动和按键操作会按时间记录。中途可点「停止」结束。拖动时间轴可以反复检查，再点「开始录制」。调整时长会等比例重放路线。
- 有季节接口的场景会显示「季节」。支持固定季节、两季渐变、四季流转和四季循环。流转从所选季节依次走过四季，循环会回到选定的第一季。镜头、换季、光照和配乐都使用同一条时间轴。

光照可保持当前值、固定在某个时刻、从一个时刻走到另一个时刻或循环 24 小时。起止时间按向前走计算，可跨午夜。画幅有 3:4、9:16、16:9，短边可选 540、720、1080 像素。先拖动时间轴看构图，再点「预览」或「开始录制」。结束后点「下载 MP4」或「下载 WEBM」。停止会保留已完成的有效片段，关闭面板则取消并恢复原视角。录制过程中保持当前页面可见。

### 在场景里边操作边录

从原场景点「录制」→「回到场景实录」，或从素材库「通用录制器」选择一个场景后点「进入场景实录」。取景时选好的自由机位会一起带进场景，其他视角沿用场景原有镜头。确认构图后点「开始实录」。可勾选「录到停止」。自由移动、自动旋转、漫游、跟随、手动换季和调光都会照实录下。可用的动作取决于原场景。实录按场景当前画幅拍摄，短边设置仅作为上限，窗口变化时等比留边。实录不播放预设脚本，也不包含控制面板或鼠标。单独导出的录制预览仅提供脚本和取景功能。

实录工具栏里可以直接选曲、试听和调音量。开拍时从曲首播放，扬声器和视频听到同一个混音。拍摄中点「暂停」会让视频的配乐同时静音，点「继续」从暂停处接着放。录制期间曲目锁定，结束后可换歌再录。选「无配乐」会输出没有音轨的视频。

实录的配乐菜单还有「选本机音乐…」。可以选择自己有权使用的 WAV、MP3 等浏览器能解码的本地音频，选中后会开始试听。文件仅供本次实录使用，会随实录工具栏关闭而释放。它不会上传、写入素材库或打包进预览 HTML。

所有画面由打开 HTML 的浏览器绘制。录制组件不申请桌面或麦克风权限，不上传导入文件、画面或声音。网页版本按需读取同站播放器模块、配乐和导出模板。离线版本已内嵌这些资源。预览播放所选配乐，逐帧录制按视频时间轴写入所选配乐。默认优先 H.264 MP4，有声 MP4 需要 AAC 编码能力。缺少相应编码器时使用 WebM。支持 WebCodecs 时逐帧写入，实际耗时可能超过片长。实时回退路径使用 captureStream 与 MediaRecorder。面板分别显示渲染速度和从成片读取的帧数、帧率。

## 生成场景时复用

按 [场景约定](../ARCHITECTURE.md) 登记的场景自动获得录制入口。运行 `npm run build:offline -- camp` 可生成带按钮的 `dist-offline/scenes/camp.html` 和可直接调参的 `dist-offline/recorder.html`。切换场景只需替换命令里的场景 ID。普通视角按焦点环绕，自由视角在原地转头。脚本预览和录制使用相机副本。实录直接跟随原场景的最终画面。

标有 `comparison` 的场景单独导出时仍保留原有的固定构图与对照操作。请从完整素材库的场景页点「录制」，或从「通用录制器」选它。如果沉浸式场景需要指定初始机位，可在场景入口提供 `frame(camera)` 以设置透视相机的位置、方向和视野。已保存的机位优先。

在独立生成器中，可复用以下入口。示例假定已有 Three.js 的 renderer、camera、scene、target、动画循环以及按钮。requestDraw 恢复原循环。若场景使用共享阴影和局部光，渲染前一并更新。省略 target 即为原地旋转。

```js
import {bindRecorder} from './src/ui/record-button.js'
import {sceneCapture} from './src/camera/capture.js'

const unbind = bindRecorder(document.querySelector('#record'), () => {
  stopDrawing()
  return {
    title: '我的场景',
    settings: {motion:'back', start:30, end:60, duration:14, sun:'day'},
    adapter: sceneCapture({
      renderer, camera, target,
      render(eye, seconds) {
        animate(seconds, eye)
        renderer.render(scene, eye)
      },
      restore: requestDraw
    })
  }
})
// 移除场景时调用 unbind()
```

用项目的打包方式编译模块。离线配乐按 scripts/offline.mjs 内的 groveAudio 数据格式嵌入，或使用网页构建的 library/music 文件。相机适配器使用林间集的太阳与天空，未接入光照的场景传入 `lightEnabled:false`。自定义渲染器可直接提供下列接口，无须依赖 Three.js。

| 成员 | 约定 |
| --- | --- |
| canvas | 只含作品画面的 HTMLCanvasElement |
| angle | 原水平角，单位为度 |
| render({angle,hour,seconds,shot,season},width,height) | 同步绘制指定时刻，angle 和 hour 为 null 时使用进入面板前的值。动画使用绝对秒数，允许反向拖动 |
| restore() | 还原时钟、光照、相机、画幅及原绘制循环 |
| lightEnabled | 可选。false 时不显示光照设置 |
| rig | 可选。提供 home、canFly、span 和 flyDistance 后启用可交互取景及路线采样。home 和 shot 使用相同的数字格式，包含 free、x、y、z、yaw、tilt 和 zoom。水平角和俯仰角用度，俯视为正。free 为真时坐标表示眼睛位置，否则表示环绕焦点 |
| season | 可选。初始季节为 spring、summer、autumn 或 winter 时开启季节控制 |

场景生成器的 build 可返回 seasonPaint。它原有的 apply 和 tick 负责场景内操作，另提供 capture() 返回 {initial, sample, restore}。initial 是打开面板时的季节。sample({from, to, mix}) 按混合比例更新原场景着色器，允许跳帧和倒放。sample(undefined) 与 restore() 都回到原状态。四季山门是已接入的参考。其他动态效果只要绘制在场景画布上，即可直接使用实录。

自定义场景使用 bindRecorder 时可额外返回 live 对象。source 是最终画布。listen(onFrame) 在每次实际绘制完成后、WebGL 后台缓冲区丢弃前同步调用 onFrame，并返回移除监听的函数。setActive(on) 处理界面和原配乐的静音与恢复。实录用 captureStream 和 MediaRecorder，只写入所选配乐，速度取决于本机绘制与编码性能。

## 独立预览文件

打开 recorder.html 后，可在左上角切换场景和素材，也可拖入本版本生成的离线场景或录制预览。素材和已登记的场景可以「导出预览 HTML」，重新打开即可播放、修改和下载视频。其 groveTake 数据包含编号、版本、素材参数或场景季节、相机快照、运镜轨迹与录制设置。导入只读取受限的 JSON 数据，用本版本内置的模型和程序重建，不执行导入文件的脚本。旧 HTML 若包含画布并能唯一匹配同名场景或素材，可点「使用库中…」打开默认版本。这一步只借用名称，原文件的自定义修改无法保留。任意网站和未登记模型无法自动接入。单独使用适配器时可以预览和录制，HTML 往返还需要内置生成器能够按编号重建对象。

## 验证

先运行 `node scripts/check-recorder.mjs` 核对角度、昼夜和恢复。运行 `node scripts/check-recorder-browser.mjs` 使用独立的测试画布验证按钮、预览、停止、取消、有声与静音下载、编码回退以及网络请求范围。生成 camp 离线页后运行 `node scripts/check-recorder-offline.mjs`，核对断网下的相机、文件往返及取消。

运行 `npm run build` 和 `npm run build:offline -- camp` 后，执行 `node scripts/check-gallery-recorder.mjs`。它从网页和离线总包的导航进入，检查分类搜索、拖放、导出再导入、最近使用的素材参数、退出和移动端布局，并从对照页进入三维场景实录。

运行 `node scripts/check-record-controls.mjs` 验证交互、实录、脚本录制及解码后的画面变化。运行 `node scripts/check-season-recorder.mjs` 通过网页版和离线总包核对四季山门、运镜导出、进入场景实录和退出恢复。
