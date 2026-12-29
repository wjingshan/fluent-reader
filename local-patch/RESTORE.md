# Fluent Reader（wj 补丁版）重装恢复指南

适用版本：`1.6.0-wj.29`（分支 `feat/subscription-manager`，fork `wjingshan/fluent-reader`）。
本机安装目录：`C:\Program Files\Fluent Reader`；用户数据：`%APPDATA%\fluent-reader`；本地桥服务：`H:\DSH\workbench\reactor-feeds`（fork `wjingshan/reactor-feeds`，端口 8642）。

---

## 一、重装前必须备份（订阅、文章、分组、文件夹绑定全在这里）

> wj.28 起应用内自带「设置 → 关于 → 数据备份与恢复」：一键备份数据库、设置、Eagle 文件夹绑定和图标到所选文件夹；恢复会暂存后重启生效。wj.29 起另增自动备份，定时产出的备份文件夹与手动备份同结构，同样可用「从备份恢复」选中还原。下面的目录清单用于理解备份内容，或在无法启动应用时手动带走文件。

### 1. 用户数据目录 `%APPDATA%\fluent-reader\`

| 文件 / 目录 | 作用 | 是否必带 |
|---|---|---|
| `fluent-reader.db` | 订阅源、文章、已读/未读、分组、收藏、图标引用 | **必带** |
| `config.json` | 订阅源分组、视图布局、主题、外观、浏览器映射 | **必带** |
| `eagle-folders.json` | 订阅源 → Eagle 文件夹绑定（存文件夹 id，改名挪层仍有效） | **必带** |
| `icons/` | 订阅源图标缓存 | 建议带 |
| `Network/`、`Local Storage/`、`Session Storage/`、`IndexedDB/` | 个别页面会话态 | 可选，丢了可重登 |
| `Cache/`、`Code Cache/`、`GPUCache/`、`ShaderCache/` 等 | 缓存，启动后自动重建 | **不用带** |
| `*.db.backup-*`、`config.json.bak-*` | 历史备份 | 可选冗余 |

> 直接把整个 `fluent-reader` 文件夹复制走最简单；重装后只把上表「必带/建议带」的文件还原回去即可。

### 2. 本地桥服务 `reactor-feeds`

代码本身在 GitHub fork `wjingshan/reactor-feeds`，可重新 clone；以下文件**不在 git 里或有未提交改动**，必须手动备份：

- `config.json`（订阅源清单、默认源、服务配置）
- `x-cookie.txt`、`reactor-cookie.txt`（登录 cookie，被 .gitignore 忽略）
- `cache/`（图片与描述缓存，可选）

### 3. Eagle 素材库

Eagle 应用本体、素材库目录、Eagle 里的文件夹结构属于 Eagle 自己的备份范围，不在 FR 这边；恢复 FR 前 Eagle 要能正常打开，本地 API 在 `http://127.0.0.1:41595` 可用。

---

## 二、重装后的安装

### 路线 A：有备份产物，直接注入（推荐）

前提：备份里同时有干净官方 `app.asar`、`app.asar.unpacked`、已构建的 `dist/`（对应 `.pack/app/dist`）。

1. **装运行环境**：安装 Node.js LTS（注入器用它打包 asar）。
2. **装官方 Fluent Reader**：与补丁基线同版本的官方 1.6.x 安装包，装到默认目录并**至少运行一次**，确保 `resources\app.asar.unpacked` 里有原生 `better-sqlite3` 等 `.node` 二进制。
3. **取源码**：
   ```powershell
   git clone https://github.com/wjingshan/fluent-reader.git
   cd fluent-reader
   git checkout v1.6.0-wj.27
   ```
   把备份的 `.pack` 产物（干净 `app.asar`、`app.asar.unpacked`、`.pack/app/dist`）放回仓库 `.pack` 对应位置。
4. **注入补丁**：以管理员身份运行 `.pack\install.ps1`（或双击 `.pack\安装新版.cmd`，会弹 UAC）。
   - 脚本自动关闭 FR、以干净 asar 为基底注入补丁三件套、用 `dist/` 做前端 override、写回安装目录；
   - 成功标志：`install.log` 末行为 `done`，探测到的 `main = ./dist/patch-main.js`。
5. **还原用户数据**：把备份的 `fluent-reader.db`、`config.json`、`eagle-folders.json`、`icons/` 放回新建的 `%APPDATA%\fluent-reader\`。
6. **恢复桥服务**：
   ```powershell
   git clone https://github.com/wjingshan/reactor-feeds.git
   cd reactor-feeds
   # 还原 config.json、x-cookie.txt、reactor-cookie.txt
   npm install
   # 启动服务（保持在后台/开机自启，端口 8642）
   ```
7. 启动 Fluent Reader，按下文「三、验证清单」核对。

### 路线 B：备份只剩用户数据，从源码重建

1. 装 Node.js LTS、官方 Fluent Reader 1.6.x（步骤同路线 A 第 1–2 步）。
2. clone fork、checkout 标签后构建前端：
   ```powershell
   npm install
   npm run build      # 产出 dist/（electron.js / index.js / preload.js / index.html 等）
   cd local-patch
   npm install       # 装 @electron/asar
   ```
3. **注入（带 dist override）**。注意：`local-patch\apply-patch.ps1` 只注入补丁三件套，**不含 fork 源码编译出的前端**；要完整恢复 wj.27 界面（订阅源管理页、收起按钮位置、分组视图等），必须把 `dist/` 作为第 5 个参数传给 `inject.mjs apply`（与 `.pack\install.ps1` 同一形式）：
   ```powershell
   node local-patch\inject.mjs apply `
       "<官方 app.asar>" `
       "<app.asar.unpacked 目录>" `
       "local-patch\patch" `
       "<输出 patched.asar>" `
       "<仓库 dist 目录>"
   ```
   然后把 patched.asar 拷回 `C:\Program Files\Fluent Reader\resources\app.asar`，并同步 `app.asar.unpacked`。
4. 还原用户数据与桥服务，同路线 A 第 5–6 步。

---

## 三、验证清单

- [ ] FR 正常开窗，订阅源、分组顺序、已读未读与备份前一致。
- [ ] 瀑布流卡片：悬停可播放视频/GIF；卡片角落有 Eagle 按钮；收缩多图组点按钮整组导入，展开后单张导入。
- [ ] 右键订阅源 →「订阅源设置…」里有「Eagle 收藏夹」一行，绑定文件夹名正确。
- [ ] 桥服务存活：`GET http://127.0.0.1:8642/` 与 `GET /api/state` 返回 200。
- [ ] 手动点一次 Eagle 导入，图片落进绑定文件夹（Eagle 需先启动）。

---

## 四、注意事项

- **换/升级官方 asar 后必须重新注入补丁**：否则视频悬停播放、Eagle 按钮、Referer 防盗链修复、环回 CORS 会全部失效。
- 安装目录下的 `app.asar.orig`（若存在）是还原补丁的命脉，不要删除。
- 订阅源里指向 `127.0.0.1:8642` 的地址存在数据库里；桥服务没起来时，这些源会拉取失败。
- Eagle 本地 API 地址固定为 `http://127.0.0.1:41595`，导入前 Eagle 必须在运行。
- 补丁层与 `src/` 改动互相独立：只改 `local-patch/` 不需要 `npm run build`；动了 `src/` 必须先构建再重新注入。
