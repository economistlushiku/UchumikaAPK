// Uchumika Family App — money insights: where the money goes, leaks, highest spending and suggestions,
// shown in the app with filters and downloadable as a PDF report for family reviews.
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

// ctx gives access to the app's data and helpers (set once by the app)
let X = null;
export function initInsights(ctx) { X = ctx; }

// practical cost-cutting tips per spending category
const TIPS = {
  'Food & groceries': 'Buy staples (rice, flour, oil, sugar) in bulk once a month, shop on market days and follow the meal plan to avoid daily small purchases.',
  'Airtime & internet': 'Use weekly or monthly bundles instead of daily ones, and agree on a limit per person.',
  'Transport': 'Plan trips together, combine errands and use shared transport where it is safe.',
  'Fuel & vehicle running': 'Combine trips, service the vehicle on time and keep tyres at the right pressure.',
  'Utilities (power, water, gas)': 'Switch off lights and appliances, use LED bulbs, fix leaking taps and buy power (LUKU) in planned amounts.',
  'Leisure & eating out': 'Set a fixed monthly amount for outings and eat out less often; cook at home more.',
  'TV & subscriptions': 'Cancel packages and subscriptions you rarely use; keep one.',
  'Clothing': 'Buy clothes per season from a written list and avoid impulse buying.',
  'Gifts & celebrations': 'Agree a yearly amount for gifts and celebrations and divide it by month.',
  'Personal care & toiletries': 'Buy larger packs, compare prices and avoid buying in small sachets every day.',
  'Household items & repairs': 'Repair early before small faults become big costs; buy durable items.',
  'Health & medicine': 'Keep health insurance active and treat illness early; it costs less than late treatment.',
  'Support to relatives': 'Plan support to relatives as a fixed monthly amount so it does not surprise the budget.',
  'Travel & holidays': 'Plan trips early and save for them monthly instead of paying all at once.',
  'Furniture & appliances': 'Save first, then buy; avoid buying on credit.',
  'Hobbies & sports': 'Set a monthly cap for hobbies.',
  'School items & uniforms': 'Buy school items before the term rush and reuse what is still good.',
  'Debt repayment': 'Pay the smallest or most expensive debt first, and avoid new debt until the old one is cleared.',
  'Money lent to others': 'Lend only what you can afford to lose, write down every loan and agree on a pay-back date.',
};

const fmtK = (v) => X.money(v);
const pctS = (a, b) => (b ? Math.round((a / b) * 100) : 0) + '%';

/* ---------- filters ---------- */
export function presetRange(p, month, from, to) {
  const { range, keyOf, shiftPeriod, today } = X;
  if (p === 'last') { const k = keyOf('month', shiftPeriod('month', month + '-01', -1)); return range('month', k); }
  if (p === 'quarter') return range('quarter', keyOf('quarter', month + '-01'));
  if (p === 'year') return range('year', month.slice(0, 4));
  if (p === 'custom' && from && to && to >= from) return [from, to];
  if (p === 'ytd') return [month.slice(0, 4) + '-01-01', range('month', month)[1]];
  return range('month', month);
}
function prevRange(R) {
  const { pd, ymd, addDays } = X;
  const days = Math.round((pd(R[1]) - pd(R[0])) / 864e5) + 1;
  return [addDays(R[0], -days), addDays(R[0], -1)];
}

