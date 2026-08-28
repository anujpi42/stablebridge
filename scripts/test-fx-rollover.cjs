// Regression test for the date-rollover bug.
//
// The FX archive is seeded once at signup and persisted to localStorage. Before
// topUpArchive existed, the first midnight (UTC) after signup left the newest
// row on yesterday, todaysRate() returned undefined, and the payout wizard
// refused every amount with "No rate published for this corridor today".
//
//   ELECTRON_RUN_AS_NODE=1 <Code.exe> scripts/test-fx-rollover.cjs

const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules', 'typescript', 'lib', 'typescript.js'));

// Compile the TS sources this test needs into a single CommonJS sandbox.
function loadModule(relPath, cache = {}) {
  const abs = path.join(root, 'src', relPath);
  if (cache[abs]) return cache[abs];
  const source = fs.readFileSync(abs, 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;

  const module = { exports: {} };
  cache[abs] = module.exports;
  const localRequire = (spec) => {
    if (!spec.startsWith('.')) throw new Error('unexpected external import: ' + spec);
    const resolved = path.relative(
      path.join(root, 'src'),
      path.resolve(path.dirname(abs), spec),
    );
    const withExt = fs.existsSync(path.join(root, 'src', resolved + '.ts'))
      ? resolved + '.ts'
      : resolved + '/index.ts';
    return loadModule(withExt, cache);
  };
  new Function('require', 'module', 'exports', js)(localRequire, module, module.exports);
  cache[abs] = module.exports;
  return module.exports;
}

const fx = loadModule('lib/fx.ts');

const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail });

const iso = (d) => d.toISOString().slice(0, 10);

// ── Simulate: signed up on day 0, returning on day N ────────────────────────
const signupDay = new Date('2026-08-27T10:00:00Z');
const archive = fx.buildRateArchive(400, signupDay);

const newestOf = (arr, corridor) =>
  arr.filter((r) => r.corridor === corridor).map((r) => r.businessDate).sort().pop();

check(
  'seeded archive covers signup day',
  newestOf(archive, 'US_IN') === iso(signupDay),
  `newest=${newestOf(archive, 'US_IN')} expected=${iso(signupDay)}`,
);

// The bug: one day later, before top-up.
const nextDay = new Date('2026-08-28T06:00:00Z');
check(
  'BUG REPRODUCED: stale archive has no rate for the next day',
  fx.todaysRate(archive, 'US_IN', nextDay) === undefined,
  'todaysRate returned undefined on a stale archive, as the live site did',
);

// ── The fix ─────────────────────────────────────────────────────────────────
const topped = fx.topUpArchive(archive, nextDay);

check(
  'after top-up, todaysRate resolves for the next day',
  fx.todaysRate(topped, 'US_IN', nextDay) !== undefined,
  `rate=${fx.todaysRate(topped, 'US_IN', nextDay)?.rate}`,
);
check(
  'both corridors are topped up',
  fx.todaysRate(topped, 'AE_IN', nextDay) !== undefined,
  `AE rate=${fx.todaysRate(topped, 'AE_IN', nextDay)?.rate}`,
);

// ── Append-only: published rows must never be rewritten ─────────────────────
const before = new Map(archive.map((r) => [r.id, JSON.stringify(r)]));
const mutated = topped.filter((r) => before.has(r.id) && before.get(r.id) !== JSON.stringify(r));
check(
  'existing published rows are untouched (immutability holds)',
  mutated.length === 0,
  `${mutated.length} row(s) mutated`,
);

// The supersession example must survive a top-up.
const supersededBefore = archive.filter((r) => r.supersededById).length;
const supersededAfter = topped.filter((r) => r.supersededById).length;
check(
  'supersession record survives top-up',
  supersededBefore === supersededAfter && supersededAfter === 1,
  `before=${supersededBefore} after=${supersededAfter}`,
);

// ── Determinism: a day added later matches one generated up front ───────────
const generatedUpFront = fx.buildRateArchive(400, nextDay);
const a = fx.todaysRate(topped, 'US_IN', nextDay);
const b = fx.todaysRate(generatedUpFront, 'US_IN', nextDay);
check(
  'a day appended later has the same rate as if generated up front',
  a && b && a.rate === b.rate && a.midMarketRate === b.midMarketRate,
  `appended=${a?.rate} upfront=${b?.rate}`,
);

// ── A long gap (away for three weeks) fills every intervening day ───────────
const threeWeeks = new Date('2026-09-17T06:00:00Z');
const longGap = fx.topUpArchive(archive, threeWeeks);
const usDates = new Set(longGap.filter((r) => r.corridor === 'US_IN').map((r) => r.businessDate));
let missing = [];
for (let d = new Date(signupDay); iso(d) <= iso(threeWeeks); d.setUTCDate(d.getUTCDate() + 1)) {
  if (!usDates.has(iso(d))) missing.push(iso(d));
}
check(
  'a three-week gap leaves no missing days',
  missing.length === 0,
  missing.length ? `missing: ${missing.join(', ')}` : 'contiguous',
);
check(
  'top-up on a long gap still resolves today',
  fx.todaysRate(longGap, 'US_IN', threeWeeks) !== undefined,
  `rate=${fx.todaysRate(longGap, 'US_IN', threeWeeks)?.rate}`,
);

// ── No duplicate rows for a date ────────────────────────────────────────────
const dupes = {};
longGap.filter((r) => r.corridor === 'US_IN' && !r.supersedesId).forEach((r) => {
  dupes[r.businessDate] = (dupes[r.businessDate] || 0) + 1;
});
const dupDates = Object.entries(dupes).filter(([, n]) => n > 1);
check(
  'no duplicate rows per corridor per date',
  dupDates.length === 0,
  dupDates.length ? JSON.stringify(dupDates.slice(0, 3)) : 'none',
);

// ── Idempotent: topping up twice changes nothing ───────────────────────────
const twice = fx.topUpArchive(fx.topUpArchive(archive, nextDay), nextDay);
check(
  'top-up is idempotent',
  twice.length === topped.length,
  `once=${topped.length} twice=${twice.length}`,
);

// ── Same-day return is a no-op ──────────────────────────────────────────────
const sameDay = fx.topUpArchive(archive, signupDay);
check(
  'returning the same day appends nothing',
  sameDay.length === archive.length,
  `before=${archive.length} after=${sameDay.length}`,
);

const failed = results.filter((r) => !r.pass);
const report = [
  failed.length ? `FX ROLLOVER TESTS: ${failed.length} FAILED` : `FX ROLLOVER TESTS: all ${results.length} passed`,
  '',
  ...results.map((r) => `  ${r.pass ? 'PASS' : 'FAIL'}  ${r.name}\n          ${r.detail}`),
  '',
].join('\n');

fs.writeFileSync(path.join(root, 'fx-test.log'), report, 'utf8');
process.exitCode = failed.length ? 1 : 0;
