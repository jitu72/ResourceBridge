import { ESLint } from 'eslint';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APP_JS } from '../../src/pages.js';

const here = dirname(fileURLToPath(import.meta.url));
const qualityRoot = join(here, '..');
const edgeRoot = join(qualityRoot, '..');

const eslint = new ESLint({
  // Base path is the edge root so the Worker sources under ../src are in scope;
  // the config itself lives in this quality package.
  cwd: edgeRoot,
  overrideConfigFile: join(qualityRoot, 'eslint.config.mjs'),
});
const formatter = await eslint.loadFormatter('stylish');

const workerFiles = ['index.js', 'matching.js', 'pages.js'].map((name) => join(edgeRoot, 'src', name));
const ownFiles = [
  join(qualityRoot, 'eslint.config.mjs'),
  join(here, 'lint.mjs'),
  join(here, 'build.mjs'),
];

const fileResults = await eslint.lintFiles([...workerFiles, ...ownFiles]);
const fileOutput = await formatter.format(fileResults);
if (fileOutput) console.log(fileOutput);

// APP_JS in src/pages.js is a template string, so linting pages.js alone only
// parses the outer module. Lint the actual embedded browser code as well,
// under the browser block in eslint.config.mjs (virtual path, nothing written).
const browserResults = await eslint.lintText(APP_JS, {
  filePath: join(qualityRoot, 'browser-app.js'),
});
const browserOutput = await formatter.format(browserResults);
if (browserOutput) console.log(browserOutput);

const all = [...fileResults, ...browserResults];
const errorCount = all.reduce((sum, r) => sum + r.errorCount, 0);
const warningCount = all.reduce((sum, r) => sum + r.warningCount, 0);
console.log(`ESLint: ${errorCount} error(s), ${warningCount} warning(s)`);
if (errorCount > 0 || warningCount > 0) process.exitCode = 1;