/* ---------- analysis ---------- */
// F = {R:[from,to], whose:'family'|'me'|memberId, type, cat, unplanned}
export function analyze(F) {
  const { spendVisible, kindOfSpend, items, st, lineSpent, D, debtLeft, actId, catOf, nm, isOther, PRI, sum, uniq, members, actUnits, inter } = X;
  const R = F.R, mine = F.whose === 'me' ? actId : F.whose === 'family' ? null : F.whose;
  const whoOK = (s) => F.whose === 'family' ? !s.personal : F.whose === 'me' ? s.personal && (s.for || s.by) === actId : (s.for || s.by) === mine;
  const all = spendVisible().filter((s) => s.date >= R[0] && s.date <= R[1] && whoOK(s) && s.status !== 'rejected');
  const typeOf = (s) => (s.dir === 'in' ? 'Income' : kindOfSpend(s));
  const pass = (s) => (!F.type || F.type === 'all' || typeOf(s) === F.type) && (!F.cat || F.cat === 'all' || catOf(s) === F.cat) && (!F.unplanned || !s.line);
  const rec = all.filter(pass);
  const ok = rec.filter((s) => s.status !== 'pending');
  const pend = rec.filter((s) => s.status === 'pending');
  const ext = ok.filter((s) => s.ext);                       // paid by people outside the family
  const money_ = ok.filter((s) => !s.ext);
  const inc = money_.filter((s) => s.dir === 'in'), out = money_.filter((s) => s.dir !== 'in');
  const loansIn = inc.filter((s) => s.loan), earned = inc.filter((s) => !s.loan && !s.rec), repaidToUs = inc.filter((s) => s.rec);
  const saved = out.filter((s) => kindOfSpend(s) === 'Saving'), giving = out.filter((s) => kindOfSpend(s) === 'Giving');
  const spendOnly = out.filter((s) => kindOfSpend(s) !== 'Saving' && !s.forOther?.lend), lentOut = out.filter((s) => s.forOther?.lend);
  const T = (a) => sum(a, (s) => s.amt);
  const tIn = T(inc), tEarned = T(earned), tOut = T(out), tSaved = T(saved), tSpend = T(spendOnly), tGive = T(giving);
  const needs = T(spendOnly.filter((s) => kindOfSpend(s) === 'Need')), wants = T(spendOnly.filter((s) => kindOfSpend(s) === 'Want'));
  // planned budget for the months in range
  const months = []; for (let k = R[0].slice(0, 7); k <= R[1].slice(0, 7); k = X.keyOf('month', X.shiftPeriod('month', k + '-01', 1))) months.push(k);
  const lineOK = (l) => F.whose === 'family' ? l.scope !== 'personal' : F.whose === 'me' ? l.scope === 'personal' && l.owner === actId : l.scope === 'personal' && l.owner === mine;
  const lines = items('budget').filter((l) => months.includes(l.month) && st(l) === 'approved' && lineOK(l));
  const pIn = sum(lines.filter((l) => l.dir === 'in'), (l) => l.amt), pOut = sum(lines.filter((l) => l.dir !== 'in'), (l) => l.amt);
  const unspent = lines.filter((l) => l.dir !== 'in').map((l) => ({ l, left: X.lineAvail(l) - lineSpent(l) })).filter((x) => x.left > 0).sort((a, b) => b.left - a.left), tUnspent = sum(unspent, (x) => x.left);
  const pGive = sum(lines.filter((l) => l.group === 'giving'), (l) => l.amt), tHelp = sum(out.filter((s) => s.act), (s) => s.amt);
  // where the money goes
  const byCat = {}; spendOnly.forEach((s) => { const k = catOf(s); byCat[k] = (byCat[k] || 0) + s.amt; });
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const byMember = {}; out.forEach((s) => { const k = s.for || s.by; byMember[k] = (byMember[k] || 0) + s.amt; });
  const top = spendOnly.slice().sort((a, b) => b.amt - a.amt).slice(0, 10);
  // leaks
  const leaks = [];
  const unpl = spendOnly.filter((s) => !s.line && !s.debt);
  const tUnpl = T(unpl);
  if (tUnpl > 0) {
    const uc = {}; unpl.forEach((s) => { const k = catOf(s); uc[k] = (uc[k] || 0) + s.amt; });
    const ut = Object.entries(uc).sort((a, b) => b[1] - a[1]).slice(0, 3);
    leaks.push({ k: 'unplanned', title: X.t('Spending that was not in the plan'), amt: tUnpl, detail: pctS(tUnpl, tSpend) + ' ' + X.t('of spending') + ' · ' + ut.map(([k, v]) => k + ' ' + fmtK(v)).join(', ') });
  }
  const { lineAvail, lineLeft } = X;
  const over = lines.filter((l) => l.dir !== 'in' && l.group !== 'giving' && lineSpent(l) > lineAvail(l)).map((l) => ({ l, by: lineSpent(l) - lineAvail(l) })).sort((a, b) => b.by - a.by);
  // money moved between budget items: who needed more (under-budgeted) and who had too much (over-budgeted)
  const moveOK = (x) => F.whose === 'family' ? x.scope !== 'personal' : F.whose === 'me' ? x.scope === 'personal' && x.owner === actId : x.scope === 'personal' && x.owner === mine;
  const moves = Object.values(D.items).filter((x) => x.kind === 'move' && st(x) === 'approved' && months.includes(x.month) && moveOK(x)).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const recvd = {}, gave = {}; moves.filter((x) => x.type !== 'repay').forEach((x) => { recvd[x.to] = (recvd[x.to] || 0) + x.amt; gave[x.from] = (gave[x.from] || 0) + x.amt; });
  const underB = Object.entries(recvd).map(([id, a]) => ({ l: D.items[id], amt: a })).filter((x) => x.l).sort((a, b) => b.amt - a.amt);
  const curM = X.today().slice(0, 7);
  const overB = lines.filter((l) => l.dir !== 'in' && l.cat !== 'Allowance to a family member' && !l.debt && !l.rec && (l.month < curM || gave[l.id]))
    .map((l) => ({ l, left: l.month < curM ? Math.max(0, lineLeft(l)) : 0, gave: gave[l.id] || 0 })).filter((x) => x.gave > 0 || (x.left > 0 && x.left >= 0.25 * Math.max(1, lineAvail(x.l)))).sort((a, b) => b.left + b.gave - a.left - a.gave);
  if (over.length) leaks.push({ k: 'over', title: X.t('Budget lines spent above their budget'), amt: sum(over, (x) => x.by), detail: over.slice(0, 4).map((x) => X.itemTitle(x.l) + ' +' + fmtK(x.by)).join(', ') });
  const noRef = out.filter((s) => s.forOther && !s.forOther.refund);
  if (noRef.length) { const by = {}; noRef.forEach((s) => by[s.forOther.name] = (by[s.forOther.name] || 0) + s.amt); leaks.push({ k: 'support', title: X.t('Money spent on people outside the family (no refund)'), amt: T(noRef), detail: Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => k + ' ' + fmtK(v)).join(', ') }); }
  const scopeD = (d) => F.whose === 'family' ? d.scope !== 'personal' : F.whose === 'me' ? d.scope === 'personal' && d.owner === actId : d.scope === 'personal' && d.owner === mine;
  const recv = Object.values(D.debts).filter((d) => d.dir === 'in' && scopeD(d) && debtLeft(d) > 0);
  const owe = Object.values(D.debts).filter((d) => d.dir !== 'in' && scopeD(d) && debtLeft(d) > 0);
  const tRecv = sum(recv, debtLeft), tOwe = sum(owe, debtLeft);
  if (tRecv > 0) leaks.push({ k: 'recv', title: X.t('Money owed to us that is not yet paid back'), amt: tRecv, detail: recv.sort((a, b) => debtLeft(b) - debtLeft(a)).slice(0, 5).map((d) => d.creditor + ' ' + fmtK(debtLeft(d)) + (X.daysTo(d.date) < -60 ? ' (' + X.t('old') + ')' : '')).join(', ') });
  const cnt = {}; spendOnly.forEach((s) => { const k = catOf(s); (cnt[k] = cnt[k] || []).push(s); });
  const small = Object.entries(cnt).filter(([k, a]) => a.length >= 8 && T(a) / a.length < Math.max(1, tSpend) * 0.03).map(([k, a]) => [k, a.length, T(a)]);
  small.forEach(([k, n, v]) => leaks.push({ k: 'small', title: X.t('Many small purchases') + ': ' + k, amt: v, detail: n + ' ' + X.t('purchases') + ' · ' + X.t('average') + ' ' + fmtK(v / n) }));
  const meals = T(out.filter((s) => s.meal));
  if (meals > 0) leaks.push({ k: 'meals', title: X.t('Meals bought instead of cooked'), amt: meals, detail: out.filter((s) => s.meal).length + ' ' + X.t('times') });
  const help = T(out.filter((s) => s.act));
  if (help > 0) leaks.push({ k: 'help', title: X.t('Paid help for family tasks'), amt: help, detail: uniq(out.filter((s) => s.act).map((s) => s.what)).slice(0, 3).join(', ') });
  // growth compared with the period before
  const PR = prevRange(R);
  const prev = spendVisible().filter((s) => s.date >= PR[0] && s.date <= PR[1] && whoOK(s) && s.status === 'ok' && !s.ext && s.dir !== 'in' && kindOfSpend(s) !== 'Saving');
  const pc = {}; prev.forEach((s) => { const k = catOf(s); pc[k] = (pc[k] || 0) + s.amt; });
  const grow = cats.filter(([k, v]) => pc[k] > 0 && v > pc[k] * 1.25 && v - pc[k] > tSpend * 0.05).map(([k, v]) => [k, v, pc[k]]);
  grow.forEach(([k, v, p]) => leaks.push({ k: 'grow', title: X.t('Spending went up') + ': ' + k, amt: v - p, detail: fmtK(p) + ' → ' + fmtK(v) + ' (+' + Math.round((v / p - 1) * 100) + '%)' }));
  if (underB.length) leaks.push({ k: 'under', title: X.t('Items that needed money from other items (under-budgeted)'), amt: sum(underB, (x) => x.amt), detail: underB.slice(0, 4).map((x) => X.itemTitle(x.l) + ' +' + fmtK(x.amt)).join(', ') });
  const extGift = T(ext.filter((s) => !s.ext.loan));
  // suggestions
  const sug = [];
  const base = tEarned;
  if (tOut > tIn && tIn > 0) sug.push(X.t('Money out is more than money in by') + ' ' + fmtK(tOut - tIn) + '. ' + X.t('Cut wants first and avoid new debt until the gap is closed.'));
  if (base > 0) {
    const rate = tSaved / base;
    if (rate < 0.2) { const need = 0.2 * base - tSaved; sug.push(X.t('Savings are') + ' ' + pctS(tSaved, base) + ' ' + X.t('of income. To reach 20%, save') + ' ' + fmtK(need) + ' ' + X.t('more — pay yourself first at the start of the month.')); }
    else sug.push(X.t('Good: savings are') + ' ' + pctS(tSaved, base) + ' ' + X.t('of income. Keep it up and move part to an emergency fund or investment.'));
  }
  if (tSpend > 0 && wants / tSpend > 0.3) sug.push(X.t('Wants are') + ' ' + pctS(wants, tSpend) + ' ' + X.t('of spending (guide: 30%). Reducing wants to 30% frees') + ' ' + fmtK(wants - 0.3 * tSpend) + '.');
  const cuts = cats.filter(([k]) => PRI[k] !== 'Need' || ['Food & groceries', 'Airtime & internet', 'Transport', 'Utilities (power, water, gas)', 'Fuel & vehicle running'].includes(k)).slice(0, 4);
  cuts.forEach(([k, v]) => sug.push(X.t('Cut') + ' ' + k + ' ' + X.t('by 15% to save') + ' ' + fmtK(v * 0.15) + ' ' + X.t('per period') + '. ' + (TIPS[k] ? X.t(TIPS[k]) : '')));
  if (tUnspent > 0) sug.push(X.t('Money left unspent in budget items') + ': ' + fmtK(tUnspent) + '. ' + X.t('Move it to savings or use it to plan next month — it is not carried forward automatically.'));
  if (tUnpl > tSpend * 0.1) sug.push(X.t('Plan ahead: put recurring unplanned items into next month’s budget so they stop surprising you.'));
  if (over.length) sug.push(X.t('Either raise the budget for') + ' ' + over.slice(0, 2).map((x) => X.itemTitle(x.l)).join(', ') + ' ' + X.t('to match reality, or control that spending more closely.'));
  underB.slice(0, 3).forEach((x) => sug.push(X.t('Raise the budget for') + ' ' + X.itemTitle(x.l) + ' ' + X.t('by about') + ' ' + fmtK(x.amt) + ' — ' + X.t('it needed money from other items.')));
  if (overB.length) sug.push(X.t('Lower the budget for') + ' ' + overB.slice(0, 3).map((x) => X.itemTitle(x.l)).join(', ') + ' ' + X.t('or move what is left over to savings — these items had more than they needed.'));
  const intern = owe.filter((d) => d.kind === 'internal');
  if (intern.length) sug.push(X.t('Return the money borrowed between budget items') + ' (' + fmtK(sum(intern, debtLeft)) + '): ' + intern.slice(0, 3).map((d) => d.creditor).join(', ') + '.');
  if (tRecv > 0) sug.push(X.t('Follow up money owed to you') + ' (' + fmtK(tRecv) + ') ' + X.t('and agree pay-back dates. Plan the expected repayments in the budget.'));
  if (tOwe > 0) sug.push(X.t('Debts still to pay') + ': ' + fmtK(tOwe) + '. ' + X.t('Plan a fixed repayment each month, starting with the oldest or most expensive.'));
  if (noRef.length) sug.push(X.t('Set a monthly limit for support to people outside the family.'));
  if (small.length) sug.push(X.t('Group small purchases into one weekly or monthly shopping trip.'));
  if (meals > tSpend * 0.05) sug.push(X.t('Cooking at home instead of buying meals could save about') + ' ' + fmtK(meals * 0.5) + '.');
  if (F.whose === 'family' && !items('budget').some((l) => l.cat === 'Emergency fund' && lineOK(l))) sug.push(X.t('Start an emergency fund: families usually aim for 3–6 months of essential spending.'));
  if (pend.length) sug.push(X.t('Purchases waiting for approval') + ': ' + fmtK(T(pend)) + '.');
  // tasks
  let tasks = null;
  if (F.whose !== 'family') {
    const who = mine;
    const acts = items('activity').filter((a) => st(a) === 'approved' && inter([a.start, a.end], R));
    const u = acts.map((a) => actUnits(a, R, who)); const tu = sum(u, (x) => x.units), td = sum(u, (x) => x.done);
    tasks = { units: tu, done: td };
  }
  return { unspent, tUnspent, pGive, tHelp, moves, underB, overB, tLent: T(lentOut), F, R, rec, ok, pend, ext, extGift, tIn, tEarned, loansIn: T(loansIn), repaidToUs: T(repaidToUs), tOut, tSaved, tSpend, tGive, needs, wants, pIn, pOut, cats, byMember, top, leaks, sug, recv, owe, tRecv, tOwe, over, tasks, tUnpl };
}

