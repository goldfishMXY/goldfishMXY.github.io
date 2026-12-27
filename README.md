# fx-999CN CW（SimU8 样例固件）网页版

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

手机 Chrome 打开后可"添加到主屏幕"，像 App 一样全屏使用。

## 版权提示

`assets/rom.js`（卡西欧固件 ROM）与 `assets/face.png`（卡西欧皮肤图）版权归卡西欧公司所有，仅供个人学习研究。
GitHub Pages 免费版只能配合**公开仓库**使用

## 备注

- 桌面浏览器也能直接打开（键盘对应按键：数字/`+ - * /`、Enter=EXE、Esc=AC、Backspace=DEL、方向键=方向键）。
- 本地预览：任意静态服务器指向本目录即可，例如 `python -m http.server 8765`。
