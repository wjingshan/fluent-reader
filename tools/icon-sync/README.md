# 图标同步（icon-sync）

把设计稿里的 logo SVG 一键变成应用真正在用的图标资产，不用每次改代码。

> 只想换一次图标的话，**不用跑这个脚本**：应用里「选项 → 应用偏好 → 任务栏图标 → 自定义 → 导入图标…」
> 直接选 SVG/PNG 就行，导入时会自动裁边、生成多尺寸 ico、并把进度条强调色取成图标主色。
> 这个脚本是给「随包分发的内置版本」（默认蓝 / 橙色）用的，或者想批量重出、盯文件改动时用。

## 用法

```powershell
# 重出橙色图标 + 升 wj 版本 + 重打 asar + 提权安装 + 重启应用
python tools\icon-sync\sync-icon.py --target orange --bump --install

# 只重出资产（不安装），想先看效果时用
python tools\icon-sync\sync-icon.py --target orange

# 蓝色（默认）图标同理
python tools\icon-sync\sync-icon.py --target blue --install

# 盯着 SVG，每次保存自动重出资产（不安装）
python tools\icon-sync\sync-icon.py --target orange --watch
```

或双击：

- `1-sync-orange-and-install.cmd`：出图 + 装进 Program Files（会弹 UAC，需关掉正在运行的 Fluent Reader —— 脚本自己会先停）
- `2-watch-svg.cmd`：监听 SVG，改一次出一次资产，只写 `dist/icons`，不安装

## 每次运行做了什么

1. Edge `--headless=new` 在透明画布上渲染 SVG（`object-fit: contain`，所以 viewBox 是 300、400 还是别的都无所谓），再按 alpha 裁到画面边界。
2. 按 `config.json` 的 `margin`（默认 14/256 ≈ 5.47%）把图形缩放居中，出 `dist/icons/app-icon-orange.png`（256，RGBA）。
3. 打包 7 帧 `.ico`：16–128 为 32bpp DIB + AND 掩码，256 为 PNG。**不能整包 PNG** —— 资源管理器读不出小尺寸帧时会退回 exe 图标。
4. 顺手把 `local-patch/patch/patch.css` 里对应目标的进度条强调色改成 `config.json` 的 `accent`（块有 `/* logo-accent:xxx begin/end */` 标记，别手删标记）。
5. 同时把 `logo-orange-1024.png` / `logo-orange-256.png` 回写到设计源目录。
6. `--install` 时：停应用 → 同步 `.pack/app/dist/icons` → `asar pack` → 提权跑 `.pack/install.ps1` → 重启。

## 改了配色想同步进度条

```powershell
python tools\icon-sync\sync-icon.py --target orange --accent "#ff6f00" --install
```

`--accent` 会写回 `config.json`，之后每次出图都用它。脚本会打印 SVG 里实际出现的色板，若 `accent` 不在其中会提示最接近的一个。

## 依赖

- Python 3 + Pillow
- Microsoft Edge（路径写在 `config.json` 的 `edge`）
- 仓库内 `node_modules`（`asar`），安装路径 `C:\Program Files\Fluent Reader`
