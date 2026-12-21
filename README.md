# School Management System UI Template: free HTML, CSS and JavaScript school admin dashboard

School Management System UI Template is a free, open-source **school management system admin template** in plain HTML, modern CSS and vanilla JavaScript for Pakistani schools and the developers who build for them, built by [Muhammad Asim Saleem](https://www.asimsaleem.dev). It covers the dashboard, student list and profiles, a monthly attendance register, **fee vouchers in PKR with a printable three-copy bank challan**, exam result sheets with **A1 to F grades and class positions**, printable report cards, a weekly **timetable with teacher clash detection** and a teachers directory.

**Live demo:** <https://asimcreative.github.io/school-management-ui-template/>

**Get it:** `git clone https://github.com/asimcreative/school-management-ui-template.git` then `npm start`.

[![License: MIT](https://img.shields.io/badge/license-MIT-0f766e.svg)](LICENSE)
![Runtime dependencies: 0](https://img.shields.io/badge/runtime%20dependencies-0-157f3b.svg)
![HTML CSS JS](https://img.shields.io/badge/stack-HTML%20%2B%20CSS%20%2B%20JS-0b6aa2.svg)
![Made for Pakistan](https://img.shields.io/badge/made%20for-Pakistani%20schools-01411c.svg)
[![CI](https://github.com/asimcreative/school-management-ui-template/actions/workflows/ci.yml/badge.svg)](https://github.com/asimcreative/school-management-ui-template/actions/workflows/ci.yml)

Light and dark themes, no frameworks, no CDN, no build step.

![School admin dashboard in dark mode with student, teacher, attendance and fee collection figures and a monthly fee collection chart](assets/img/og-image.png)

## Pages

| Page | File | What it shows |
| --- | --- | --- |
| Dashboard | `index.html` | Students on roll, teachers, attendance today, fees collected, six month fee collection chart (with a table view), attendance donut, lowest attendance classes, class strength, upcoming events |
| Students | `students.html` | Search by name, father name or admission number, filters for class, gender, status and fee status, sortable columns, pagination, CSV download. Filters live in the URL (`?class=9-A&fee=overdue`) |
| Student profile | `student.html?id=S-1001` | Personal and guardian details, monthly attendance, fee voucher history, latest result with grade and position |
| Attendance | `attendance.html` | Class and month register. Click (or use the arrow keys) to mark P, A, L or LV. Daily and per student totals, percentage, students below the 75% rule, "mark all present today", saved in the browser |
| Fee vouchers | `fees.html` | Billed, collected, outstanding and overdue totals, month, class and status filters, late fee worked out per day, "mark as paid" dialog |
| Fee challan | `challan.html?id=FV-2612-1001` | Bank, school and student copies on one landscape A4 page, amount in words (lakh and crore), payable by and after the due date, paid stamp |
| Exam results | `results.html` | Result sheet per exam and class: subject marks, total, percentage, grade, pass or fail, class position, grade counts |
| Report card | `report-card.html?student=S-1001&exam=MT-2026` | Printable report card with subject grades, position, attendance, class teacher remarks and signature lines |
| Timetable | `timetable.html` | Week grid for any class or teacher, 8 periods and a break. Edit a lesson, get a warning when a teacher is already busy, and see every clash in the school |
| Teachers | `teachers.html` | Subjects, qualifications, class teacher duties, weekly periods from the timetable, contact details |
| 404 | `404.html` | Self-contained error page. GitHub Pages serves it for any missing URL |

## Features

- **Made for Pakistani schools:** amounts as `Rs 12,500`, amount in words in the lakh and crore system on challans, classes from Nursery and Prep to Class 10 (Matric), board-style grades (A1, A, B, C, D, E, F) with 33% pass marks per subject, Karachi addresses, winter vacation and public holidays in the register.
- **Fee logic you can trust:** every amount is a whole number of rupees. Discounts (sibling, scholarship) apply to tuition only, late fee is a flat charge plus a per day charge with a cap, and the status (paid, due, overdue) follows the due date. All of it lives in `assets/js/lib/fees.js` with unit tests.
- **Attendance rules:** late counts as present, leave is excused and left out of the percentage, holidays and weekends are skipped. Marks you change are saved in `localStorage`.
- **Timetable clash detection:** a teacher booked in two classes in the same period is flagged in the grid and listed at the top of the page. The demo data has one clash on purpose so you can see it, and fix it from the lesson editor.
- **Print ready:** fee challans, report cards, result sheets, fee lists and the attendance register print without the app shell, always in the light palette.
- **Accessible:** landmarks, skip link, one `h1` per page, labelled controls, visible focus, `aria-sort` on sortable headers, `aria-current` in navigation and pagination, live regions for results, a keyboard-friendly attendance grid with one tab stop and arrow keys, and colours that meet WCAG AA in both themes.
- **Themes:** light and dark, following the system setting until you pick one. A tiny script in `<head>` applies the saved choice before the page paints.
- **Responsive** down to 360px. Wide tables scroll inside their card, the sidebar becomes a drawer.
- **Data from JSON** in `data/`. Swap the `fetch` calls in `assets/js/data.js` for your Laravel, Node or PHP API.

## Quick start

```bash
git clone https://github.com/asimcreative/school-management-ui-template.git
cd school-management-ui-template
npm start
```

Open <http://127.0.0.1:8080/>. `npm start` runs a tiny static server (`scripts/serve.mjs`, no dependencies) that also serves `404.html` for unknown paths, like GitHub Pages does. Use `PORT=5000 npm start` for another port.

Any static server works (`python -m http.server`, VS Code Live Server, nginx, Apache in Laragon or XAMPP). Opening the files straight from disk (`file://`) will not load the data, because browsers block ES modules and `fetch()` there. The page tells you so.

To publish on GitHub Pages, push the repository and enable Pages for the `main` branch, root folder. All paths are relative.

## Customise

### School details, fee policy and the demo date

`data/school.json` holds the school name, campus, bank account shown on challans, weekends, holidays, the attendance threshold and the late fee policy:

```json
{
  "today": "2026-12-16",
  "weekends": [0, 6],
  "attendanceThreshold": 75,
  "feePolicy": { "graceDays": 0, "lateFeeFlat": 200, "lateFeePerDay": 20, "lateFeeCap": 1000 }
}
```

The demo is frozen on `today` so fee statuses and the register look the same every day. Set it to `null` to use the real date. Set `lateFeeCap` to `null` when the late fee has no upper limit.

### Data files

| File | Used by |
| --- | --- |
| `data/school.json` | School name, bank, holidays, fee policy, attendance rule |
| `data/classes.json` | Classes and sections, class teacher, room, tuition fee, exam scheme |
| `data/students.json` | Student list, profiles, registers, vouchers |
| `data/teachers.json` | Teachers page, class teachers, timetable editor |
| `data/fees.json` | Fee vouchers per month and the fee collection history for the chart |
| `data/exams.json` | Exams, subject schemes with total marks, marks per student (`"A"` means absent) |
| `data/timetable.json` | Days, period times, break and every lesson |
| `data/events.json` | Upcoming events on the dashboard |

All names, numbers and figures are fictional. Emails use `example.com` and phone numbers are `03xx 0000000` placeholders.

### Colours

Everything visual comes from CSS custom properties at the top of `assets/css/app.css`:

```css
:root {
  --primary: #1d4ed8;
  --primary-hover: #1e40af;
  --primary-soft: #e8efff;
  --primary-text: #1d4ed8;
  --sidebar-bg: #0f172a;
  --sidebar-accent: #93c5fd;
  --radius-lg: 12px;
}
```

Keep text at 4.5:1 contrast or more against its background, in both themes.

### Use the logic on its own

The modules in `assets/js/lib/` have no DOM code, so you can reuse them in Node or any front end:

```js
import { computeVoucher } from './assets/js/lib/fees.js';
import { resultFor, rankResults } from './assets/js/lib/grades.js';
import { rupeesInWords } from './assets/js/lib/format.js';

const voucher = computeVoucher(
  { dueDate: '2026-12-10', items: [{ type: 'tuition', label: 'Tuition fee', amount: 6000 }], discountPercent: 10, paidOn: null },
  { lateFeeFlat: 200, lateFeePerDay: 20, lateFeeCap: 1000 },
  '2026-12-16',
);
// voucher.payable 5400, voucher.lateFee 320, voucher.total 5720, voucher.status 'overdue'

rupeesInWords(125000); // 'One Lakh Twenty Five Thousand Rupees Only'

const result = resultFor({ English: 82, Urdu: 74 }, [{ name: 'English', total: 100 }, { name: 'Urdu', total: 100 }]);
// result.percentage 78, result.grade 'A', result.passed true
```

### Navigation

The sidebar markup is repeated in each page so every file works on its own without a build step. If you change a menu item, change it in every page. `npm test` fails if the sidebars differ.

## Project structure

```
index.html  students.html  student.html  attendance.html  fees.html  challan.html
results.html  report-card.html  timetable.html  teachers.html  404.html
assets/
  css/app.css          design tokens, shell, components, register, timetable, challan
  css/print.css        print layouts (challan on landscape A4)
  img/icons.svg        icon sprite
  img/favicon.svg, og-image.png
  js/theme-init.js     applies the saved theme before first paint
  js/app.js            shell: drawer, theme switch, pagination, sorting, toasts
  js/data.js           loads data/*.json, browser storage helpers
  js/lib/              pure modules, unit tested in Node
    format.js  table.js  fees.js  grades.js  attendance.js  timetable.js  chart.js
  js/pages/            one module per page
data/                  demo data (JSON)
scripts/serve.mjs      local preview server
test/                  node:test suites
```

## Tests

```bash
npm install
npm test
```

`npm test` runs, offline:

1. **html-validate** on every HTML file.
2. **Node's test runner** (`node --test`) with unit tests for PKR formatting and amount in words, table search, sort and pagination, fee totals, discounts and late fees, grades, pass rules and positions, attendance stats, timetable clashes and the SVG chart, plus site checks: every local link and icon resolves, nothing loads from another origin, every page has a title, description, one `h1`, canonical URL and credit, every form control has a label, the sidebar is identical on every page, and the demo data is consistent.

## FAQ

### Is this a full school management system?

No. It is the front end (UI) only, with demo data in JSON. Connect it to your own backend (Laravel, Node, Django, plain PHP) by replacing the `fetch` calls in `assets/js/data.js`.

### Can I use it for a real school or a client project?

Yes. It is MIT licensed, so you can use it in free and paid projects.

### Does it work without internet?

Yes. There are no CDNs, web fonts or trackers. Everything loads from the repository.

### Can I change the grading scale or pass marks?

Yes. `GRADE_SCALE` and `PASS_PERCENT` are at the top of `assets/js/lib/grades.js`, and `resultFor()` accepts a custom scale and pass percentage.

### How do I print a fee challan?

Open a voucher from **Fee vouchers**, select **Challan** and press **Print challan**. It prints bank, school and student copies on one landscape A4 sheet.

### Where are attendance marks and payments saved?

In your browser's `localStorage`, for the demo. Use "Clear my changes" or "Undo my changes" to reset.

## Browser support

Current Chrome, Edge, Firefox and Safari. The template uses ES modules, CSS custom properties, `color-mix()`, `<dialog>` and `ResizeObserver`.

## License

[MIT](LICENSE) © 2026 Muhammad Asim Saleem.

Built by [Asim Saleem](https://www.asimsaleem.dev).
