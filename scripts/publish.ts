/** 把 dist/ 推到 gh-pages 分支（與特戰英灝相同）。只動該分支，不影響目前的工作目錄。 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
if (!existsSync('dist/index.html')) throw new Error('找不到 dist/，請先執行 npm run release');
const env = { ...process.env, GIT_INDEX_FILE: join(mkdtempSync(join(tmpdir(), 'pages-')), 'index') };
const git = (...a: string[]): string => execFileSync('git', a, { env, encoding: 'utf8', maxBuffer: 1 << 26 }).trim();
const { version } = JSON.parse(readFileSync('package.json', 'utf8')) as { version: string };
const parent = git('ls-remote', 'origin', 'refs/heads/gh-pages').split(/\s/)[0];
if (parent) git('fetch', '-q', '--depth=1', 'origin', 'gh-pages');
git('--work-tree=dist', 'add', '-A', '-f', '.');
const commit = git('commit-tree', git('write-tree'), ...(parent ? ['-p', parent] : []), '-m', `發布 v${version}`);
git('push', 'origin', `${commit}:refs/heads/gh-pages`);
console.log(`已發布 v${version}：https://janezding-droid.github.io/YoreyChase/`);
