import type { EvaluationCounts, MeResponse, OnboardingCvResponse, OnboardingInput } from "@rumbo/shared";
export type { EvaluationCounts, OnboardingCvResponse };
import { getAuthToken } from "../auth/tokenStore";
import { AUTH_ENABLED } from "./routes";

export type Band = "bajo" | "medio" | "bueno" | "competitivo";
export type Severity = "alta" | "media" | "baja";
export type Dimension = "claridad" | "evidencia" | "coherencia" | "enfoque";
export type FindingStatus = "abierto" | "aplicado" | "descartado";
export type AppStatus = "por_aplicar" | "aplicada" | "entrevista" | "descartada";
export type Modality = "presencial" | "hibrido" | "remoto";
export type ServiceState = "ok" | "degraded" | "not_configured" | "down";

export interface Part {
  points: number;
  weight: number;
}

export interface ProfileExperience {
  title: string;
  company: string;
  start?: string;
  end?: string;
  bullets: string[];
}

export interface ProfileEducation {
  degree: string;
  institution: string;
  start?: string;
  end?: string;
}

export interface ProfileLanguage {
  name: string;
  level?: string;
}

export interface Profile {
  contact: {
    name: string;
    email?: string;
    phone?: string;
    location?: string;
    links: string[];
  };
  summary?: string;
  experience: ProfileExperience[];
  education: ProfileEducation[];
  skills: string[];
  languages: ProfileLanguage[];
  low_confidence: string[];
  yearsExperience?: number;
}

export type AtsCategoryKey =
  | "readability"
  | "sections"
  | "contact"
  | "quantified"
  | "action_verbs"
  | "dates"
  | "skills"
  | "length";

export type AtsBreakdown = Record<AtsCategoryKey, Part>;
export type MatchBreakdown = Record<"skills" | "similarity" | "location" | "experience", Part>;

export interface Finding {
  id: string;
  dimension: Dimension;
  severity: Severity;
  summary?: string;
  quote: string;
  quote_verified?: boolean;
  problem: string;
  suggestion: string;
  status: FindingStatus;
  line?: number;
  section?: string;
  category?: AtsCategoryKey;
  estimated_gain?: number;
  applied_text?: string;
  applied_version?: number;
  applied_in_version_id?: string | null;
}

export interface PlanItem {
  finding_id: string;
  severity: Severity;
  category: AtsCategoryKey;
  action: string;
}

export interface MatchExplanation {
  matches: { skill: string; reason: string }[];
  gaps: { skill: string; reason: string }[];
}

export interface CvSummary {
  id: string;
  filename: string;
  uploaded_at?: string;
}

export interface CvVersion {
  id: string;
  number: number;
  source: "upload" | "edit";
  text?: string;
  created_at: string;
  score?: number | null;
  band?: Band | null;
}

export interface CurrentCvResponse {
  cv: CvSummary;
  version: CvVersion;
  profile: Profile | null;
  ats: {
    evaluation_id?: string;
    score: number;
    band: Band;
    label: "orientativo";
  } | null;
}

export interface UploadCvResponse {
  cv: CvSummary;
  version: CvVersion;
  profile: Profile | null;
  ats: {
    score: number;
    band: Band;
    label: "orientativo";
  };
  ai_ok: boolean;
  meta?: {
    pages: number;
    words: number;
    sizeKb: number;
  };
}

export interface EvaluationResponse {
  evaluation: {
    id: string;
    cv_version_id: string;
    score: number;
    band: Band;
    label: "orientativo";
    breakdown: AtsBreakdown;
    created_at: string;
  };
  analysis_mode?: "ai" | "deterministic";
  counts?: EvaluationCounts;
  findings: Finding[];
  plan: PlanItem[];
  review: {
    ok: boolean;
    discarded_quotes?: number;
    error_code?: string;
  };
}

export interface ApplyFindingResponse {
  version: CvVersion;
  newVersion: number;
  score: number;
  delta: number;
  categories: AtsBreakdown;
  ats: UpdateTextResponse["ats"];
  evaluation?: EvaluationResponse;
}

export interface UpdateTextResponse {
  version: CvVersion;
  ats: {
    evaluation_id: string;
    score: number;
    band: Band;
    label: "orientativo";
    breakdown: AtsBreakdown;
  };
  delta: number;
}

export interface JobMatch {
  score: number;
  breakdown: MatchBreakdown;
  explanation: MatchExplanation | null;
  skills_pending: boolean;
}

export interface JobItem {
  id: string;
  url: string;
  title: string;
  company: string;
  location: string | null;
  modality: Modality | null;
  source: string;
  posted_at: string | null;
  description?: string;
  match: JobMatch | null;
}

export interface ApplicationEvent {
  from_status: AppStatus | null;
  to_status: AppStatus;
  at: string;
}

export interface ApplicationItem {
  id: string;
  job_id: string | null;
  company: string;
  title: string;
  url: string | null;
  source?: string;
  status: AppStatus;
  match_score: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  events?: ApplicationEvent[];
}

export interface ApplicationsResponse {
  columns: Record<AppStatus, ApplicationItem[]>;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  services: {
    api: ServiceState;
    db: ServiceState;
    mcp: ServiceState;
    crawler: ServiceState;
    ai: ServiceState;
  };
  ai_cost_usd: {
    month: number;
    limit: number;
    requests?: number;
    breakdown?: { label: string; requests: number; cost: number }[];
  };
}

export class ApiError extends Error {
  status: number;
  code: string;
  readonly retryAfterSeconds?: number;

