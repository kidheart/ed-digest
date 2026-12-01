#!/usr/bin/env node
'use strict';

/**
 * After electron-builder finishes, write a timestamped release manifest
 * under release/<version>/RELEASE.json and append CHANGELOG archive index.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const outDir = path.join(root, 'release', version);

function sha256File(filePath) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(filePath));
  return hash.digest('hex');
}

function listArtifacts(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => /\.(exe|dmg|zip|AppImage|yml|blockmap)$/i.test(name))
    .map((name) => {
      const full = path.join(dir, name);
      const stat = fs.statSync(full);
      return {
        name,
        bytes: stat.size,
        sha256: sha256File(full),
        mtime: stat.mtime.toISOString(),
      };
    });
}

const builtAt = new Date().toISOString();
const builtAtLocal = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
}).format(new Date());

const manifest = {
  productName: pkg.productName || pkg.name,
  version,
  appId: pkg.build?.appId || 'com.eddigest.app',
  builtAt,
  builtAtLocal: `${builtAtLocal} (Asia/Shanghai)`,
  platform: process.platform,
  arch: process.arch,
  electron: pkg.devDependencies?.electron || '',
  upgradesFrom: ['0.5.0', '0.5.1', '0.5.2'],
  notes: process.env.RELEASE_NOTES || 'See CHANGELOG.md',
  artifacts: listArtifacts(outDir),
};

fs.mkdirSync(outDir, { recursive: true });
const manifestPath = path.join(outDir, 'RELEASE.json');
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

const stampPath = path.join(outDir, `BUILD-${builtAt.replace(/[:.]/g, '-')}.stamp`);
fs.writeFileSync(stampPath, `${builtAt}\n${builtAtLocal}\nv${version}\n`, 'utf8');

const indexPath = path.join(root, 'release', 'INDEX.md');
const line = `| ${version} | ${builtAtLocal} | ${builtAt} | ${manifest.artifacts.map((a) => a.name).join(', ') || '(pending)'} |\n`;
if (!fs.existsSync(indexPath)) {
  fs.writeFileSync(
    indexPath,
    `# Release archive index\n\n| Version | Local time (CST) | UTC | Artifacts |\n|---|---|---|---|\n${line}`,
    'utf8',
  );
} else {
  const existing = fs.readFileSync(indexPath, 'utf8');
  if (!existing.includes(`| ${version} | ${builtAtLocal} |`)) {
    fs.appendFileSync(indexPath, line, 'utf8');
  }
}

console.log(`Stamped release ${version} → ${manifestPath}`);
console.log(`Artifacts: ${manifest.artifacts.length}`);
for (const a of manifest.artifacts) {
  console.log(`  ${a.name}  ${a.sha256.slice(0, 12)}…  ${a.bytes} bytes`);
}
