// Typecheck driver.
//
// Runs under Electron-as-Node (VS Code's bundled runtime), where tsc's own
// stdout does not flush before exit. Uses the compiler API and writes the
// report with fs.writeFileSync so nothing is lost.
//
//   ELECTRON_RUN_AS_NODE=1 <Code.exe> scripts/typecheck.cjs

const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules', 'typescript', 'lib', 'typescript.js'));

const configPath = path.join(root, 'tsconfig.json');
const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(configFile.config, ts.sys, root);

const program = ts.createProgram(parsed.fileNames, {
  ...parsed.options,
  noEmit: true,
});

const diagnostics = ts.getPreEmitDiagnostics(program);

const lines = diagnostics.map((d) => {
  const msg = ts.flattenDiagnosticMessageText(d.messageText, ' ');
  if (!d.file) return `TS${d.code}: ${msg}`;
  const { line, character } = d.file.getLineAndCharacterOfPosition(d.start);
  const rel = path.relative(root, d.file.fileName).replace(/\\/g, '/');
  return `${rel}(${line + 1},${character + 1}): TS${d.code}: ${msg}`;
});

const report = lines.length
  ? `${lines.length} error(s)\n\n${lines.join('\n')}\n`
  : 'OK - no type errors\n';

fs.writeFileSync(path.join(root, 'typecheck.log'), report, 'utf8');
process.exitCode = lines.length ? 1 : 0;