// short suggestions for one member (family view, for the household head)
export function memberInsights(mid, R) {
  const { spendVisible, kindOfSpend, catOf, items, st, actUnits, inter, sum, nm } = X;
  const rs = spendVisible().filter((s) => s.date >= R[0] && s.date <= R[1] && (s.for || s.by) === mid && s.status === 'ok' && !s.ext && s.dir !== 'in' && kindOfSpend(s) !== 'Saving' && !s.forOther?.lend);
  const tot = sum(rs, (s) => s.amt), unpl = sum(rs.filter((s) => !s.line), (s) => s.amt);
  const bc = {}; rs.forEach((s) => { const k = catOf(s); bc[k] = (bc[k] || 0) + s.amt; });
  const topc = Object.entries(bc).sort((a, b) => b[1] - a[1]).slice(0, 3);
  const acts = items('activity').filter((a) => st(a) === 'approved' && inter([a.start, a.end], R));
  const u = acts.map((a) => actUnits(a, R, mid)); const tu = sum(u, (x) => x.units), td = sum(u, (x) => x.done);
  const s = [];
  if (tot && unpl / tot > 0.2) s.push(X.t('Plan purchases ahead: unplanned spending was') + ' ' + pctS(unpl, tot) + '.');
  if (topc[0] && TIPS[topc[0][0]]) s.push(X.t(TIPS[topc[0][0]]));
  if (tu && td / tu < 0.6) s.push(X.t('Tasks done') + ' ' + td + '/' + tu + '. ' + X.t('Agree with the family what help is needed to finish tasks on time.'));
  else if (tu) s.push(X.t('Well done on tasks') + ': ' + td + '/' + tu + '.');
  if (!s.length) s.push(X.t('Keep recording every spending so the family sees where the money goes.'));
  return { name: nm(mid), tot, unpl, topc, tu, td, s };
}

