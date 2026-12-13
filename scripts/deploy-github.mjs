/**
 * Deploy WorkManage to a GitHub repository + GitHub Pages using only the REST API.
 * No git installation required.
 *
 * Usage:
 *   $env:GITHUB_TOKEN = "ghp_..."      # classic token with repo scope
 *   npm run deploy
 *
 * Optional:
 *   $env:GITHUB_REPO = "DATIAO"
 *   $env:GITHUB_BRANCH = "main"
 *   node scripts/deploy-github.mjs --dry-run
 *
 * The token is read from the environment and is never written to disk.
 */
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const repoName = process.env.GITHUB_REPO || 'DATIAO';
const requestedBranch = process.env.GITHUB_BRANCH || 'main';
const dryRun = process.argv.includes('--dry-run');

const INCLUDE = [
  /^index\.html$/,
  /^README\.md$/,
  /^package\.json$/,
  /^\.nojekyll$/,
  /^\.gitignore$/,
  /^\.dockerignore$/,
  /^assets\//,
  /^docs\//,
  /^server\//,
  /^docker-compose\.yml$/,
  /^scripts\/serve\.mjs$/,
  /^scripts\/deploy-github\.mjs$/
];

function includeFile(relativePath) {
  if (
    relativePath.startsWith('server/data/')
    || relativePath === 'server/.env'
    || /\.(db|db-wal|db-shm|log)$/.test(relativePath)
  ) {
    return false;
  }
  return INCLUDE.some((pattern) => pattern.test(relativePath));
}

async function collectFiles(directory = root, relative = '') {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'shots') continue;
    const nextRelative = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...await collectFiles(path.join(directory, entry.name), nextRelative));
    } else if (entry.isFile() && includeFile(nextRelative)) {
      files.push(nextRelative);
    }
  }
  return files;
}

