import { esES } from "@clerk/localizations";

/**
 * Localización de Clerk para Rumbo.
 *
 * Extiende `esES` sin mutarlo: sobrescribe el nombre de la aplicación que
 * Clerk toma del Dashboard (p. ej. «pokemon-battle») por «Rumbo», y cubre
 * los textos que la base deja en inglés o sin traducir.
 */
export function buildRumboClerkLocalization(): typeof esES {
  return {
    ...esES,
    signIn: {
      ...esES.signIn,
      start: {
        ...esES.signIn?.start,
        subtitle: "para continuar en Rumbo",
        subtitleCombined: "para continuar en Rumbo",
      },
    },
    signUp: {
      ...esES.signUp,
      start: {
        ...esES.signUp?.start,
        subtitle: "para continuar en Rumbo",
        subtitleCombined: "para continuar en Rumbo",
      },
    },
    formFieldInputPlaceholder__password: "Crea una contraseña segura",
    formFieldInputPlaceholder__signUpPassword: "Crea una contraseña segura",
    formFieldInputPlaceholder__emailAddress: "tu-correo@ejemplo.com",
    unstable__errors: {
      ...esES.unstable__errors,
      not_allowed_access:
        "No tienes acceso para registrarte con estos datos. Revisa tu correo o inténtalo con otro método.",
      oauth_access_denied:
        "No autorizaste el acceso con tu cuenta. Puedes intentarlo de nuevo o usar tu correo.",
      form_password_pwned:
        "Esta contraseña apareció en una filtración de datos y no es segura. Elige otra contraseña.",
      form_identifier_not_found:
        "No encontramos una cuenta con ese correo. Revisa el correo o crea una cuenta.",
      form_password_incorrect:
        "La contraseña es incorrecta. Revisa que esté bien escrita e inténtalo de nuevo.",
    },
  };
}
