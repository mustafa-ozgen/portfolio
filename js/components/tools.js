// Program logosu; logosu olmayanda baş harf görünür. Aynı işaretleme tools/pages.py içinde de vardır.
import { ROOT, esc } from '../dom.js';

export const toolIcon = (tool) => (tool.icon
  ? `<img src="${ROOT}resources/tools/${esc(tool.icon)}" width="32" height="32" alt="" loading="lazy">`
  : `<i aria-hidden="true">${esc(tool.name[0])}</i>`);
