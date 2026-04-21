const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const files = ['server.ts', 'src/db.ts', 'src/security.ts', 'src/hooks/useAuth.ts', 'src/main.tsx', 'src/App.tsx', 'src/MessageCenter.tsx'];
let hasErrors = false;
for (const file of files) {
  const fullPath = path.join(process.cwd(), file);
  const source = fs.readFileSync(fullPath, 'utf8');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
    reportDiagnostics: true,
    fileName: file,
  });
  if (result.diagnostics && result.diagnostics.length) {
    hasErrors = true;
    console.error(`\n[ERROR] ${file}`);
    for (const diagnostic of result.diagnostics) {
      console.error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
    }
  } else {
    console.log(`[OK] ${file}`);
  }
}
if (hasErrors) process.exit(1);
console.log('\nSyntax check completed successfully.');
