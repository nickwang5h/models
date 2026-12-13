import { test } from 'node:test';
import assert from 'node:assert/strict';
import { axis, compile, figureHtml, figureProblems, figureSvg, formatNumber, runDemo, seeded } from '../public/figure.mjs';
import { leadHtml } from '../public/list.mjs';

const run = (src, env = {}) => compile(src)(env);

test('formulas: precedence, powers, comparisons, functions', () => {
  assert.equal(run('1 + 2 * 3'), 7);
  assert.equal(run('(1 + 2) * 3'), 9);
  assert.equal(run('2 ^ 3 ^ 2'), 512);
  assert.equal(run('-2 ^ 2'), -4);
  assert.equal(run('2 ^ -1'), 0.5);
  assert.equal(run('a * (1 - p/100)', { a: 1, p: 10 }), 0.9);
  assert.equal(run('3 > 2'), 1);
  assert.equal(run('x < 0 ? -x : x', { x: -4 }), 4);
  assert.equal(run('clamp(12, 0, 10) + if(0, 5, 1)'), 11);
  assert.equal(run('log(e)'), 1);
});

test('formulas: unknown names and functions are errors, not code', () => {
  assert.throws(() => compile('alert(1)'), /不认识/);
  assert.throws(() => compile('a.b'), /看不懂/);
  assert.throws(() => run('q + 1', {}), /没有定义/);
  assert.throws(() => compile('1 +'), /没写完/);
  assert.throws(() => run('constructor', {}), /没有定义/);
  assert.throws(() => compile('toString()'), /不认识/);
});

