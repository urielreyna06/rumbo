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
export interface ResumeOptions {
  template?: "editorial" | "classic";
  targetRole?: string;
  appliedSuggestions?: string[];
}

const EDITORIAL_CSS = `
  * { box-sizing: border-box; }
  body { margin: 0; color: #111; background: #fff; font: 12px/1.45 Georgia, "Times New Roman", serif; }
  main { max-width: 8.5in; margin: 0 auto; padding: .6in .65in; }
  .name-line { display: flex; align-items: baseline; gap: 14px; flex-wrap: wrap; }
  h1 { font-size: 25px; line-height: 1.2; margin: 0; font-weight: 700; }
  .target-role, .org { font-style: italic; }
  .contact-strip { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 3px 18px; margin-top: 9px; }
  .contact-item { display: flex; gap: 6px; align-items: baseline; overflow-wrap: anywhere; }
  .contact-item svg { width: 12px; height: 12px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; }
  h2 { font-size: 15px; font-weight: 700; border-bottom: 1.5px solid #111; margin: 19px 0 8px; padding-bottom: 3px; break-after: avoid; }
  h3 { margin: 0; font-size: 12px; font-weight: 700; }
  p { margin: 0 0 6px; }
  .entry { display: grid; grid-template-columns: 19% 81%; gap: 0; margin: 0 0 11px; break-inside: avoid; page-break-inside: avoid; }
  .dates { padding-right: 12px; }
  ul { margin: 3px 0 0; padding-left: 17px; }
  li { margin: 1px 0; }
  .two-column { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 16px; }
  @page { size: letter; margin: 0.6in 0.65in; }
  @media print { main { max-width: none; padding: 0; } .toolbar { display: none; } .entry { break-inside: avoid; } }
`;

const ICON_PATHS: Record<string, string> = {
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 6 10 7 10-7"/>',
  phone: '<path d="M5 2h4l2 5-2 2a15 15 0 0 0 6 6l2-2 5 2v4a3 3 0 0 1-3 3A17 17 0 0 1 2 5a3 3 0 0 1 3-3z"/>',
  location: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0z"/><circle cx="12" cy="10" r="2"/>',
  link: '<path d="M10 13a5 5 0 0 0 7 .5l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.5l-3 3a5 5 0 0 0 7 7l2-2"/>',
};

function editorialContact(profile: Profile): string {
  const values = [
    ["email", clean(profile.contact.email)],
    ["phone", clean(profile.contact.phone)],
    ["location", clean(profile.contact.location)],
    ...profile.contact.links.map((link) => ["link", clean(link)]),
  ].filter(([, value]) => Boolean(value));
  return values.length ? `<div class="contact-strip">${values.map(([kind, value]) => `<span class="contact-item"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON_PATHS[kind]}</svg><span>${escapeHtml(value)}</span></span>`).join("")}</div>` : "";
}

function buildEditorialResumeHtml(profile: Profile, options: ResumeOptions): string {
  const name = clean(profile.contact.name);
  const role = clean(options.targetRole);
  const sections = [`<header><div class="name-line"><h1>${escapeHtml(name)}</h1>${role ? `<i class="target-role">${escapeHtml(role)}</i>` : ""}</div>${editorialContact(profile)}</header>`];
  if (clean(profile.summary)) sections.push(`<section><h2>Perfil</h2><p>${escapeHtml(clean(profile.summary))}</p></section>`);
  const experience = profile.experience.filter((job) => clean(job.title) || clean(job.company) || job.bullets.some((b) => clean(b)));
  if (experience.length) sections.push(`<section><h2>Experiencia profesional</h2>${experience.map((job) => {
    const bullets = job.bullets.map(clean).filter(Boolean);
    return `<article class="entry"><div class="dates">${escapeHtml(dateRange(job.start, job.end))}</div><div><h3>${escapeHtml(clean(job.title))}</h3>${clean(job.company) ? `<p class="org">${escapeHtml(clean(job.company))}</p>` : ""}${bullets.length ? `<ul>${bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : ""}</div></article>`;
  }).join("")}</section>`);
  const education = profile.education.filter((ed) => clean(ed.degree) || clean(ed.institution));
  if (education.length) sections.push(`<section><h2>Educación</h2>${education.map((ed) => `<article class="entry"><div class="dates">${escapeHtml(dateRange(ed.start, ed.end))}</div><div><h3>${escapeHtml(clean(ed.degree))}</h3>${clean(ed.institution) ? `<p class="org">${escapeHtml(clean(ed.institution))}</p>` : ""}</div></article>`).join("")}</section>`);
  const skills = profile.skills.map(clean).filter(Boolean);
  if (skills.length) sections.push(`<section><h2>Habilidades</h2><div class="two-column">${skills.map((skill) => `<span>${escapeHtml(skill)}</span>`).join("")}</div></section>`);
  const languages = profile.languages.filter((lang) => clean(lang.name));
  if (languages.length) sections.push(`<section><h2>Idiomas</h2><div class="two-column">${languages.map((lang) => `<span>${escapeHtml(clean(lang.name))}${clean(lang.level) ? ` (${escapeHtml(clean(lang.level))})` : ""}</span>`).join("")}</div></section>`);
  return `<!doctype html>\n<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(name ? `${name} — CV` : "CV")}</title><style>${EDITORIAL_CSS}</style></head><body><main>${sections.join("\n")}</main></body></html>`;
}

export function buildPrintableResumeHtml(profile: Profile, options: ResumeOptions = {}): string {
  if (options.template !== "classic") return buildEditorialResumeHtml(profile, options);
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

/** Opens a prepared document and prompts printing. */
export function openPrintWindow(html: string): void {
  if (typeof window === "undefined" || typeof URL === "undefined") return;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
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

export function openPrintableResume(profile: Profile): void {
  openPrintWindow(buildPrintableResumeHtml(profile));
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
