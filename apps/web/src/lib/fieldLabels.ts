export interface FieldLabelInfo {
  label: string;
  sectionId: string;
  targetId: string;
}

const LEAF_LABELS: Record<string, string> = {
  name: "Nombre",
  email: "Correo electrónico",
  phone: "Teléfono",
  location: "Ubicación",
  linkedin: "LinkedIn",
  github: "GitHub o portafolio",
  links: "Enlace",
  summary: "Resumen profesional",
  title: "Puesto",
  company: "Empresa",
  start: "Fecha de inicio",
  end: "Fecha de fin",
  dates: "Fechas",
  bullets: "Logros y responsabilidades",
  degree: "Título",
  institution: "Institución",
  level: "Nivel",
  certifications: "Certificaciones",
  projects: "Proyectos",
  yearsExperience: "Años de experiencia",
};

function humanize(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .toLowerCase();
  if (!spaced) return "Dato del perfil";
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function parsePath(path: string): { key: string; index?: number }[] {
  return path
    .split(".")
    .filter(Boolean)
    .map((part) => {
      const match = /^([^[]+)(?:\[(\d+)\])?$/.exec(part.trim());
      if (!match) return { key: part.replace(/\[\d+\]/g, "") };
      return {
        key: match[1],
        index: match[2] !== undefined ? Number(match[2]) : undefined,
      };
    });
}

function ordinal(index?: number): string {
  return index !== undefined ? ` ${index + 1}` : "";
}

export function fieldLabelFor(path: string): FieldLabelInfo {
  const raw = (path ?? "").trim();
  const segments = parsePath(raw);
  const root = segments[0]?.key ?? "";
  const second = segments[1]?.key;
  const rootIndex = segments[0]?.index;
  const secondIndex = segments[1]?.index;

  if (root === "contact") {
    if (!second || second === "name")
      return { label: "Nombre completo", sectionId: "contacto", targetId: "c-nom" };
    if (second === "email")
      return { label: "Correo electrónico de contacto", sectionId: "contacto", targetId: "c-mail" };
    if (second === "phone")
      return { label: "Teléfono de contacto", sectionId: "contacto", targetId: "c-tel" };
    if (second === "location")
      return { label: "Ubicación de contacto", sectionId: "contacto", targetId: "c-ubi" };
    if (second === "linkedin")
      return { label: "LinkedIn de contacto", sectionId: "contacto", targetId: "c-li" };
    if (second === "github")
      return { label: "GitHub o portafolio de contacto", sectionId: "contacto", targetId: "c-gh" };
    if (second === "links") {
      if (secondIndex === 1)
        return { label: "GitHub o portafolio de contacto", sectionId: "contacto", targetId: "c-gh" };
      return { label: "LinkedIn de contacto", sectionId: "contacto", targetId: "c-li" };
    }
    return {
      label: `${LEAF_LABELS[second] ?? humanize(second)} de contacto`,
      sectionId: "contacto",
      targetId: "contacto",
    };
  }

  if (root === "summary") {
    return { label: "Resumen profesional", sectionId: "resumen", targetId: "res" };
  }

  if (root === "experience") {
    const suffix = ordinal(rootIndex);
    if (!second)
      return {
        label: `Experiencia laboral${suffix ? ` (puesto${suffix})` : ""}`,
        sectionId: "experiencia",
        targetId: rootIndex !== undefined ? `j-p-${rootIndex}` : "experiencia",
      };
    if (second === "title")
      return { label: `Puesto de la experiencia laboral${suffix}`, sectionId: "experiencia", targetId: `j-p-${rootIndex ?? 0}` };
    if (second === "company")
      return { label: `Empresa de la experiencia laboral${suffix}`, sectionId: "experiencia", targetId: `j-e-${rootIndex ?? 0}` };
    if (second === "start" || second === "end" || second === "dates")
      return { label: `Fechas de la experiencia laboral${suffix}`, sectionId: "experiencia", targetId: `j-f-${rootIndex ?? 0}` };
    if (second === "bullets")
      return { label: `Logros de la experiencia laboral${suffix}`, sectionId: "experiencia", targetId: `j-f-${rootIndex ?? 0}` };
    return {
      label: `${LEAF_LABELS[second] ?? humanize(second)} de la experiencia laboral${suffix}`,
      sectionId: "experiencia",
      targetId: "experiencia",
    };
  }

  if (root === "education") {
    const suffix = ordinal(rootIndex);
    if (!second)
      return {
        label: `Educación${suffix ? ` (formación${suffix})` : ""}`,
        sectionId: "educacion",
        targetId: rootIndex !== undefined ? `ed-t-${rootIndex}` : "educacion",
      };
    if (second === "degree")
      return { label: `Título de educación${suffix}`, sectionId: "educacion", targetId: `ed-t-${rootIndex ?? 0}` };
    if (second === "institution")
      return { label: `Institución de educación${suffix}`, sectionId: "educacion", targetId: `ed-i-${rootIndex ?? 0}` };
    if (second === "start" || second === "end" || second === "dates")
      return { label: `Fechas de educación${suffix}`, sectionId: "educacion", targetId: `ed-f-${rootIndex ?? 0}` };
    return {
      label: `${LEAF_LABELS[second] ?? humanize(second)} de educación${suffix}`,
      sectionId: "educacion",
      targetId: "educacion",
    };
  }

  if (root === "skills") {
    return { label: "Habilidades", sectionId: "habilidades", targetId: "sk-new" };
  }

  if (root === "languages") {
    const suffix = ordinal(rootIndex);
    if (second === "level")
      return { label: `Nivel de idioma${suffix}`, sectionId: "idiomas", targetId: `lang-l-${rootIndex ?? 0}` };
    if (second === "name")
      return { label: `Idioma${suffix}`, sectionId: "idiomas", targetId: `lang-n-${rootIndex ?? 0}` };
    return { label: `Idiomas${suffix}`, sectionId: "idiomas", targetId: rootIndex !== undefined ? `lang-n-${rootIndex}` : "idiomas" };
  }

  if (root === "certifications") {
    return { label: "Certificaciones", sectionId: "perfil", targetId: "perfil" };
  }
  if (root === "projects") {
    return { label: "Proyectos", sectionId: "perfil", targetId: "perfil" };
  }

  // Fallback: humanize the leaf segment, never expose the raw dot-path.
  const leaf = segments[segments.length - 1]?.key ?? raw;
  const label = LEAF_LABELS[leaf] ?? humanize(leaf.replace(/\[\d+\]/g, ""));
  return { label, sectionId: "perfil", targetId: "perfil" };
}

export function sectionIdForField(path: string): string {
  return fieldLabelFor(path).sectionId;
}

export function targetIdForField(path: string): string {
  return fieldLabelFor(path).targetId;
}
