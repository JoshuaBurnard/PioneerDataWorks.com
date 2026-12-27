// Public-website build only. Run from the repository root with Node.js 22 or newer.
import { mkdirSync, copyFileSync, readFileSync, writeFileSync, lstatSync, existsSync, readdirSync } from 'node:fs';
import { dirname, posix } from 'node:path';

const prefix = '/_pdw-site/';
const files = [
  "assets/data.svg",
  "assets/fonts/Inter-LICENSE.txt",
  "assets/fonts/RobotoSlab-LICENSE.txt",
  "assets/fonts/inter.woff2",
  "assets/fonts/roboto-slab-bold.woff2",
  "assets/games.svg",
  "assets/mill-mark.svg",
  "assets/mill.webp",
  "assets/web.svg",
  "assets/work.webp",
  "main.js",
  "styles.css"
];
const output = 'landing-output';
const login = 'https://www.pioneerdataworks.com/login';
function check(ok, reason) { if (!ok) throw new Error(reason); }
function regular(file) {
  for (let part = file; part !== '.'; part = dirname(part)) {
    check(!lstatSync(part).isSymbolicLink(), 'Refusing symbolic link: ' + part);
  }
  check(lstatSync(file).isFile(), 'Expected file: ' + file);
}
regular('index.html');
for (const name of files) regular(name);
const html = readFileSync('index.html','utf8');
check(html.includes('<title>Pioneer DataWorks |'), 'Wrong site or changed title. Verify repository and update the build checks.');
check(html.split('href="' + login + '"').length === 3, 'Expected two Platform links to ' + login);
// The email copy button reads the visible address from this same link.
const contact = 'contact@pioneerdataworks.com';
const emailLink = html.match(/<a\b[^>]*\bhref=["']mailto:([^"']+)["'][^>]*>([^<]+)<\/a>/i);
check(emailLink && emailLink[1] === contact && emailLink[2].trim() === contact,
  'Use ' + contact + ' for both the email link and its visible text.');
for (const profile of ['https://github.com/JoshuaBurnard', 'https://www.linkedin.com/in/JoshuaBurnard']) {
  check(html.includes('href="' + profile + '"'), 'Check the public profile link to ' + profile);
}
check(!/<(?:form|base)\b/i.test(html), 'Review form or base element before deployment');
const revised = html.replace(/\b(href|src)=(["'])([^"']+)\2/gi, (match, key, quote, value) => {
  if (/^(https:\/\/|#|mailto:)/i.test(value)) return match;
  check(files.includes(value), 'Review unlisted local URL: ' + value);
  return key + '=' + quote + prefix + value + quote;
});
for (const file of files.filter(name=>name.endsWith('.css'))) {
  for (const item of readFileSync(file,'utf8').matchAll(/url\(\s*["']?([^"')\s]+)/gi)) {
    const target = posix.join(posix.dirname(file),item[1]);
    check(files.includes(target), 'Review CSS asset: ' + target);
  }
}
// Reject any unexpected pre-existing output rather than removing local files.
const expected = new Set(['index.html', ...files.map(f=>prefix.slice(1)+f)]);
function inspectFolder(dir,base='') {
  check(!lstatSync(dir).isSymbolicLink(), 'Output is a symbolic link');
  for (const entry of readdirSync(dir,{withFileTypes:true})) {
    const path = base + entry.name;
    if (entry.isDirectory()) inspectFolder(dir+'/'+entry.name,path+'/');
    else check(entry.isFile() && expected.has(path), 'Use a clean build directory. Found '+path);
  }
}
if (existsSync(output)) inspectFolder(output);
mkdirSync(output,{recursive:true});
for (const file of files) {
  const destination = output + prefix + file;
  mkdirSync(dirname(destination), {recursive:true});
  copyFileSync(file, destination);
}
writeFileSync(output + '/index.html',revised);
console.log('Built Pioneer DataWorks from the repository root. Files: ' + expected.size);
