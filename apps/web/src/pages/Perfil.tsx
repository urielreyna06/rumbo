import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { appPath } from "../lib/routes";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Check } from "lucide-react";
import { type Profile, api } from "../lib/api";
import { downloadPortfolioHtml } from "../lib/exportHtml";
import { CvExportModal } from "../components/CvExportModal";
import { Button, InlineAlert, Skeleton, SkillChip } from "../components/ui";
import { EnglishCvModal } from "../components/EnglishCvModal";
import { fieldLabelFor } from "../lib/fieldLabels";

const LOW_CONF_HINTS: Record<string, { short: string; detail: string }> = {
  "contact.phone": {
    short: "Teléfono sin código de país",
    detail: "Revisa este dato: falta el código de país (+507).",
  },
  "experience[1].end": {
    short: "Fechas de la pasantía en otro formato",
    detail: "Revisa este dato: el formato no coincide con el resto del CV.",
  },
  "education[0].end": {
    short: "Fecha de graduación",
    detail: "Revisa este dato: ¿ya te graduaste? Si no, indica “(esperado)”.",
  },
  "languages[1].level": {
    short: "Nivel de inglés deducido",
    detail: "Revisa este dato: tu CV dice “intermedio-avanzado”; lo tradujimos a B2.",
  },
};

function formatShortDate(iso: string, isUpload: boolean): string {
  try {
    const d = new Date(iso);
    const fmt = d.toLocaleDateString("es-PA", { day: "numeric", month: "short" });
    return isUpload ? `${fmt} · PDF original` : fmt;
  } catch {
    return iso;
  }
}

