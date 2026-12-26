# 林间集 · 浏览器本机录制

## 使用

用桌面 Chrome 或 Edge 打开场景 HTML，在右下角点「录制」。素材详情里的入口在旋转与复位旁。用原视角保持机位，或选「往返」填 30° 和 60°。时长 14 秒表示去、回各 7 秒。「持续旋转」可改圈数、每圈秒数或速度，负圈数反转。单向和往返的速度是平均角速度。

光照可保持当前值、固定在某个时刻、从一个时刻走到另一个时刻或循环 24 小时。起止时间按向前走计算，可跨午夜。画幅有 3:4、9:16、16:9，短边可选 540、720、1080 像素。先拖动时间轴看构图，再点「预览」或「开始录制」。结束后点「下载 MP4」或「下载 WEBM」。停止会保留已完成的有效片段，关闭面板则取消并恢复原视角。录制过程中保持当前页面可见。

所有画面由打开 HTML 的浏览器绘制。录制组件不申请桌面或麦克风权限，不上传导入文件、画面或声音。网页版本按需读取同站播放器模块、配乐和导出模板。离线版本已内嵌这些资源。预览播放所选配乐，逐帧录制按视频时间轴写入所选配乐。默认优先 H.264 MP4，有声 MP4 需要 AAC 编码能力。缺少相应编码器时使用 WebM。支持 WebCodecs 时逐帧写入，实际耗时可能超过片长。实时回退路径使用 captureStream 与 MediaRecorder。面板分别显示渲染速度和从成片读取的帧数、帧率。

## 生成场景时复用

按 [场景约定](../ARCHITECTURE.md) 登记的场景自动获得录制入口。运行 `npm run build:offline -- camp` 可生成带按钮的 `dist-offline/scenes/camp.html` 和可直接调参的 `dist-offline/recorder.html`。切换场景只需替换命令里的场景 ID。普通视角按焦点环绕，自由视角在原地转头。录制始终使用相机副本。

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
| render({angle,hour,seconds},width,height) | 同步绘制指定时刻，angle 和 hour 为 null 时使用进入面板前的值。动画使用绝对秒数，允许反向拖动 |
| restore() | 还原时钟、光照、相机、画幅及原绘制循环 |
| lightEnabled | 可选。false 时不显示光照设置 |

## 独立预览文件

打开 recorder.html 后，可在左上角切换场景和素材，也可拖入本版本生成的离线场景或录制预览。素材和已登记的场景可以「导出预览 HTML」，重新打开即可播放、修改和下载视频。其 groveTake 数据包含编号、版本、素材参数或场景季节、相机快照与录制设置。导入只读取受限的 JSON 数据，用本版本内置的模型和程序重建，不执行导入文件的脚本。无此数据的旧 HTML、任意网站和未登记模型无法自动接入。单独使用适配器时可以预览和录制，HTML 往返还需要内置生成器能够按编号重建对象。

## 验证

先运行 `node scripts/check-recorder.mjs` 核对角度、昼夜和恢复。运行 `node scripts/check-recorder-browser.mjs` 使用独立的测试画布验证按钮、预览、停止、取消、有声与静音下载、编码回退以及网络请求范围。生成 camp 离线页后运行 `node scripts/check-recorder-offline.mjs`，核对断网下的相机、文件往返及取消。
