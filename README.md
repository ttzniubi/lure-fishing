# LURE FISHING 像素水域

手机浏览器可玩的路亚 App，包含拍照记录、赛博鱼缸、鱼食与变异养成、像素钓场、地图、装备墙和单机自动对战。无需 Figma 或账户登录。网页版标识为 WEB24.1，与 Figma V2.4 的界面和实现存在差异。

## GitHub Pages

本仓库的 `docs/` 已包含可直接托管的生产构建。发布来源设置为 **Deploy from a branch → main → /docs**。试玩地址发布成功后为：

`https://ttzniubi.github.io/lure-fishing/`

四任务评估入口位于网址后方的 `?study=1#/study`。评估数据与普通试玩数据分开存储。普通模式使用真实相机或相册；评估模式使用示例照片与一次模拟保存失败提示。

图片、字体、游戏引擎及四任务资源均包含在站内，不依赖 Figma、Google Fonts 或第三方 CDN。真实钓点地图按需加载 OpenStreetMap 底图，需要额外联网。其他钓场、养成和评估流程可在资源首次缓存后离线运行。

GitHub Pages 不提供中国大陆各地区、运营商的连通性保证。本站是否能在某个网络打开，需要用该网络实际验证；源码托管在 GitHub 不等于已获得大陆 CDN 加速。

## 在线真人试玩问卷

- 初测入口：<https://ttzniubi.github.io/lure-fishing/survey/>
- 单独预试：<https://ttzniubi.github.io/lure-fishing/survey/?round=pilot>
- 手机页面内嵌四项独立任务，再填写 19 题；匿名、自助完成，不需要 Figma 或参与者注册。
- 回答保存至负责人 Supabase 项目，公开站点不包含原始答卷。提交需联网并收到服务端回执；失败保留本机草稿，可幂等重试。
- `backend/` 提供建表、写入验证与私有汇总 SQL。公开配置只包含 publishable key，不得改成 secret/service_role key。
- 当前仅开放 WEB24.1 / Q01 的预试与初测，改版后的新用户复测需另设版本；不能把 QA 或预试计入初测。

问卷统计的完成情况是参与者自述；程序目标检测、任务用时分别保存，不冒充主持人观察或设备性能跑分。需要课堂评估的现场观察记录时，应另由主持人记录。

## 开发和更新

需要 Node.js 22.12 或更新版本。

```sh
npm ci
npm test
npm run build
```

生产输出写入 `docs/`；更新代码后将源码和最新 `docs/` 一起提交、推送即可触发分支发布。`base: "./"` 与所有运行时资源路径、PWA 清单及离线缓存已适配项目子目录。

```sh
npm run test:e2e
```

浏览器测试使用本机 Chrome，具体路径在 `playwright.config.ts`；其他系统需调整可执行文件路径。

## 存档

角色与照片只存放在当前浏览器，不上传到 GitHub。更换网址、设备或浏览器前，可在旧网址的“我的”导出存档，再到新网址导入。不要清除浏览器数据来复位评估任务。

本项目目前没有在线账户、云端存档或真人联机。资源授权见 `THIRD-PARTY-NOTICES.md` 和 `licenses/`。使用项目中的品牌、美术及素材时应获得权利人许可，本仓库没有额外授予独立素材的再分发许可。