  constructor(status: number, code: string, message: string, retryAfterSeconds?: number) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function bandFromScore(score: number): Band {
  if (score < 50) return "bajo";
  if (score < 70) return "medio";
  if (score < 85) return "bueno";
  return "competitivo";
}

export function bandLabel(band: Band): string {
  switch (band) {
    case "bajo":
      return "Bajo";
    case "medio":
      return "Medio";
    case "bueno":
      return "Bueno";
    case "competitivo":
      return "Competitivo";
  }
}

export function hasPendingBrackets(text: string): boolean {
  return /\[[^\[\]]+\]/.test(text);
}

// ---------------------------------------------------------------------------
// Demo fixtures (Daniela Ríos Castillo — design/README.md & canvas/*.dc.html)
// Used automatically if the backend API is unreachable during standalone preview.
// ---------------------------------------------------------------------------

const INITIAL_DEMO_PROFILE: Profile = {
  contact: {
    name: "Daniela Ríos Castillo",
    email: "daniela.rios@correo.pa",
    phone: "6123-4567",
    location: "Ciudad de Panamá, Panamá",
    links: ["linkedin.com/in/daniela-rios-dev", "github.com/drios-dev"],
  },
  summary:
    "Estudiante de último año de Ingeniería de Software con experiencia en desarrollo web. Me apasiona la tecnología y aprender cosas nuevas cada día.",
  experience: [
    {
      title: "Desarrolladora Web Jr.",
      company: "Logística Istmo S.A.",
      start: "Ago 2024",
      end: "Presente",
      bullets: [
        "Responsable del desarrollo de funcionalidades para la plataforma web de la empresa.",
        "Mantuve componentes de la interfaz en React y TypeScript.",
        "Participé en revisiones de código semanales con un equipo de 4 personas.",
      ],
    },
    {
      title: "Pasante de Soporte TI",
      company: "Clínica Altamira",
      start: "03/2024",
      end: "07/2024",
      bullets: [
        "Apoyé en tareas varias de base de datos y otras cosas del backend.",
        "Atendí más de 30 tickets semanales de usuarios internos.",
      ],
    },
    {
      title: "Desarrolladora freelance",
      company: "Proyectos independientes",
      start: "Ene 2023",
      end: "Feb 2024",
      bullets: [
        "Construí el sitio web de Panadería La Espiga con Next.js y un formulario de pedidos.",
      ],
    },
  ],
  education: [
    {
      degree: "Lic. en Ingeniería de Software",
      institution: "Universidad del Istmo Tecnológico",
      start: "2021",
      end: "2025",
    },
  ],
  skills: [
    "React",
    "TypeScript",
    "JavaScript",
    "Next.js",
    "Node.js",
    "PostgreSQL",
    "Git",
    "Tailwind CSS",
    "HTML",
    "CSS",
    "Figma",
    "Docker",
    "AWS",
    "Kubernetes",
  ],
  languages: [
    { name: "Español", level: "Nativo" },
    { name: "Inglés", level: "B2" },
  ],
  low_confidence: [
    "contact.phone",
    "experience[1].end",
    "education[0].end",
    "languages[1].level",
  ],
};

const INITIAL_DEMO_TEXT = `Daniela Ríos Castillo
daniela.rios@correo.pa | 6123-4567 | Ciudad de Panamá, Panamá
linkedin.com/in/daniela-rios-dev | github.com/drios-dev

Resumen
Estudiante de último año de Ingeniería de Software con experiencia en desarrollo web. Me apasiona la tecnología y aprender cosas nuevas cada día.

Experiencia
Desarrolladora Web Jr. — Logística Istmo S.A. (Ago 2024 – Presente)
- Responsable del desarrollo de funcionalidades para la plataforma web de la empresa.
- Mantuve componentes de la interfaz en React y TypeScript.
- Participé en revisiones de código semanales con un equipo de 4 personas.

Pasante de Soporte TI — Clínica Altamira (03/2024 - 07/2024)
- Apoyé en tareas varias de base de datos y otras cosas del backend.
- Atendí más de 30 tickets semanales de usuarios internos.

Desarrolladora freelance — Proyectos independientes (Ene 2023 – Feb 2024)
- Construí el sitio web de Panadería La Espiga con Next.js y un formulario de pedidos.

Educación
Lic. en Ingeniería de Software — Universidad del Istmo Tecnológico (2021–2025)

Habilidades
React, TypeScript, JavaScript, Next.js, Node.js, PostgreSQL, Git, Tailwind CSS, HTML, CSS, Figma, Docker, AWS, Kubernetes

Idiomas
Español (Nativo), Inglés (B2)`;

const INITIAL_BREAKDOWN: AtsBreakdown = {
  readability: { points: 13, weight: 15 },
  sections: { points: 17, weight: 20 },
  contact: { points: 9, weight: 10 },
  quantified: { points: 8, weight: 20 },
  action_verbs: { points: 6, weight: 10 },
  dates: { points: 6, weight: 10 },
  skills: { points: 5, weight: 10 },
  length: { points: 4, weight: 5 },
};

const INITIAL_FINDINGS: Finding[] = [
  {
    id: "f1",
    severity: "alta",
    dimension: "evidencia",
    category: "quantified",
    estimated_gain: 6,
    line: 18,
    section: "Experiencia · Desarrolladora Web Jr., Logística Istmo S.A.",
    summary: "Describe una responsabilidad, no un resultado medible",
    quote:
      "Responsable del desarrollo de funcionalidades para la plataforma web de la empresa.",
    quote_verified: true,
    problem:
      "Describe una responsabilidad, no un resultado. Quien lee no sabe qué construiste ni qué cambió gracias a tu trabajo.",
    suggestion:
      "Desarrollé [N] módulos en React para el portal de clientes, lo que redujo el tiempo de carga de [X] s a [Y] s.",
    status: "abierto",
  },
  {
    id: "f5",
    severity: "media",
    dimension: "evidencia",
    category: "skills",
    estimated_gain: 2,
    line: 33,
    section: "Habilidades",
    summary: "Lista herramientas que ninguna experiencia respalda",
    quote: "Docker, AWS, Kubernetes",
    quote_verified: true,
    problem:
      "Ninguna experiencia ni proyecto muestra estas herramientas. En una entrevista técnica te las van a preguntar.",
    suggestion: "Conocimientos básicos: Docker, AWS",
    status: "abierto",
  },
  {
    id: "f2",
    severity: "media",
    dimension: "coherencia",
    category: "dates",
    estimated_gain: 2,
    line: 24,
    section: "Experiencia · Pasante de Soporte TI, Clínica Altamira",
    summary: "Formato de fechas distinto al resto del CV",
    quote: "03/2024 - 07/2024",
    quote_verified: true,
    problem:
      "Usas tres formatos de fecha (“Ago 2024 – Presente”, “03/2024 - 07/2024”, “2021–2025”). Algunos ATS leen mal las fechas mezcladas.",
    suggestion: "Mar 2024 – Jul 2024",
    status: "abierto",
  },
  {
    id: "f3",
    severity: "media",
    dimension: "claridad",
    category: "action_verbs",
    estimated_gain: 2,
    line: 27,
    section: "Experiencia · Pasante de Soporte TI, Clínica Altamira",
    summary: "Viñeta vaga con un verbo débil",
    quote: "Apoyé en tareas varias de base de datos y otras cosas del backend.",
    quote_verified: true,
    problem:
      "“Tareas varias” y “otras cosas” no dicen qué hiciste, y “apoyé” le quita protagonismo a tu trabajo.",
    suggestion:
      "Escribí consultas SQL en PostgreSQL para [proceso] del sistema de citas.",
    status: "abierto",
  },
  {
    id: "f4",
    severity: "baja",
    dimension: "enfoque",
    category: "sections",
    estimated_gain: 1,
    line: 6,
    section: "Resumen",
    summary: "Resumen genérico que no dice a qué puesto apuntas",
    quote: "Me apasiona la tecnología y aprender cosas nuevas cada día.",
    quote_verified: true,
    problem:
      "Es una frase genérica que podría estar en cualquier CV y no dice a qué puesto apuntas.",
    suggestion:
      "Desarrolladora frontend junior con 1 año de experiencia en React y TypeScript, enfocada en interfaces accesibles.",
    status: "abierto",
  },
];

const INITIAL_PLAN: PlanItem[] = [
  {
    finding_id: "f1",
    severity: "alta",
    category: "quantified",
    action: "Cuantifica tu logro principal en Logística Istmo",
  },
  {
    finding_id: "f5",
    severity: "media",
    category: "skills",
    action: "Respalda o reubica Docker, AWS y Kubernetes",
  },
  {
    finding_id: "f2",
    severity: "media",
    category: "dates",
    action: "Unifica el formato de fechas",
  },
  {
    finding_id: "f3",
    severity: "media",
    category: "action_verbs",
    action: "Reescribe la viñeta vaga con un verbo de acción",
  },
  {
    finding_id: "f4",
    severity: "baja",
    category: "sections",
    action: "Enfoca el resumen en el puesto que buscas",
  },
];

const daysAgoIso = (days: number) =>
  new Date(Date.now() - days * 86_400_000).toISOString();

const INITIAL_JOBS: JobItem[] = [
  {
    id: "job-tropipay",
    url: "https://www.konzerta.com/empleos/tropipay-frontend-jr",
    title: "Desarrollador/a Frontend Jr.",
    company: "TropiPay Labs",
    location: "Costa del Este, Panamá",
    modality: "hibrido",
    source: "Konzerta",
    posted_at: daysAgoIso(2),
    description:
      "Buscamos una persona para sumarse al equipo de producto de pagos móviles. Trabajarás en el panel web de comercios junto a diseño y backend.\n\nRequisitos: 1 año con React y TypeScript, manejo de Git y APIs REST. Deseable: Jest, Storybook, inglés intermedio.\nOfrecemos: horario híbrido (3 días en oficina), seguro privado y capacitación.",
    match: {
      score: 86,
      breakdown: {
        skills: { points: 52, weight: 60 },
        similarity: { points: 17, weight: 20 },
        location: { points: 10, weight: 10 },
        experience: { points: 7, weight: 10 },
      },
      explanation: {
        matches: [
          { skill: "React y TypeScript en producción", reason: "Presente en tu rol actual en Logística Istmo S.A." },
          { skill: "Consumo de APIs REST", reason: "Alineado con tu experiencia en plataforma web." },
          { skill: "Tailwind CSS", reason: "Incluido en tu lista de habilidades." },
        ],
        gaps: [
          { skill: "Pruebas unitarias con Jest", reason: "La vacante lo menciona como deseable y no figura en tu CV." },
          { skill: "Storybook", reason: "No aparece mencionado en experiencia ni habilidades." },
        ],
      },
      skills_pending: false,
    },
  },
  {
    id: "job-cuenca",
    url: "https://www.linkedin.com/jobs/view/banco-cuenca-azul-web-jr",
    title: "Desarrollador/a Web Junior",
    company: "Banco Cuenca Azul",
    location: "Ciudad de Panamá",
    modality: "presencial",
    source: "LinkedIn",
    posted_at: daysAgoIso(1),
    description:
      "Área de canales digitales. Mantenimiento y nuevas funciones de la banca en línea para personas.\n\nRequisitos: licenciatura en Sistemas o afines, JavaScript, SQL. Deseable: Angular, experiencia en banca.",
    match: {
      score: 78,
      breakdown: {
        skills: { points: 45, weight: 60 },
        similarity: { points: 15, weight: 20 },
        location: { points: 10, weight: 10 },
        experience: { points: 8, weight: 10 },
      },
      explanation: {
        matches: [
          { skill: "JavaScript y HTML/CSS", reason: "Base directa en tu perfil y proyectos." },
          { skill: "PostgreSQL", reason: "Aparece en tus habilidades y pasantía." },
          { skill: "Trabajo con revisiones de código", reason: "Documentado en tu experiencia reciente." },
        ],
        gaps: [
          { skill: "Angular", reason: "Tu experiencia es en React/Next.js." },
          { skill: "2 años de experiencia", reason: "Tu perfil suma alrededor de 1 año formal." },
        ],
      },
      skills_pending: false,
    },
  },
  {
    id: "job-mareas",
    url: "https://grupomareas.pa/carreras/trainee-software",
    title: "Ingeniero/a de Software Trainee",
    company: "Grupo Mareas",
    location: "Panamá Pacífico",
    modality: "hibrido",
    source: "Sitio de la empresa",
    posted_at: daysAgoIso(4),
    description:
      "Programa de 12 meses con rotación por equipos de logística y comercio electrónico.\n\nRequisitos: egresado/a o último año, lógica de programación, ganas de aprender. Deseable: Java, Scrum.",
    match: {
      score: 74,
      breakdown: {
        skills: { points: 42, weight: 60 },
        similarity: { points: 14, weight: 20 },
        location: { points: 8, weight: 10 },
        experience: { points: 10, weight: 10 },
      },
      explanation: {
        matches: [
          { skill: "Formación en Ingeniería de Software", reason: "Coincide con tu licenciatura en curso." },
          { skill: "Node.js", reason: "Listada en tu perfil técnico." },
          { skill: "Git", reason: "Presente en tus habilidades." },
        ],
        gaps: [
          { skill: "Java", reason: "No figura en tu CV actual." },
          { skill: "Metodologías ágiles (Scrum)", reason: "Conviene mencionarlo si lo usaste en revisiones." },
        ],
      },
      skills_pending: false,
    },
  },
  {
    id: "job-pixel",
    url: "https://www.computrabajo.com.pa/ofertas/pixel-canal-fullstack-jr",
    title: "Full Stack Developer Jr. (Node/React)",
    company: "Pixel Canal Studio",
    location: "Remoto desde Panamá",
    modality: "remoto",
    source: "Computrabajo",
    posted_at: daysAgoIso(6),
    description:
      "Estudio que desarrolla sitios y apps para clientes de la región. Proyectos cortos con Next.js y Node.\n\nRequisitos: portafolio, React, Node. Deseable: AWS, inglés avanzado para reuniones con clientes.",
    match: {
      score: 71,
      breakdown: {
        skills: { points: 40, weight: 60 },
        similarity: { points: 14, weight: 20 },
        location: { points: 10, weight: 10 },
        experience: { points: 7, weight: 10 },
      },
      explanation: {
        matches: [
          { skill: "React y Next.js", reason: "Usados en tu experiencia freelance." },
          { skill: "Node.js", reason: "Presente en tus habilidades." },
          { skill: "Proyectos freelance", reason: "Demuestra entrega de punta a punta." },
        ],
        gaps: [
          { skill: "Inglés conversacional C1", reason: "Tu perfil indica nivel B2." },
          { skill: "Despliegues en AWS", reason: "Falta evidencia práctica en experiencia." },
        ],
      },
      skills_pending: false,
    },
  },
  {
    id: "job-seguros",
    url: "https://www.konzerta.com/empleos/seguros-bahia-soporte",
    title: "Analista de Soporte de Aplicaciones",
    company: "Seguros Bahía",
    location: "Ciudad de Panamá",
    modality: "presencial",
    source: "Konzerta",
    posted_at: daysAgoIso(9),
    description:
      "Soporte de segundo nivel a las aplicaciones de pólizas y reclamos.\n\nRequisitos: técnico o licenciatura, SQL, disponibilidad de turnos.",
    match: {
      score: 58,
      breakdown: {
        skills: { points: 30, weight: 60 },
        similarity: { points: 11, weight: 20 },
        location: { points: 10, weight: 10 },
        experience: { points: 7, weight: 10 },
      },
      explanation: {
        matches: [
          { skill: "Soporte a usuarios internos", reason: "Pasantía en Clínica Altamira." },
          { skill: "SQL básico", reason: "Experiencia con PostgreSQL." },
          { skill: "Atención de tickets", reason: "Más de 30 tickets semanales." },
        ],
        gaps: [
          { skill: "ITIL", reason: "No figura en tu perfil." },
          { skill: "Oracle", reason: "Tu CV menciona PostgreSQL." },
          { skill: "Turnos rotativos", reason: "Requisito operativo del puesto." },
        ],
      },
      skills_pending: false,
    },
  },
  {
    id: "job-rutas",
    url: "https://www.linkedin.com/jobs/view/rutas-del-sur-flutter",
    title: "Desarrollador/a Mobile Jr. (Flutter)",
    company: "Rutas del Sur",
    location: "David, Chiriquí",
    modality: "presencial",
    source: "LinkedIn",
    posted_at: daysAgoIso(12),
    description:
      "App de reservas de transporte interurbano.\n\nRequisitos: Flutter, Dart, publicación en Google Play y App Store.",
    match: {
      score: 44,
      breakdown: {
        skills: { points: 22, weight: 60 },
        similarity: { points: 9, weight: 20 },
        location: { points: 4, weight: 10 },
        experience: { points: 9, weight: 10 },
      },
      explanation: {
        matches: [
          { skill: "Bases de programación", reason: "Formación en Ingeniería de Software." },
          { skill: "Git", reason: "Presente en tus habilidades." },
          { skill: "Diseño de interfaces", reason: "Figma y CSS en tu perfil." },
        ],
        gaps: [
          { skill: "Flutter y Dart", reason: "No aparecen en tu CV." },
          { skill: "Publicación en tiendas", reason: "Sin experiencia móvil listada." },
          { skill: "Residencia en Chiriquí", reason: "Tu perfil está en Ciudad de Panamá." },
        ],
      },
      skills_pending: false,
    },
  },
];

const INITIAL_APPLICATIONS: ApplicationItem[] = [
  {
    id: "app-1",
    job_id: "job-tropipay",
    company: "TropiPay Labs",
    title: "Desarrollador/a Frontend Jr.",
    url: "https://www.konzerta.com/empleos/tropipay-frontend-jr",
    source: "Konzerta",
    status: "por_aplicar",
    match_score: 86,
    notes: "Pedir referencia a Andrés (ex compañero de la U).",
    created_at: daysAgoIso(3),
    updated_at: daysAgoIso(3),
    events: [{ from_status: null, to_status: "por_aplicar", at: daysAgoIso(3) }],
  },
  {
    id: "app-2",
    job_id: "job-pixel",
    company: "Pixel Canal Studio",
    title: "Full Stack Developer Jr.",
    url: "https://www.computrabajo.com.pa/ofertas/pixel-canal-fullstack-jr",
    source: "Computrabajo",
    status: "por_aplicar",
    match_score: 71,
    notes: "",
    created_at: daysAgoIso(4),
    updated_at: daysAgoIso(4),
    events: [{ from_status: null, to_status: "por_aplicar", at: daysAgoIso(4) }],
  },
  {
    id: "app-3",
    job_id: "job-cuenca",
    company: "Banco Cuenca Azul",
    title: "Desarrollador/a Web Junior",
    url: "https://www.linkedin.com/jobs/view/banco-cuenca-azul-web-jr",
    source: "LinkedIn",
    status: "aplicada",
    match_score: 78,
    notes: "Postulé con CV v4. Responden en ~2 semanas según el anuncio.",
    created_at: daysAgoIso(9),
    updated_at: daysAgoIso(6),
    events: [
      { from_status: null, to_status: "por_aplicar", at: daysAgoIso(9) },
      { from_status: "por_aplicar", to_status: "aplicada", at: daysAgoIso(6) },
    ],
  },
  {
    id: "app-4",
    job_id: "job-mareas",
    company: "Grupo Mareas",
    title: "Ingeniero/a de Software Trainee",
    url: "https://grupomareas.pa/carreras/trainee-software",
    source: "Sitio de la empresa",
    status: "aplicada",
    match_score: 74,
    notes: "",
    created_at: daysAgoIso(12),
    updated_at: daysAgoIso(10),
    events: [
      { from_status: null, to_status: "por_aplicar", at: daysAgoIso(12) },
      { from_status: "por_aplicar", to_status: "aplicada", at: daysAgoIso(10) },
    ],
  },
  {
    id: "app-5",
    job_id: null,
    company: "Ferretería Central Digital",
    title: "Desarrollador/a WordPress",
    url: "https://www.konzerta.com/empleos/ferreteria-central",
    source: "Konzerta",
    status: "aplicada",
    match_score: 62,
    notes: "",
    created_at: daysAgoIso(16),
    updated_at: daysAgoIso(13),
    events: [
      { from_status: null, to_status: "por_aplicar", at: daysAgoIso(16) },
      { from_status: "por_aplicar", to_status: "aplicada", at: daysAgoIso(13) },
    ],
  },
  {
    id: "app-6",
    job_id: null,
    company: "Logiq Panamá",
    title: "Desarrollador/a Frontend Jr.",
    url: "https://www.linkedin.com/jobs/view/logiq-panama-frontend",
    source: "LinkedIn",
    status: "entrevista",
    match_score: 81,
    notes:
      "Entrevista técnica: martes 2 dic, 10:00 a. m. (videollamada). Repasar hooks y accesibilidad.",
    created_at: daysAgoIso(21),
    updated_at: daysAgoIso(5),
    events: [
      { from_status: null, to_status: "por_aplicar", at: daysAgoIso(21) },
      { from_status: "por_aplicar", to_status: "aplicada", at: daysAgoIso(19) },
      { from_status: "aplicada", to_status: "entrevista", at: daysAgoIso(5) },
    ],
  },
  {
    id: "app-7",
    job_id: "job-seguros",
    company: "Seguros Bahía",
    title: "Analista de Soporte de Aplicaciones",
    url: "https://www.konzerta.com/empleos/seguros-bahia-soporte",
    source: "Konzerta",
    status: "descartada",
    match_score: 58,
    notes: "Requiere turnos rotativos; no me conviene.",
    created_at: daysAgoIso(19),
    updated_at: daysAgoIso(16),
    events: [
      { from_status: null, to_status: "por_aplicar", at: daysAgoIso(19) },
      { from_status: "por_aplicar", to_status: "descartada", at: daysAgoIso(16) },
    ],
  },
];

interface DemoStore {
  hasCv: boolean;
  filename: string;
  versions: CvVersion[];
  profile: Profile;
  text: string;
  breakdown: AtsBreakdown;
  findings: Finding[];
  plan: PlanItem[];
  jobs: JobItem[];
  applications: ApplicationItem[];
  health: HealthResponse;
}

function createInitialDemoStore(): DemoStore {
  return {
    hasCv: true,
    filename: "CV_Daniela_Rios_2026.pdf",
    versions: [
      {
        id: "ver-3",
        number: 3,
        source: "edit",
        text: INITIAL_DEMO_TEXT,
        created_at: new Date().toISOString(),
        score: 68,
        band: "medio",
      },
      {
        id: "ver-2",
        number: 2,
        source: "edit",
        text: INITIAL_DEMO_TEXT,
        created_at: daysAgoIso(11),
        score: 61,
        band: "medio",
      },
      {
        id: "ver-1",
        number: 1,
        source: "upload",
        text: INITIAL_DEMO_TEXT,
        created_at: daysAgoIso(19),
        score: 52,
        band: "medio",
      },
    ],
    profile: structuredClone(INITIAL_DEMO_PROFILE),
    text: INITIAL_DEMO_TEXT,
    breakdown: structuredClone(INITIAL_BREAKDOWN),
    findings: structuredClone(INITIAL_FINDINGS),
    plan: structuredClone(INITIAL_PLAN),
    jobs: structuredClone(INITIAL_JOBS),
    applications: structuredClone(INITIAL_APPLICATIONS),
    health: {
      status: "ok",
      services: {
        api: "ok",
        db: "ok",
        mcp: "ok",
        crawler: "degraded",
        ai: "ok",
      },
      ai_cost_usd: {
        month: 0.84,
        limit: 5,
        requests: 23,
        breakdown: [
          { label: "Revisión adversarial del CV", requests: 6, cost: 0.61 },
          { label: "Compatibilidad con vacantes", requests: 14, cost: 0.19 },
          { label: "Lectura y estructura del CV", requests: 3, cost: 0.04 },
        ],
      },
    },
  };
}

let demoStore = createInitialDemoStore();
let usingDemoFallback = false;

export function isDemoMode(): boolean {
  return usingDemoFallback;
}

const API_BASE = "/api/v1";
const DEMO_ENABLED = import.meta.env.VITE_DEMO === "true";

export type FetchImpl = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export interface ApiFetchOptions {
  authEnabled?: boolean;
  tokenGetter?: (options?: { skipCache?: boolean }) => Promise<string | null>;
  fetchImpl?: FetchImpl;
  baseUrl?: string;
}

export function createApiFetch(options: ApiFetchOptions = {}) {
  const authEnabled = options.authEnabled ?? AUTH_ENABLED;
  const tokenGetter = options.tokenGetter ?? getAuthToken;
  const fetchImpl: FetchImpl =
    options.fetchImpl ?? ((input: RequestInfo | URL, init?: RequestInit) => globalThis.fetch(input, init));
  const baseUrl = options.baseUrl ?? API_BASE;

  return async function apiFetchImpl(path: string, init?: RequestInit): Promise<Response> {
    const isAbsolute = /^https?:\/\//i.test(path);
    const url = isAbsolute || path.startsWith(`${baseUrl}/`) || path === baseUrl
      ? path
      : `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;
    const apiPath = url.startsWith(baseUrl) ? url.slice(baseUrl.length) || "/" : path;
    const pathOnly = apiPath.split("?")[0];
    const isHealth = pathOnly === "/health";

    const headers = new Headers(init?.headers);
    if (authEnabled) {
      const token = await tokenGetter();
      if (!token && !isHealth) {
        throw new ApiError(401, "AUTH_TOKEN_MISSING", "No se pudo obtener el token de sesión. Reintenta.");
      }
      if (token) headers.set("Authorization", `Bearer ${token}`);
    }
    return fetchImpl(url, { ...init, headers });
  };
}

export const apiFetch: (path: string, init?: RequestInit) => Promise<Response> = createApiFetch();

async function requestJson<T>(
  path: string,
  init: RequestInit | undefined,
  fallback: () => T | Promise<T>
): Promise<T> {
  try {
    const res = await apiFetch(path, {
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
        ...(init?.headers ?? {}),
      },
    });

    if (res.status === 204) {
      usingDemoFallback = false;
      return undefined as T;
    }

    const contentType = res.headers.get("content-type") ?? "";
    if (!contentType.includes("application/json")) {
      if (DEMO_ENABLED) {
        usingDemoFallback = true;
        return await fallback();
      }
      throw new ApiError(
        res.status || 503,
        "API_UNAVAILABLE",
        "La API de Rumbo no respondió JSON. Verifica que el backend esté activo."
      );
    }

    const payload = await res.json();
    if (!res.ok) {
      const code = payload?.error?.code ?? "API_ERROR";
      const message = payload?.error?.message ?? "No se pudo completar la solicitud.";
      if (!DEMO_ENABLED || res.status < 500 || code !== "API_ERROR") {
        usingDemoFallback = false;
        const headerRetry = Number.parseInt(res.headers.get("retry-after") ?? "", 10);
        const bodyRetry = Number(payload?.error?.retry_after);
        const retryAfter =
          Number.isFinite(headerRetry) && headerRetry > 0
            ? headerRetry
            : Number.isFinite(bodyRetry) && bodyRetry > 0
              ? Math.ceil(bodyRetry)
              : undefined;
        throw new ApiError(res.status, code, message, retryAfter);
      }
      usingDemoFallback = true;
      return await fallback();
    }

    usingDemoFallback = false;
    return payload as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (DEMO_ENABLED) {
      usingDemoFallback = true;
      return await fallback();
    }
    throw new ApiError(
      503,
      "API_UNAVAILABLE",
      "No se pudo conectar con la API de Rumbo. Ningún cambio fue guardado."
    );
  }
}

type ServerProfile = import("@rumbo/shared").Profile & { low_confidence?: string[] };

function fromServerProfile(profile: ServerProfile | Profile): Profile {
  if ("links" in profile.contact) return profile as Profile;
  const source = profile as ServerProfile;
  return {
    contact: {
      name: source.contact.name ?? "",
      email: source.contact.email,
      phone: source.contact.phone,
      location: source.contact.location,
      links: [source.contact.linkedin, source.contact.github].filter((link): link is string => Boolean(link)),
    },
    summary: source.summary,
    experience: source.experience.map(({ startDate, endDate, ...item }) => ({ ...item, start: startDate, end: endDate })),
    education: source.education.map(({ startDate, endDate, ...item }) => ({ ...item, start: startDate, end: endDate })),
    skills: source.skills,
    languages: source.languages.map((name) => ({ name })),
    low_confidence: source.low_confidence ?? [],
    yearsExperience: source.yearsExperience,
  };
}

function toServerProfile(profile: Profile): ServerProfile {
  const [linkedin, github] = profile.contact.links;
  return {
    contact: {
      name: profile.contact.name,
      email: profile.contact.email,
      phone: profile.contact.phone,
      location: profile.contact.location,
      ...(linkedin ? { linkedin } : {}),
      ...(github ? { github } : {}),
    },
    summary: profile.summary ?? "",
    experience: profile.experience.map(({ start, end, ...item }) => ({ ...item, startDate: start ?? "", endDate: end ?? "" })),
    education: profile.education.map(({ start, end, ...item }) => ({ ...item, startDate: start ?? "", endDate: end ?? "" })),
    skills: profile.skills,
    languages: profile.languages.map(({ name }) => name),
    yearsExperience: profile.yearsExperience ?? 0,
  };
}

export const api = {
  async getHealth(): Promise<HealthResponse> {
    return requestJson<HealthResponse>("/health", { method: "GET" }, () =>
      structuredClone(demoStore.health)
    );
  },

  async getMe(): Promise<MeResponse> {
    return requestJson<MeResponse>("/me", { method: "GET" }, () => ({
      onboardingComplete: false,
      profile: null,
    }));
  },

  async completeOnboarding(input: OnboardingInput): Promise<MeResponse> {
    return requestJson<MeResponse>(
      "/me/onboarding",
      { method: "PUT", body: JSON.stringify(input) },
      () => ({
        onboardingComplete: true,
        profile: {
          displayName: input.displayName,
          stage: input.stage,
          targetRole: input.targetRole,
          modalities: [...input.modalities],
          location: input.location,
          onboardingCompletedAt: new Date().toISOString(),
        },
      })
    );
  },

  async uploadOnboardingCv(file: File): Promise<OnboardingCvResponse> {
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      throw new ApiError(415, "UNSUPPORTED_FORMAT", "Solo se admiten archivos PDF.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ApiError(413, "FILE_TOO_LARGE", "El archivo supera el límite máximo de 5 MB.");
    }
    const form = new FormData();
    form.append("file", file);
    return requestJson<OnboardingCvResponse>(
      "/onboarding/cv",
      { method: "POST", body: form },
      async () => {
        await new Promise((r) => setTimeout(r, 700));
        if (file.name.toLowerCase().includes("escaneado")) {
          throw new ApiError(
            422,
            "PDF_SCANNED",
            "Este PDF parece escaneado; sube uno con texto seleccionable."
          );
        }
        demoStore.hasCv = true;
        demoStore.filename = file.name || "CV_Daniela_Rios_2026.pdf";
        return {
          fileName: demoStore.filename,
          pages: 2,
          sizeBytes: file.size,
          status: "ready",
        };
      }
    );
  },

  async uploadCv(file: File, simulateScanned = false): Promise<UploadCvResponse> {
    if (simulateScanned) {
      throw new ApiError(
        422,
        "PDF_SCANNED",
        "Este PDF parece escaneado; sube uno con texto seleccionable."
      );
    }
    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      throw new ApiError(415, "UNSUPPORTED_FORMAT", "Solo se aceptan archivos en formato PDF.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new ApiError(413, "FILE_TOO_LARGE", "El archivo supera el límite máximo de 5 MB.");
    }

    const form = new FormData();
    form.append("file", file);

    return requestJson<UploadCvResponse>(
      "/cv",
      { method: "POST", body: form },
      async () => {
        await new Promise((r) => setTimeout(r, 900));
        if (file.name.toLowerCase().includes("escaneado")) {
          throw new ApiError(
            422,
            "PDF_SCANNED",
            "Este PDF parece escaneado; sube uno con texto seleccionable."
          );
        }
        demoStore.hasCv = true;
        demoStore.filename = file.name || "CV_Daniela_Rios_2026.pdf";
        const score = 68;
        const version: CvVersion = {
          id: `ver-${Date.now()}`,
          number: 1,
          source: "upload",
          created_at: new Date().toISOString(),
          score,
          band: bandFromScore(score),
        };
        return {
          cv: {
            id: "cv-demo",
            filename: demoStore.filename,
            uploaded_at: new Date().toISOString(),
          },
          version,
          profile: structuredClone(demoStore.profile),
          ats: { score, band: bandFromScore(score), label: "orientativo" },
          ai_ok: true,
          meta: {
            pages: 2,
            words: 412,
            sizeKb: Math.max(120, Math.round(file.size / 1024)),
          },
        };
      }
    );
  },

  async getCurrentCv(): Promise<CurrentCvResponse | null> {
    try {
      const result = await requestJson<Omit<CurrentCvResponse, "profile"> & { profile: ServerProfile | Profile | null }>(
        "/cv/current",
        { method: "GET" },
        () => {
          if (!demoStore.hasCv || demoStore.versions.length === 0) {
            throw new ApiError(404, "NO_ACTIVE_CV", "Aún no has subido un CV.");
          }
          const latest = demoStore.versions[0];
          const score = latest.score ?? 68;
          return {
            cv: { id: "cv-demo", filename: demoStore.filename },
            version: { ...latest, text: demoStore.text },
            profile: structuredClone(demoStore.profile),
            ats: {
              evaluation_id: `eval-${latest.id}`,
              score,
              band: bandFromScore(score),
              label: "orientativo",
            },
          };
        }
      );
      return { ...result, profile: result.profile ? fromServerProfile(result.profile) : null };
    } catch (err) {
      if (err instanceof ApiError && err.code === "NO_ACTIVE_CV") {
        return null;
      }
      throw err;
    }
  },

  async getVersions(): Promise<{ versions: CvVersion[] }> {
    return requestJson<{ versions: CvVersion[] }>(
      "/cv/versions",
      { method: "GET" },
      () => ({ versions: demoStore.hasCv ? structuredClone(demoStore.versions) : [] })
    );
  },

  async saveProfile(profile: Profile): Promise<{ version: CvVersion; profile: Profile }> {
    const collectStrings = (v: unknown): string =>
      typeof v === "string"
        ? v
        : Array.isArray(v)
          ? v.map(collectStrings).join("\n")
          : v && typeof v === "object"
            ? Object.values(v).map(collectStrings).join("\n")
            : "";
    if (hasPendingBrackets(collectStrings(profile))) {
      throw new ApiError(
        422,
        "UNRESOLVED_PLACEHOLDERS",
        "Reemplaza los datos entre [corchetes] con tu información real antes de guardar (BR-01)."
      );
    }
    const result = await requestJson<{ version: CvVersion; profile: ServerProfile | Profile }>(
      "/cv/current/profile",
      { method: "PATCH", body: JSON.stringify({ profile: toServerProfile(profile) }) },
      async () => {
        await new Promise((r) => setTimeout(r, 350));
        const nextNum = (demoStore.versions[0]?.number ?? 0) + 1;
        const currentScore = demoStore.versions[0]?.score ?? 68;
        const nextVer: CvVersion = {
          id: `ver-${nextNum}`,
          number: nextNum,
          source: "edit",
          created_at: new Date().toISOString(),
          score: currentScore,
          band: bandFromScore(currentScore),
        };
        demoStore.hasCv = true;
        demoStore.profile = structuredClone({ ...profile, low_confidence: [] });
        demoStore.versions = [nextVer, ...demoStore.versions];
        return { version: nextVer, profile: structuredClone(demoStore.profile) };
      }
    );
    return { ...result, profile: fromServerProfile(result.profile) };
  },

  async getEvaluation(evaluationId: string): Promise<EvaluationResponse> {
    return requestJson<EvaluationResponse>(
      `/evaluations/${encodeURIComponent(evaluationId)}`,
      { method: "GET" },
      async () => {
        const latest = demoStore.versions[0];
        const score = latest?.score ?? 68;
        const findings = structuredClone(demoStore.findings);
        const applied = findings.filter((f) => f.status === "aplicado").length;
        const discarded = findings.filter((f) => f.status === "descartado").length;
        return {
          evaluation: {
            id: evaluationId,
            cv_version_id: latest?.id ?? "ver-1",
            score,
            band: bandFromScore(score),
            label: "orientativo",
            breakdown: structuredClone(demoStore.breakdown),
            created_at: latest?.created_at ?? new Date().toISOString(),
          },
          analysis_mode: "ai",
          counts: {
            pending: findings.filter((f) => f.status === "abierto").length,
            high: findings.filter((f) => f.severity === "alta").length,
            medium: findings.filter((f) => f.severity === "media").length,
            applied,
            discarded,
            reviewed: applied + discarded,
            total: findings.length,
          },
          findings,
          plan: structuredClone(demoStore.plan),
          review: { ok: true, discarded_quotes: 0 },
        };
      }
    );
  },

  async evaluateVersion(versionId: string): Promise<EvaluationResponse> {
    return requestJson<EvaluationResponse>(
      `/cv/versions/${encodeURIComponent(versionId)}/evaluate`,
      { method: "POST" },
      async () => {
        await new Promise((r) => setTimeout(r, 500));
        const latest = demoStore.versions[0];
        const score = latest?.score ?? 68;
        const findings = structuredClone(demoStore.findings);
        const applied = findings.filter((f) => f.status === "aplicado").length;
        const discarded = findings.filter((f) => f.status === "descartado").length;
        return {
          evaluation: {
            id: `eval-${versionId}`,
            cv_version_id: versionId,
            score,
            band: bandFromScore(score),
            label: "orientativo",
            breakdown: structuredClone(demoStore.breakdown),
            created_at: latest?.created_at ?? new Date().toISOString(),
          },
          analysis_mode: "ai",
          counts: {
            pending: findings.filter((f) => f.status === "abierto").length,
            high: findings.filter((f) => f.severity === "alta").length,
            medium: findings.filter((f) => f.severity === "media").length,
            applied,
            discarded,
            reviewed: applied + discarded,
            total: findings.length,
          },
          findings,
          plan: structuredClone(demoStore.plan),
          review: { ok: true, discarded_quotes: 0 },
        };
      }
    );
  },

  async updateFindingStatus(
    findingId: string,
    status: FindingStatus
  ): Promise<{ finding: Finding }> {
    return requestJson<{ finding: Finding }>(
      `/findings/${encodeURIComponent(findingId)}`,
      { method: "PATCH", body: JSON.stringify({ status }) },
      () => {
        const idx = demoStore.findings.findIndex((f) => f.id === findingId);
        if (idx === -1) {
          throw new ApiError(404, "NOT_FOUND", "Hallazgo no encontrado.");
        }
        demoStore.findings[idx] = { ...demoStore.findings[idx], status };
        return { finding: structuredClone(demoStore.findings[idx]) };
      }
    );
  },

  async applyFinding(findingId: string, text: string): Promise<ApplyFindingResponse> {
    if (hasPendingBrackets(text)) {
      throw new ApiError(
        422,
        "PENDING_PLACEHOLDERS",
        "Completa lo que está entre [corchetes] con tus datos reales antes de guardar."
      );
    }
    return requestJson<ApplyFindingResponse>(
      `/findings/${encodeURIComponent(findingId)}/apply`,
      { method: "POST", body: JSON.stringify({ text }) },
      async () => {
        const currentFinding = demoStore.findings.find((f) => f.id === findingId);
        const baseText = demoStore.text;
        const updatedText =
          currentFinding && baseText.includes(currentFinding.quote)
            ? baseText.replace(currentFinding.quote, () => text)
            : `${baseText}\n${text}`;
        const updated = await api.updateCvText({
          text: updatedText,
          finding_id: findingId,
          applied_snippet: text,
        });
        return {
          version: updated.version,
          newVersion: updated.version.number,
          score: updated.ats.score,
          delta: updated.delta,
          categories: updated.ats.breakdown,
          ats: updated.ats,
        };
      }
    );
  },

  async updateCvText(payload: {
    text: string;
    finding_id?: string;
    applied_snippet?: string;
  }): Promise<UpdateTextResponse> {
    if (hasPendingBrackets(payload.text) || (payload.applied_snippet && hasPendingBrackets(payload.applied_snippet))) {
      throw new ApiError(
        422,
        "PENDING_PLACEHOLDERS",
        "Reemplaza lo que está entre [corchetes] con tus datos reales antes de guardar."
      );
    }

    return requestJson<UpdateTextResponse>(
      "/cv/current/text",
      {
        method: "PUT",
        body: JSON.stringify({ text: payload.text, finding_id: payload.finding_id }),
      },
      async () => {
        await new Promise((r) => setTimeout(r, 650));
        const prevScore = demoStore.versions[0]?.score ?? 68;
        let delta = 2;

        if (payload.finding_id) {
          const idx = demoStore.findings.findIndex((f) => f.id === payload.finding_id);
          if (idx !== -1) {
            const f = demoStore.findings[idx];
            delta = f.estimated_gain ?? 3;
            const nextNum = (demoStore.versions[0]?.number ?? 0) + 1;
            demoStore.findings[idx] = {
              ...f,
              status: "aplicado",
              applied_text: payload.applied_snippet ?? f.suggestion,
              applied_version: nextNum,
            };
            if (f.category && demoStore.breakdown[f.category]) {
              const part = demoStore.breakdown[f.category];
              demoStore.breakdown[f.category] = {
                ...part,
                points: Math.min(part.weight, part.points + delta),
              };
            }
          }
        }

        const newScore = Math.min(100, prevScore + delta);
        const nextNum = (demoStore.versions[0]?.number ?? 0) + 1;
        const nextVer: CvVersion = {
          id: `ver-${nextNum}`,
          number: nextNum,
          source: "edit",
          text: payload.text,
          created_at: new Date().toISOString(),
          score: newScore,
          band: bandFromScore(newScore),
        };
        demoStore.text = payload.text;
        demoStore.versions = [nextVer, ...demoStore.versions];

        return {
          version: nextVer,
          ats: {
            evaluation_id: `eval-${nextVer.id}`,
            score: newScore,
            band: bandFromScore(newScore),
            label: "orientativo",
            breakdown: structuredClone(demoStore.breakdown),
          },
          delta,
        };
      }
    );
  },

  async crawlJobs(query: string, location = "Panamá"): Promise<{
    run: {
      id: string;
      query: string;
      location: string;
      found: number;
      inserted: number;
      error: string | null;
    };
  }> {
    return requestJson(
      "/crawl",
      { method: "POST", body: JSON.stringify({ query, location }) },
      async () => {
        await new Promise((r) => setTimeout(r, 900));
        return {
          run: {
            id: `run-${Date.now()}`,
            query,
            location,
            found: demoStore.jobs.length,
            inserted: 0,
            error: null,
          },
        };
      }
    );
  },

  async getJobs(params?: {
    sort?: "score" | "date";
    min_score?: number;
    modality?: Modality;
  }): Promise<{ jobs: JobItem[] }> {
    const qs = new URLSearchParams();
    if (params?.sort) qs.set("sort", params.sort);
    if (params?.min_score !== undefined) qs.set("min_score", String(params.min_score));
    if (params?.modality) qs.set("modality", params.modality);
    const suffix = qs.toString() ? `?${qs.toString()}` : "";

    return requestJson<{ jobs: JobItem[] }>(
      `/jobs${suffix}`,
      { method: "GET" },
      () => {
        let list = structuredClone(demoStore.jobs);
        if (params?.min_score) {
          list = list.filter((j) => (j.match?.score ?? 0) >= params.min_score!);
        }
        if (params?.modality) {
          list = list.filter((j) => j.modality === params.modality);
        }
        list.sort((a, b) =>
          params?.sort === "date"
            ? new Date(b.posted_at ?? 0).getTime() - new Date(a.posted_at ?? 0).getTime()
            : (b.match?.score ?? 0) - (a.match?.score ?? 0)
        );
        return { jobs: list };
      }
    );
  },

  async createManualJob(input: {
    title: string;
    company: string;
    url?: string;
    location?: string;
    modality?: Modality;
    description: string;
  }): Promise<{ job: JobItem }> {
    return requestJson<{ job: JobItem }>(
      "/jobs/manual",
      { method: "POST", body: JSON.stringify(input) },
      async () => {
        await new Promise((r) => setTimeout(r, 450));
        const descLower = input.description.toLowerCase();
        const skillHits = demoStore.profile.skills.filter((s) =>
          descLower.includes(s.toLowerCase())
        );
        const skillPts = Math.min(60, Math.max(24, skillHits.length * 12));
        const simPts = 14;
        const locPts =
          (input.location ?? "Panamá").toLowerCase().includes("panam") ||
          input.modality === "remoto"
            ? 10
            : 4;
        const expPts = 8;
        const total = Math.min(98, skillPts + simPts + locPts + expPts);

        const job: JobItem = {
          id: `job-manual-${Date.now()}`,
          url: input.url?.trim() || "https://example.com/vacante-manual",
          title: input.title.trim(),
          company: input.company.trim(),
          location: input.location?.trim() || "Ciudad de Panamá",
          modality: input.modality ?? "hibrido",
          source: "Vacante pegada",
          posted_at: new Date().toISOString(),
          description: input.description.trim(),
          match: {
            score: total,
            breakdown: {
              skills: { points: skillPts, weight: 60 },
              similarity: { points: simPts, weight: 20 },
              location: { points: locPts, weight: 10 },
              experience: { points: expPts, weight: 10 },
            },
            explanation: {
              matches: (skillHits.length > 0 ? skillHits : ["React", "TypeScript", "Git"])
                .slice(0, 3)
                .map((s) => ({ skill: s, reason: "Presente en tu perfil activo." })),
              gaps: [
                {
                  skill: "Requisitos específicos del anuncio",
                  reason: "Revisa el detalle para confirmar experiencia exacta.",
                },
              ],
            },
            skills_pending: false,
          },
        };
        demoStore.jobs = [job, ...demoStore.jobs];
        return { job };
      }
    );
  },

  async explainJob(jobId: string): Promise<{ explanation: MatchExplanation }> {
    return requestJson<{ explanation: MatchExplanation }>(
      `/jobs/${encodeURIComponent(jobId)}/explain`,
      { method: "POST" },
      () => {
        const job = demoStore.jobs.find((j) => j.id === jobId);
        if (!job) throw new ApiError(404, "NOT_FOUND", "Vacante no encontrada.");
        return {
          explanation: job.match?.explanation ?? {
            matches: [
              { skill: "React", reason: "Presente en tu experiencia reciente." },
              { skill: "TypeScript", reason: "Incluido en tu perfil." },
              { skill: "Git", reason: "Incluido en tus habilidades." },
            ],
            gaps: [{ skill: "Pruebas automatizadas", reason: "No figura explícitamente en tu CV." }],
          },
        };
      }
    );
  },

  async getApplications(): Promise<ApplicationsResponse> {
    return requestJson<ApplicationsResponse>(
      "/applications",
      { method: "GET" },
      () => {
        const columns: Record<AppStatus, ApplicationItem[]> = {
          por_aplicar: [],
          aplicada: [],
          entrevista: [],
          descartada: [],
        };
        for (const app of demoStore.applications) {
          columns[app.status].push(structuredClone(app));
        }
        return { columns };
      }
    );
  },

  async createApplication(
    input:
      | { job_id: string }
      | { company: string; title: string; url?: string; notes?: string }
  ): Promise<{ application: ApplicationItem; events: ApplicationEvent[] }> {
    return requestJson(
      "/applications",
      { method: "POST", body: JSON.stringify(input) },
      () => {
        const now = new Date().toISOString();
        const ev: ApplicationEvent = { from_status: null, to_status: "por_aplicar", at: now };
        let app: ApplicationItem;

        if ("job_id" in input) {
          const job = demoStore.jobs.find((j) => j.id === input.job_id);
          if (!job) throw new ApiError(404, "NOT_FOUND", "Vacante no encontrada.");
          app = {
            id: `app-${Date.now()}`,
            job_id: job.id,
            company: job.company,
            title: job.title,
            url: job.url,
            source: job.source,
            status: "por_aplicar",
            match_score: job.match?.score ?? null,
            notes: "",
            created_at: now,
            updated_at: now,
            events: [ev],
          };
        } else {
          app = {
            id: `app-${Date.now()}`,
            job_id: null,
            company: input.company.trim(),
            title: input.title.trim(),
            url: input.url?.trim() || null,
            source: "enlace propio",
            status: "por_aplicar",
            match_score: null,
            notes: input.notes?.trim() ?? "",
            created_at: now,
            updated_at: now,
            events: [ev],
          };
        }

        demoStore.applications = [app, ...demoStore.applications];
        return { application: structuredClone(app), events: [ev] };
      }
    );
  },

  async updateApplication(
    id: string,
    patch: { status?: AppStatus; notes?: string }
  ): Promise<{ application: ApplicationItem; events: ApplicationEvent[] }> {
    return requestJson(
      `/applications/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(patch) },
      () => {
        const idx = demoStore.applications.findIndex((a) => a.id === id);
        if (idx === -1) throw new ApiError(404, "NOT_FOUND", "Postulación no encontrada.");
        const prev = demoStore.applications[idx];
        const now = new Date().toISOString();
        const events = [...(prev.events ?? [])];
        if (patch.status && patch.status !== prev.status) {
          events.push({ from_status: prev.status, to_status: patch.status, at: now });
        }
        const updated: ApplicationItem = {
          ...prev,
          status: patch.status ?? prev.status,
          notes: patch.notes !== undefined ? patch.notes : prev.notes,
          updated_at: now,
          events,
        };
        demoStore.applications[idx] = updated;
        return { application: structuredClone(updated), events };
      }
    );
  },

  async deleteAllData(): Promise<void> {
    await requestJson<void>(
      "/me/data",
      { method: "DELETE", body: JSON.stringify({ confirm: "BORRAR" }) },
      () => {
        demoStore = {
          ...createInitialDemoStore(),
          hasCv: false,
          filename: "",
          versions: [],
          findings: [],
          plan: [],
          applications: [],
        };
      }
    );
  },
};
