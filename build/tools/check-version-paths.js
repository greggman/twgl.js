/* eslint-env node */
/* eslint no-console: "off" */
// Checks that everything points at dist/<major>.x for the major version in
// package.json. Runs in CI and as npm's "version" hook so that
// `npm version major` fails (use `npm run bumpmajor` instead).
const fs = require('fs');
const path = require('path');
const {rootDir, getMajor, git, getFilesToCheck, distRefRE, cdnRefRE} = require('./version-paths.js');

const major = getMajor();
const errors = [];

for (const file of getFilesToCheck()) {
  const lines = fs.readFileSync(path.join(rootDir, file), 'utf8').split('\n');
  lines.forEach((line, ndx) => {
    for (const m of line.matchAll(distRefRE)) {
      if (parseInt(m[1]) !== major) {
        errors.push(`${file}:${ndx + 1}: references ${m[0]}, expected dist/${major}.x`);
      }
    }
    for (const m of line.matchAll(cdnRefRE)) {
      if (parseInt(m[2]) !== major) {
        errors.push(`${file}:${ndx + 1}: references ${m[0]}, expected @${major}/`);
      }
    }
  });
}

const ignore = fs.readFileSync(path.join(rootDir, '.gitignore'), 'utf8');
for (const dir of [`/dist/${major}.x`, `/npm/base/dist/${major}.x`]) {
  if (!ignore.split('\n').includes(dir)) {
    errors.push(`.gitignore: missing ${dir}`);
  }
}

const prevMajor = major - 1;
for (const dir of [`dist/${prevMajor}.x`, `npm/base/dist/${prevMajor}.x`]) {
  if (!git('ls-files', dir).trim()) {
    errors.push(`${dir} is not committed. The previous major's final build must be committed.`);
  }
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`
ERROR: paths do not match major version ${major} in package.json.
If you ran \`npm version major\`, undo it with
    git checkout package.json package-lock.json
and run \`npm run bumpmajor\` instead.`);
  process.exit(1);
}
console.log(`version paths ok (dist/${major}.x)`);
