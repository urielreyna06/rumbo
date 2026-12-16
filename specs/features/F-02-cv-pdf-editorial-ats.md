# F-02 — Regeneración editorial ATS del CV en PDF

Issue #57. La exportación toma exclusivamente el perfil estructurado activo, o el borrador visible en Perfil. BR-01: no inventa experiencia, títulos, fechas, métricas ni habilidades. El rol objetivo solo aparece cuando la persona lo proporciona; las sugerencias no se incorporan por sí solas. Los cambios aceptados en el perfil se reflejan al volver a generar el documento.

`buildPrintableResumeHtml(profile, options?)` ofrece `editorial` (predeterminada) y `classic`. La primera usa texto negro sobre blanco, serif Georgia, encabezado con contacto en dos columnas, secciones con divisor, fechas a la izquierda y contenido a la derecha. Las secciones vacías se omiten. Todas las cadenas del perfil y del rol se escapan antes de insertarse en HTML.

El documento contiene texto HTML seleccionable; el navegador lo convierte a PDF mediante Imprimir → Guardar como PDF. La hoja de impresión define `@page` tamaño Carta y márgenes de 0.6/0.65 pulgadas, oculta controles y aplica `break-inside: avoid` a cada entrada. No se rasteriza el texto.

Desde Perfil, «Regenerar / PDF» abre la vista previa con el borrador actual. Desde Evaluación, «Regenerar CV en PDF» usa el perfil del CV activo. El modal permite elegir plantilla, editar opcionalmente el rol objetivo (inicializado desde onboarding cuando existe), revisar la vista previa y descargar HTML o imprimir/guardar PDF. Se cierra con botón o Escape.

Verificación: `bun test apps/web/test/exportHtml.test.ts` cubre fidelidad, escape de texto, plantilla editorial, clásica y secciones vacías; `git diff --check` comprueba el parche.
