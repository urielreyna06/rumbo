import type { Profile } from "./api";

/** Escapes user text so it can never break out of HTML text/attribute context (XSS). */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function clean(value: string | undefined): string {
  return (value ?? "").trim();
}

function dateRange(start?: string, end?: string): string {
  return [clean(start), clean(end)].filter(Boolean).join(" – ");
}

function slugify(value: string): string {
  const slug = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "cv";
}

function hrefFor(link: string): string {
  const trimmed = link.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return trimmed;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  return `https://${trimmed}`;
}

function contactItems(profile: Profile): string[] {
  const { contact } = profile;
  return [
    clean(contact.email),
    clean(contact.phone),
    clean(contact.location),
    ...contact.links.map(clean).filter(Boolean),
  ].filter(Boolean);
}

const RESUME_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Arial, Helvetica, sans-serif; color: #111; background: #fff; font-size: 14px; line-height: 1.5; }
  main { max-width: 760px; margin: 0 auto; padding: 40px 32px; }
  h1 { font-size: 26px; line-height: 1.2; margin: 0 0 6px; }
  h2 { font-size: 13px; letter-spacing: .08em; text-transform: uppercase; border-bottom: 1px solid #111; padding-bottom: 4px; margin: 22px 0 10px; }
  h3 { font-size: 14px; margin: 0; }
  p { margin: 0 0 8px; }
  ul { margin: 6px 0 0; padding-left: 18px; }
  li { margin: 2px 0; }
  .contact { color: #333; font-size: 13px; margin-bottom: 4px; }
  .entry { margin-bottom: 14px; }
  .entry-head { display: flex; justify-content: space-between; gap: 16px; align-items: baseline; }
  .dates { color: #444; font-size: 12px; white-space: nowrap; }
  .org { color: #333; margin: 0; }
  @media print {
    @page { margin: 16mm; }
    body { font-size: 12px; }
    main { max-width: none; padding: 0; }
    h2 { break-after: avoid; }
    .entry { break-inside: avoid; }
    a { color: inherit; text-decoration: none; }
  }
`;

/** Clean, ATS-friendly, single-column resume HTML. Only fields present in `profile` are rendered (BR-01). */
export function buildPrintableResumeHtml(profile: Profile): string {
  const name = clean(profile.contact.name);
  const title = name ? `${name} — CV` : "CV";
  const contact = contactItems(profile);
  const summary = clean(profile.summary);
  const experience = profile.experience.filter(
    (job) => clean(job.title) || clean(job.company) || job.bullets.some((b) => clean(b)),
  );
  const education = profile.education.filter((ed) => clean(ed.degree) || clean(ed.institution));
  const skills = profile.skills.map(clean).filter(Boolean);
  const languages = profile.languages.filter((lang) => clean(lang.name));

  const sections: string[] = [];
  sections.push(
    `<header><h1>${escapeHtml(name)}</h1>${contact.length ? `<p class="contact">${contact.map(escapeHtml).join(" | ")}</p>` : ""}</header>`,
  );
  if (summary) {
    sections.push(`<section><h2>Resumen</h2><p>${escapeHtml(summary)}</p></section>`);
  }
  if (experience.length) {
    const entries = experience
      .map((job) => {
        const dates = dateRange(job.start, job.end);
        const bullets = job.bullets.map(clean).filter(Boolean);
        return `<article class="entry"><div class="entry-head"><h3>${escapeHtml(clean(job.title))}</h3>${dates ? `<span class="dates">${escapeHtml(dates)}</span>` : ""}</div>${clean(job.company) ? `<p class="org">${escapeHtml(clean(job.company))}</p>` : ""}${bullets.length ? `<ul>${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}</article>`;
      })
      .join("");
    sections.push(`<section><h2>Experiencia</h2>${entries}</section>`);
  }
  if (education.length) {
    const entries = education
      .map((ed) => {
        const dates = dateRange(ed.start, ed.end);
        return `<article class="entry"><div class="entry-head"><h3>${escapeHtml(clean(ed.degree))}</h3>${dates ? `<span class="dates">${escapeHtml(dates)}</span>` : ""}</div>${clean(ed.institution) ? `<p class="org">${escapeHtml(clean(ed.institution))}</p>` : ""}</article>`;
      })
      .join("");
    sections.push(`<section><h2>Educación</h2>${entries}</section>`);
  }
  if (skills.length) {
    sections.push(`<section><h2>Habilidades</h2><p>${skills.map(escapeHtml).join(", ")}</p></section>`);
  }
  if (languages.length) {
    const text = languages
      .map((lang) => (clean(lang.level) ? `${clean(lang.name)} (${clean(lang.level)})` : clean(lang.name)))
      .join(", ");
    sections.push(`<section><h2>Idiomas</h2><p>${escapeHtml(text)}</p></section>`);
  }

  return `<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(title)}</title>\n<style>${RESUME_CSS}</style>\n</head>\n<body>\n<main>\n${sections.join("\n")}\n</main>\n</body>\n</html>`;
}

const PORTFOLIO_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; font-family: system-ui, -apple-system, "Segoe UI", Arial, sans-serif; color: #17202b; background: #f4f6f9; line-height: 1.6; }
  .hero { background: linear-gradient(135deg, #123a6d, #0f766e); color: #fff; padding: 56px 24px 40px; }
  .hero-inner, main { max-width: 880px; margin: 0 auto; }
  h1 { font-size: clamp(30px, 6vw, 46px); line-height: 1.1; margin: 0 0 12px; }
  h2 { font-size: 20px; margin: 0 0 14px; color: #123a6d; }
  h3 { margin: 0; font-size: 16px; }
  .contact { display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 14px; }
  .contact a { color: #dbeafe; }
  main { padding: 24px 20px 48px; display: grid; gap: 18px; }
  section { background: #fff; border: 1px solid #dde3ea; border-radius: 14px; padding: 22px; }
  .entry { padding: 14px 0; border-top: 1px solid #edf0f4; }
  .entry:first-of-type { border-top: 0; padding-top: 0; }
  .entry-head { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; align-items: baseline; }
  .dates { color: #5b6b7f; font-size: 13px; white-space: nowrap; }
  .org { color: #40536b; margin: 2px 0 0; }
  ul { margin: 8px 0 0; padding-left: 19px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip { background: #e8f0f8; color: #123a6d; border-radius: 999px; padding: 5px 11px; font-size: 13px; font-weight: 600; }
  p { margin: 0 0 8px; }
  @media (max-width: 560px) { .hero { padding: 38px 18px 28px; } section { padding: 17px; } }
`;

/** Polished, responsive, 100% offline portfolio page. Inline CSS only; no external scripts or links (BR-01). */
export function buildPortfolioHtml(profile: Profile): string {
  const name = clean(profile.contact.name);
  const title = name ? `${name} — Portafolio` : "Portafolio";
  const summary = clean(profile.summary);
  const experience = profile.experience.filter(
    (job) => clean(job.title) || clean(job.company) || job.bullets.some((b) => clean(b)),
  );
  const education = profile.education.filter((ed) => clean(ed.degree) || clean(ed.institution));
  const skills = profile.skills.map(clean).filter(Boolean);
  const languages = profile.languages.filter((lang) => clean(lang.name));

  const contactParts: string[] = [];
  if (clean(profile.contact.email)) {
    const email = clean(profile.contact.email);
    contactParts.push(`<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>`);
  }
  if (clean(profile.contact.phone)) contactParts.push(`<span>${escapeHtml(clean(profile.contact.phone))}</span>`);
  if (clean(profile.contact.location)) contactParts.push(`<span>${escapeHtml(clean(profile.contact.location))}</span>`);
  for (const link of profile.contact.links.map(clean).filter(Boolean)) {
    contactParts.push(`<a href="${escapeHtml(hrefFor(link))}" rel="noopener noreferrer">${escapeHtml(link)}</a>`);
  }

  const sections: string[] = [];
  if (summary) sections.push(`<section><h2>Resumen</h2><p>${escapeHtml(summary)}</p></section>`);
  if (experience.length) {
    const entries = experience
      .map((job) => {
        const dates = dateRange(job.start, job.end);
        const bullets = job.bullets.map(clean).filter(Boolean);
        return `<article class="entry"><div class="entry-head"><h3>${escapeHtml(clean(job.title))}</h3>${dates ? `<span class="dates">${escapeHtml(dates)}</span>` : ""}</div>${clean(job.company) ? `<p class="org">${escapeHtml(clean(job.company))}</p>` : ""}${bullets.length ? `<ul>${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}</article>`;
      })
      .join("");
    sections.push(`<section><h2>Experiencia</h2>${entries}</section>`);
  }
  if (education.length) {
    const entries = education
      .map((ed) => {
        const dates = dateRange(ed.start, ed.end);
        return `<article class="entry"><div class="entry-head"><h3>${escapeHtml(clean(ed.degree))}</h3>${dates ? `<span class="dates">${escapeHtml(dates)}</span>` : ""}</div>${clean(ed.institution) ? `<p class="org">${escapeHtml(clean(ed.institution))}</p>` : ""}</article>`;
      })
      .join("");
    sections.push(`<section><h2>Educación</h2>${entries}</section>`);
  }
  if (skills.length) {
    sections.push(
      `<section><h2>Habilidades</h2><div class="chips">${skills.map((s) => `<span class="chip">${escapeHtml(s)}</span>`).join("")}</div></section>`,
    );
  }
  if (languages.length) {
    const text = languages
      .map((lang) => (clean(lang.level) ? `${clean(lang.name)} (${clean(lang.level)})` : clean(lang.name)))
      .join(", ");
    sections.push(`<section><h2>Idiomas</h2><p>${escapeHtml(text)}</p></section>`);
  }

  return `<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeHtml(title)}</title>\n<style>${PORTFOLIO_CSS}</style>\n</head>\n<body>\n<header class="hero"><div class="hero-inner"><h1>${escapeHtml(name)}</h1>${contactParts.length ? `<div class="contact">${contactParts.join("")}</div>` : ""}</div></header>\n<main>\n${sections.join("\n")}\n</main>\n</body>\n</html>`;
}

/** Opens the printable resume in a new window/tab backed by a Blob URL and prompts printing. */
export function openPrintableResume(profile: Profile): void {
  if (typeof window === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([buildPrintableResumeHtml(profile)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const win = window.open(url, "_blank");
  if (win) {
    win.addEventListener("load", () => {
      win.focus();
      win.print();
    });
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Downloads a self-contained portfolio file named `portafolio-<slug>.html`. */
export function downloadPortfolioHtml(profile: Profile): void {
  if (typeof window === "undefined" || typeof document === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([buildPortfolioHtml(profile)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `portafolio-${slugify(clean(profile.contact.name))}.html`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
