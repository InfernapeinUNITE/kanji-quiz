// Rebuilds data.json's tree so every question is ONE condition (strokes / radical / readings only)
// and every question splits the remaining candidates exactly in half. Usage: node build.js [maxQuestions=10] [write]
const fs = require("fs");
const D = JSON.parse(fs.readFileSync(__dirname + "/data.json", "utf8"));
const A = D.attr, K = Object.keys(A);

// --- kana helpers (readings use 常用 on/kun only; special readings ox/kx are ignored) ---
const VOICED = { カ:"ガ",キ:"ギ",ク:"グ",ケ:"ゲ",コ:"ゴ",サ:"ザ",シ:"ジ",ス:"ズ",セ:"ゼ",ソ:"ゾ",タ:"ダ",チ:"ヂ",ツ:"ヅ",テ:"デ",ト:"ド",ハ:"バ",ヒ:"ビ",フ:"ブ",ヘ:"ベ",ホ:"ボ" };
const HANDAKU = { ハ:"パ",ヒ:"ピ",フ:"プ",ヘ:"ペ",ホ:"ポ" };
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
const GYO = { ア:"アイウエオ",カ:"カキクケコガギグゲゴ",サ:"サシスセソザジズゼゾ",タ:"タチツテトダヂヅデド",ナ:"ナニヌネノ",ハ:"ハヒフヘホバビブベボパピプペポ",マ:"マミムメモ",ヤ:"ヤユヨ",ラ:"ラリルレロ",ワ:"ワヲン" };
const GYO_NOTE = { カ:"（ガ行もふくむ）", サ:"（ザ行もふくむ）", タ:"（ダ行もふくむ）", ハ:"（バ行・パ行もふくむ）" };
const kunStem = x => x.split(".")[0];
const POSQ = { へん:"部首が字の左側にある（さんずい・きへん など）", つくり:"部首が字の右側にある（りっとう・おおざと など）", かんむり:"部首が字の上にある（うかんむり・くさかんむり など）", あし:"部首が字の下にある（こころ・れっか など）", たれ:"部首が上から左へたれている（まだれ・がんだれ など）", にょう:"部首が左から下へ回っている（しんにょう・えんにょう など）", かまえ:"部首が字を囲んでいる（くにがまえ・もんがまえ など）" };

// --- the question pool: [text, test(attr, kanji)] ---
const P = [];
const add = (q, f) => P.push({ q, f });
for (let n = 1; n <= 20; n++) add(`画数が${n}画以下`, r => r.strokes <= n);
for (let n = 1; n <= 20; n++) add(`画数がちょうど${n}画`, r => r.strokes === n);
add("画数が偶数", r => r.strokes % 2 === 0);
for (const [p, q] of Object.entries(POSQ)) add(q, r => r.rad_pos === p);
add("字そのものが部首（山・木・目 など）", (r, k) => r.rad_disp === k);
for (const [name, disp] of new Map(K.map(k => [A[k].rad_name + A[k].rad_disp, [A[k].rad_name, A[k].rad_disp]])).values())
  add(`部首が「${name}」（${disp}）`, r => r.rad_name === name && r.rad_disp === disp);

