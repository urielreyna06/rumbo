export type InterviewLanguage = "es" | "en";
export interface InterviewQuestion {
  id: string;
  type: "technical" | "behavioral";
  focus_skill?: string;
  prompt: string;
}
export interface InterviewTurn {
  question_id: string;
  answer: string;
  score_0_10: number;
  star: { situation: boolean; task: boolean; action: boolean; result: boolean };
  feedback: string;
  suggestion: string;
  answered_at: string;
}
export interface InterviewSession {
  userId?: string;
  id: string;
  application_id: string;
  job_id: string | null;
  cv_version_id: string | null;
  language: InterviewLanguage;
  questions: InterviewQuestion[];
  turns: InterviewTurn[];
  created_at: string;
}
export interface InterviewSessionInput {
  applicationId: string;
  jobId?: string | null | undefined;
  cvVersionId?: string | null | undefined;
  roleTitle: string;
  company: string;
  language: InterviewLanguage;
  matchedSkills?: string[] | undefined;
  gapSkills?: string[] | undefined;
}
export interface InterviewSessionRequest {
  application_id: string;
  job_id?: string | null;
  cv_version_id?: string | null;
  role_title: string;
  company: string;
  language: InterviewLanguage;
  matched_skills?: string[];
  gap_skills?: string[];
}

const clean = (value: string) => value.trim().replace(/\s+/g, " ");

export function generateInterviewQuestions(input: {
  roleTitle: string; company: string; language: InterviewLanguage;
  matchedSkills: string[]; gapSkills: string[];
}): InterviewQuestion[] {
  const role = clean(input.roleTitle);
  const company = clean(input.company);
  if (!role || !company || !["es", "en"].includes(input.language)) {
    throw new Error("Se requiere puesto, empresa e idioma válido para crear la entrevista.");
  }
  const matched = [...new Set(input.matchedSkills.map(clean).filter(Boolean))];
  const gaps = [...new Set(input.gapSkills.map(clean).filter(Boolean))].filter((skill) => !matched.includes(skill));
  const focus = [matched[0], matched[1] ?? gaps[0], gaps[0] ?? matched[2]];
  const skill = (index: number) => focus[index] || (input.language === "es" ? `las responsabilidades de ${role}` : `the responsibilities of ${role}`);
  const es = input.language === "es";
  return [
    { id: "q1", type: "technical", ...(focus[0] ? { focus_skill: focus[0] } : {}), prompt: es
      ? `Para ${role} en ${company}, explica una solución real que construiste con ${skill(0)}. ¿Qué decisión técnica tomaste y cómo mediste el resultado?`
      : `For the ${role} role at ${company}, explain a real solution you built with ${skill(0)}. What technical decision did you make and how did you measure the outcome?` },
    { id: "q2", type: "technical", ...(focus[1] ? { focus_skill: focus[1] } : {}), prompt: es
      ? `En ${company}, ¿cómo resolverías un problema propio de ${role} usando ${skill(1)}? Describe pasos, riesgos y una forma de comprobar que funciona.`
      : `At ${company}, how would you solve a ${role} problem using ${skill(1)}? Describe steps, risks, and how you would verify it works.` },
    { id: "q3", type: "technical", ...(focus[2] ? { focus_skill: focus[2] } : {}), prompt: es
      ? `Si ${company} necesitara ${skill(2)} para el puesto de ${role}, ¿qué sabes ya y qué validarías antes de implementarlo? Da un ejemplo verificable sin atribuirte experiencia que no tienes.`
      : `If ${company} needed ${skill(2)} for the ${role} role, what do you already know and what would you validate before implementing it? Give a verifiable example without claiming experience you do not have.` },
    { id: "q4", type: "behavioral", prompt: es
      ? `Para el equipo de ${company}, cuenta una situación en la que colaboraste ante un desacuerdo relacionado con ${role}. Ordena la respuesta en situación, tarea, acción y resultado.`
      : `For the team at ${company}, describe a time you handled a disagreement related to ${role}. Structure your answer as situation, task, action, and result.` },
    { id: "q5", type: "behavioral", prompt: es
      ? `Como ${role} en ${company}, ¿cómo explicarías un error o plazo difícil que viviste? Describe situación, tarea, acción propia y resultado comprobable.`
      : `As a ${role} at ${company}, how would you explain a mistake or difficult deadline you faced? Describe the situation, task, your own action, and a verifiable result.` },
  ];
}

