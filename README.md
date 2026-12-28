# FocusFlow · 极简专注番茄钟

> 按照《4 天用 AI 从零上线一个小工具》系列教程完整打造并打包上线的零依赖纯静态网页应用。

[![Live Demo](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-22c55e?style=flat-square)](https://1223722113.github.io/focusflow-pomodoro/)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0-38bdf8?style=flat-square)](#)
[![License: MIT](https://img.shields.io/badge/License-MIT-f97316?style=flat-square)](LICENSE)

## 在线体验

- **公开网址（GitHub Pages）**：https://1223722113.github.io/focusflow-pomodoro/
- **本地离线使用**：下载仓库或 [Release 压缩包](https://github.com/1223722113/focusflow-pomodoro/releases)，直接双击 `index.html` 即可运行，无需安装 Node.js 或任何构建工具。

---

## 核心特性

- **精准无漂移倒计时**：基于时间戳计算剩余秒数，切换后台标签页不掉帧不误差；标签页标题实时同步倒计时。
- **三段专注节奏 + 自定义时长**：内置深度专注（25 分钟）、短休息（5 分钟）、长休息（15 分钟），支持点击右上角 `⚙` 自定义时长，每完成 4 个专注周期自动推荐长休息。
- **内置柔和和弦提示音**：使用浏览器原生 Web Audio API 实时合成完成提示音，无需加载外部音频文件，支持一键静音与试听。
- **今日专注清单 + `localStorage` 本地持久化**：支持新增、勾选完成、设为当前专注目标、删除与一键清理已完成任务，并自动记录今日完成番茄数与累计专注分钟数，刷新页面数据不丢失。
- **暗黑毛玻璃视觉 + 手机端自适应**：深炭蓝 `#0F172A` 渐变背景、发光环形进度条、番茄橙高对比主按钮与流畅微动效，桌面与手机竖屏均顺手。
- **键盘快捷键**：
  - `Space`：开始 / 暂停
  - `R`：重置当前计时
  - `1` / `2` / `3`：切换深度专注 / 短休息 / 长休息

---

## 4 阶段演进历程（对照教程）

仓库中的 `stages/` 目录完整保留了按教程 4 期一步步从零搭建出来的历史快照，方便对照学习：

| 阶段 | 文件 | 里程碑内容 |
| :--- | :--- | :--- |
| 第 1/4 期 · 搭骨架 | [`stages/v1_skeleton.html`](stages/v1_skeleton.html) | 3 要素一句话生成白底清晰结构（居中计时区 + 底部待办区） |
| 第 2/4 期 · 跑功能 | [`stages/v2_functional.html`](stages/v2_functional.html) | 积木式逐个接入真实倒计时、待办增删勾选与 `localStorage` 本地存储 |
| 第 3/4 期 · 改颜值 | [`stages/v3_styled_mobile.html`](stages/v3_styled_mobile.html) | 给出 3 个具体审美锚点升级暗黑毛玻璃视觉、发光圆环与手机自适应 |
| 第 4/4 期 · 上线版 | [`index.html`](index.html) + [`styles.css`](styles.css) + [`app.js`](app.js) | 完整正式版：自定义时长、三模式切换、无漂移计时、Web Audio 提示音与一键免费部署 |

---

## 一键部署到你自己的免费网址

因为本项目是纯静态 HTML/CSS/JS（无后端服务器依赖），你可以任选以下方式零成本上线：

1. **GitHub Pages**：Fork 本仓库 → 进入 `Settings` → `Pages` → Source 选择 `main` 分支根目录 → 保存后约 30 秒生效。
2. **Cloudflare Pages / Vercel / Netlify**：直接导入仓库或把整个文件夹拖入上传，无需任何 Build 命令，发布目录填 `.` 即可。

## License

[MIT](LICENSE)
