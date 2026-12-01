import copy
import json
from pathlib import Path

ROOT = Path(__file__).parent / "cvs"
ROOT.mkdir(exist_ok=True)

# name, city, school, degree, role, organization, dates, skills, evidence, second evidence
CASES = [
    ("Ana Moreno", "Ciudad de Panamá", "UTP", "Licenciatura en Desarrollo de Software", "Practicante backend Node.js", "Cooperativa Istmeña", "2025-01", "2025-06", ["Node.js", "JavaScript", "Express", "PostgreSQL", "Git"], "3 rutas REST con Node.js y Express", "12 consultas PostgreSQL revisadas"),
    ("Luis Chen", "David, Chiriquí", "UP", "Licenciatura en Informática", "Practicante frontend React", "Biblioteca Regional", "2025-02", "2025-07", ["React", "TypeScript", "HTML", "CSS", "Git"], "4 pantallas React con TypeScript", "8 componentes de interfaz revisados"),
    ("María Batista", "Colón", "UTP", "Ingeniería de Sistemas y Computación", "Asistente de QA", "Puerto Digital", "2025-03", "2025-08", ["Python", "Pytest", "Selenium", "SQL", "Git"], "18 casos de prueba en Pytest", "6 defectos reproducibles documentados"),
    ("Diego Ríos", "La Chorrera, Panamá Oeste", "USMA", "Ingeniería de Software", "Desarrollador móvil en práctica", "Salud Vecinal", "2025-01", "2025-05", ["Kotlin", "Android", "SQLite", "Git", "Figma"], "3 vistas Android con Kotlin", "10 consultas SQLite verificadas"),
    ("Valeria Gómez", "Ciudad de Panamá", "UTP", "Licenciatura en Ingeniería de Datos", "Auxiliar de datos", "Observatorio Académico", "2025-02", "2025-09", ["Python", "Pandas", "SQL", "Power BI", "Git"], "5 tablas limpiadas con Pandas", "2 tableros Power BI revisados"),
    ("José Pineda", "David, Chiriquí", "UP", "Licenciatura en Redes Informáticas", "Practicante DevOps", "Nube del Istmo", "2025-04", "2025-10", ["Docker", "Linux", "GitHub Actions", "Bash", "Git"], "2 pipelines GitHub Actions configurados", "4 servicios Docker verificados"),
    ("Sofía Herrera", "Arraiján, Panamá Oeste", "UTP", "Licenciatura en Desarrollo de Software", "Practicante fullstack", "Mercado Local", "2025-01", "2025-07", ["React", "Node.js", "TypeScript", "PostgreSQL", "Git"], "3 formularios React y Node.js entregados", "9 consultas PostgreSQL probadas"),
    ("Carlos Vega", "Colón", "UTP", "Ingeniería en Redes y Telecomunicaciones", "Asistente de redes", "Centro Comunitario", "2025-02", "2025-06", ["Linux", "TCP/IP", "Wireshark", "Python", "Git"], "6 equipos de red inventariados", "4 diagnósticos Wireshark registrados"),
    ("Elena Díaz", "Ciudad de Panamá", "USMA", "Licenciatura en Ingeniería de Software", "Proyecto académico de software", "Laboratorio USMA", "2025-01", "2025-05", ["Python", "Flask", "HTML", "CSS", "Git"], "2 módulos Flask construidos", "7 pruebas manuales registradas"),
    ("Rafael Ortega", "Penonomé, Coclé", "UP", "Licenciatura en Informática", "Proyecto de transición a software", "Taller universitario", "2025-03", "2025-08", ["Python", "SQL", "Excel", "Git", "Linux"], "3 scripts Python para datos creados", "11 registros SQL verificados"),
]

for number, case in enumerate(CASES, 1):
    name, city, school, degree, role, organization, start, end, skills, evidence_one, evidence_two = case
    slug = name.lower().replace(" ", ".").translate(str.maketrans("áéíóú", "aeiou"))
    email = slug + "@ejemplo.com"
    phone = f"+507 6{number:03d}-{number + 1200:04d}"
    github = f"https://github.com/{slug.replace('.', '-')}"
    weak_one = "Apoyo en tareas del proyecto y seguimiento de entregas."
    weak_two = "Trabajo con el equipo para revisar resultados."
    lines = [
        name, f"Nombre: {name}", f"Correo: {email}", f"Teléfono: {phone}",
        f"Ubicación: {city}", f"GitHub: {github}", "Experiencia",
        f"{role} | {organization} | {start} | {end}",
        f"- {weak_one}", f"- {weak_two}", "Educación",
        f"{degree} | {school} | 2022 | Actual", f"Habilidades: {', '.join(skills)}",
        "Idiomas: Español, Inglés", "Años de experiencia: 0.5",
        f"Evidencia del proyecto: {evidence_one}; {evidence_two}.",
        "Busco mi primer puesto de tiempo completo en tecnología en Panamá.",
    ]
    raw = "\n".join(lines)
    baseline = {
        "contact": {"name": name, "email": email, "phone": phone, "location": city, "github": github},
        "summary": "",
        "experience": [{"title": role, "company": organization, "startDate": start, "endDate": end, "bullets": [weak_one, weak_two]}],
        "education": [{"institution": school, "degree": degree, "startDate": "2022", "endDate": "Actual"}],
        "skills": skills, "languages": ["Español", "Inglés"], "yearsExperience": 0.5,
    }
    improved = copy.deepcopy(baseline)
    improved["summary"] = f"Estudiante de {degree} en {school}, con experiencia de proyecto en {skills[0]} y {skills[1]}."
    first_verb = ["Desarrollé", "Desarrollé", "Analicé", "Desarrollé", "Analicé",
                  "Implementé", "Desarrollé", "Analicé", "Desarrollé", "Desarrollé"][number - 1]
    improved["experience"][0]["bullets"] = [
        f"{first_verb} {evidence_one}.", f"Analicé {evidence_two}."
    ]
    real_quote = weak_one
    evidence_quote = f"Evidencia del proyecto: {evidence_one}; {evidence_two}."
    def finding(quote, problem, suggestion):
        return {"dimension": "evidencia", "severity": "media", "quote": quote, "problem": problem, "suggestion": suggestion}
    fixture = {
        "rawText": raw, "expectedProfile": baseline, "baselineProfile": baseline,
        "improvedProfile": improved,
        "improvementPlan": [
            "Resumir solo la formación y las tecnologías ya declaradas.",
            f"Reformular las viñetas con los datos documentados: {evidence_one}; {evidence_two}.",
            "Iniciar ambas viñetas con verbos de acción.",
        ],
        "sampleFindings": [
            finding(real_quote, "La tarea no indica su resultado.", "Usar los resultados documentados al reformular la viñeta."),
            finding(evidence_quote, "Los resultados están separados de la experiencia.", "Integrarlos en las viñetas."),
            finding("Dirigí un equipo de 20 ingenieros y elevé ventas 80 %.", "Cita inventada.", "Descartar."),
        ],
    }
    (ROOT / f"cv-{number:02d}.json").write_text(json.dumps(fixture, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
