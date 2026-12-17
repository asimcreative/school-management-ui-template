// Checks across the whole site: links and assets resolve, nothing is loaded
// from another origin, every page has the basics, forms are labelled, the
// sidebar is identical everywhere and the demo data is consistent.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (file) => readFileSync(join(root, file), 'utf8');
const json = (name) => JSON.parse(read(`data/${name}.json`));

function walk(dir, out = []) {
  for (const name of readdirSync(join(root, dir))) {
    if (['node_modules', '.git'].includes(name)) continue;
    const path = join(dir, name);
    if (statSync(join(root, path)).isDirectory()) walk(path, out);
    else out.push(path.replace(/\\/g, '/'));
  }
  return out;
}

const files = walk('.').map((f) => f.replace(/^\.\//, ''));
const htmlFiles = files.filter((f) => f.endsWith('.html'));
const cssFiles = files.filter((f) => f.endsWith('.css'));
const jsFiles = files.filter((f) => f.startsWith('assets/js/') && f.endsWith('.js'));
const shellPages = htmlFiles.filter((f) => f !== '404.html');
const iconIds = new Set([...read('assets/img/icons.svg').matchAll(/<symbol id="([^"]+)"/g)].map((m) => m[1]));
const idsIn = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
const attrValues = (html, attr) => [...html.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, 'g'))].map((m) => m[1]);

test('the site has the expected pages', () => {
  const expected = ['index.html', 'students.html', 'student.html', 'attendance.html', 'fees.html', 'challan.html', 'results.html', 'report-card.html', 'timetable.html', 'teachers.html', '404.html'];
  for (const page of expected) assert.ok(htmlFiles.includes(page), `${page} exists`);
  assert.ok(files.includes('.nojekyll'), '.nojekyll for GitHub Pages');
});

test('every local href and src resolves to a file, id or icon', () => {
  const problems = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const ids = idsIn(html);
    for (const raw of [...attrValues(html, 'href'), ...attrValues(html, 'src')]) {
      const url = raw.replace(/&amp;/g, '&');
      if (/^(https?:|mailto:|data:)/.test(url)) continue;
      const [pathPart, hash] = url.split('#');
      const path = pathPart.split('?')[0];
      if (!path) {
        if (hash && !ids.has(hash)) problems.push(`${file}: #${hash} has no matching id`);
        continue;
      }
      const target = join(dirname(file), path).replace(/\\/g, '/');
      if (!existsSync(join(root, target))) {
        problems.push(`${file}: ${url} does not exist`);
        continue;
      }
      if (hash && target.endsWith('.svg') && !iconIds.has(hash)) problems.push(`${file}: icon ${hash} is missing`);
    }
  }
  assert.deepEqual(problems, []);
});

test('scripts only use icons, data files, pages and modules that exist', () => {
  const problems = [];
  for (const file of jsFiles) {
    const js = read(file);
    for (const [, name] of js.matchAll(/icon\('([a-z-]+)'/g)) {
      if (!iconIds.has(`i-${name}`)) problems.push(`${file}: icon "${name}" is missing`);
    }
    for (const [, name] of js.matchAll(/icons\.svg#(i-[a-z-]+)/g)) {
      if (!iconIds.has(name)) problems.push(`${file}: icon "${name}" is missing`);
    }
    for (const [, list] of js.matchAll(/load(?:JSON|All)\(\[?([^)\]]*)\]?\)/g)) {
      for (const [, name] of list.matchAll(/'([a-z-]+)'/g)) {
        if (!existsSync(join(root, 'data', `${name}.json`))) problems.push(`${file}: data/${name}.json is missing`);
      }
    }
    for (const [, page] of js.matchAll(/href="([a-z0-9-]+\.html)/g)) {
      if (!htmlFiles.includes(page)) problems.push(`${file}: links to missing ${page}`);
    }
    for (const [, spec] of js.matchAll(/from '(\.[^']+)'/g)) {
      if (!existsSync(join(root, dirname(file), spec))) problems.push(`${file}: import ${spec} does not exist`);
    }
  }
  for (const file of shellPages) {
    const module = read(file).match(/<script type="module" src="([^"]+)"/)?.[1];
    assert.ok(module && existsSync(join(root, module)), `${file}: page module exists`);
  }
  assert.deepEqual(problems, []);
});