add("音読みがある", r => r.on.length > 0);
add("訓読みがある", r => r.kun.length > 0);
for (let n = 2; n <= 4; n++) add(`音読みが${n}つ以上ある`, r => r.on.length >= n);
for (let n = 2; n <= 4; n++) add(`訓読みが${n}つ以上ある（送り仮名だけちがう読みも別に数える。例：ひと・ひとつ＝2つ）`, r => r.kun.length >= n);
add("送り仮名がつく訓読み（例：うご・く）がある", r => r.kun.some(x => x.includes(".")));
add("音読みのどれかが濁る音（ガ・ザ・ダ・バ・パ行）で始まる", r => r.on.some(x => "ガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ".includes(x[0])));
add("音読みのどれかが1文字（例：カ、キ）", r => r.on.some(x => x.length === 1));
add("音読みのどれかが3文字以上（例：ショウ）", r => r.on.some(x => x.length >= 3));
for (const s of ["ャ", "ュ", "ョ", "ッ"]) add(`音読みのどれかに小さい「${s}」が入る`, r => r.on.some(x => x.includes(s)));
add("音読みのどれかに小さい「ャ・ュ・ョ」が入る", r => r.on.some(x => /[ャュョ]/.test(x)));
for (const [g, set] of Object.entries(GYO)) {
  add(`音読みのどれかが${g}行${GYO_NOTE[g] || ""}で始まる`, r => r.on.some(x => set.includes(x[0])));
  add(`訓読みのどれかが${hira(g)}行${hira(GYO_NOTE[g] || "")}で始まる`, r => r.kun.some(x => hira(set).includes(x[0])));
}
const KANA = [..."アイウエオカキクケコガギグゲゴサシスセソザジズゼゾタチツテトダヂヅデドナニヌネノハヒフヘホバビブベボパピプペポマミムメモヤユヨラリルレロワン"];
for (const c of KANA) {
  const alts = [VOICED[c], HANDAKU[c]].filter(Boolean);
  const note = alts.length ? `（${alts.map(a => `「${a}」`).join("・")}はふくまない）` : "";
  add(`音読みのどれかが「${c}」で始まる${note}`, r => r.on.some(x => x[0] === c));
  add(`訓読みのどれかが「${hira(c)}」で始まる${hira(note)}`, r => r.kun.some(x => x[0] === hira(c)));
  add(`音読みのどれかが「${c}」で終わる`, r => r.on.some(x => x.at(-1) === c));
  add(`音読みのどれかに「${c}」が入る`, r => r.on.some(x => x.includes(c)));
  add(`訓読みのどれかに「${hira(c)}」が入る（送り仮名もふくむ）`, r => r.kun.some(x => x.replace(".", "").includes(hira(c))));
}
for (let n = 1; n <= 4; n++) add(`訓読みのどれかが、送り仮名をのぞいて${n}文字（例：やま＝2文字）`, r => r.kun.some(x => kunStem(x).length === n));

// range questions: still one condition each, but finer-grained so exact halves exist (RANGES=1 strokes+行, 2 adds kana)
const RANGES = +(process.env.RANGES || 3);
const base = c => hira(c).normalize("NFD")[0]; // が→か, ぱ→は
if (RANGES >= 1) {
  for (let a = 1; a <= 20; a++) for (let b = a + 1; b <= 20; b++) add(`画数が${a}画から${b}画まで`, r => r.strokes >= a && r.strokes <= b);
  const G = Object.keys(GYO);
  for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) {
    const set = hira(G.slice(i, j + 1).map(g => GYO[g]).join(""));
    add(`音読みのどれかが${G[i]}行から${G[j]}行まで（濁る音もふくむ）のどれかで始まる`, r => r.on.some(x => set.includes(hira(x[0]))));
    add(`訓読みのどれかが${hira(G[i])}行から${hira(G[j])}行まで（濁る音もふくむ）のどれかで始まる`, r => r.kun.some(x => set.includes(x[0])));
  }
}
if (RANGES >= 2) {
  const O = [..."あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん"], A2 = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  for (let i = 0; i < O.length; i++) for (let j = i + 1; j < O.length; j++) {
    const set = O.slice(i, j + 1).join("");
    add(`音読みのどれかが、五十音表の「${A2(O[i])}」〜「${A2(O[j])}」（色のついた字）で始まる（濁る音もふくむ）`, r => r.on.some(x => set.includes(base(x[0]))));
    add(`訓読みのどれかが、五十音表の「${O[i]}」〜「${O[j]}」（色のついた字）で始まる（濁る音もふくむ）`, r => r.kun.some(x => set.includes(base(x[0]))));
    if (RANGES < 3) continue;
    add(`音読みのどれかが、五十音表の「${A2(O[i])}」〜「${A2(O[j])}」（色のついた字）で始まる（濁る音はふくまない）`, r => r.on.some(x => set.includes(hira(x[0]))));
    add(`訓読みのどれかが、五十音表の「${O[i]}」〜「${O[j]}」（色のついた字）で始まる（濁る音はふくまない）`, r => r.kun.some(x => set.includes(x[0])));
  }
}
// RANGES=3 also: reading-count and on-length questions; without these (or the unvoiced ranges above) no 10-question exact tree exists
if (RANGES >= 3) {
  for (let n = 2; n <= 8; n++) add(`読み方（音読みと訓読み）が全部で${n}つ以上（送り仮名だけちがう読みも別に数える。例：ひと・ひとつ＝2つ）`, r => r.on.length + r.kun.length >= n);
  add("音読みのどれかがちょうど2文字（例：カン）", r => r.on.some(x => x.length === 2));
}

// precompute bitsets as Set of kanji per predicate, drop duplicates (same exact set) keeping the first wording
const seen = new Map();
const POOL = [];
for (const p of P) {
  const s = K.filter(k => p.f(A[k], k));
  const key = s.join("");
  if (!s.length || s.length === K.length || seen.has(key)) continue;
  seen.set(key, 1);
  POOL.push({ q: p.q, set: new Set(s) });
}

