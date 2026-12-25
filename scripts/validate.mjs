#!/usr/bin/env node
/**
 * Local validation script for gpustack-ui-guidelines.
 *
 * Checks:
 * 1. YAML syntax for component-catalog.yaml, sync-rules.yml, templates/code-review.yml
 * 2. JSON syntax and glob matching for opencodereview/rule.json
 * 3. Markdown frontmatter and relative links across skills/**
 * 4. Optional ref-path verification when --workspace <path> (containing packages/gpustack-ui)
 *    or GPUSTACK_UI_WORKSPACE env var is provided
 * 5. Dry-run of the sync copy + relative symlink logic into a temporary directory
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const wsIdx = args.indexOf('--workspace');
const workspaceRoot =
  (wsIdx >= 0 ? args[wsIdx + 1] : null) ||
  process.env.GPUSTACK_UI_WORKSPACE ||
  null;

let failed = false;
const ok = (msg) => console.log(`PASS  ${msg}`);
const fail = (msg) => {
  failed = true;
  console.error(`FAIL  ${msg}`);
};

// 1. Validate YAML files (via ruby stdlib YAML on macOS/Linux)
const yamlFiles = [
  'skills/gpustack-ui-review/references/component-catalog.yaml',
  '.github/workflows/validate.yml',
  'templates/sync-ui-guidelines.yml',
  'templates/code-review.yml'
];

let catalogObj = null;
for (const rel of yamlFiles) {
  const full = path.join(repoRoot, rel);
  try {
    const out = execFileSync(
      'ruby',
      [
        '-ryaml',
        '-rjson',
        '-e',
        'puts JSON.generate(YAML.safe_load(File.read(ARGV[0])))',
        full
      ],
      { encoding: 'utf8' }
    );
    if (rel.endsWith('component-catalog.yaml')) {
      catalogObj = JSON.parse(out);
    }
    ok(`YAML syntax: ${rel}`);
  } catch (err) {
    fail(`YAML syntax (${rel}): ${err.stderr || err.message}`);
  }
}

// 2. Validate opencodereview/rule.json + glob matching
const rulePath = path.join(repoRoot, 'opencodereview/rule.json');
try {
  const ruleJson = JSON.parse(fs.readFileSync(rulePath, 'utf8'));
  if (!Array.isArray(ruleJson.include) || !Array.isArray(ruleJson.rules)) {
    throw new Error('Missing include or rules array');
  }
  ok(
    `JSON syntax: opencodereview/rule.json (${ruleJson.rules.length} rules, main rule ${ruleJson.rules[0].rule.length} chars)`
  );

  // Simple glob-to-regex check for include/exclude sanity
  const globToRegex = (glob) => {
    const escaped = glob
      .replace(/[.+^$|()[\]\\]/g, '\\$&')
      .replace(/\{([^}]+)\}/g, (_, g) => `(${g.split(',').join('|')})`)
      .replace(/\*\*\//g, '__GLOBSTAR_SLASH__')
      .replace(/\*\*/g, '__GLOBSTAR__')
      .replace(/\*/g, '[^/]*')
      .replace(/__GLOBSTAR_SLASH__/g, '(?:.*/)?')
      .replace(/__GLOBSTAR__/g, '.*');
    return new RegExp(`^${escaped}$`);
  };

  const includes = ruleJson.include.map(globToRegex);
  const excludes = (ruleJson.exclude || []).map(globToRegex);
  const isReviewed = (p) =>
    includes.some((r) => r.test(p)) && !excludes.some((r) => r.test(p));

  const shouldInclude = [
    'src/pages/benchmark/index.tsx',
    'src/components/assistant/index.module.less',
    'src/locales/zh-CN/assistant.ts',
    'packages/ui-plugin/src/lib/pages/sample/index.tsx',
    'packages/ui-plugin/src/lib/locales/en-US/sample.ts'
  ];
  const shouldExclude = [
    'src/pages/benchmark/__tests__/index.test.mts',
    'src/components/assistant/assistant.test.ts',
    'src/components/iconfont/iconfont.js',
    'packages/ui-plugin/src/lib/pages/sample/__tests__/sample.test.ts',
    'dist/index.js',
    'pnpm-lock.yaml'
  ];

  const badInc = shouldInclude.filter((p) => !isReviewed(p));
  const badExc = shouldExclude.filter((p) => isReviewed(p));
  if (badInc.length || badExc.length) {
    fail(
      `rule.json glob mismatch: missed=${JSON.stringify(badInc)} leaked=${JSON.stringify(badExc)}`
    );
  } else {
    ok(
      `rule.json glob checks: ${shouldInclude.length} included, ${shouldExclude.length} excluded`
    );
  }
} catch (err) {
  fail(`opencodereview/rule.json: ${err.message}`);
}

