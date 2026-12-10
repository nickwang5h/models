# 一步步学：把一张卡拆成几步，每步动一下手

日期：2026-12-10。十八张卡有课（见下面「各课用了什么」），地址是 `/learn/<卡片 id>`，全部列在 `/learn`；其中十课有英文版，在 `/en/learn/<卡片 id>`。卡片页的一句话下面有入口，首页列表里有课的卡名字后面带一个「课」字。卡片内容只改了核查查出的几处错，列在「卡片修正清单」。

卡片是一篇从头读到尾的文章。课把同一张卡的主线拆成 6–9 步，每一步只讲一个意思，并且要读者做一件事：选一个、猜一个数、点着数一遍、拖一个滑块。做完，这一步的结论才出现。

## 从参考站学到什么

参考是 [Algo Lab](https://byte-sized-algorithms.vercel.app/#/big-o/1)（86 课数据结构与算法）。2026-12-10 用无头 Chrome 走完了 big-o 和 binary-search 两课，看了它的页面结构、样式和脚本。

**它是怎么做的**

- 一课 6–7 步，一步一屏。每步是一张小卡：「STEP 3 / 7」、一个说明这一步干什么的标签（CONCEPT、COMPARE、NARROW、RESULT、COST）、一句标题、两小段话（每段两三句）、一个带小标签的提示框（NOTICE、SO、NEEDS、SCALE）。
- 整课只有一张图。big-o 是四摞方块，binary-search 是一排九个数。每走一步，同一张图换一个状态：方块变多，窗口收窄，指针移动。读者一直盯着同一样东西看它变。
- 图旁边的小面板跟着同一步更新：伪代码、「还剩 4 个可能」的格子、步数表。三处说的是同一件事。
- 「下一步」按钮上写着下一步的标题（Next: Throw away half），读者按之前就知道要去哪。
- 进度有三层：图下面一条带编号的步骤轨，侧栏的课程目录和每章「0/4」，左下角全站「0 / 86」。地址是 `#/课/步`，左右方向键翻步，走到哪一步、学完哪几课记在 localStorage。
- 动效很少：换步时步骤卡横向滑入，图里的方块用 0.4–0.5 秒的填色和透明度过渡，新出现的面板淡入；`prefers-reduced-motion` 时全部关掉。
- 没有用框架和图表库。一个 Vite 打包的原生脚本（255 KB）加一份样式（56 KB），等轴测的图是手写的 SVG，字体是 Inter 和 JetBrains Mono，界面有二十来种语言。
- 它没有题目、没有滑块、没有「先猜再看」：读者唯一的动作是按「下一步」。导航栏里的 Practice、Challenges 点了只弹出「coming soon」。不开 JavaScript 是一张白页。

**搬过来的**

1. 一步一个意思，写成一句判断当标题，正文两三句。
2. 「下一步」按钮写出下一步的标题。
3. 一个例子讲到底：门口的划痕从第 1 步用到第 6 步，数一直对得上。
4. 步骤轨、方向键、地址里带步数、进度存在浏览器里。
5. 动效只用在「同一样东西变了」的地方：圆点换色、横条两段的长短、答案的刻度滑到位。

**没搬的，和改掉的**

1. 它只让读者按「下一步」。这里每一步都要先做一件事，结论才出现；没做完也能往下走，只是「下一步」按钮是空心的，做完才变成实心。
2. 它离了脚本就是白页。这里先是一篇完整的文章，脚本只负责把文章变成一步一屏（见下面「没有脚本时」）。
3. 它的深色底、珊瑚色、等轴测方块和圆角卡片都没有用。这一页用的是本站的白纸、近黑的字、一种深绿、细线和 8px 圆角，题目的选项就是卡片页情境题的样子。

## 一课的格式

`lessons/<卡片 id>.json`。构建时 `src/lesson.mjs` 的 `lessonProblems()` 检查格式，不合格会列出第几步、什么问题；`test/lesson.test.mjs` 跑同一个检查。

| 字段 | 内容 |
|---|---|
| `id` | 卡片 id，和文件名一致 |
| `vars` | 课里公式用到的数，比如 `{"p": 5, "r": 20}` |
| `steps` | 6–9 步，最后一步必须是卡上的一道题 |

每一步都有：

| 字段 | 内容 |
|---|---|
| `kind` | `choose`、`fill`、`matrix`、`predict`、`frames`、`loop`、`tune`、`curve` |
| `title` | 一句判断，最多 16 个字 |
| `text` | Markdown，两三句，可以有 `$…$` |
| `ask` | 要读者做的那一件事，一句话 |
| `reveal` | 做完以后出现的结论（`frames` 不用，最后一帧的说明就是结论） |

### choose：选一个

```json
{"kind": "choose", "title": "…", "text": "…", "ask": "…", "reveal": "…",
 "dots": {"cols": 20, "groups": [{"n": 5, "tone": "accent", "label": "进贼 5 次"}, {"n": 95, "tone": "mute", "label": "家人没关好 95 次"}]},
 "items": [{"prompt": "…", "options": [{"text": "20", "correct": true, "feedback": "…"}, {"text": "76", "feedback": "…"}]}]}
```

- `items` 1–3 个小问题，一个答对了下一个才出现；每个 2–4 个选项，恰好一个 `correct`，每个选项都有 `feedback`。选错可以再选，每选一次显示那个选项的反馈。
- 选项都不超过 6 个字时排成一行（「往上推／几乎不动／往下推」）。
- `dots` 可选：选项上面的一张圆点图，一个圆点一次。
- 写 `"question": 0` 代替 `items`，这一步就是卡上的第 1 道题，题面、选项、反馈和解析都从卡片读。最后一步必须这样写。

### predict：先猜一个数，再看答案

```json
{"kind": "predict", "label": "你猜进贼的可能", "unit": "%", "min": 0, "max": 100, "start": 5, "tolerance": 5,
 "answer": "100*p*r/(p*r+100-p)", "answerLabel": "算出来", "high": "猜高了时说的话", "low": "猜低了时说的话", "reveal": "…"}
```

读者拖到自己的数，点「看答案」，答案的刻度从他的猜测滑到真实的位置。差在 `tolerance` 以内算猜得近；否则说出差了多少，再接 `high` 或 `low`。`answer` 是公式，用 `vars` 里的数算。滑块默认一格是 1，答案不是整数时加 `"step": 0.5` 之类。

### frames：一张圆点图，点着数

```json
{"kind": "frames", "more": "接着数", "cols": 50, "groups": [40, 10, 38, 912],
 "frames": [{"caption": "…", "show": ["accent", "accent", "mute", "mute"], "legend": [{"tone": "accent", "text": "进贼 50"}]}]}
```

- `groups` 是把所有圆点分到最细的几组，各有多少个，按行从左到右排；合计不超过 1000，并且是 `cols` 的整数倍。
- `frames` 2–6 帧。每帧的 `show` 给每一组一个样子：`accent`、`ink`、`mute`、`accent-faint`、`faint`、`ghost`（几乎看不见）、`none`。圆点不动，只换颜色，所以读者看到的是同一千个晚上被一步步分开。
- 数到最后一帧，这一步就算做完。

### tune：拖一个滑块到指定的地方

```json
{"kind": "tune", "param": {"id": "p", "label": "起点", "min": 1, "max": 50, "step": 1, "unit": "%"},
 "parts": [{"label": "贼留下的划痕", "expr": "8*p", "tone": "accent", "unit": "道"}, {"label": "家人留下的划痕", "expr": "8*(100-p)/r", "tone": "mute", "unit": "道"}],
 "headline": {"label": "看到划痕后，进贼的可能", "expr": "100*p*r/(p*r+100-p)", "unit": "%"},
 "goal": 1, "table": [1, 5, 50], "reveal": "…"}
```

- `param.id` 是 `vars` 里的一个字母，初值就是 `vars` 里的值；别的字母保持不动。
- `parts` 恰好两段，画成一根横条，两段的长短是它们各占多少；`headline` 是下面那个大数。
- `headline` 可以加 `negLabel`：算出负数时界面改用这个说法并显示绝对值（「种玉米比种大豆少赚 200 元」，不写「多赚 -200 元」）。`curve` 步同理，加 `"negative": {"修比换多花": "修比换少花"}`，键是图里读数的 label。
- `goal` 是 `ask` 要读者拖到的值，拖到了这一步才算做完，`reveal` 出现。也可以写一组值（`[0, 900]`），每个都拖到过才算做完，用来让读者看两头。
- `table` 是没有脚本时那张表里列哪几个值。

### curve：拖卡片那张图上的一个滑块

```json
{"kind": "curve", "figure": "card", "param": "yrs", "fixed": {"r": 10}, "start": 5, "goal": 30, "table": [5, 30], "reveal": "…"}
```

- `figure` 写 `"card"` 就用卡片自己的图（必须是 demo，见 [docs/figures.md](figures.md)），数和线都是卡上的；也可以直接写一张 demo 图。
- `param` 是图里留给读者拖的那个滑块，从 `start` 拖到 `goal`（同样可以是一组值）；别的滑块停在 `fixed` 里的值上。图下面是这张图的 `readouts`。
- 同一张图可以用两次，每次放开一个滑块：复利那一课先拖年数，再拖年利率。
- 图由 `figure.mjs` 画，和卡片页是同一套画法；课里不管屏幕多宽都用手机那一版，因为它只占半栏。

### fill：填一张小表

```json
{"kind": "fill", "table": {"cols": ["台数", "其中报警"], "rows": [{"label": "漏液的", "cells": ["20", "?"]}, {"label": "合计", "cells": ["100", "?"]}]},
 "items": [{"cell": [0, 1], "prompt": "20 台漏液的冰箱，九成报警。响几台？", "options": [{"text": "18 台", "correct": true, "feedback": "…"}, {"text": "9 台", "feedback": "…"}]}]}
```

`fill` 就是带一张表的 `choose`。表里要读者填的格子写 `?`，每个 `?` 配一个 item，`cell` 是它的 `[行, 列]`（从 0 数）。问到哪一格，那一格就标出来；选对了，正确选项的字填进去。最多 4 个空，2–4 列，1–5 行。

### matrix：对着一张收益表做题

```json
{"kind": "matrix", "players": ["你", "同事"], "rows": ["认真", "省力"], "cols": ["认真", "省力"], "unit": "分",
 "cells": [[[3, 3], [0, 5]], [[5, 0], [1, 1]]],
 "items": [{"prompt": "同事认真时，你怎么做得分高？", "mark": [[0, 0], [1, 0]], "options": [{"text": "省力", "correct": true, "feedback": "…"}, {"text": "认真", "feedback": "…"}]}]}
```

`matrix` 是带一张收益表的 `choose`。`players` 是两个人，第一个人的选择排成行（`rows`），第二个人的排成列（`cols`）；`cells[行][列]` 是 `[第一个人得的, 第二个人得的]`。每个 item 可以用 `mark` 点出这道题要看的几格（`[行, 列]`），问到它时这几格亮起来，别的变淡。2–3 行、2–3 列，1–3 个 items。

### loop：沿一个回路一格一格走

```json
{"kind": "loop", "more": "接着走", "center": "越取越少",
 "nodes": [{"label": "排队的人"}, {"label": "取走的钱"}, {"label": "银行的现金"}],
 "edges": [{"label": "变大"}, {"label": "变小", "tone": "warn"}, {"label": "变小", "tone": "warn"}],
 "frames": [{"at": 0, "caption": "…"}, {"at": 1, "caption": "…"}, {"at": 2, "caption": "…"}, {"at": 0, "caption": "…"}]}
```

`nodes` 按顺序围成一圈，3–5 个；第 k 条 `edge` 从第 k 个 node 指向下一个，最后一条绕回第一个，`label` 写这根箭头让下一个量变大还是变小，方向相反的那根加 `"tone": "warn"`。`frames` 是读者一下一下走的路：`at` 是走到第几个 node（从 0 数），`caption` 说这一格发生了什么。3–8 帧，走完算做完，不用 `reveal`。`center` 是圈中间的几个字，可以不写。

公式和图的公式是同一套（[docs/figures.md](figures.md) 末尾），由 `public/figure.mjs` 的 `compile()` 读。

## 写一课

1. **挑卡。** 卡上要有一个带数的例子，能从头用到尾。贝叶斯更新有门口的划痕：100 次里 95 对 5，4 次对 80 次，一千个晚上里 38 对 40。
2. **排步子。** 顺序大致是：一个场景和起点；让读者先猜结果；把结果数出来或算出来；改一个数看结论怎么变（一步改一个）；回到卡片开场的真实故事；最后用卡上的一道题检查。每步问自己：这一步只有一个意思吗？读者要做的事，做之前和做之后他知道的有没有不一样？
3. **只用卡上的话和数。** 课是把卡重讲一遍，不添新的事实。`test/lesson.test.mjs` 有一条测试：课里给读者看的每个数（标题、正文、结论、正确选项和它的反馈、图例）都得在卡片的 JSON 里出现过。错误选项除外，错的答案本来就得是卡上算不出的数。能算的数写成公式，不抄结果。
4. **文字**照 `knowledge-compiler/style.md` 写。错误选项的 `feedback` 第一句直接说错在哪里。
5. `npm test && npm run build`，然后在 1366 和 390 两个宽度、深浅两种颜色下把每一步走一遍，再关掉 JavaScript 看一遍文章。

6. **找一个没写这一课的人或模型核一遍**，标准是 CONTRIBUTING.md 的「核查标准」：课文和卡片逐句对，每个数重算，不看答案把每步的题做一遍。过线就发。

卡片页的入口和首页的「课」字不用另外写：`lessons/` 里有这张卡的课，构建就把它们放上去。

## 页面怎么工作

- `src/lesson.mjs` 把课渲染成 `/learn/<id>`，`build.mjs` 写到 `dist/learn/<id>.html`。`public/lesson.mjs` 是构建、浏览器和测试共用的纯函数：进度、公式取值、猜测的判定。`public/lesson.js` 是浏览器里的部分。
- **课的索引页**在 `/learn`（英文 `/en/learn`），顶栏有入口，课页左上的「一步步学」也通到这里。它按卡片的名次列出所有课；有脚本时每课后面写上这台设备上学到第几步或学完了，没有脚本时就是一张普通的链接列表。
- **没有脚本时**，页面是一篇文章：八步依次排下来，每步有标题和正文。要读者先想一想的步子（`choose`、`fill`、`predict`），答案折在「看答案」里，用的是 `<details>`，不靠脚本；选项排成 A、B、C 几行字，不画成按钮，表里的空留着 `?`。`frames` 是一张图加每一帧的说明；`tune` 是一张列出几个取值的表，`curve` 是拖到目标时的那张图加一张读数表，数由同一个公式在构建时算出。
- **有脚本时**，`<head>` 里的一行先给 `<html>` 加上 `lsjs`，页面只显示一步：左边是这一步的话和要做的事，右边是动手的地方。`lesson.js` 4 秒内没有接手，这个类会被拿掉，页面回到文章。
- 进度存在 localStorage 的 `models-lesson-v1` 里，每课一条：停在第几步、做完了哪几步、猜过的数、哪天学完。它和读卡、答题的进度（`models-progress-v1`）分开存。只有最后一步例外：它是卡上的题，第一次选的对错照卡片页的规矩记进答题进度，这张卡也算读过，所以答错了会回到「复习」里。
- 地址里的 `#s3` 是第 3 步，`#done` 是结束页；浏览器的后退能回到上一步。
- 键盘：`←` `→` 翻步，焦点在滑块上时方向键归滑块用；选项、按钮、滑块都是原生控件，Tab 能到。换步后焦点移到这一步的标题上，读屏会读出来。
- 手机（≤720px）：步骤轨变成顶上一排短线，「上一步」「下一步」是底部一条固定的栏，按钮高 44px。
- 结束页列出卡片 `use.ask` 里那几句「遇事时问自己」，再送读者回卡片页。

## 各课用了什么

| 卡 | 用到的例子 | 步骤 |
|---|---|---|
| 贝叶斯更新 `bayesian-updating` | 门口的划痕；OPERA 的中微子 | choose、predict、frames（一千个晚上）、choose、tune（起点）、tune（常见几倍）、choose（三条证据）、题 |
| 复利 `compounding` | 一万元 10%；富兰克林的遗嘱 | choose、predict（三十年后多少万）、curve（拖年数）、curve（拖年利率）、choose、choose（先涨后跌）、choose、题 |
| 基础比率 `base-rate` | 车的报警器；检测仪和 100 台冰箱；克拉克案 | choose、predict、fill（把报警的分成两群）、tune（漏液的台数）、choose（五成对五成）、choose、choose（圈同类）、题 |
| 期望值 `expected-value` | 摆摊的两份报酬；超级碗最后一攻 | choose、choose、curve（拖晴天报酬）、fill、predict、choose、choose、题 |
| 机会成本 `opportunity-cost` | 艾森豪威尔的演讲；周六的两小时；玉米和大豆 | choose、fill、choose、tune（大豆净赚）、choose、choose、choose、题 |
| 囚徒困境 `prisoners-dilemma` | 煎饼摊；小组作业的得分表；烟草广告 | choose、matrix（对方两种选法）、matrix（落在哪格）、choose、curve（削掉单独省力的好处）、choose、choose、题 |
| 反馈回路 `feedback-loops` | 北岩银行挤兑；啸叫；水箱浮球；冲沟 | loop（挤兑）、choose、loop（水箱）、choose、fill（两种倍数）、choose、choose、choose、题 |
| 回归均值 `regression-to-mean` | 飞镖；高尔顿；飞行教官；蒙特卡洛 | choose、predict、curve（拖运气占比）、tune、choose、choose、choose、choose、题 |
| 沉没成本 `sunk-cost` | 电影票；修还是换；协和飞机 | choose、fill、predict、curve（拖二手机价）、choose、choose、choose、题 |
| 幸存者偏差 `survivorship-bias` | 搪瓷杯；1000 人学语言；还愿画板 | choose、predict、frames（一千个人）、tune（两组都留下两成）、tune（拖到两头，报范围）、choose、choose、题 |
| 确认偏误 `confirmation-bias` | 月底想起来的几次；2、4、6 三个数；达尔文的笔记 | predict、curve（顺利的全记得）、choose、choose、fill（两道筛）、choose、choose、题 |
| 大数定律与小样本 `law-of-large-numbers` | 克里奇抛硬币；罚球命中率；《文学摘要》 | choose、curve（拖罚球次数）、fill（多一个正面动多少）、predict（投一百次偏多少）、choose、choose、choose、题 |
| 边际收益递减 `diminishing-returns` | 肥料；面馆后厨加人 | choose、choose、curve、fill（每多一个人多出几碗）、choose、predict、choose、题 |
| 激励 `incentives` | 联邦快递的夜班；擦窗的三种付法；献血 | choose、predict（半小时一格）、tune（按小时和按扇，负值换说法）、fill、choose、choose、choose、题 |
| 委托代理 `principal-agent` | 卖房的中介；安然的法斯托 | choose、predict、curve（压低代价）、curve（提高分成）、choose、fill、choose、题 |
| 公地悲剧 `tragedy-of-commons` | 办公室的咖啡；二十户的牧场；纽芬兰鳕鱼；奥斯特罗姆 | choose、fill、predict、tune（户数）、choose、choose、choose、choose、题 |
| 比较优势 `comparative-advantage` | 英国和葡萄牙；你和保洁 | choose、fill、fill、predict、choose、tune、choose、题 |
| 零和与正和 `zero-sum` | 微软投资苹果；二手电脑的要价；两家驾校 | choose、choose、matrix（要价和买不买）、curve（买家估值）、choose、choose、choose、题 |

## 核查改了什么（2026-12-10）

四课各由一个没写这一课的模型按「核查标准」核了一遍，算术和盲做的答案都对得上，改的是这些：

- **复利**：富兰克林那一步原来只给了一百年的 13.1 万英镑，读者会拿它去比 460 多万美元，「都没到他算的数」读起来像说反了；补上了卡上两百年的约 406.1 万英镑和「这是美元，折成英镑更少」。第 2 步的标题「差出四倍多」把比值说成了差额，又提前露了答案，改成问句。一个错误选项的反馈说「不是按倍数估的」，和这一课的主线相反，重写了。
- **基础比率**：「起点」没讲就用了，在第 1 步补上卡上的定义。克拉克案那一步补了卡上「两个婴儿接连死去就是那个报警」这座桥，「2003 年撤销定罪」前加了「后来」，免得读成因为算错才撤销。
- **幸存者偏差**：标题「两组留下的一样多」会被读成人数一样多（实际是 80 和 120，一样的是都留下两成），改成「两组都留下两成，就不偏」。「神庙里少了谁的画」有两个选项都说得通，改成「许了愿的人里，谁的画不在神庙里」。
- **贝叶斯更新**：没有必须改的。顺手改了四处：一个错误选项的反馈对不上那个选项；第 2 步的结论提前用了第 4 步才推出来的「39 份里占 20 份」；圆点图有一组颜色在图例里找不到；猜高了的提示默认读者猜的是 80。

核查还指出卡片本身的两处，已在中英文卡片上改掉（私有流水线里的底稿还要同步）：

- `content/base-rate.json` 开场故事说克拉克的两个孩子「基因相同」。两个孩子是先后出生的亲兄弟，不是双胞胎，已改成「是亲兄弟，基因相近」，课里同步。
- `content/survivorship-bias.json` 第 2 题一个错误选项的反馈说没查到的三成「恰好是」电池差的，比题面的「大多说」重，已改成「多半是」。

第二批六课（期望值、机会成本、囚徒困境、反馈回路、回归均值、沉没成本）一课一个模型写、另一个模型核，算术和盲做同样全部对得上：

- **囚徒困境**：一个错误选项的反馈说烟草商「没有谁和谁约好」，卡上没有这句，也查不到出处，改掉了。核查还查出卡片第 3 题一个错误选项的反馈说「不会走到都加开」，和卡片自己讲的「两个稳得住的结果」相反，中英文卡片都已改。
- **机会成本**：填表那一步的表头写「账上的钱」，填对以后同一列里「一分没出」和「300 元」打架，还把代价说成了账上的钱；表头改成「钱」。另把「他用的是『或者』」这类把卡片转述当成艾森豪威尔原话的反馈改掉。
- **期望值、反馈回路、回归均值、沉没成本**：没有必须改的，各采纳了一两条可改项（沉没成本把图上「修比换多花」为负数和「省 300 元」接上；回归均值补了「水平就占九成」；反馈回路把「才一路推高」改回卡上的「就」，标题里监管局的表态不再写成事实）。
- **英文两课**由另一个模型对着英文卡核过：结构和中文课一致，数都在英文卡上，没有必须改的。

第三批八课（确认偏误、大数定律、边际收益递减、激励、委托代理、公地悲剧、比较优势、零和与正和）同样一课一个模型写、另一个模型核：

- **比较优势**：猜数那一步的起点落在「算猜得近」的范围里，读者不动滑块就算猜对。改了容差，构建也加了一条检查：`predict` 的起点不能离答案在容差以内。
- **委托代理**：填表问「法斯托自己的钱从哪来」，他本来也领安然的工资，「安然发的工资」字面上也对；改成问「这些交易里」的报酬。滑块叫「他分几成」、单位却是 %，「拖到四成」会被拖到 4，补了「也就是滑块上的百分之四十」。
- **激励**：「验收过了才算一扇，规则奖励的是什么」，选「扇数」也说得通；改成问比每扇 30 元多奖励了什么。
- **零和与正和**：一步的标题「为什么有人不签」提前露了下面那道题的答案，改掉。
- **公地悲剧、边际收益递减**：各查出卡片一处错，见下表。课文里把「纯利」之类卡上没有的说法改回卡上的词。
- **确认偏误、大数定律**：没有必须改的，各采纳了三条可改项。
- **英文八课**由另一个模型对着英文卡核过，没有必须改的，改了几句不顺的话。

## 卡片修正清单

核查课文时查出的卡片错误，已在本仓库的中英文卡片上改掉。私有流水线里的底稿要照这张表同步，否则下次导出会盖回去。

| 卡 | 字段 | 原句 | 改成 | 提交 |
|---|---|---|---|---|
| `base-rate` | `shallow.scene` | 可两个孩子基因相同，又在同一个家长大 | 可两个孩子是亲兄弟，基因相近，又在同一个家长大 | `e859d88` |
| `base-rate`（英文） | `shallow.scene` | but the two children had the same genes and grew up in the same home | but the two children were brothers who shared many of their genes and grew up in the same home | `e859d88` |
| `survivorship-bias` | `use.questions[1].options[1].feedback` | 没查到的三成恰好是电池差的 | 没查到的三成多半是电池差的 | `9140cf5` |
| `survivorship-bias`（英文） | 同上 | The missing third are exactly the ones with poor batteries | The missing third are mostly the ones with poor batteries | `9140cf5` |
| `prisoners-dilemma` | `use.questions[2].options[0].feedback` | 两家都不加开就能各赚 8，不会走到都加开。 | 两家都不加开各赚 8，谁也不想单独改，所以不一定走到都加开。 | `f6e2239` |
| `prisoners-dilemma`（英文） | 同上 | Neither opening gets each 8, and they never get to both opening. | Neither opening gets each 8 and neither wants to change alone, so they need not end up both opening. | `f6e2239` |
| `tragedy-of-commons` | `shallow.plain` | 牧场撑不过夏天。 | 每户都不停加牛，公地上的自由最后毁了所有人。 | `3ce1b59` |
| `tragedy-of-commons`（英文） | 同上 | the pasture didn't last the summer. | each herder keeps adding animals, and freedom in a commons brings ruin to all. | `3ce1b59` |
| `diminishing-returns` | `figure.params[0].min` | 20 | 30（滑块拖到 20 时图上的数和正文对不上） | `2a8e404` |
| `diminishing-returns`（英文） | 同上 | 20 | 30 | `2a8e404` |

## 英文版

`lessons/en/<id>.json` 是同一课的英文版，格式一样，对着英文卡 `content/en/<id>.json` 检查：措辞、货币和数字跟英文卡走，不是把中文课直接翻过去。标题上限是 44 个字符。有英文版的课，中英文两页互为另一半（页脚的语言链接、`hreflang`、sitemap）；没有的只有中文页。英文卡片页和英文首页的入口只给有英文课的卡。

自查用 `node scripts/check-lesson.mjs <id> [--en]`：它照构建的规则查格式，再列出课文里有、卡上没有的数字串，不写任何文件。

## 还没做的

- 英文有十课（第一、二批）；第三批八课只有中文。
- 公地悲剧那张卡改掉的一句，依据是核查模型说哈丁 1968 年的文章里没有「撑不过夏天」这层意思，没有另找原文对过。
- Service Worker 的预存清单里还没有课（`sw.js` 留给合并时统一处理）。读过一次的课离线能打开，没读过的不能。
- 课里前面几步的小题只记在这一课的进度里，不进复习；进复习的只有最后那道卡上的题。
- `tune` 的横条只能分两段，`frames` 只会画圆点，`curve` 只认 demo 图，`matrix` 只有两个人，`loop` 只会画一个圈。
- 没有在真机和读屏软件上试过，只在无头 Chrome 的 1366 和 390 宽度下看过。
