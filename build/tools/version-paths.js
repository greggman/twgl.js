/* eslint-env node */
// Shared helpers for check-version-paths.js and bump-major.js
const fs = require('fs');
const path = require('path');
const {execFileSync} = require('child_process');

const rootDir = path.join(__dirname, '..', '..');

// Files that must not be rewritten / checked. They either are old builds
// or are history.
const excludeRE = /^(dist\/|npm\/base\/dist\/|docs\/|CHANGELIST\.md$|package-lock\.json$|3rdparty\/|extra\/)/;
const textRE = /\.(html|js|mjs|ts|md|json|css|txt|template)$|^\.gitignore$/;

function getMajor() {
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  return parseInt(pkg.version.split('.')[0]);
}

function git(...args) {
  return execFileSync('git', args, {cwd: rootDir, encoding: 'utf8'});
}

// Tracked (or staged) files that may contain dist/N.x references
function getFilesToCheck() {
  return git('ls-files')
      .split('\n')
      .filter(f => f && !excludeRE.test(f) && textRE.test(path.basename(f)))
      .filter(f => fs.existsSync(path.join(rootDir, f)));
}

const distRefRE = /\bdist\/(\d+)\.x\b/g;
const cdnRefRE = /\btwgl(-base)?\.js@(\d+)\//g;

module.exports = {
  rootDir,
  getMajor,
  git,
  getFilesToCheck,
  distRefRE,
  cdnRefRE,
};
