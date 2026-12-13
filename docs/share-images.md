# 分享图

把一个内页的链接贴进聊天软件，预览图上要看得出是哪一页、哪个站。每张卡、每门学科、年谱、复习、订阅、一步步学和每一课，各有一张 1200×630 的图，中英文各一套，放在 `dist/og/` 下；首页、随机一张和 404 仍用站图 `public/og.png`（英文 `og-en.png`）。今日一卡（`/today`）用当天那张卡的图。

## 图上有什么

和页面开头是同一组字：上面一行是「思维模型 / 学科」和开场故事的年份，中间是名字、另一种语言的名字、一句话，左下角是站标和地址。颜色、字体和页面一样，取自 `public/style.css` 的浅色主题，模板是 `scripts/og-card.html`。

名字按长短自己定大小：一行放得下就一行，最长的几个（「选择偏差与伯克森悖论」、英文的两行长名）会缩小或折成两行。一句话一行放不下时折成长短相近的两行。字放不下的图会让构建失败，并列出是哪几张。

有两种版式，`src/og.mjs` 的 `LAYOUT` 决定用哪一种：

- `plain`：只有上面这些字，名字最大。
- `figure`（现在用的，2026-12-13 定）：右边放卡片自己的图（用手机上那一版，字相对大些），左边的字相应小一号。缩到聊天软件里的大小时，图里的字认不出，只看得出是曲线、表格还是流程。

不是卡片的页面没有另写文案：图上的名字和一句话直接取自该页的 `<title>` 和 `description`，所以图和链接预览里的文字说的是同一件事。

## 怎么画出来的

`npm run build` 的最后一步。`scripts/og-cards.mjs` 起一个无头 Chrome，开四个标签页，每张图把字填进模板、截一张图。没有新增依赖：Chrome 通过它的 DevTools 接口控制，用的是 Node 自带的 WebSocket。

- 画过的图存在 `.og-cache/`（不进版本管理），文件名是图上的字和模板的哈希。只改了一张卡，就只重画那一张；改了模板或 `style.css`，全部重画。
- 2026-12-13 在这台 Mac 上量：507 张全部重画，构建从约 2.5 秒变成约 33 秒；都在缓存里时仍是约 2.5 秒。`dist/og/` 共 31 MB，每张 32–85 KB。
- 没有 Chrome 的机器照常构建，只是不画图，各页用站图，构建末尾会说明。`MODELS_OG=off` 是有意不画（CI 这样跑）；`MODELS_OG=require` 是没有 Chrome 就失败，`npm run deploy` 用它，免得上线一版没有图的站。
- Chrome 不在常见位置时用 `CHROME=/path/to/chrome`。
- 在 Mac 上中文是苹方，和读者在 Mac 上看到的页面一致；别的系统上是站里自带的 Noto Sans SC。

## 页面里的标签

`src/shell.mjs` 的 `shell()` 收一个 `image`（图的名字，如 `m/anchoring`、`learn`、`d/math`）和 `imageAlt`。它写出 `og:image`（绝对地址）、宽高、类型、`og:image:alt`，以及 `twitter:card`、`twitter:title`、`twitter:description`、`twitter:image`、`twitter:image:alt`。不给 `image` 的页面用站图。

## 改版式以后怎么看

```sh
MODELS_OG_LAYOUT=plain npm run build   # 换一种版式看
open dist/og/m/entropy.png dist/og/m/selection-bias-berkson.png dist/og/en/m/quasi-experiments.png dist/og/en/m/information-cascades.png
```

这四张是名字最短、中文名字最长、英文名字最长、英文一句话最长的。再把图缩到 300 宽看一眼：名字和一句话要认得出。
