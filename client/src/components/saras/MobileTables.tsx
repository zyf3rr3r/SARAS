import { useEffect } from "react";

export default function MobileTables() {
  useEffect(() => {
    let frame = 0;
    const labelTables = () => {
      frame = 0;
      document.querySelectorAll<HTMLTableElement>("table").forEach(table => {
        if (table.closest(".rdp, [role='grid']") || table.classList.contains("rdp-month_grid")) return;
        table.classList.add("saras-mobile-table");
        table.parentElement?.classList.add("saras-table-container");
        const headings = Array.from(table.querySelectorAll("thead tr:last-child th"), th => th.textContent?.trim() || "");
        table.querySelectorAll("tbody tr").forEach(row => {
          row.querySelectorAll<HTMLTableCellElement>(":scope > td").forEach((cell, index) => {
            if (cell.colSpan > 1) return;
            cell.dataset.label = headings[index] || `Column ${index + 1}`;
          });
        });
      });
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(labelTables); };
    labelTables();
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => { observer.disconnect(); if (frame) cancelAnimationFrame(frame); };
  }, []);
  return null;
}
