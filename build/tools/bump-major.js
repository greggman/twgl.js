/* eslint-env node */
/* eslint no-console: "off" */
// Ships a new major version:
//  1. builds and commits the final build of the current major (dist/N.x)
//     so it stays on the site forever
//  2. rewrites dist/N.x -> dist/N+1.x (and twgl.js@N/ -> twgl.js@N+1/) everywhere
//  3. bumps the version, commits, and tags. You then push with
//     git push origin main --follow-tags
const fs = require('fs');
const path = require('path');
const {execSync} = require('child_process');
const {rootDir, getMajor, git, getFilesToCheck, distRefRE, cdnRefRE} = require('./version-paths.js');

function run(cmd) {
  console.log(`> ${cmd}`);
  execSync(cmd, {cwd: rootDir, stdio: 'inherit'});
}

if (git('status', '--porcelain', '--untracked-files=no').trim()) {
  console.error('ERROR: working tree has uncommitted changes. Commit or stash them first.');
  process.exit(1);
}

const oldMajor = getMajor();
const newMajor = oldMajor + 1;

// 1. Freeze the final build of the current major.
run('npm run build');
run(`git add -f dist/${oldMajor}.x npm/base/dist/${oldMajor}.x`);

// 2. Point everything at the new major.
for (const file of getFilesToCheck()) {
  const filename = path.join(rootDir, file);
  const content = fs.readFileSync(filename, 'utf8');
  const newContent = content
      .replace(distRefRE, (m, v) => parseInt(v) === oldMajor ? `dist/${newMajor}.x` : m)
      .replace(cdnRefRE, (m, base, v) => parseInt(v) === oldMajor ? `twgl${base || ''}.js@${newMajor}/` : m);
  if (newContent !== content) {
    console.log(`updated: ${file}`);
    fs.writeFileSync(filename, newContent);
  }
}

// 3. Bump version (runs the "version" hook, i.e. check-version-paths.js),
//    then commit and tag.
run('npm version major --no-git-tag-version');
const version = `${newMajor}.0.0`;
run('git add -u');
run(`git commit -m "${version}"`);
run(`git tag v${version}`);

console.log(`
Done. Review with \`git show --stat\`, then publish with

    git push origin main --follow-tags
`);
