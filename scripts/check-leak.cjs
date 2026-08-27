// Leak guard.
//
// PRD §1 / G2: nothing between the fiat-in event and the INR credit may be
// rendered in any partner-facing surface. This enforces that mechanically so a
// future change cannot quietly reintroduce the stablecoin leg into the Console.
//
//   ELECTRON_RUN_AS_NODE=1 <Code.exe> scripts/check-leak.cjs

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');

/** Surfaces a partner or an end user can see. */
const PARTNER_DIRS = [
  path.join(root, 'src', 'pages', 'console'),
  path.join(root, 'src', 'components'),
];

/** Files that are allowed to speak about the chain. */
const INTERNAL_ALLOWLIST = [
  path.join(root, 'src', 'types', 'internal.ts'),
  path.join(root, 'src', 'pages', 'internal'),
];

// Vocabulary that must never appear in a partner-facing file.
const FORBIDDEN = [
  { re: /\bUSDT\b/i, why: 'stablecoin token' },
  { re: /\bUSDC\b/i, why: 'stablecoin token' },
  { re: /\bstablecoin\b/i, why: 'stablecoin reference' },
  { re: /\btxHash\b|\btx_hash\b|\btransactionHash\b/i, why: 'chain transaction hash' },
  { re: /\bwalletAddress\b|\bwallet_address\b/i, why: 'wallet address' },
  { re: /\bblockExplorer\b|etherscan|tronscan|bscscan/i, why: 'block explorer' },
  { re: /\bTRC20\b|\bERC20\b/i, why: 'token standard' },
  { re: /\bmempool\b|\bconfirmations\b/i, why: 'chain settlement detail' },
  { re: /\bOTC\b/, why: 'OTC desk detail' },
  { re: /\bliminal\b/i, why: 'custody provider' },
  { re: /\bchainalysis\b/i, why: 'chain analytics provider' },
  { re: /\bcustody\b/i, why: 'custody reference' },
  { re: /types\/internal/, why: 'import from the internal-only type module' },
];

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function isAllowlisted(file) {
  return INTERNAL_ALLOWLIST.some((a) => file === a || file.startsWith(a + path.sep));
}

const violations = [];

for (const dir of PARTNER_DIRS) {
  for (const file of walk(dir)) {
    if (isAllowlisted(file)) continue;
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    let inBlockComment = false;

    lines.forEach((line, i) => {
      // Comments are allowed to explain the very rule being enforced, so they
      // are stripped before matching — including multi-line block comments.
      let code = line;

      if (inBlockComment) {
        const end = code.indexOf('*/');
        if (end === -1) return;
        code = code.slice(end + 2);
        inBlockComment = false;
      }

      code = code.replace(/\/\*.*?\*\//g, '');

      const open = code.indexOf('/*');
      if (open !== -1) {
        inBlockComment = true;
        code = code.slice(0, open);
      }

      const stripped = code.replace(/\/\/.*$/, '');
      if (!stripped.trim()) return;

      for (const { re, why } of FORBIDDEN) {
        if (re.test(stripped)) {
          violations.push({
            file: path.relative(root, file).replace(/\\/g, '/'),
            line: i + 1,
            why,
            text: line.trim().slice(0, 100),
          });
        }
      }
    });
  }
}

const report = violations.length
  ? [
      `LEAK GUARD FAILED — ${violations.length} violation(s).`,
      '',
      'These partner-facing files reference the settlement chain. PRD G2 requires',
      'that the stablecoin leg and the OTC fill never appear in a customer-facing',
      'surface. Move the logic behind src/pages/internal/ instead.',
      '',
      ...violations.map((v) => `  ${v.file}:${v.line} — ${v.why}\n      ${v.text}`),
      '',
    ].join('\n')
  : 'LEAK GUARD PASSED — no chain vocabulary in any partner-facing surface.\n';

fs.writeFileSync(path.join(root, 'leakcheck.log'), report, 'utf8');
process.exitCode = violations.length ? 1 : 0;
