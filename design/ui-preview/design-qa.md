# 设计样稿与游戏控制验收

final result: passed

更新日期：2026-09-22。

## 范围与依据

用户已批准本机 Playwright 截图。开场、继续体验、章节小结和结算的布局修改位于独立的 `design/ui-preview`，尚未接入正式游戏的开场与结算页。图标工具栏已应用到正式游戏与正式主页。

视觉依据为用户认可的上一版样稿、已有电影序章与纪实复盘风格，以及项目真实场景资产；不声明 ImageGen 像素级还原。

source visual truth path:
- Git 提交 d67169d 中的 design/ui-preview/qa/landscape-ending.png
- Git 提交 d67169d 中的 design/ui-preview/qa/mobile-ending.png
- ../../public/assets/scenes/office-ch1-image2.webp
- ../../public/assets/scenes/study-final-image2.webp
- ../../public/assets/scenes/home-warm-image2.webp
- ../../public/assets/scenes/interrogation-image2.webp

## 响应式设计

- 宽度至少 640px 的横屏采用视口内布局，场景与操作区左右排列。核心信息及主按钮无需整页下滑。
- 结算页保留总结与操作，复盘内容在右侧局部滚动；低高度横屏的选择回顾逐条翻页，逐章数值可展开。
- 竖屏保留原有纵向阅读布局，不强行压缩全部内容。
- 正式游戏的返回主页、切换方向、全屏使用 Lucide 图标，触控区域为 44×44px，保留无障碍名称与悬停、焦点提示。

## 验证结果

- Chromium / Playwright；deviceScaleFactor=1；截图采用 fullPage，不拉伸。
- 六种视口：1440×1000、390×844、375×667、844×390、667×375、1024×768。
- 四个主要页面共 24 个组合通过：无水平溢出、无缺失图片；横屏文档高度不超过视口，主按钮可见，结算标题与总结不重叠。
- 登记校验、页面导航、结局切换、复盘页签、方向键、回顾翻页、数值展开、信息弹窗与重来通过。
- pageerror 与资源 HTTP 错误为 0，记录见 qa/checks.json。
- `npm run typecheck`、`npm run build` 通过。
- `npx playwright test tests/e2e/game-controls.spec.ts --project=mobile`：5 项通过，覆盖原生横屏、模拟横屏、方向切换时保留进度、全屏与错误提示、切换用户时清空进度。

implementation screenshot path:
- qa/landscape-welcome.png
- qa/landscape-home.png
- qa/landscape-stage.png
- qa/landscape-ending.png
- qa/landscape-small-home.png
- qa/landscape-small-ending.png
- qa/landscape-small-risk.png
- qa/landscape-small-regulations.png
- qa/landscape-small-choices.png
- qa/portrait-small-welcome.png
- qa/mobile-ending.png
- qa/tablet-ending.png

## 视觉核对

已并排检查上一版与本版截图：844×390 横屏结算的完整页面高度从 1147px 收至 390px；390×844 竖屏结算仍为 1688px，保持既有阅读布局。横屏重排为用户要求的有意变更。

小横屏已修复章节标题换行导致底部入口被挤出、章节小结内容过高、结算标题与总结重叠等问题。图表按实际显示高度绘制，低高度减少纵轴刻度，避免文本被缩放压扁。场景保持 cover 裁切，无拉伸；字体、克制警示红与浅色阅读区域沿用已认可设计。

## 限制

- 复盘长内容允许局部滚动；竖屏和宽度小于 640px 的横屏采用自然页面滚动。
- 未进行微信内嵌浏览器、iOS 真机或软键盘验证。
- 样稿尚未接入真实登录、成绩、存档与周目判定；曲线和回顾保留示例标识。正式接入仍需覆盖所有结局及真实路径。
