// Prints the CSP hash of the <style> tag page-flip injects. Run after upgrading page-flip:
//   npm run csp:hash
// then put the printed value into the embed site's style-src in firebase.json.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const src = readFileSync(
  new URL('../node_modules/page-flip/dist/js/page-flip.module.js', import.meta.url),
  'utf8',
);
const start = src.indexOf('".stf__parent');
if (start < 0) throw new Error('page-flip CSS not found: the library may have changed how it ships styles.');
let end = start + 1;
while (!(src[end] === '"' && src[end - 1] !== '\\')) end++;
const css = JSON.parse(src.slice(start, end + 1));
console.log(`'sha256-${createHash('sha256').update(css).digest('base64')}'`);