export function evaluateInterviewAnswer(input: {
  question: InterviewQuestion; answer: string; language: InterviewLanguage;
}): InterviewTurn {
  const answer = clean(input.answer);
  if (!answer) throw new Error("La respuesta no puede estar vacía.");
  const words = answer.split(/\s+/).length;
  const star = {
    situation: /\b(situaci[oó]n|situation|contexto|context|cuando|when)\b/i.test(answer),
    task: /\b(tarea|task|objetivo|goal|deb[ií]a|needed)\b/i.test(answer),
    action: /\b(acci[oó]n|action|implement[eé]|implemented|hice|built|organic[eé]|organized)\b/i.test(answer),
    result: /\b(resultado|result|logr[eé]|achieved|reduje|reduced|aument[eé]|increased)\b/i.test(answer),
  };
  const metrics = /\b\d+(?:[.,]\d+)?\s*(?:%|por ciento\b|percent\b|meses?\b|months?\b|d[ií]as?\b|days?\b|horas?\b|hours?\b|usuarios?\b|users?\b)/i.test(answer);
  const evidence = /\b(por ejemplo|for example|med[ií]|measured|datos|data|pruebas|tests|evidencia|evidence)\b/i.test(answer);
  const score = Math.min(10, (words >= 15 ? 2 : words >= 7 ? 1 : 0) +
    Object.values(star).filter(Boolean).length + (metrics ? 2 : 0) + (evidence ? 1 : 0) + (words >= 30 ? 1 : 0));
  const missing = (Object.entries(star) as [keyof typeof star, boolean][]).filter(([, present]) => !present).map(([part]) => part);
  const es = input.language === "es";
  const feedback = es
    ? `Claridad: ${words >= 15 ? "suficiente" : "amplía la explicación"}. Evidencia: ${metrics ? "incluyes una cifra" : "faltan cifras verificables"}. STAR: ${4 - missing.length}/4 partes identificables.`
    : `Clarity: ${words >= 15 ? "sufficient" : "expand your explanation"}. Evidence: ${metrics ? "a metric is present" : "add verifiable metrics"}. STAR: ${4 - missing.length}/4 identifiable parts.`;
  const suggestion = es
    ? `Añade ${missing.length ? missing.join(", ") : "un detalle de tu acción"} y ${metrics ? "explica cómo mediste esa cifra" : "una cifra real si la tienes"}; evita inventar datos.`
    : `Add ${missing.length ? missing.join(", ") : "a detail about your action"} and ${metrics ? "explain how you measured that figure" : "a real metric if you have one"}; do not invent details.`;
  return { question_id: input.question.id, answer, score_0_10: score, star, feedback, suggestion, answered_at: new Date().toISOString() };
}

export function createInterviewService() {
  const sessions = new Map<string, InterviewSession>();
  const copy = (session: InterviewSession) => structuredClone(session);
  return {
    createSession(input: InterviewSessionInput | InterviewSessionRequest, userId = "local"): InterviewSession {
      const normalized: InterviewSessionInput = "applicationId" in input ? input : {
        applicationId: input.application_id, jobId: input.job_id, cvVersionId: input.cv_version_id,
        roleTitle: input.role_title, company: input.company, language: input.language,
        matchedSkills: input.matched_skills, gapSkills: input.gap_skills,
      };
      if (!normalized.applicationId || !clean(normalized.applicationId)) throw new Error("Se requiere una postulación.");
      const session: InterviewSession = {
        id: crypto.randomUUID(), userId, application_id: normalized.applicationId,
        job_id: normalized.jobId ?? null, cv_version_id: normalized.cvVersionId ?? null,
        language: normalized.language,
        questions: generateInterviewQuestions({ ...normalized, matchedSkills: normalized.matchedSkills ?? [], gapSkills: normalized.gapSkills ?? [] }),
        turns: [], created_at: new Date().toISOString(),
      };
      sessions.set(session.id, session);
      return copy(session);
    },
    getSession(id: string, userId = "local"): InterviewSession | null {
      const session = sessions.get(id);
      return session && (session.userId ?? "local") === userId ? copy(session) : null;
    },
    submitAnswer(id: string, questionId: string, answer: string, userId = "local"): InterviewTurn {
      const session = this.getSession(id, userId);
      if (!session) throw new Error("Sesión de entrevista no encontrada.");
      const question = session.questions.find((item) => item.id === questionId);
      if (!question) throw new Error("Pregunta no encontrada en esta sesión.");
      if (session.turns.some((turn) => turn.question_id === questionId)) throw new Error("Esta pregunta ya fue respondida.");
      const turn = evaluateInterviewAnswer({ question, answer, language: session.language });
      sessions.set(id, { ...session, turns: [...session.turns, turn] });
      return structuredClone(turn);
    },
    clear(userId?: string): void {
      if (!userId) sessions.clear();
      else for (const [id, session] of sessions) if ((session.userId ?? "local") === userId) sessions.delete(id);
    },
  };
}
