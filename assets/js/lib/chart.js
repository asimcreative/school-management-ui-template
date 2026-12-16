// Tiny SVG grouped bar chart. Returns markup, so it can be tested in Node.

import { escapeHtml } from './format.js';

// Rounds a maximum up to a readable axis limit: 743000 -> 800000.
export function niceMax(value) {
  if (!(value > 0)) return 1;
  const exponent = Math.floor(Math.log10(value));
  const base = 10 ** exponent;
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
  const step = steps.find((s) => s * base >= value);
  return step * base;
}

export function shortAmount(value) {
  if (value >= 10000000) return `${+(value / 10000000).toFixed(1)}Cr`;
  if (value >= 100000) return `${+(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `${+(value / 1000).toFixed(1)}K`;
  return String(Math.round(value));
}

// groups: [{ label, values: [a, b] }], series: [{ name, className }]
export function groupedBarChart({ groups, series, width = 640, height = 260, title = 'Chart', format = shortAmount, ticks = 4 }) {
  const pad = { top: 16, right: 8, bottom: 30, left: 52 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const max = niceMax(Math.max(0, ...groups.flatMap((g) => g.values)));
  const y = (v) => pad.top + innerH - (v / max) * innerH;
  const band = innerW / Math.max(1, groups.length);
  const gap = Math.min(24, band * 0.3);
  const barW = Math.max(2, (band - gap) / series.length);
  const parts = [];
  for (let i = 0; i <= ticks; i += 1) {
    const value = (max / ticks) * i;
    const ty = y(value).toFixed(1);
    parts.push(`<line class="grid-line" x1="${pad.left}" x2="${width - pad.right}" y1="${ty}" y2="${ty}"/>`);
    parts.push(`<text class="axis-label" x="${pad.left - 8}" y="${ty}" text-anchor="end" dominant-baseline="middle">${escapeHtml(format(value))}</text>`);
  }
  groups.forEach((group, gi) => {
    const x0 = pad.left + gi * band + gap / 2;
    group.values.forEach((value, si) => {
      const top = y(Math.max(0, value));
      const h = pad.top + innerH - top;
      parts.push(`<rect class="${series[si].className}" x="${(x0 + si * barW).toFixed(1)}" y="${top.toFixed(1)}" width="${(barW - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="3"><title>${escapeHtml(`${group.label}, ${series[si].name}: ${format(value)}`)}</title></rect>`);
    });
    parts.push(`<text class="axis-label" x="${(x0 + (barW * series.length) / 2).toFixed(1)}" y="${height - 8}" text-anchor="middle">${escapeHtml(group.label)}</text>`);
  });
  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(title)}">${parts.join('')}</svg>`;
}