test('seeded random numbers repeat for the same seed', () => {
  const a = seeded(1); const b = seeded(1); const c = seeded(2);
  const xs = [a(), a(), a()];
  assert.deepEqual(xs, [b(), b(), b()]);
  assert.notEqual(xs[0], c());
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('numbers: units, 万 and 亿, decimals from the tick step', () => {
  assert.equal(formatNumber(174494, { format: 'cn' }), '17.4 万');
  assert.equal(formatNumber(23456, { format: 'cn' }), '2.35 万');
  assert.equal(formatNumber(2.5e8, { format: 'cn' }), '2.5 亿');
  assert.equal(formatNumber(25, { unit: '%', step: 25 }), '25%');
  assert.equal(formatNumber(0.25, { step: 0.05 }), '0.25');
});

const demo = {
  kind: 'demo', title: '两种开局，一年后站到同一处', x: { label: '月' }, y: { unit: '%', min: 0, max: 100 },
  params: [{ id: 'p', label: '甲到乙', min: 5, max: 40, step: 5, value: 10, unit: '%' }],
  model: { steps: 12, init: { a: 1 }, next: { a: 'a*(1-p/100) + (1-a)*0.2' } },
  series: [{ name: '甲店份额', expr: 'a*100' }],
  readouts: [{ label: '长期份额', expr: '20/(p+20)*100', unit: '%', digits: 0 }],
};

test('demo: steps the state forward and reads out at the end', () => {
  const r = runDemo(demo);
  assert.equal(r.series[0].points.length, 13);
  assert.equal(r.series[0].points[1][1], 90);
  assert.equal(r.readouts[0].value, '67%');
  assert.equal(runDemo(demo, { p: 20 }).readouts[0].value, '50%');
});

test('demo: a series with err draws a bar around each point', () => {
  const ci = { ...demo, series: [{ name: '区间', expr: '50', err: 'p', dots: true, line: false }] };
  assert.deepEqual(runDemo(ci).series[0].points[0], [0, 50, 10]);
  assert.deepEqual(figureProblems(ci), []);
  assert.equal((figureSvg(ci).match(/class="fc-l fc-err/g) ?? []).length, 13);
});

test('demo: random runs are reproducible and differ by seed', () => {
  const coin = { ...demo, runs: 3, params: [{ id: 'q', label: '概率', min: 0, max: 1, step: 0.1, value: 0.5 }], model: { steps: 20, init: { h: 0 }, next: { h: 'h + flip(q)' } }, series: [{ name: '', expr: 'h/k', from: 1 }], readouts: [] };
  assert.equal(runDemo(coin).series.length, 3);
  assert.deepEqual(runDemo(coin, {}, 1).series[0].points, runDemo(coin, {}, 1).series[0].points);
  assert.notDeepEqual(runDemo(coin, {}, 1).series[0].points, runDemo(coin, {}, 2).series[0].points);
  assert.deepEqual(figureProblems(coin), []);
});

test('problems: a good figure has none; bad ones are named', () => {
  assert.deepEqual(figureProblems(demo), []);
  assert.match(figureProblems({ ...demo, kind: 'pie' })[0], /不认识/);
  assert.ok(figureProblems({ ...demo, title: '' }).some((p) => /title/.test(p)));
  assert.ok(figureProblems({ ...demo, params: [{ ...demo.params[0], id: 'n' }] }).some((p) => /不能用/.test(p)));
  assert.ok(figureProblems({ ...demo, series: [{ name: 'x', expr: 'log(p - 20)' }] }).some((p) => /非数/.test(p)));
  const flow = { kind: 'flow', title: '一条链', nodes: [{ id: 'a', label: '起点' }, { id: 'b', label: '终点' }], edges: [{ from: 'a', to: 'c' }] };
  assert.ok(figureProblems(flow).some((p) => /不存在/.test(p)));
  const wide = { kind: 'flow', title: '太宽', nodes: Array.from({ length: 9 }, (_, n) => ({ id: `n${n}`, label: '一个很长的节点名字' })), edges: Array.from({ length: 8 }, (_, n) => ({ from: `n${n}`, to: `n${n + 1}` })) };
  assert.ok(figureProblems(wide).some((p) => /超过 900/.test(p)));
  const grid = { kind: 'grid', title: '四格', rows: ['认真', '省力'], cols: ['认真', '省力'], cells: [['3，3', '0，5'], ['5，0']] };
  assert.ok(figureProblems(grid).some((p) => /一样大/.test(p)));
});

test('svg: escaped text, both widths, a flow back-edge drawn around the outside', () => {
  const flow = { kind: 'flow', title: '<回路>', nodes: [{ id: 'a', label: '甲 & 乙' }, { id: 'b', label: '下一步' }, { id: 'c', label: '回来' }], edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a', dashed: true }] };
  assert.deepEqual(figureProblems(flow), []);
  const svg = figureSvg(flow);
  assert.match(svg, /甲 &amp; 乙/);
  assert.match(svg, /aria-label="&lt;回路&gt;"/);
  assert.match(svg, /class="fg-e fg-d"/);
  const html = figureHtml(flow);
  assert.match(html, /class="fw"[\s\S]*class="fn"/);
});

test('figure html: live demos carry sliders and their spec; elsewhere they are a still picture', () => {
  const live = figureHtml(demo, { live: true, id: 'markov-models' });
  assert.match(live, /type="range"/);
  assert.match(live, /data-spec/);
  assert.match(live, /data-r="0">67%/);
  const still = figureHtml(demo);
  assert.doesNotMatch(still, /type="range"|data-spec/);
  assert.match(leadHtml({ id: 'a', name: '名', en: 'N', one_line: '一句', lede: '开头' }, '2026-10-23', '数学', still), /<p class="one">一句<\/p><figure/);
});

test('axis: at least three ticks, rounds up to a tick unless that wastes a quarter of the chart', () => {
  assert.deepEqual(axis(0, 29.6, 4).values, [0, 10, 20, 30]);
  const tight = axis(0, 102, 4);
  assert.ok(tight.hi < 110 && tight.values.at(-1) === 100);
  assert.ok(axis(-40, 40, 3, { fixLo: true, fixHi: true }).values.length >= 3);
  assert.deepEqual(axis(0, 7, 3, { step: 1 }).values, [0, 1, 2, 3, 4, 5, 6, 7]);
});

test('bar charts draw reference lines; mark words stay off the line they label', () => {
  const bar = { kind: 'chart', type: 'bar', title: '承诺最多等十分钟', categories: ['换拉链头', '改裤脚'], series: [{ name: '分钟', values: [5, 30] }], marks: [{ y: 10, text: '承诺' }] };
  assert.deepEqual(figureProblems(bar), []);
  assert.match(figureSvg(bar), /class="fc-m"[\s\S]*>承诺</);
  const hbar = { ...bar, type: 'hbar' };
  assert.match(figureSvg(hbar), /class="fc-m"/);
  const line = { kind: 'chart', title: '一条上升的线', series: [{ name: '涨', points: [[0, 0], [10, 10]] }], marks: [{ x: 5, y: 5, text: '中间这一点' }] };
  const svg = figureSvg(line);
  const [, x, y] = svg.match(/<text class="fc-mt" x="([\d.]+)" y="([\d.]+)"[^>]*>中间这一点/);
  const [, cx, cy] = svg.match(/<circle class="fc-pt" cx="([\d.]+)" cy="([\d.]+)"/);
  // the line rises to the upper right, so the label goes below right or above left of the point, never above right
  assert.ok(!(Number(x) > Number(cx) && Number(y) < Number(cy)));
});

test('a flow gives an edge between two nodes of one layer room for its arrow and words', () => {
  const net = { kind: 'flow', title: '路网', nodes: [{ id: 'A', label: 'A' }, { id: 'B', label: 'B', layer: 1 }, { id: 'C', label: 'C', layer: 1 }, { id: 'D', label: 'D', layer: 2 }],
    edges: [{ from: 'A', to: 'B' }, { from: 'A', to: 'C' }, { from: 'B', to: 'D' }, { from: 'C', to: 'D' }] };
  const height = (spec) => Number(figureSvg(spec).match(/viewBox="[^"]* ([\d.]+)"/)[1]);
  const shortcut = { ...net, edges: [...net.edges, { from: 'B', to: 'C', label: '捷径 0 分钟', tone: 'warn' }] };
  assert.deepEqual(figureProblems(shortcut), []);
  assert.ok(height(shortcut) >= height(net) + 38, 'B and C move apart');
  assert.match(figureSvg(shortcut), /捷径 0 分钟/);
});

test('a schematic chart draws its axes without numbers and must say so in its caption', () => {
  const curve = { kind: 'chart', schematic: true, title: '先升后降', caption: '示意图，轴上不标数。', x: { label: '剂量', min: 0, max: 10 }, y: { label: '好处', min: -5, max: 5 },
    series: [{ name: '', points: [[0, 0], [3, 4], [6, 0], [9, -4]] }], marks: [{ y: 0, text: '不练时' }] };
  assert.deepEqual(figureProblems(curve), []);
  for (const size of ['wide', 'narrow']) {
    const svg = figureSvg(curve, { size });
    assert.doesNotMatch(svg, /class="fc-tk"/, 'no tick numbers');
    assert.match(svg, /剂量/);
    assert.match(svg, /不练时/);
  }
  assert.match(figureProblems({ ...curve, caption: undefined }).join(), /caption/);
  assert.match(figureProblems({ ...curve, type: 'bar', categories: ['a', 'b'], series: [{ name: 'n', values: [1, 2] }] }).join(), /schematic/);
});

test('x ticks with a long unit do not run together on a phone: the unit stays on the last one', () => {
  const chart = { kind: 'chart', title: 'Raise', x: { label: 'Raise', unit: ' yuan', min: 2000, max: 10000 }, y: { label: 'Net' }, series: [{ name: 'Net', points: [[2000, 5], [10000, 1]] }] };
  const labels = (svg) => [...svg.matchAll(/class="fc-tk"[^>]*text-anchor="middle"[^>]*>([^<]*)</g)].map((m) => m[1]);
  const narrow = labels(figureSvg(chart, { size: 'narrow' }));
  assert.equal(narrow.filter((l) => l.includes('yuan')).length, 1);
  assert.ok(narrow.at(-1).includes('yuan'));
  // a short unit that fits is left on every tick
  const yuan = labels(figureSvg({ ...chart, x: { ...chart.x, unit: '元' } }, { size: 'narrow' }));
  assert.ok(yuan.length > 1 && yuan.every((l) => l.endsWith('元')));
});

test('a board draws two kinds of pieces, marks the capitals, and names them in a key', () => {
  const board = { kind: 'board', title: '搬家前后', boards: [{ label: '搬家前', rows: ['abA.', 'b.ab', 'aBba', '.aab'] }, { label: '搬家后', rows: ['aab.', 'a.bb', 'aabb', '.abb'] }], legend: { a: '甲', b: '乙', marked: '想搬' } };
  assert.deepEqual(figureProblems(board), []);
  for (const size of ['wide', 'narrow']) {
    const svg = figureSvg(board, { size });
    assert.equal(svg.match(/class="fbd-x"/g).length, 3, 'two marked squares and the key');
    assert.equal(svg.match(/<circle class="fbd-a"/g).length, 13 + 1);
    assert.match(svg, /搬家前/);
    const [, , w] = svg.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
    assert.ok(w <= (size === 'narrow' ? 344 : 684));
  }
  assert.match(figureProblems({ ...board, boards: [{ label: '坏', rows: ['abc.', 'abab', 'abab', 'abab'] }] }).join(), /只认/);
  assert.match(figureProblems({ ...board, boards: [board.boards[0], { label: '小', rows: ['abab', 'abab', 'abab', 'abab', 'abab'] }] }).join(), /一样大/);
  assert.match(figureProblems({ ...board, legend: { a: '甲' } }).join(), /legend/);
});
