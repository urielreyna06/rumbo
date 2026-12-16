import { z } from "zod";
export * from "./mcpAuth";

const ContactSchema = z.object({
  name: z.string().optional(),
  email: z.email().optional(),
  phone: z.string().optional(),
  location: z.string().optional(),
  linkedin: z.url().optional(),
  github: z.url().optional(),
});

const ExperienceSchema = z.object({
  title: z.string(), company: z.string(), startDate: z.string(), endDate: z.string(), bullets: z.array(z.string()),
});

const EducationSchema = z.object({
  institution: z.string(), degree: z.string(), startDate: z.string(), endDate: z.string(),
});

export const ProfileSchema = z.object({
  contact: ContactSchema,
  summary: z.string(),
  experience: z.array(ExperienceSchema),
  education: z.array(EducationSchema),
  skills: z.array(z.string()),
  languages: z.array(z.string()),
  yearsExperience: z.number().nonnegative(),
});
export type Profile = z.infer<typeof ProfileSchema>;

const ScorePartSchema = z.object({ points: z.number().min(0), weight: z.number().positive() });
export const AtsEvaluationSchema = z.object({
  score: z.number().int().min(0).max(100),
  band: z.enum(["Bajo", "Medio", "Bueno", "Competitivo"]),
  breakdown: z.object({
    readability: ScorePartSchema, sections: ScorePartSchema, contact: ScorePartSchema,
    quantified: ScorePartSchema, action_verbs: ScorePartSchema, dates: ScorePartSchema,
    skills: ScorePartSchema, length: ScorePartSchema,
  }),
});
export type AtsEvaluation = z.infer<typeof AtsEvaluationSchema>;

export const FindingSchema = z.object({
  id: z.uuid().optional(), evaluationId: z.uuid().optional(),
  dimension: z.enum(["claridad", "evidencia", "coherencia", "enfoque"]),
  severity: z.enum(["alta", "media", "baja"]),
  summary: z.string().min(1).max(90).optional(),
  quote: z.string().min(1), problem: z.string().min(1), suggestion: z.string().min(1),
  status: z.enum(["abierto", "aplicado", "descartado"]).default("abierto"),
});
export type Finding = z.infer<typeof FindingSchema>;

export const JobSchema = z.object({
  id: z.uuid().optional(), url: z.string().min(1), title: z.string().min(1),
  company: z.string().min(1), location: z.string().nullable(),
  modality: z.enum(["presencial", "hibrido", "remoto"]).nullable(),
  description: z.string(), requiredSkills: z.array(z.string()).nullable(),
  requiredYears: z.number().nonnegative().optional(), source: z.string(),
  postedAt: z.iso.datetime().nullable().optional(), fetchedAt: z.iso.datetime().optional(),
});
export type Job = z.infer<typeof JobSchema>;

export const MatchExplanationSchema = z.object({
  matches: z.array(z.object({ skill: z.string().min(1), reason: z.string().min(1) })).length(3),
  gaps: z.array(z.object({ skill: z.string().min(1), reason: z.string().min(1) })).max(3),
});
export type MatchExplanation = z.infer<typeof MatchExplanationSchema>;

export const JobMatchSchema = z.object({
  score: z.number().int().min(0).max(100), skillsPending: z.boolean(),
  breakdown: z.object({ skills: ScorePartSchema, similarity: ScorePartSchema,
    location: ScorePartSchema, experience: ScorePartSchema }),
  explanation: MatchExplanationSchema.nullable().optional(),
});
export type JobMatch = z.infer<typeof JobMatchSchema>;

export const ApplicationStatusSchema = z.enum(["por_aplicar", "aplicada", "entrevista", "descartada"]);
export type ApplicationStatus = z.infer<typeof ApplicationStatusSchema>;
export const ApplicationSchema = z.object({
  id: z.uuid().optional(), jobId: z.uuid().nullable().optional(),
  company: z.string().min(1), title: z.string().min(1), url: z.string().nullable().optional(),
  status: ApplicationStatusSchema, notes: z.string().nullable().optional(),
  createdAt: z.iso.datetime().optional(), updatedAt: z.iso.datetime().optional(),
});
export type Application = z.infer<typeof ApplicationSchema>;

export const ApiErrorSchema = z.object({ error: z.object({ code: z.string(), message: z.string() }) });
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const CrawlRequestSchema = z.object({
  query: z.string().trim().min(1), location: z.string().trim().min(1).default("Panamá"),
});
export type CrawlRequest = z.infer<typeof CrawlRequestSchema>;

export const OnboardingStageSchema = z.enum(["estudiante", "egresado", "junior", "cambio"]);
export type OnboardingStage = z.infer<typeof OnboardingStageSchema>;

export const ModalitySchema = z.enum(["presencial", "hibrido", "remoto"]);

export const OnboardingInputSchema = z.object({
  displayName: z.string().trim().min(1).max(80),
  stage: OnboardingStageSchema,
  targetRole: z.string().trim().min(2).max(120),
  modalities: z.array(ModalitySchema).min(1),
  location: z.string().trim().min(2).max(80),
  acks: z.object({
    scoreIsIndicative: z.literal(true),
    userDecides: z.literal(true),
  }),
  requireCv: z.boolean().optional(),
});
export type OnboardingInput = z.infer<typeof OnboardingInputSchema>;

export const OnboardingCvResponseSchema = z.object({
  fileName: z.string(),
  pages: z.number().int().positive(),
  sizeBytes: z.number().int().nonnegative(),
  status: z.literal("ready"),
});
export type OnboardingCvResponse = z.infer<typeof OnboardingCvResponseSchema>;

export const EvaluationCountsSchema = z.object({
  pending: z.number().int().nonnegative(),
  high: z.number().int().nonnegative(),
  medium: z.number().int().nonnegative(),
  applied: z.number().int().nonnegative(),
  discarded: z.number().int().nonnegative(),
  reviewed: z.number().int().nonnegative(),
  total: z.number().int().nonnegative(),
});
export type EvaluationCounts = z.infer<typeof EvaluationCountsSchema>;

export const UserProfileViewSchema = z.object({
  displayName: z.string(),
  stage: OnboardingStageSchema,
  targetRole: z.string(),
  modalities: z.array(ModalitySchema),
  location: z.string(),
  onboardingCompletedAt: z.string().nullable(),
});
export type UserProfileView = z.infer<typeof UserProfileViewSchema>;

export const MeResponseSchema = z.object({
  onboardingComplete: z.boolean(),
  profile: UserProfileViewSchema.nullable(),
});
export type MeResponse = z.infer<typeof MeResponseSchema>;
