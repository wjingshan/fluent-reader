# local-patch —— 媒体互操作补丁

Fluent Reader 本体之外的一层运行时补丁，通过改写**已安装的 `app.asar`** 生效。
它不属于上游项目，也不需要重新编译 `src/`：升级 Fluent Reader 之后重跑一次即可。

## 它做什么

| 能力 | 说明 |
|---|---|
| Referer 注入 | 给 `media` / `image` 请求补上来源站点的 Referer，绕开图床防盗链 |
| 视频版 GIF 悬停播放 | 卡片里识别 `<video>`/GIF，悬停时叠一层 `<video>` 播放 |
| Eagle 导入按钮 | 瀑布流/卡片角落的按钮，把原图 + 文章链接推到本地 Eagle；收缩的多图组整组导入，展开后每张单独导入 |
| Eagle 按订阅源分文件夹 | 「订阅源设置」里的「Eagle 收藏夹」一行，填文件夹名即可；没有就新建，未设置则落 Eagle 的未整理 |
| 环回 CORS 修复 | renderer 经本地环回向 Eagle API 发请求时的预检与 CORS 头 |
| 手动备份 / 恢复 | 关于页一键把数据库、设置、Eagle 文件夹绑定和图标备份到所选文件夹；恢复暂存后重启生效，恢复前会自动留一份当前状态 |
| 自动备份 | 关于页可启用定时备份：指定文件夹、频率（1/6/12/24/72 小时）和保留份数，开机后与定时到期自动执行，旧备份按份数轮换；也可随时手动立即备份 |

## Eagle 按订阅源分文件夹

- 入口：侧栏右键某个订阅源 →「订阅源设置…」，对话框最后多出「Eagle 收藏夹」一行；填名字，回车或用「完成」关闭即生效。
- 这一行是往应用自己的对话框里注入的（克隆它自己的「URL」行，所以样式跟着系统主题走），不走独立的弹窗。
- 名字按整棵树匹配，不区分大小写；多级文件夹的子文件夹也能命中，靠名字而不是路径，所以不用记住它在哪一层。
- 同名文件夹不止一个时，下方列出候选（带路径），点一个再关闭。
- 名字在 Eagle 里没有时，关闭对话框时在**顶层新建**这个文件夹，并直接指向它。
- 留空并关闭＝改回「未整理」。
- 映射存在 `%APPDATA%\fluent-reader\eagle-folders.json`（`{ "sources": { "<sid>": { "id", "name", "path" } } }`），不进 app 自己的存储。
- 存的是文件夹 **id**：以后在 Eagle 里把这个文件夹改名或挪到别处，导入照样落进去。
- 导入时主进程把 `sid` 换成 Eagle 的 `folderId` 再调 `addFromURL`；没设置就不带 `folderId`，即 Eagle 的「未整理」。
- 若设置的文件夹已经在 Eagle 里删掉，导入仍会成功但落到未整理，并弹一条提示。
- 多图帖子在瀑布流里收缩成一组（带 ‹ › 和 `1/6` 角标）时，点 Eagle 按钮把整组图片按正文顺序批量导入；点「展开全部」拆成单张瓦片后，每张按钮只导自己这一张。视频/GIF 帖仍按单条剪辑导入，不会把封面图当图片收。
- 整组导入逐条调用导入端点，按钮上显示 `已完成/总数`；全部成功打 ✓，有失败按成功数提示。
- 只从侧栏右键进这个对话框时才有这一行：从「管理订阅源」页打开的设置没有 sid，不注入。

## 手动备份 / 恢复

入口：设置 → 关于页底部「数据备份与恢复」。

- **备份**：选一个文件夹，把 `fluent-reader.db`（含 -wal/-shm/-journal 侧车）、`config.json`、`eagle-folders.json`、`icons/` 复制进去，并写一份 `manifest.json`（版本、导出时间、清单）。缓存目录不打包。
- **恢复**：选之前的备份文件夹；主进程先把当前状态复制到 `.restore-backup-<时间戳>/` 留底，再把备份内容暂存到 `.restore-pending/`，随后重启应用——开机时在数据库打开前回写暂存文件，避免覆盖被占用的 SQLite。
- 备份文件夹是普通目录，可直接拷走或放到其他机器；恢复后若有误，可用 `.restore-backup-*` 那份回退。

### 自动备份

- 配置存在用户数据目录下的 `auto-backup.json`：开关、备份文件夹、频率（1/6/12/24/72 小时）、保留份数、上次备份时间与结果。
- 启用后：开机 20 秒后做一次，之后每 30 分钟检查一次，到期（间隔未满不重复备份）才执行；备份内容与手动一致。
- 轮换：备份文件夹内只保留最新 N 份 `fluent-reader-backup-*`（带 `manifest.json`），其余自动清理；其他文件不动。
- 「立即备份」不受开关和间隔限制，直接向配置的文件夹打一份。

## 前置

- Node.js（打包 asar 用）
- 管理员权限（写 `C:\Program Files\...`）
- 装好并至少运行过一次 Fluent Reader

## 用法

```powershell
cd local-patch
npm install              # 只装 @electron/asar
.\apply-patch.ps1        # 默认 C:\Program Files\Fluent Reader
.\apply-patch.ps1 -InstallDir "D:\Apps\Fluent Reader"
```

脚本会：

1. 优雅关闭正在运行的 Fluent Reader（先 `WM_CLOSE`，等 10 秒，关不掉才强杀并警告）
2. 读当前 `app.asar`，判断是否已打过补丁
3. **未打过** → 备份成 `app.asar.orig`，在它上面注入
4. **已打过** → 以 `app.asar.orig` 为基底重新注入（幂等，可反复运行）
5. 写回安装目录

## 还原

```powershell
.\restore.ps1
```

## 文件

| 文件 | 作用 |
|---|---|
| `apply-patch.ps1` | 注入器（提权、备份、幂等） |
| `inject.mjs` | asar 读取 / 注入 / 打包，所有路径由命令行参数传入 |
| `restore.ps1` | 用 `app.asar.orig` 还原 |
| `patch/patch-main.js` | 主进程补丁：Referer、Eagle 环回服务、订阅源文件夹映射 |
| `patch/patch-renderer.js` | 渲染进程补丁：卡片装饰、悬停播放、Eagle 按钮、「订阅源设置」里的 Eagle 收藏夹一行 |
| `patch/patch.css` | 补丁注入的样式 |

## 注意

- 补丁只在**已安装的 asar** 上生效。改了 `src/` 需要先 `npm run build`，再重新注入。
- **换 asar 必须重新注入。** 直接把新的 `app.asar` 覆盖到安装目录，补丁就没了——表现是瀑布流视频悬停不播放、Eagle 按钮消失、图床防盗链又开始裂图。本仓 `.pack/install.ps1` 已把注入和安装合成一步（以新 `dist` 为 override 打包），并校验 `main = ./dist/patch-main.js` 才算装好。
- `app.asar.orig` 是还原的命脉，不要删。
- 如果打完补丁后 Fluent Reader 打不开、也没有任何报错，多半是关闭时被强杀留下了 Chromium 单例锁——重启系统即可恢复。
- 这些文件与 `/src` 的改动互相独立：`src` 决定程序逻辑，`local-patch` 决定网络请求与卡片注入。
