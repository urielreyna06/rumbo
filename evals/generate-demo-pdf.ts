import { join } from "node:path";

// Keep the fixture self-contained and byte-for-byte reproducible. Helvetica with
// WinAnsiEncoding lets pdf-parse extract Spanish accents as selectable text.
const sections = [
  ["Daniela Ríos", "Ciudad de Panamá, Panamá | daniela.rios@example.com | +507 6123-4567", "github.com/danielarios | linkedin.com/in/danielarios"],
  ["Contacto", "Disponible para prácticas profesionales en desarrollo de software en Ciudad de Panamá."],
  ["Resumen", "Estudiante de Ingeniería de Software en la Universidad Tecnológica de Panamá (UTP), con interés en aplicaciones web y calidad de software. He participado en proyectos académicos con equipos pequeños, desde el levantamiento de requisitos hasta las pruebas y la documentación. Busco una práctica donde pueda aportar código claro, aprender de revisiones técnicas y resolver necesidades reales de usuarios."],
  ["Experiencia", "Proyecto académico: sistema de reservas para tutorías | UTP | marzo 2025 - noviembre 2025", "Desarrollé una interfaz con React y TypeScript para registrar solicitudes y consultar horarios disponibles. Implementé validaciones de formularios y pruebas de componentes; el equipo redujo de 12 a 4 los errores detectados en la demostración final. Documenté las rutas principales y preparé una guía de instalación para mis compañeros.", "Voluntariado tecnológico | comunidad estudiantil UTP | enero 2024 - diciembre 2024", "Colaboré en talleres introductorios de programación para 25 estudiantes. Organicé materiales, respondí dudas sobre Git y Python, y registré sugerencias para mejorar los ejercicios siguientes."],
  ["Educación", "Licenciatura en Ingeniería de Software | Universidad Tecnológica de Panamá | 2022 - actualidad", "Cursos relevantes: estructuras de datos, bases de datos, ingeniería de requisitos, pruebas de software y desarrollo web. Proyecto de curso: aplicación de seguimiento de tareas con API y base de datos relacional."],
  ["Habilidades", "TypeScript, JavaScript, React, HTML, CSS, Python, SQL, PostgreSQL, Git, Docker, pruebas unitarias, documentación técnica y trabajo en equipo. Puedo leer requisitos, proponer tareas pequeñas, revisar cambios y comunicar avances con claridad."],
  ["Idiomas", "Español nativo. Inglés intermedio para lectura de documentación técnica y comunicación escrita."],
] as const;

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const LEFT = 42;
const TOP = 754;
const LINE_HEIGHT = 13;
const MAX_LINE_CHARS = 96;

function wrap(text: string): string[] {
  const words = text.split(/\s+/u);
  return words.reduce<string[]>((lines, word) => {
    const last = lines.at(-1);
    if (!last || last.length + word.length + 1 > MAX_LINE_CHARS) return [...lines, word];
    return [...lines.slice(0, -1), `${last} ${word}`];
  }, []);
}

function pdfString(text: string): string {
  if ([...text].some((char) => char.charCodeAt(0) > 255)) {
    throw new Error(`Carácter no compatible con WinAnsi en: ${text}`);
  }
  return text.replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

let y = TOP;
const commands: string[] = [];
for (const [heading, ...paragraphs] of sections) {
  const isName = heading === "Daniela Ríos";
  commands.push(`BT /F1 ${isName ? 16 : 11} Tf ${LEFT} ${y} Td (${pdfString(heading)}) Tj ET`);
  y -= isName ? 22 : 17;
  for (const paragraph of paragraphs) {
    for (const line of wrap(paragraph)) {
      commands.push(`BT /F1 9 Tf ${LEFT} ${y} Td (${pdfString(line)}) Tj ET`);
      y -= LINE_HEIGHT;
    }
    y -= 3;
  }
  y -= 6;
}
if (y < 36) throw new Error("El contenido no cabe en una página.");

const stream = commands.join("\n") + "\n";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>`,
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}endstream`,
];

let pdf = "%PDF-1.4\n";
const offsets = objects.map((object, index) => {
  const offset = Buffer.byteLength(pdf, "latin1");
  pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  return offset;
});
const xref = Buffer.byteLength(pdf, "latin1");
pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;

const output = join(import.meta.dir, "demo-cv-daniela-rios.pdf");
await Bun.write(output, Buffer.from(pdf, "latin1"));
console.log(`PDF de una página generado: ${output}`);
