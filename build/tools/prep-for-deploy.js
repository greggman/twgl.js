/* eslint-env node */
// Removes the "clip-for-deploy" section from .gitignore so the generated
// files (dist, docs, index.html, ...) get committed to the gh-pages branch.
const fs = require('fs');
const path = require('path');

const ignoreFilename = path.join(__dirname, '..', '..', '.gitignore');
const ignore = fs.readFileSync(ignoreFilename, {encoding: 'utf8'});
const newIgnore = ignore.replace(/# -- clip-for-deploy-start --[\s\S]*?# -- clip-for-deploy-end --\n?/, '');
fs.writeFileSync(ignoreFilename, newIgnore);
