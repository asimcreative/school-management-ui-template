# Changelog

All notable changes to this project are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## Unreleased

### Fixed

- `formatMonth('2026-13')` showed "January 2027" because the month rolled over; a month above 12 now gives "-", like other bad input.
- `parseDate()` read a year below 100 (such as `0026-05-01`) as 1926; the year is now kept as written.

### Security

- The local preview server (`npm start`, `scripts/serve.mjs`) served hidden files such as `/.git/config` and `/.git/HEAD`, also when the dot was hidden behind an encoded backslash (`/%5C.git%5Cconfig`). Any path with a segment that starts with a dot now gets 404. The server already listened on 127.0.0.1 only, so this was reachable from the same machine, not the network.

## 1.0.1 - 2026-12-21

### Fixed

- Attendance register: the month list was empty and the register stayed blank from January to July, because the session was taken to start in August of the current calendar year. With `"today": null` in `data/school.json` (the real date) the page would have stopped working every new year. The list now starts in August of the previous year for those months.
- Late fee without a cap: with `"lateFeeCap": null` the fee was calculated without a limit, but the fees page said "up to Rs 0" and the challan told parents the total never goes above the normal amount. Both now leave the limit out.

### Security

- Students CSV download: cells that start with `=`, `+`, `-`, `@`, a tab or a carriage return get a leading apostrophe, so a name such as `=HYPERLINK(...)` is not run as a formula when the file is opened in Excel, LibreOffice or Google Sheets. Phone numbers and plain negative numbers are left as they are. The CSV code moved to `csvCell()` and `toCsv()` in `assets/js/lib/table.js`, with unit tests.

## 1.0.0 - 2026-12-16

### Added

- App shell: sidebar that becomes a drawer on small screens, top search for students, light and dark themes with no flash on load, skip link and print styles.
- Dashboard (`index.html`): KPI cards, six month fee collection chart with a table view, attendance today, lowest attendance classes, class strength and upcoming events.
- Students (`students.html`) with search, filters, sorting, pagination and CSV download, and student profiles (`student.html`).
- Attendance register (`attendance.html`) with P, A, L and LV marks, keyboard navigation, totals, daily percentages and the 75% rule, saved in the browser.
- Fee vouchers in PKR (`fees.html`) with discounts, late fees, totals and a "mark as paid" dialog, plus a printable three-copy bank challan (`challan.html`) with the amount in words.
- Exam result sheets (`results.html`) with A1 to F grades, pass or fail and class positions, and printable report cards (`report-card.html`).
- Timetable (`timetable.html`) by class or teacher with lesson editing and teacher clash detection, and a teachers directory (`teachers.html`).
- Self-contained `404.html`.
- Pure modules in `assets/js/lib/` (`format`, `table`, `fees`, `grades`, `attendance`, `timetable`, `chart`) with `node:test` unit tests.
- `npm test`: html-validate on every page plus site checks for links, external requests, meta tags, labels, the shared sidebar and demo data.
- `npm start`: zero-dependency local preview server.
