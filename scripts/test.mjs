// Compiles the pure logic (quest library, matching, proposals, film) and runs the unit tests in tests/
// with Node's test runner. Run `npm test` (part of `npm run check`).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const buildDir = path.join(root, '.test-build');

fs.rmSync(buildDir, { recursive: true, force: true });
execFileSync(
  process.execPath,
  [
    path.join(root, 'node_modules/typescript/bin/tsc'),
    '--ignoreConfig',
    '--outDir', buildDir,
    '--module', 'node16',
    '--target', 'es2022',
    '--moduleResolution', 'node16',
    '--skipLibCheck',
    '--esModuleInterop',
    '--types', 'node',
    '--rootDir', path.join(root, 'src'),
    path.join(root, 'src/film.ts'),
    path.join(root, 'src/quests.ts'),
    path.join(root, 'src/match.ts'),
  ],
  { stdio: 'inherit' },
);

const testFiles = fs
  .readdirSync(path.join(root, 'tests'))
  .filter((file) => file.endsWith('.test.mjs'))
  .sort()
  .map((file) => path.join(root, 'tests', file));

execFileSync(process.execPath, ['--test', ...testFiles], {
  stdio: 'inherit',
  env: { ...process.env, FILM_TEST_BUILD: buildDir },
});