// --- search: at most MAXQ questions; each split leaves both sides solvable in the questions left ---
const WORDQ = "「しかい」という言葉に使う字";
const MAXQ = +(process.argv[2] || 10);
const fail = new Set(), memo = new Map();
let tries = 0, seed = +(process.env.SEED || 1);
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const PAIR = S => S.length === 2 && S.includes("司") && S.includes("史");
// distinct splits of S that leave both sides within 2^(d-1)
function opts(S, d) {
  const key = d + S.join("");
  if (memo.has(key)) return memo.get(key);
  const cap = 2 ** (d - 1), seen = new Set(), out = [];
  for (const p of POOL) {
    const y = S.filter(k => p.set.has(k));
    if (!y.length || y.length === S.length || y.length > cap || S.length - y.length > cap) continue;
    const n = S.filter(k => !p.set.has(k)), id = (p.set.has(S[0]) ? y : n).join("");
    if (!seen.has(id)) { seen.add(id); out.push({ p, y, n }); }
  }
  memo.set(key, out);
  return out;
}
// lookahead only on tight sets (size exactly 2^d, so only exact halves fit); looser sets count as "has room"
const room = (S, d) => S.length === 1 || PAIR(S) ? 1e9 : S.length > 2 ** d ? 0 : S.length < 2 ** d ? 1 : opts(S, d).length;
function solve(S, d) {
  if (S.length === 1) return { k: S[0] };
  // 司 and 史 share strokes, radical and readings; only a word can tell them apart
  if (PAIR(S)) return { op: "one", q: [WORDQ], y: { k: "司" }, n: { k: "史" } };
  const key = d + S.join("");
  if (S.length > 2 ** d || fail.has(key)) return null;
  // most even split first (short quiz), then the one whose sides keep the most options (one-step lookahead)
  const cand = opts(S, d).map(c => ({ ...c, r: Math.min(room(c.y, d - 1), room(c.n, d - 1)), j: rnd() })).filter(c => c.r > 0)
    .sort((a, b) => Math.abs(a.y.length * 2 - S.length) - Math.abs(b.y.length * 2 - S.length) || b.r - a.r || a.j - b.j);
  for (const c of cand) {
    if (++tries > BUDGET) throw new Error("search budget exhausted");
    const [a, b] = room(c.y, d - 1) <= room(c.n, d - 1) ? [c.y, c.n] : [c.n, c.y]; // tighter side first, fails fast
    const ta = solve(a, d - 1); if (!ta) continue;
    const tb = solve(b, d - 1); if (!tb) continue;
    return { op: "one", q: [c.p.q], ...(a === c.y ? { y: ta, n: tb } : { y: tb, n: ta }) };
  }
  fail.add(key);
  return null;
}

// random restarts: failures proven by exhaustive search stay in `fail`, the budget only cuts unlucky orderings
const BUDGET = +(process.env.BUDGET || 2e5), RESTARTS = +(process.env.RESTARTS || 20);
let T = null;
for (let i = 0; i < RESTARTS && !T; i++) {
  try { T = solve(K, MAXQ); if (!T) break; } catch (e) { if (!/budget/.test(e.message)) throw e; console.log("restart", i + 1, "proven-dead sets", fail.size); tries = 0; }
}
if (!T) { console.log(`no single-condition tree within ${MAXQ} questions`); process.exit(1); }

// self-check: each question's yes/no sides match its stated test, every kanji reached once, depth <= MAXQ
const byQ = new Map(POOL.map(p => [p.q, p.set]));
const assert = (c, m) => { if (!c) throw new Error(m); };
const depths = {};
(function check(t, S, d) {
  if (t.k) { assert(S.length === 1 && S[0] === t.k && d <= MAXQ, "bad leaf"); depths[d] = (depths[d] || 0) + 1; return; }
  assert(t.op === "one" && t.q.length === 1, "not single");
  const set = t.q[0] === WORDQ ? new Set(["司"]) : byQ.get(t.q[0]);
  const y = S.filter(k => set.has(k)), n = S.filter(k => !set.has(k));
  assert(y.length && n.length, "empty side " + t.q[0]);
  if (t.q[0] === WORDQ) assert(S.length === 2, "word question on a bigger set");
  check(t.y, y, d + 1); check(t.n, n, d + 1);
})(T, K, 0);
assert(Object.values(depths).reduce((a, b) => a + b) === K.length, "leaf count");
console.log("ok: questions needed -> kanji count", depths, "tries", tries);
if (process.argv[3] === "write") fs.writeFileSync(__dirname + "/data.json", JSON.stringify({ tree: T, attr: A }));
