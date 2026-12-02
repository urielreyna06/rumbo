import { describe, expect, test } from "bun:test";
import { createInterviewService, generateInterviewQuestions } from "../src/services/interview";

const base = {
  applicationId: "app-1",
  jobId: "job-1",
  cvVersionId: "cv-1",
  roleTitle: "Desarrollador Fullstack",
  company: "CanalTech",
  matchedSkills: ["TypeScript", "React"],
  gapSkills: ["PostgreSQL"],
};

describe("simulador de entrevistas", () => {
  for (const language of ["es", "en"] as const) {
    test(`genera cinco preguntas contextualizadas en ${language}`, () => {
      const questions = generateInterviewQuestions({ ...base, language });
      expect(questions).toHaveLength(5);
      expect(questions.filter((q) => q.type === "technical")).toHaveLength(3);
      expect(questions.filter((q) => q.type === "behavioral")).toHaveLength(2);
      expect(questions.filter((q) => q.type === "technical").map((q) => q.focus_skill)).toEqual(["TypeScript", "React", "PostgreSQL"]);
      expect(questions.every((q) => q.prompt.includes(base.company) || q.prompt.includes(base.roleTitle))).toBe(true);
      const service = createInterviewService();
      expect(service.createSession({ ...base, language }).questions).toEqual(questions);
    });
  }

  test("respuesta STAR con métrica supera una respuesta vaga y conserva turnos", () => {
    const service = createInterviewService();
    const session = service.createSession({ ...base, language: "es" });
    const vague = service.submitAnswer(session.id, session.questions[0]!.id, "Hice cosas.");
    const concrete = service.submitAnswer(session.id, session.questions[1]!.id,
      "Situación: el equipo tenía errores. Tarea: reducir fallos. Acción: implementé pruebas en React. Resultado: reduje los fallos 35% en 3 meses.");
    expect(concrete.score_0_10).toBeGreaterThan(vague.score_0_10);
    expect(Object.values(concrete.star).every(Boolean)).toBe(true);
    expect(service.getSession(session.id)?.turns).toEqual([vague, concrete]);
    expect(() => service.submitAnswer(session.id, "unknown", "respuesta")).toThrow();
  });

  test("acepta el cuerpo JSON de la interfaz sin adaptar nombres", () => {
    const session = createInterviewService().createSession({
      application_id: "app-1", job_id: "job-1", role_title: "Desarrollador Fullstack",
      company: "CanalTech", language: "en", matched_skills: ["TypeScript"],
    });
    expect(session.application_id).toBe("app-1");
    expect(session.questions[0]?.focus_skill).toBe("TypeScript");
  });
});