test('nothing is loaded from another origin', () => {
  const problems = [];
  const allowedMeta = /<(?:link rel="canonical"|meta property="og:(?:url|image)")[^>]*>/g;
  for (const file of htmlFiles) {
    const html = read(file).replace(allowedMeta, '');
    for (const tag of html.match(/<(script|link|img|iframe|source|video|audio|embed|object)\b[^>]*>/g) || []) {
      if (/\s(?:src|href|data)="(?:https?:)?\/\//.test(tag)) problems.push(`${file}: ${tag}`);
    }
  }
  for (const file of cssFiles) {
    const css = read(file);
    if (/@import/.test(css)) problems.push(`${file}: @import`);
    for (const [, url] of css.matchAll(/url\(\s*['"]?([^'")]+)/g)) {
      if (!url.startsWith('data:')) problems.push(`${file}: url(${url})`);
    }
  }
  for (const file of jsFiles) {
    const js = read(file);
    if (/(fetch|import)\(\s*['"`](?:https?:)?\/\//.test(js) || /from\s+['"](?:https?:)?\/\//.test(js)) problems.push(`${file}: remote request`);
  }
  assert.deepEqual(problems, []);
});

test('absolute links only point to the author site and profiles, the source repository and structured data', () => {
  const allowed = [
    /^https:\/\/www\.asimsaleem\.dev\/?$/,
    /^https:\/\/github\.com\/asimcreative\/school-management-ui-template\/?$/,
    /^https:\/\/asimcreative\.github\.io\/school-management-ui-template\//,
    /^http:\/\/www\.w3\.org\/2000\/svg/,
    /^https:\/\/schema\.org$/,
    /^https:\/\/opensource\.org\/licenses\/MIT$/,
    /^https:\/\/github\.com\/asimcreative$/,
    /^https:\/\/www\.linkedin\.com\/in\/asimcreative$/,
  ];
  for (const file of htmlFiles) {
    for (const url of read(file).match(/https?:\/\/[^\s"'<>)%]+/g) || []) {
      assert.ok(allowed.some((re) => re.test(url)), `${file}: unexpected absolute URL ${url}`);
    }
  }
});

test('every page has the basics and the credit link', () => {
  for (const file of htmlFiles) {
    const html = read(file);
    assert.match(html, /<html lang="en">/, `${file}: lang`);
    assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/, `${file}: viewport`);
    assert.match(html, /<title>[^<]{5,70}<\/title>/, `${file}: title`);
    assert.match(html, /<meta name="description" content="[^"]{50,170}">/, `${file}: description`);
    assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, `${file}: exactly one h1`);
    assert.equal((html.match(/<main[\s>]/g) || []).length, 1, `${file}: one main`);
    assert.match(html, /Built by <a href="https:\/\/www\.asimsaleem\.dev">Asim Saleem<\/a>/, `${file}: credit`);
    assert.match(html, /href="https:\/\/github\.com\/asimcreative\/school-management-ui-template"/, `${file}: repo link`);
  }
  for (const file of shellPages) {
    const html = read(file);
    assert.match(html, /<a class="skip-link" href="#main">/, `${file}: skip link`);
    assert.match(html, /<script src="assets\/js\/theme-init\.js"><\/script>/, `${file}: theme init in head`);
    const canonical = file === 'index.html' ? '' : file;
    assert.match(html, new RegExp(`<link rel="canonical" href="https://asimcreative\\.github\\.io/school-management-ui-template/${canonical.replace('.', '\\.')}">`), `${file}: canonical`);
  }
});

test('the demo index has SEO and social meta tags', () => {
  const html = read('index.html');
  for (const property of ['og:title', 'og:description', 'og:url', 'og:image', 'og:type']) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+">`), property);
  }
  assert.match(html, /<meta name="twitter:card" content="summary_large_image">/);
  const image = html.match(/<meta property="og:image" content="https:\/\/asimcreative\.github\.io\/school-management-ui-template\/([^"]+)">/);
  assert.ok(image && existsSync(join(root, image[1])), 'og:image file exists in the repo');
});

test('every form control has a label', () => {
  const problems = [];
  for (const file of htmlFiles) {
    const html = read(file);
    const labelled = new Set(attrValues(html, 'for'));
    for (const control of html.match(/<(?:input|select|textarea)\b[^>]*>/g) || []) {
      if (/type="(?:hidden|submit|button|reset)"/.test(control)) continue;
      if (/aria-label(?:ledby)?="/.test(control)) continue;
      const id = control.match(/\sid="([^"]+)"/)?.[1];
      if (!id || !labelled.has(id)) problems.push(`${file}: ${control}`);
    }
  }
  assert.deepEqual(problems, []);
});

test('the sidebar is the same on every page and marks the current section', () => {
  const navOf = (file) => read(file).match(/<aside class="sidebar"[\s\S]*?<\/aside>/)[0];
  const reference = navOf('index.html').replace(/ aria-current="page"/g, '');
  const sections = { 'student.html': 'students.html', 'challan.html': 'fees.html', 'report-card.html': 'results.html' };
  for (const file of shellPages) {
    const nav = navOf(file);
    assert.equal((nav.match(/aria-current="page"/g) || []).length, 1, `${file}: one current link`);
    assert.match(nav, new RegExp(`href="${sections[file] || file}" aria-current="page"`), `${file}: right link is current`);
    assert.equal(nav.replace(/ aria-current="page"/g, ''), reference, `${file}: same links as index.html`);
  }
});

test('demo data is consistent', () => {
  const school = json('school');
  const classes = json('classes');
  const students = json('students');
  const teachers = json('teachers');
  const fees = json('fees');
  const exams = json('exams');
  const timetable = json('timetable');
  const events = json('events');

  const classIds = new Set(classes.map((c) => c.id));
  const teacherIds = new Set(teachers.map((t) => t.id));
  const studentIds = new Set(students.map((s) => s.id));
  assert.equal(classIds.size, classes.length, 'unique class ids');
  assert.equal(teacherIds.size, teachers.length, 'unique teacher ids');
  assert.equal(studentIds.size, students.length, 'unique student ids');
  assert.match(school.today, /^\d{4}-\d{2}-\d{2}$/);

  for (const klass of classes) {
    assert.ok(teacherIds.has(klass.classTeacherId), `${klass.id} class teacher`);
    assert.ok(exams.schemes[exams.classSchemes[klass.id]], `${klass.id} has an exam scheme`);
    const rolls = students.filter((s) => s.classId === klass.id).map((s) => s.rollNo);
    assert.equal(new Set(rolls).size, rolls.length, `${klass.id} roll numbers are unique`);
  }
  for (const teacher of teachers) {
    if (teacher.classTeacherOf) assert.equal(classes.find((c) => c.id === teacher.classTeacherOf).classTeacherId, teacher.id, `${teacher.id} class teacher link`);
  }
  for (const student of students) {
    assert.ok(classIds.has(student.classId), `${student.id} class`);
    assert.ok(['active', 'left'].includes(student.status), `${student.id} status`);
  }

  const voucherIds = new Set();
  for (const voucher of fees.vouchers) {
    assert.ok(!voucherIds.has(voucher.id), `${voucher.id} unique`);
    voucherIds.add(voucher.id);
    assert.ok(studentIds.has(voucher.studentId), `${voucher.id} student`);
    assert.ok(fees.months.includes(voucher.month), `${voucher.id} month`);
    assert.ok(voucher.items.length && voucher.items.every((item) => Number.isInteger(item.amount) && item.amount > 0), `${voucher.id} items`);
    assert.ok(voucher.dueDate > voucher.issueDate, `${voucher.id} due after issue`);
    if (voucher.paidOn) assert.ok(voucher.paidOn <= school.today, `${voucher.id} not paid in the future`);
    const due = new Date(`${voucher.dueDate}T00:00:00`).getDay();
    assert.ok(!school.weekends.includes(due), `${voucher.id} due on a school day`);
  }

  const examIds = new Set(exams.exams.map((e) => e.id));
  for (const row of exams.marks) {
    assert.ok(examIds.has(row.examId), 'exam exists');
    const student = students.find((s) => s.id === row.studentId);
    assert.ok(student, `${row.studentId} exists`);
    const subjects = exams.schemes[exams.classSchemes[student.classId]];
    assert.deepEqual(Object.keys(row.marks).sort(), subjects.map((s) => s.name).sort(), `${row.studentId} ${row.examId} subjects`);
    for (const subject of subjects) {
      const mark = row.marks[subject.name];
      assert.ok(mark === 'A' || (Number.isInteger(mark) && mark >= 0 && mark <= subject.total), `${row.studentId} ${subject.name} mark in range`);
    }
  }

  const periodNumbers = new Set(timetable.periods.map((p) => p.number));
  for (const entry of timetable.entries) {
    assert.ok(classIds.has(entry.classId), `${entry.classId} exists`);
    assert.ok(teacherIds.has(entry.teacherId), `${entry.teacherId} exists`);
    assert.ok(timetable.days.includes(entry.day) && periodNumbers.has(entry.period), 'slot exists');
    assert.ok(teachers.find((t) => t.id === entry.teacherId).subjects.includes(entry.subject) || entry.classId.match(/^(NUR|PREP|[1-5])-/), `${entry.teacherId} teaches ${entry.subject}`);
  }
  const slots = new Set(timetable.entries.map((e) => `${e.classId}|${e.day}|${e.period}`));
  assert.equal(slots.size, timetable.entries.length, 'one lesson per class slot');

  for (const event of events) assert.match(event.date, /^\d{4}-\d{2}-\d{2}$/);

  for (const person of [...students, ...teachers]) {
    for (const email of [person.email, person.guardianEmail].filter(Boolean)) assert.match(email, /@example\.com$/, 'sample emails use example.com');
    for (const phone of [person.phone, person.guardianPhone].filter(Boolean)) assert.match(phone, /^03\d{2} 0000000$/, 'placeholder phone numbers');
  }
  assert.match(school.email, /@example\.com$/);
});

test('no tool names, local paths or personal details in tracked files', () => {
  // Built from pieces so this file does not match itself.
  const words = [['Cla', 'ude'], ['Anthr', 'opic'], ['Chat', 'G', 'PT'], ['Ope', 'nAI'], ['Co', 'dex'], ['Copi', 'lot'], ['Gem', 'ini'], ['gener', 'ated'], ['G', 'PT']]
    .map((parts) => parts.join(''));
  const pattern = new RegExp(`\\b(${words.join('|')})\\b|\\bA${'I'}\\b|${['App', 'Data'].join('')}|${['scratch', 'pad'].join('')}|[A-Z]:\\\\${'Users'}`, 'i');
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  } catch {
    tracked = files;
  }
  const textual = tracked.filter((f) => !['.png', '.jpg', '.ico', '.woff2'].includes(extname(f)) && existsSync(join(root, f)));
  const hits = textual.filter((f) => pattern.test(read(f)));
  assert.deepEqual(hits, []);
});