/* ---------- PDF ---------- */
const pdfTxt = (s) => String(s ?? '').replace(/[−–—]/g, '-').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/…/g, '...').replace(/→/g, '->').replace(/[^\x00-\xFF]/g, '');
export async function makePdf(A, opts) {
  const { t, money, fam, monLabel, fmtD, today, nm } = X;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), M = 40; let y = 48;
  const teal = [11, 93, 99], amb = [201, 138, 26], ink = [30, 36, 38], mut = [110, 120, 122];
  const need = (h) => { if (y + h > 800) { doc.addPage(); y = 48; } };
  const h1 = (s) => { y += 12; need(40); doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(...teal); doc.text(pdfTxt(s), M, y); y += 8; doc.setDrawColor(...teal); doc.setLineWidth(1); doc.line(M, y, W - M, y); y += 18; };
  const p = (s, o = {}) => { doc.setFont('helvetica', o.b ? 'bold' : 'normal'); doc.setFontSize(o.size || 10); doc.setTextColor(...(o.c || ink)); const ls = doc.splitTextToSize(pdfTxt(s), W - 2 * M - (o.indent || 0)); need(ls.length * 13 + 4); doc.text(ls, M + (o.indent || 0), y); y += ls.length * 13 + (o.gap ?? 4); };
  const bullets = (arr) => arr.forEach((s) => { const ls = doc.splitTextToSize(pdfTxt(s), W - 2 * M - 14); need(ls.length * 13 + 3); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); doc.setTextColor(...ink); doc.text('•', M + 2, y); doc.text(ls, M + 14, y); y += ls.length * 13 + 3; });
  const table = (head, body, o = {}) => { need(40); autoTable(doc, { startY: y, head: [head.map(pdfTxt)], body: body.map((r) => r.map(pdfTxt)), margin: { left: M, right: M }, styles: { fontSize: 9, cellPadding: 4, textColor: ink }, headStyles: { fillColor: teal, textColor: 255 }, alternateRowStyles: { fillColor: [244, 247, 247] }, columnStyles: o.cols || {} }); y = doc.lastAutoTable.finalY + 14; };
  const barsP = (rows) => { const mx = Math.max(1, ...rows.map((r) => r[1])); rows.forEach(([l, v]) => { need(18); doc.setFontSize(9); doc.setTextColor(...ink); doc.text(pdfTxt(l).slice(0, 34), M, y + 8); const x0 = M + 170, bw = (W - M - x0 - 90) * (v / mx); doc.setFillColor(...teal); doc.rect(x0, y, Math.max(1, bw), 10, 'F'); doc.text(pdfTxt(money(v)), x0 + bw + 6, y + 8); y += 16; }); y += 6; };
  const figs = (arr) => { need(56); const n = arr.length, cw = (W - 2 * M - (n - 1) * 8) / n; arr.forEach(([l, v, neg], i) => { const x = M + i * (cw + 8); doc.setFillColor(238, 245, 245); doc.roundedRect(x, y, cw, 46, 4, 4, 'F'); doc.setFontSize(8); doc.setTextColor(...mut); doc.text(pdfTxt(l), x + 8, y + 15); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(...(neg ? [178, 42, 42] : ink)); doc.text(pdfTxt(v), x + 8, y + 34); doc.setFont('helvetica', 'normal'); }); y += 58; };
  // cover
  doc.setFillColor(...teal); doc.rect(0, 0, W, 86, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.text('Uchumika Family App', M, 40);
  doc.setFontSize(12); doc.setFont('helvetica', 'normal'); doc.text(pdfTxt(opts.title), M, 62); doc.setFontSize(9); doc.text(pdfTxt(t('Period') + ': ' + fmtD(A.R[0], { day: 'numeric', month: 'short', year: 'numeric' }) + ' - ' + fmtD(A.R[1], { day: 'numeric', month: 'short', year: 'numeric' }) + ' · ' + t('Made on') + ' ' + fmtD(today(), { day: 'numeric', month: 'short', year: 'numeric' })), M, 77);
  y = 112;
  if (opts.filters) p(t('Filters') + ': ' + opts.filters, { c: mut, size: 9, gap: 10 });
  h1(t('Summary'));
  figs([[t('Money in'), money(A.tIn)], [t('Money out'), money(A.tOut)], [t('Saved'), money(A.tSaved)], [t('Balance'), money(A.tIn - A.tOut), A.tIn - A.tOut < 0]]);
  figs([[t('Planned income'), money(A.pIn)], [t('Planned spending'), money(A.pOut)], [t('Budget used'), pctS(A.tOut, A.pOut), A.tOut > A.pOut && A.pOut > 0], [t('Savings rate'), A.tEarned ? pctS(A.tSaved, A.tEarned) : '-']]);
  const sumLines = [t('Needs') + ' ' + money(A.needs) + ' · ' + t('Wants') + ' ' + money(A.wants) + ' · ' + t('Savings') + ' ' + money(A.tSaved) + ' · ' + t('Giving') + ' ' + money(A.tGive)];
  sumLines.push(t('Giving') + ': ' + money(A.tGive) + ' ' + t('of') + ' ' + money(A.pGive) + ' ' + t('planned') + (A.tEarned ? ' (' + pctS(A.tGive, A.tEarned) + ' ' + t('of income') + ')' : '') + (A.tHelp ? ' · ' + t('Paid help for family tasks') + ': ' + money(A.tHelp) : ''));
  if (A.loansIn) sumLines.push(t('Money in includes borrowed money') + ': ' + money(A.loansIn));
  if (A.repaidToUs) sumLines.push(t('Money paid back to us') + ': ' + money(A.repaidToUs));
  if (A.tLent) sumLines.push(t('Money lent to others') + ': ' + money(A.tLent));
  if (A.extGift) sumLines.push(t('Paid for us by people outside the family (not our money)') + ': ' + money(A.extGift));
  sumLines.forEach((s) => p(s, { size: 9.5 }));
  y += 4;
  h1(t('Where the money goes'));
  if (A.cats.length) barsP(A.cats.slice(0, 12)); else p(t('No spending recorded.'), { c: mut });
  if (opts.byMember && Object.keys(A.byMember).length > 1) { p(t('Money out by member'), { b: true }); barsP(Object.entries(A.byMember).sort((a, b) => b[1] - a[1]).map(([k, v]) => [nm(k), v])); }
  h1(t('Highest spending'));
  if (A.top.length) table([t('Date'), t('Item'), t('Member'), t('Amount')], A.top.map((s) => [fmtD(s.date), X.spendName(s) + (s.what ? ' · ' + s.what : ''), nm(s.for || s.by), money(s.amt)]), { cols: { 3: { halign: 'right' } } });
  else p(t('No spending recorded.'), { c: mut });
  h1(t('Where money may be leaking'));
  if (A.leaks.length) table([t('What'), t('Amount'), t('Details')], A.leaks.map((l) => [l.title, money(l.amt), l.detail]), { cols: { 1: { halign: 'right', cellWidth: 80 } } });
  else p(t('No leaks found in this period. Well done.'), { c: mut });
  h1(t('Suggestions to cut costs and save more'));
  bullets(A.sug.length ? A.sug : [t('Keep recording every spending so the family sees where the money goes.')]);
  if (A.owe.length || A.recv.length) {
    h1(t('Debts and money owed to us'));
    if (A.owe.length) table([t('We owe'), t('What'), t('Since'), t('Still owed')], A.owe.map((d) => [d.creditor, d.what || '', fmtD(d.date), money(X.debtLeft(d))]), { cols: { 3: { halign: 'right' } } });
    if (A.recv.length) table([t('Owed to us by'), t('What'), t('Since'), t('Still owed')], A.recv.map((d) => [d.creditor, d.what || '', fmtD(d.date), money(X.debtLeft(d))]), { cols: { 3: { halign: 'right' } } });
  }
  if (A.unspent.length) { h1(t('Money left unspent in budget items')); table([t('Budget line'), t('Month'), t('Budget'), t('Spent'), t('Left')], A.unspent.slice(0, 25).map((x) => [X.itemTitle(x.l), X.monLabel(x.l.month), money(X.lineAvail(x.l)), money(X.lineSpent(x.l)), money(x.left)]), { cols: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } } }); }
  if (A.over.length) { h1(t('Budget lines above budget')); table([t('Budget line'), t('Budget'), t('Spent'), t('Over')], A.over.map((x) => [X.itemTitle(x.l), money(X.lineAvail(x.l)), money(X.lineSpent(x.l)), money(x.by)]), { cols: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } } }); }
  if (A.moves.length) { h1(t('Money moved between budget items'));
    table([t('Month'), t('Type'), t('From'), t('To'), t('Amount'), t('Returned')], A.moves.map((x) => { const d = Object.values(X.D.debts).find((y) => y.move === x.id); return [monLabel(x.month), t(x.type === 'borrow' ? 'Borrow' : x.type === 'repay' ? 'Return' : 'Transfer'), X.lineName(x.from), X.lineName(x.to), money(x.amt), x.type === 'borrow' ? (d ? (X.debtLeft(d) <= 0 ? t('Yes') : t('Not yet') + ' (' + money(X.debtLeft(d)) + ')') : '-') : '']; }), { cols: { 4: { halign: 'right' } } }); }
  if (A.underB.length) { h1(t('Under-budgeted items')); table([t('Budget item'), t('Planned'), t('Received from other items')], A.underB.map((x) => [X.itemTitle(x.l), money(x.l.amt), money(x.amt)]), { cols: { 1: { halign: 'right' }, 2: { halign: 'right' } } }); }
  if (A.overB.length) { h1(t('Over-budgeted items')); table([t('Budget item'), t('Planned'), t('Given to other items'), t('Left unspent')], A.overB.map((x) => [X.itemTitle(x.l) + ' (' + monLabel(x.l.month) + ')', money(x.l.amt), money(x.gave), money(x.left)]), { cols: { 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' } } }); }
  if (A.tasks && A.tasks.units) { h1(t('Tasks')); p(t('Tasks done') + ': ' + A.tasks.done + ' / ' + A.tasks.units + ' (' + pctS(A.tasks.done, A.tasks.units) + ')'); }
  if (opts.goals?.length) { h1(t('Goals')); table([t('Goal'), t('Deadline'), t('Progress')], opts.goals); }
  if (opts.members?.length) {
    h1(t('From the household head: suggestions for each member'));
    opts.members.forEach((m) => {
      p(m.name, { b: true, size: 11, gap: 2 });
      p(t('Spent') + ' ' + money(m.tot) + (m.tot ? ' · ' + t('not planned') + ' ' + pctS(m.unpl, m.tot) : '') + (m.topc.length ? ' · ' + t('mostly on') + ' ' + m.topc.map(([k, v]) => k + ' ' + money(v)).join(', ') : '') + (m.tu ? ' · ' + t('tasks') + ' ' + m.td + '/' + m.tu : ''), { size: 9, c: mut, gap: 2 });
      bullets([...(m.note ? [m.note] : []), ...m.s]); y += 4;
    });
  }
  if (opts.headNote) { h1(t('Notes from the household head')); p(opts.headNote); }
  if (opts.discuss?.length) { h1(t('Points to discuss at the family review')); bullets(opts.discuss); }
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(8); doc.setTextColor(...mut); doc.text(pdfTxt((fam?.name ? fam.name + ' · ' : '') + 'Uchumika Family App · ' + t('page') + ' ' + i + '/' + n), M, 825); }
  return doc.output('blob');
}
