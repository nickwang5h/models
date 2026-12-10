// The cards that carry a hands-on simulation, and the one line above each: what to do with your hands. The card's own
// content stays as it is; render.mjs adds the block after the opening story, and /sims.js loads public/sims/<id>.mjs.
// Why these: docs/sims.md.
export const SIMS = {
  compounding: { zh: '拖动年份，看绿色那一层怎么长', en: 'Drag through the years and watch the green layer' },
  'survivorship-bias': { zh: '让一百只基金过几年，再看看倒闭的', en: 'Let 100 funds run a few years, then look at the closed ones' },
  'repeated-games': { zh: '挑几种打法两两对打，再让它们偶尔失手', en: 'Pick some strategies and let every pair play, then let them slip now and then' },
  'feedback-loops': { zh: '把话筒拖近、拖远；再换水箱试试', en: 'Drag the mic closer or farther, then try the tank' },
  'regression-to-mean': { zh: '拖竖线挑出高分的人，看他们下一晚', en: 'Drag the line to pick the top scorers, then see their next night' },
  'base-rate': { zh: '改漏液的台数，再只看报警的', en: 'Change how many leak, then look only at the alarms' },
  entropy: { zh: '全赶到左边，再放手看它们散开', en: 'Herd them all to the left, then let go' },
  'half-life': { zh: '一轮一轮地抛，正面朝上的拿走', en: 'Toss round after round; every head leaves' },
  'simpsons-paradox': { zh: '拖动分界线：两人各在罚球线投几个', en: 'Drag the dividers: how many shots each takes at the free-throw line' },
  'winners-curse': { zh: '多拍几次，看赢家平均多付多少', en: 'Run a few auctions and watch what the winner overpays' },
  'lindy-effect': { zh: '让书架过几年，再看书的底色', en: 'Let the years pass, then show what each book is made of' },
  'braess-paradox': { zh: '打开捷径，看大家怎么改道', en: 'Open the shortcut and watch the drivers switch' },
  'network-effects': { zh: '拖人数，看对子涨得多快；再只留一成有来往的', en: 'Drag the head count and watch the pairs pile up, then keep only the pairs that talk' },
  'absolute-vs-relative-risk': { zh: '拖原来的人数，看同一个「降低 50%」换成了几格', en: 'Drag the starting number and count the squares the same "50% lower" moves' },
  'information-cascades': { zh: '看二十个人怎么被头两个人带进店，再换一队', en: 'Watch the first two people lead twenty into the shop, then try a new queue' },
  'stable-matching': { zh: '一轮一轮走，看谁被留下、谁被退回；再换医院先开口', en: 'Step through the rounds, then let the hospitals move first' },
  'tragedy-of-commons': { zh: '给自己添一头牛，再让别家也照样算', en: "Add a cow for yourself, then let the others do the same sum" },
  'luck-and-skill': { zh: '换每局的优势和局数，看一百场里弱的一方赢几场', en: "Change the edge and the games, then count the weaker side's wins" },
  'median-vs-mean': { zh: '拖最高那一条，看平均数跟着跑、中位数不动', en: "Drag the longest bar and watch the mean follow while the median stays" },
  'redundancy': { zh: '加一台泵，再加一台；然后把它们接到同一条电线上', en: "Add a pump, then another; then put them all on one power line" },
  'comparative-advantage': { zh: '拖你付他的价钱，再把他在别处的时薪调高', en: "Drag the price you pay him, then raise what he earns elsewhere" },
  'bottlenecks': { zh: '把哪一道调快都行，看产量动不动、活堆在谁手边', en: "Speed up any step and see whether output moves and where the work piles up" },
  'replication-publication-bias': { zh: '先只看期刊上发表的，再打开抽屉', en: "Read only what got published, then open the drawer" },
  'central-limit-theorem': { zh: '先掷一颗，再加到两颗、十颗，看格子堆成什么形状', en: "Throw one die, then add up two, then ten, and watch the shape of the pile" },
  'liquidity': { zh: '拖要卖的股数，看买单从最高价一档档被吃掉；再换成每天卖 50 股', en: "Drag the shares to sell and watch the buy orders get used up from the top, then try 50 a day" },
  'optimal-stopping': { zh: '拖动竖线改放过几个人，再换一批人试试', en: "Drag the line to change how many you let go, then try a new line-up" },
  'pareto-efficiency': { zh: '一个换一个地换下去，看换到第几个有人开始吃亏', en: "Swap one for one and see which swap starts to cost someone" },
  'queueing-theory': { zh: '把窗口从忙五成调到忙九成，看队伍还清不清得掉', en: "Take the window from 50% busy to 90% and see whether the line still clears" },
  'backward-induction': { zh: '和页面玩一局抢 30，再标出必争的数', en: "Play Race to 30 against the page, then mark the stops to reach" },
  'schelling-segregation': { zh: '挑一个门槛，按「搬到底」，看混住的两类人分成块', en: "Pick a threshold, run to the end, and watch the mix sort into blocks" },
  'path-dependence': { zh: '让人一个个走过草坪，再换一片草地重来', en: "Send walkers across the lawn, then start over on a fresh one" },
  'mechanism-design': { zh: '拖动你的报价，试试能不能比照实报赚得多', en: "Drag your bid and try to beat bidding the truth" },
};

export const TRY = { zh: '动手试试', en: 'Try it' };