export function Perfil() {
  const queryClient = useQueryClient();
  const { data: currentCv, isLoading } = useQuery({
    queryKey: ["cv-current"],
    queryFn: () => api.getCurrentCv(),
  });
  const { data: versionsData } = useQuery({
    queryKey: ["cv-versions"],
    queryFn: () => api.getVersions(),
  });
  const { data: me } = useQuery({ queryKey: ["me"], queryFn: () => api.getMe() });

  const [draft, setDraft] = useState<Profile | null>(null);
  const [dirty, setDirty] = useState(false);
  const [savedVersion, setSavedVersion] = useState<number | null>(null);
  const [newSkill, setNewSkill] = useState("");
  const [englishOpen, setEnglishOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    if (currentCv?.profile && !dirty) {
      setDraft(structuredClone(currentCv.profile));
    }
  }, [currentCv, dirty]);

  const saveMutation = useMutation({
    mutationFn: (profile: Profile) => api.saveProfile(profile),
    onSuccess: (res) => {
      setDraft(structuredClone(res.profile));
      setDirty(false);
      setSavedVersion(res.version.number);
      queryClient.invalidateQueries({ queryKey: ["cv-current"] });
      queryClient.invalidateQueries({ queryKey: ["cv-versions"] });
    },
  });

  if (isLoading) {
    return (
      <main className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 flex flex-col gap-5">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-72 w-full" />
      </main>
    );
  }

  if (!currentCv || !draft) {
    return (
      <main className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-10">
        <InlineAlert
          tone="info"
          title="Todavía no hay un CV activo"
          action={
            <Link
              to={appPath("/")}
              className="inline-flex items-center h-10 px-4 rounded-[8px] bg-accent text-on-accent text-[14px] font-semibold no-underline"
            >
              Subir PDF
            </Link>
          }
        >
          Sube tu CV en Inicio para extraer tu perfil y revisarlo aquí.
        </InlineAlert>
      </main>
    );
  }

  const currentVerNum = currentCv.version.number;
  const nextVerNum = currentVerNum + 1;
  const lowConfSet = new Set(draft.low_confidence ?? []);
  const versions = versionsData?.versions ?? [];

  function updateDraft(updater: (prev: Profile) => Profile) {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
    setSavedVersion(null);
  }

  function discardAll() {
    if (currentCv?.profile) {
      setDraft(structuredClone(currentCv.profile));
    }
    setDirty(false);
    setNewSkill("");
  }

  function focusField(path: string) {
    const info = fieldLabelFor(path);
    const target =
      document.getElementById(info.targetId) ?? document.getElementById(info.sectionId);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    if (target instanceof HTMLElement) {
      window.setTimeout(() => target.focus({ preventScroll: true }), 250);
    }
  }

  function addSkill() {
    const trimmed = newSkill.trim();
    if (!trimmed || !draft || draft.skills.includes(trimmed)) return;
    updateDraft((p) => ({ ...p, skills: [...p.skills, trimmed] }));
    setNewSkill("");
  }

  const inputCls =
    "w-full rounded-[8px] border border-line bg-surface px-3 py-2 text-[14px] text-ink";
  const warnInputCls =
    "w-full rounded-[8px] border border-sev-mid bg-sev-mid-soft px-3 py-2 text-[14px] text-ink";

  return (
    <main id="perfil" className="w-full max-w-[1200px] mx-auto px-5 sm:px-8 py-8 pb-14 flex flex-col gap-6">
      <div className="flex justify-between items-end gap-4 flex-wrap">
        <div>
          <h1 className="m-0 text-[28px] leading-[36px] font-semibold text-ink">Perfil</h1>
          <p className="m-0 mt-1 text-[14px] text-ink-2">
            Lo que leímos de tu PDF. Corrige lo necesario y guarda una versión nueva.
          </p>
        </div>

        <div className="flex gap-2.5 items-center flex-wrap">
          {dirty && (
            <>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 text-[13px] text-sev-mid font-medium"
              >
                <span className="w-2 h-2 rounded-full bg-sev-mid" aria-hidden="true" />
                Cambios sin guardar
              </span>
              <Button variant="secondary" onClick={discardAll} disabled={saveMutation.isPending}>
                Descartar cambios
              </Button>
            </>
          )}
          <Button variant="secondary" onClick={() => setEnglishOpen(true)}>
            Versión en inglés (EN)
          </Button>
          <Button variant="secondary" onClick={() => setExportOpen(true)}>
            Regenerar / PDF
          </Button>
          <Button variant="secondary" onClick={() => downloadPortfolioHtml(draft)}>
            Portafolio HTML
          </Button>
          <Button
            onClick={() => saveMutation.mutate(draft)}
            disabled={!dirty || saveMutation.isPending}
          >
            {saveMutation.isPending ? "Guardando…" : `Guardar versión v${nextVerNum}`}
          </Button>
        </div>
      </div>

      {savedVersion !== null && (
        <div
          role="status"
          className="flex gap-2.5 items-center px-4 py-3 rounded-[10px] bg-ok-soft text-ok text-[14px] font-medium"
        >
          <Check className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
          <span>
            Guardaste la v{savedVersion}.{" "}
            <Link to={appPath("/evaluacion")} className="text-ok font-semibold underline">
              Ver su evaluación
            </Link>
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-6 items-start">
        <div className="flex-[999_1_560px] min-w-0 flex flex-col gap-5">
          {/* Contacto */}
          <section
            id="contacto"
            tabIndex={-1}
            aria-labelledby="t-c"
            className="flex flex-col gap-4 p-6 rounded-[14px] border border-line bg-surface"
          >
            <h2 id="t-c" className="m-0 text-[16px] font-semibold text-ink">
              Contacto
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-nom" className="text-[13px] font-medium text-ink-2">
                  Nombre completo
                </label>
                <input
                  id="c-nom"
                  className={inputCls}
                  placeholder="Ej. Ana María Gómez"
                  value={draft.contact.name}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, contact: { ...p.contact, name: e.target.value } }))
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-mail" className="text-[13px] font-medium text-ink-2">
                  Correo electrónico
                </label>
                <input
                  id="c-mail"
                  type="email"
                  className={inputCls}
                  placeholder="nombre@correo.com"
                  value={draft.contact.email ?? ""}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, contact: { ...p.contact, email: e.target.value } }))
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-tel" className="text-[13px] font-medium text-ink-2">
                  Teléfono
                </label>
                <input
                  id="c-tel"
                  className={lowConfSet.has("contact.phone") ? warnInputCls : inputCls}
                  placeholder="+507 6000-0000"
                  value={draft.contact.phone ?? ""}
                  aria-describedby={lowConfSet.has("contact.phone") ? "w-tel" : undefined}
                  onChange={(e) =>
                    updateDraft((p) => ({ ...p, contact: { ...p.contact, phone: e.target.value } }))
                  }
                />
                {lowConfSet.has("contact.phone") && (
                  <span id="w-tel" className="flex gap-1.5 items-center text-[12px] text-sev-mid">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {LOW_CONF_HINTS["contact.phone"].detail}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-ubi" className="text-[13px] font-medium text-ink-2">
                  Ubicación
                </label>
                <input
                  id="c-ubi"
                  className={inputCls}
                  placeholder="Ej. Ciudad de Panamá, Panamá"
                  value={draft.contact.location ?? ""}
                  onChange={(e) =>
                    updateDraft((p) => ({
                      ...p,
                      contact: { ...p.contact, location: e.target.value },
                    }))
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-li" className="text-[13px] font-medium text-ink-2">
                  LinkedIn
                </label>
                <input
                  id="c-li"
                  className={inputCls}
                  placeholder="https://linkedin.com/in/tu-usuario"
                  value={draft.contact.links[0] ?? ""}
                  onChange={(e) =>
                    updateDraft((p) => {
                      const links = [...p.contact.links];
                      links[0] = e.target.value;
                      return { ...p, contact: { ...p.contact, links } };
                    })
                  }
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="c-gh" className="text-[13px] font-medium text-ink-2">
                  GitHub o portafolio
                </label>
                <input
                  id="c-gh"
                  className={inputCls}
                  placeholder="https://github.com/tu-usuario"
                  value={draft.contact.links[1] ?? ""}
                  onChange={(e) =>
                    updateDraft((p) => {
                      const links = [...p.contact.links];
                      links[1] = e.target.value;
                      return { ...p, contact: { ...p.contact, links } };
                    })
                  }
                />
              </div>
            </div>
          </section>

          {/* Resumen */}
          <section
            id="resumen"
            tabIndex={-1}
            aria-labelledby="t-r"
            className="flex flex-col gap-3 p-6 rounded-[14px] border border-line bg-surface"
          >
            <h2 id="t-r" className="m-0 text-[16px] font-semibold text-ink">
              <label htmlFor="res" className="text-[16px] font-semibold text-ink">
                Resumen profesional
              </label>
            </h2>
            <p className="m-0 text-[13px] leading-[20px] text-ink-2">
              En 2–3 líneas: tu rol, experiencia principal y qué buscas.
            </p>
            <textarea
              id="res"
              rows={3}
              placeholder="Ej. Desarrolladora frontend con 2 años en React y TypeScript. Busco un rol junior en producto digital en Panamá."
              className={`${inputCls} leading-[22px] resize-y`}
              value={draft.summary ?? ""}
              onChange={(e) => updateDraft((p) => ({ ...p, summary: e.target.value }))}
            />
            <span className="text-[12px] text-ink-3">
              {(draft.summary ?? "").length} caracteres · recomendado entre 200 y 400
            </span>
          </section>

          {/* Experiencia */}
          <section
            id="experiencia"
            tabIndex={-1}
            aria-labelledby="t-e"
            className="flex flex-col gap-4 p-6 rounded-[14px] border border-line bg-surface"
          >
            <div className="flex justify-between items-center gap-3">
              <h2 id="t-e" className="m-0 text-[16px] font-semibold text-ink">
                Experiencia laboral
              </h2>
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  updateDraft((p) => ({
                    ...p,
                    experience: [
                      ...p.experience,
                      { title: "", company: "", start: "", end: "", bullets: [""] },
                    ],
                  }))
                }
              >
                Agregar puesto
              </Button>
            </div>

            {draft.experience.map((job, idx) => {
              const dateWarn = lowConfSet.has(`experience[${idx}].end`);
              const dateVal = [job.start, job.end].filter(Boolean).join(" – ");
              return (
                <article
                  key={idx}
                  className="flex flex-col gap-3 p-4 rounded-[10px] border border-line"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`j-p-${idx}`} className="text-[13px] font-medium text-ink-2">
                        Puesto
                      </label>
                      <input
                        id={`j-p-${idx}`}
                        className={inputCls}
                        placeholder="Ej. Desarrolladora Frontend Jr."
                        value={job.title}
                        onChange={(e) =>
                          updateDraft((p) => {
                            const exp = [...p.experience];
                            exp[idx] = { ...exp[idx], title: e.target.value };
                            return { ...p, experience: exp };
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`j-e-${idx}`} className="text-[13px] font-medium text-ink-2">
                        Empresa
                      </label>
                      <input
                        id={`j-e-${idx}`}
                        className={inputCls}
                        placeholder="Ej. Logiq Panamá"
                        value={job.company}
                        onChange={(e) =>
                          updateDraft((p) => {
                            const exp = [...p.experience];
                            exp[idx] = { ...exp[idx], company: e.target.value };
                            return { ...p, experience: exp };
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`j-f-${idx}`} className="text-[13px] font-medium text-ink-2">
                        Fechas
                      </label>
                      <input
                        id={`j-f-${idx}`}
                        className={dateWarn ? warnInputCls : inputCls}
                        placeholder="Ej. 01/2023 – Actualidad"
                        value={dateVal}
                        onChange={(e) => {
                          const [start, ...rest] = e.target.value.split(/[–-]/);
                          updateDraft((p) => {
                            const exp = [...p.experience];
                            exp[idx] = {
                              ...exp[idx],
                              start: start?.trim() ?? "",
                              end: rest.join("-").trim(),
                            };
                            return { ...p, experience: exp };
                          });
                        }}
                      />
                    </div>
                  </div>

                  {dateWarn && (
                    <span className="flex gap-1.5 items-center text-[12px] text-sev-mid">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Revisa este dato: el formato no coincide con el resto del CV.
                    </span>
                  )}

                  <div className="flex flex-col gap-2">
                    <span className="text-[13px] font-medium text-ink-2">Viñetas</span>
                    {job.bullets.map((b, bIdx) => (
                      <div key={bIdx} className="flex gap-2 items-start">
                        <span
                          aria-hidden="true"
                          className="mt-4 w-1.5 h-1.5 rounded-full bg-ink-3 shrink-0"
                        />
                        <textarea
                          rows={2}
                          aria-label={`Viñeta ${bIdx + 1} de ${job.title || "puesto"}`}
                          placeholder="Ej. Mejoré el tiempo de carga en 30 % al optimizar imágenes."
                          className={`${inputCls} leading-[22px] resize-y`}
                          value={b}
                          onChange={(e) =>
                            updateDraft((p) => {
                              const exp = [...p.experience];
                              const bullets = [...exp[idx].bullets];
                              bullets[bIdx] = e.target.value;
                              exp[idx] = { ...exp[idx], bullets };
                              return { ...p, experience: exp };
                            })
                          }
                        />
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft((p) => {
                          const exp = [...p.experience];
                          exp[idx] = { ...exp[idx], bullets: [...exp[idx].bullets, ""] };
                          return { ...p, experience: exp };
                        })
                      }
                      className="self-start h-8 px-2.5 border-0 bg-transparent text-accent text-[13px] font-semibold cursor-pointer transition-colors duration-150 hover:underline"
                    >
                      + Agregar viñeta
                    </button>
                  </div>
                </article>
              );
            })}
          </section>

          {/* Educación */}
          <section
            id="educacion"
            tabIndex={-1}
            aria-labelledby="t-ed"
            className="flex flex-col gap-3.5 p-6 rounded-[14px] border border-line bg-surface"
          >
            <h2 id="t-ed" className="m-0 text-[16px] font-semibold text-ink">
              Educación
            </h2>
            {draft.education.map((ed, idx) => {
              const edWarn = lowConfSet.has(`education[${idx}].end`);
              const edDates = [ed.start, ed.end].filter(Boolean).join("–");
              return (
                <div key={idx} className="flex flex-col gap-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`ed-t-${idx}`} className="text-[13px] font-medium text-ink-2">
                        Título
                      </label>
                      <input
                        id={`ed-t-${idx}`}
                        className={inputCls}
                        placeholder="Ej. Lic. en Ingeniería de Software"
                        value={ed.degree}
                        onChange={(e) =>
                          updateDraft((p) => {
                            const education = [...p.education];
                            education[idx] = { ...education[idx], degree: e.target.value };
                            return { ...p, education };
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`ed-i-${idx}`} className="text-[13px] font-medium text-ink-2">
                        Institución
                      </label>
                      <input
                        id={`ed-i-${idx}`}
                        className={inputCls}
                        placeholder="Ej. Universidad Tecnológica de Panamá"
                        value={ed.institution}
                        onChange={(e) =>
                          updateDraft((p) => {
                            const education = [...p.education];
                            education[idx] = { ...education[idx], institution: e.target.value };
                            return { ...p, education };
                          })
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor={`ed-f-${idx}`} className="text-[13px] font-medium text-ink-2">
                        Fechas
                      </label>
                      <input
                        id={`ed-f-${idx}`}
                        className={edWarn ? warnInputCls : inputCls}
                        placeholder="Ej. 2022 – Actualidad"
                        value={edDates}
                        onChange={(e) => {
                          const [start, ...rest] = e.target.value.split(/[–-]/);
                          updateDraft((p) => {
                            const education = [...p.education];
                            education[idx] = {
                              ...education[idx],
                              start: start?.trim() ?? "",
                              end: rest.join("-").trim(),
                            };
                            return { ...p, education };
                          });
                        }}
                      />
                    </div>
                  </div>
                  {edWarn && (
                    <span className="flex gap-1.5 items-center text-[12px] text-sev-mid">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Revisa este dato: ¿ya te graduaste? Si no, indica “(esperado)”.
                    </span>
                  )}
                </div>
              );
            })}
          </section>

          {/* Habilidades + Idiomas */}
          <div className="flex flex-wrap gap-5">
            <section
              id="habilidades"
              tabIndex={-1}
              aria-labelledby="t-h"
              className="flex-[3_1_340px] flex flex-col gap-3.5 p-6 rounded-[14px] border border-line bg-surface"
            >
              <h2 id="t-h" className="m-0 text-[16px] font-semibold text-ink">
                Habilidades <span className="font-normal text-ink-3">· {draft.skills.length}</span>
              </h2>
              <ul className="m-0 p-0 list-none flex flex-wrap gap-2">
                {draft.skills.map((skill) => (
                  <li key={skill}>
                    <SkillChip
                      name={skill}
                      onRemove={() =>
                        updateDraft((p) => ({
                          ...p,
                          skills: p.skills.filter((x) => x !== skill),
                        }))
                      }
                    />
                  </li>
                ))}
              </ul>
              <div className="flex gap-2">
                <label htmlFor="sk-new" className="sr-only">
                  Nueva habilidad
                </label>
                <input
                  id="sk-new"
                  className={inputCls}
                  placeholder="Agregar habilidad, p. ej. Jest"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                />
                <Button variant="secondary" onClick={addSkill} className="shrink-0">
                  Agregar
                </Button>
              </div>
            </section>

            <section
              id="idiomas"
              tabIndex={-1}
              aria-labelledby="t-i"
              className="flex-[2_1_260px] flex flex-col gap-3.5 p-6 rounded-[14px] border border-line bg-surface"
            >
              <h2 id="t-i" className="m-0 text-[16px] font-semibold text-ink">
                Idiomas
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {draft.languages.map((lang, idx) => {
                  const langWarn = lowConfSet.has(`languages[${idx}].level`);
                  return (
                    <div key={idx} className="contents">
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`lang-n-${idx}`}
                          className="text-[13px] font-medium text-ink-2"
                        >
                          Idioma
                        </label>
                        <input
                          id={`lang-n-${idx}`}
                          className={inputCls}
                          placeholder="Ej. Inglés"
                          value={lang.name}
                          onChange={(e) =>
                            updateDraft((p) => {
                              const languages = [...p.languages];
                              languages[idx] = { ...languages[idx], name: e.target.value };
                              return { ...p, languages };
                            })
                          }
                        />
                      </div>
                      <div className="flex flex-col gap-1.5">
                        <label
                          htmlFor={`lang-l-${idx}`}
                          className="text-[13px] font-medium text-ink-2"
                        >
                          Nivel
                        </label>
                        <input
                          id={`lang-l-${idx}`}
                          className={langWarn ? warnInputCls : inputCls}
                          placeholder="Ej. B2"
                          value={lang.level ?? ""}
                          onChange={(e) =>
                            updateDraft((p) => {
                              const languages = [...p.languages];
                              languages[idx] = { ...languages[idx], level: e.target.value };
                              return { ...p, languages };
                            })
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              {lowConfSet.has("languages[1].level") && (
                <span className="flex gap-1.5 items-start text-[12px] leading-[18px] text-sev-mid">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  Revisa este dato: tu CV dice “intermedio-avanzado”; lo tradujimos a B2.
                </span>
              )}
            </section>
          </div>
        </div>

        {/* Sidebar: Versiones + Revisa estos datos */}
        <aside className="flex-[1_1_280px] min-w-0 flex flex-col gap-5">
          <section
            aria-labelledby="t-v"
            className="flex flex-col gap-3 p-6 rounded-[14px] border border-line bg-surface"
          >
            <h2 id="t-v" className="m-0 text-[16px] font-semibold text-ink">
              Versiones
            </h2>
            <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
              {versions.map((v, i) => (
                <li
                  key={v.id}
                  className={`flex justify-between items-center px-3 py-2.5 rounded-[8px] ${
                    i === 0 ? "bg-accent-soft" : "bg-transparent"
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="font-mono text-[13px] font-semibold text-ink">
                      v{v.number}{" "}
                      {i === 0 && (
                        <span className="font-sans font-medium text-accent">activa</span>
                      )}
                    </span>
                    <span className="text-[12px] text-ink-3">
                      {formatShortDate(v.created_at, v.source === "upload")}
                    </span>
                  </div>
                  <span className="text-[14px] font-semibold text-ink">
                    {v.score ?? "—"}{" "}
                    <span className="text-[11px] font-normal text-ink-3">orientativo</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {draft.low_confidence.length > 0 && (
            <section
              aria-labelledby="t-rv"
              className="flex flex-col gap-3 p-6 rounded-[14px] border border-sev-mid bg-sev-mid-soft"
            >
              <h2 id="t-rv" className="m-0 text-[16px] font-semibold text-ink">
                Revisa estos datos · {draft.low_confidence.length}
              </h2>
              <ul className="m-0 p-0 list-none flex flex-col gap-1.5 text-[14px] leading-[21px] text-ink-2">
                {draft.low_confidence.map((path) => {
                  const info = fieldLabelFor(path);
                  const hint = LOW_CONF_HINTS[path]?.short;
                  return (
                    <li key={path}>
                      <button
                        type="button"
                        onClick={() => focusField(path)}
                        className="w-full text-left px-2.5 py-1.5 rounded-[8px] border border-transparent bg-transparent text-ink-2 text-[14px] leading-[21px] cursor-pointer transition-colors duration-150 hover:bg-surface hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"
                      >
                        <span className="font-medium text-ink underline decoration-dotted underline-offset-4">
                          {info.label}
                        </span>
                        {hint ? <span>{`: ${hint}`}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="m-0 text-[12px] leading-[18px] text-ink-2">
                Los datos marcados no cambian solos: tú los confirmas al guardar la versión.
              </p>
            </section>
          )}
        </aside>
      </div>
      <EnglishCvModal open={englishOpen} onClose={() => setEnglishOpen(false)} />
      {exportOpen && <CvExportModal profile={draft} targetRole={me?.profile?.targetRole} onClose={() => setExportOpen(false)} />}
    </main>
  );
}
