# fx-999CN CW（SimU8 样例固件）网页版

把 Windows 版 `CASIO-999-CNCW-2026-27.exe`（CasperYC 外壳 + Casio SimU8 引擎 + 样例固件）移植到浏览器的版本：
皮肤、LCD（4 级灰度 + 抗锯齿状态栏）、触控按键都在网页里，实际运算由同款固件跑在 WASM 化的 CasioEmuMsvc 核心里完成。

## 目录结构（直接部署这个目录）

```
index.html
app.js
assets/
  CasioEmuCore.js / .wasm / .data   模拟器核心（单线程 WASM，不需要 SharedArrayBuffer / COOP-COEP 头）
  rom.js                            固件 ROM（base64 内嵌）
  face.png                          计算器皮肤位图（已抠底为黑底）
  keys.js                           按键布局表
.nojekyll                           避免 GitHub Pages 用 Jekyll 处理
```

所有资源都是相对路径，放在 GitHub Pages 的项目子路径（`https://<用户>.github.io/<仓库>/`）下也可以正常运行。

## 部署到 GitHub Pages

1. 新建一个公开仓库（例如 `fx999cw`），把本目录里的**全部内容**（含 `.nojekyll`）放到仓库根目录。
2. push 到 GitHub 的 `main` 分支。
3. 仓库 → Settings → Pages → Build and deployment：Source 选 *Deploy from a branch*，Branch 选 `main` / `(root)`，保存。
4. 等 1~2 分钟，访问 `https://<用户名>.github.io/<仓库名>/`。
5. 手机 Chrome 打开后可"添加到主屏幕"，像 App 一样全屏使用。

## 版权提示

`assets/rom.js`（卡西欧固件 ROM）与 `assets/face.png`（卡西欧皮肤图）版权归卡西欧公司所有，仅供个人学习研究。
GitHub Pages 免费版只能配合**公开仓库**使用，公开上传等于公开分发这些素材，存在被投诉下架的风险。
如需公开分享，建议删除 `assets/rom.js` 与 `assets/face.png` 后作为"空壳"发布（需要用户自备固件/皮肤），
或使用 Cloudflare Pages / Netlify（支持私有仓库与访问控制）来托管完整版。

## 备注

- 桌面浏览器也能直接打开（键盘对应按键：数字/`+ - * /`、Enter=EXE、Esc=AC、Backspace=DEL、方向键=方向键）。
- 本地预览：任意静态服务器指向本目录即可，例如 `python -m http.server 8765`。