async function api(endpoint, { method = 'GET', body, allow404 = false } = {}) {
  const response = await fetch(`https://api.github.com${endpoint}`, {
    method,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'WorkManage-Deploy'
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { message: text }; }
  if (response.status === 404 && allow404) return { status: 404, data: null };
  if (!response.ok) {
    const message = data?.message || response.statusText;
    const error = new Error(`GitHub API ${method} ${endpoint} → ${response.status}: ${message}`);
    error.status = response.status;
    error.data = data;
    throw error;
  }
  return { status: response.status, data };
}

async function main() {
  const files = await collectFiles();
  console.log(`\n  WorkManage → GitHub deploy`);
  console.log(`  Repository : ${repoName}`);
  console.log(`  Files      : ${files.length}`);
  console.log(`  Output     : ${files.join(', ')}\n`);

  if (dryRun || !token) {
    if (!token) {
      console.log('  GITHUB_TOKEN is not set. Dry run only.');
      console.log('  Create a classic PAT with the "repo" scope, then run:');
      console.log('    $env:GITHUB_TOKEN = "ghp_..."');
      console.log('    npm run deploy\n');
    }
    if (dryRun) process.exit(0);
    process.exitCode = 2;
    return;
  }

  const { data: user } = await api('/user');
  const owner = user.login;
  console.log(`  Authenticated as ${owner}`);

  let repo;
  try {
    ({ data: repo } = await api(`/repos/${owner}/${repoName}`));
    console.log(`  Repository exists: ${repo.html_url}`);
  } catch (error) {
    if (error.status !== 404) throw error;
    ({ data: repo } = await api('/user/repos', {
      method: 'POST',
      body: {
        name: repoName,
        description: 'WorkManage · 基于 Web 的课题组项目进度同步管理测试版',
        private: false,
        has_issues: true,
        has_wiki: false,
        has_projects: false,
        auto_init: false
      }
    }));
    console.log(`  Repository created: ${repo.html_url}`);
  }

  const branch = repo.default_branch || requestedBranch;
  const pagesUrl = `https://${owner}.github.io/${repoName}/`;
  let parentSha = null;
  try {
    const { data: ref } = await api(`/repos/${owner}/${repoName}/git/ref/heads/${branch}`);
    parentSha = ref.object.sha;
    console.log(`  Existing ${branch} head: ${parentSha.slice(0, 8)}`);
  } catch (error) {
    if (error.status !== 404 && error.status !== 409) throw error;
    console.log(`  Empty repository; creating ${branch}.`);
    // The Git Database API cannot create blobs on a fully empty repository,
    // so seed one commit through the Contents API first.
    const { data: bootstrap } = await api(`/repos/${owner}/${repoName}/contents/.bootstrap`, {
      method: 'PUT',
      body: {
        message: 'chore: initialize repository',
        content: Buffer.from('# WorkManage bootstrap\n').toString('base64'),
        branch
      }
    });
    parentSha = bootstrap.commit.sha;
    console.log(`  Initial commit created: ${parentSha.slice(0, 8)}`);
  }

  console.log('  Uploading files as Git blobs…');
  const tree = [];
  for (const file of files) {
    let content = await readFile(path.join(root, file));
    if (file === 'README.md') {
      content = Buffer.from(content.toString('utf8').replaceAll('{{PAGES_URL}}', pagesUrl));
    }
    const { data: blob } = await api(`/repos/${owner}/${repoName}/git/blobs`, {
      method: 'POST',
      body: { content: content.toString('base64'), encoding: 'base64' }
    });
    tree.push({ path: file, mode: '100644', type: 'blob', sha: blob.sha });
    process.stdout.write(`    · ${file}\n`);
  }

  const { data: newTree } = await api(`/repos/${owner}/${repoName}/git/trees`, {
    method: 'POST',
    body: { tree }
  });
  const { data: commit } = await api(`/repos/${owner}/${repoName}/git/commits`, {
    method: 'POST',
    body: {
      message: 'feat: WorkManage 课题组进度同步测试版',
      tree: newTree.sha,
      parents: parentSha ? [parentSha] : []
    }
  });

  if (parentSha) {
    await api(`/repos/${owner}/${repoName}/git/refs/heads/${branch}`, {
      method: 'PATCH',
      body: { sha: commit.sha, force: true }
    });
  } else {
    await api(`/repos/${owner}/${repoName}/git/refs`, {
      method: 'POST',
      body: { ref: `refs/heads/${branch}`, sha: commit.sha }
    });
  }
  console.log(`  Commit pushed: ${commit.sha.slice(0, 8)} (${branch})`);

  let pages = null;
  try {
    ({ data: pages } = await api(`/repos/${owner}/${repoName}/pages`));
    console.log('  GitHub Pages already exists.');
    await api(`/repos/${owner}/${repoName}/pages`, {
      method: 'PUT',
      body: { source: { branch, path: '/' } }
    }).catch(() => {});
  } catch (error) {
    if (error.status !== 404) throw error;
    ({ data: pages } = await api(`/repos/${owner}/${repoName}/pages`, {
      method: 'POST',
      body: { source: { branch, path: '/' } }
    }));
    console.log('  GitHub Pages enabled.');
  }

  await api(`/repos/${owner}/${repoName}`, {
    method: 'PATCH',
    body: {
      description: 'WorkManage · 基于 Web 的课题组项目进度同步管理测试版',
      homepage: pagesUrl
    }
  }).catch(() => {});
  await api(`/repos/${owner}/${repoName}/topics`, {
    method: 'PUT',
    body: { names: ['research', 'project-management', 'gantt', 'github-pages', 'workmanage'] }
  }).catch(() => {});

  console.log(`\n  Pages URL: ${pages?.html_url || pagesUrl}`);
  console.log('  Waiting for the first Pages build (this can take ~1 minute)…\n');
  for (let attempt = 0; attempt < 18; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    try {
      const { data: current } = await api(`/repos/${owner}/${repoName}/pages`);
      const status = current.status || 'queued';
      process.stdout.write(`    attempt ${attempt + 1}: ${status}\n`);
      if (status === 'built') break;
      if (status === 'errored') {
        console.log('  Pages build errored; inspect the repository Pages settings.');
        break;
      }
    } catch {
      // Pages can transiently 404 while the first build is queued.
    }
  }

  console.log(`\n  Done. Repo    : https://github.com/${owner}/${repoName}`);
  console.log(`  Live site     : ${pagesUrl}\n`);
}

main().catch((error) => {
  console.error(`\n  Deploy failed: ${error.message}`);
  if (error.status === 403) {
    console.error('  The token likely lacks repository/pages permission. Use a classic PAT with "repo" scope.');
  }
  process.exitCode = 1;
});
