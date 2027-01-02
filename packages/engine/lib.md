# @frametell-lab/engine 可视化组件库（LIB.md）

编写页面脚本（`pages/*.js`）时，禁止从零拼装杂乱 `<div>` 与硬编码颜色。请统一调用样式 Token 与 `P.lib` 语义组件，并严格遵守字幕安全区约束。

## 画布与安全区规范

- 画布尺寸：`1920 × 1080`
- 标题区（`.hud-title`）：`y = 96..165`（不随镜头缩放移动）
- 正文安全区：`x ∈ [64, 1856]`，**`y ∈ [210, 905]`**
- 字幕安全区：**`y = 905..1080` 保留给 `.subs` 字幕条，严禁正文图形或标签压入该区域**

## 样式 Token（自动随 Style Pack 切换）

| Token                    | 语义                       | `warm-story` | `tech-dark`  |
| ------------------------ | -------------------------- | ------------ | ------------ |
| `ink` / `soft` / `muted` | 主文字 / 副文案 / 次级标注 | 暖棕墨色     | 暖白 / 灰阶  |
| `paper` / `faint`        | 卡片底面 / 轨道浅灰        | 米白纸面     | 石墨深灰卡片 |
| `blue` / `blueF`         | 主锚点 / 重点步骤          | 深青         | 工程青绿     |
| `green` / `greenF`       | 通过 / 校验成功            | 鼠尾草绿     | 荧光柔绿     |
| `orange` / `orangeF`     | 警告 / 突出重点            | 芥末琥珀     | 琥珀黄       |
| `red` / `redF`           | 错误 / 失败                | 陶土红       | 珊瑚红       |

## `P.lib` 语义组件

- `P.lib.pipelineNode(x, y, w, h, { step, title, caption, tone?, at? })`
  绘制带步骤编号胶囊、标题和说明的流程卡片。
- `P.lib.metricCard(x, y, w, h, { label, value, caption, tone?, at? })`
  绘制关键指标验收卡，大字号等宽数值配状态色调。
- `P.lib.progressBar(x, y, w, { label, ratio: (lt) => number, tone?, at? })`
  绘制由页面本地时间 `lt` 纯函数驱动的确定性进度条。

## 脉冲式镜头语法（`P.cam([...])`）

- `P.push(at, x, y, s = 1.24)`：`0.28s` 快推聚焦目标后静止保持
- `P.pan(at, x, y, s?)`：`0.30s` 横移到下一目标
- `P.slam(at, x, y, s = 1.18)`：`0.37s` 过冲后回弹砸入强调目标
- `P.shake(at, amp = 10, dur = 0.25)`：短促确定性震镜
- `P.back(at, dur = 0.45)`：拉回全景 `{ x: 960, y: 540, s: 1 }`