// 3. Validate SKILL.md frontmatter + relative markdown links
const mdFiles = [];
const walk = (dir) => {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p);
    else if (ent.name.endsWith('.md')) mdFiles.push(p);
  }
};
walk(path.join(repoRoot, 'skills'));

const linkErrors = [];
let linkCount = 0;
let skillCount = 0;
for (const file of mdFiles) {
  const text = fs.readFileSync(file, 'utf8');
  if (path.basename(file) === 'SKILL.md') {
    skillCount++;
    if (!/^---\n[\s\S]*?name:\s*\S+[\s\S]*?description:[\s\S]*?\n---\n/.test(text)) {
      linkErrors.push(`${path.relative(repoRoot, file)}: invalid YAML frontmatter`);
    }
  }
  const re = /\[[^\]]+\]\(([^)]+)\)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const href = m[1].split('#')[0];
    if (
      !href ||
      href.startsWith('http://') ||
      href.startsWith('https://') ||
      href.startsWith('file://')
    ) {
      continue;
    }
    linkCount++;
    const resolved = path.resolve(path.dirname(file), href);
    if (!fs.existsSync(resolved)) {
      linkErrors.push(`${path.relative(repoRoot, file)} -> ${href}`);
    }
  }
}
if (linkErrors.length) {
  fail(`Markdown/frontmatter issues: ${linkErrors.join('; ')}`);
} else {
  ok(
    `Markdown & frontmatter: ${skillCount} SKILL.md files, ${linkCount} relative links across ${mdFiles.length} docs`
  );
}

// 4. Verify component-catalog.yaml refs against live workspace if provided
if (catalogObj && workspaceRoot) {
  const uiRoot = path.join(workspaceRoot, 'packages/gpustack-ui');
  const missing = [];
  let checked = 0;
  const visit = (node) => {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (node && typeof node === 'object') {
      if (Array.isArray(node.refs)) {
        for (const r of node.refs) {
          if (typeof r !== 'string') continue;
          if (r.startsWith('src/')) {
            checked++;
            if (!fs.existsSync(path.join(uiRoot, r))) missing.push(r);
          } else if (r.startsWith('packages/')) {
            checked++;
            if (!fs.existsSync(path.join(workspaceRoot, r))) missing.push(r);
          }
        }
      }
      Object.values(node).forEach(visit);
    }
  };
  visit(catalogObj);
  if (missing.length) {
    fail(`Missing catalog refs: ${JSON.stringify(missing)}`);
  } else {
    ok(`Catalog refs verified against workspace: ${checked} files exist`);
  }
} else {
  console.log(
    'SKIP  Catalog ref existence check (pass --workspace <gpustack-ui-workspace> to verify)'
  );
}

// 5. Dry-run sync-rules.yml copy + symlink steps into temp dir (run twice for idempotency)
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gpustack-ui-guidelines-sync-'));
try {
  const skillNames = fs
    .readdirSync(path.join(repoRoot, 'skills'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (let pass = 1; pass <= 2; pass++) {
    fs.mkdirSync(path.join(tmpDir, '.claude/skills'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, '.agents/skills'), { recursive: true });
    fs.mkdirSync(path.join(tmpDir, '.opencodereview'), { recursive: true });

    for (const name of skillNames) {
      const src = path.join(repoRoot, 'skills', name);
      const dst = path.join(tmpDir, '.claude/skills', name);
      const link = path.join(tmpDir, '.agents/skills', name);
      fs.rmSync(dst, { recursive: true, force: true });
      fs.cpSync(src, dst, { recursive: true });
      fs.rmSync(link, { recursive: true, force: true });
      fs.symlinkSync(`../../.claude/skills/${name}`, link);
    }
    fs.copyFileSync(
      path.join(repoRoot, 'opencodereview/rule.json'),
      path.join(tmpDir, '.opencodereview/rule.json')
    );
  }

  for (const name of skillNames) {
    const viaLink = path.join(tmpDir, '.agents/skills', name, 'SKILL.md');
    if (!fs.existsSync(viaLink)) {
      throw new Error(`Broken symlink: ${viaLink}`);
    }
  }
  const syncedRule = JSON.parse(
    fs.readFileSync(path.join(tmpDir, '.opencodereview/rule.json'), 'utf8')
  );
  if (!syncedRule.rules?.length) throw new Error('Synced rule.json empty');
  ok(
    `Sync dry-run (2x idempotent): ${skillNames.length} skills synced + .agents/skills symlinks resolved + .opencodereview/rule.json valid`
  );
} catch (err) {
  fail(`Sync dry-run: ${err.message}`);
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
