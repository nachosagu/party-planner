import { count } from "../plural";

export const guestsEs = {
  title: "Invitados",
  nobody: "Nadie todavía",
  summary: (coming: number, waiting: number) => `${coming} ${coming === 1 ? "viene" : "vienen"}, ${waiting} sin responder`,
  expected: (people: number, coming: number, waiting: number) =>
    `${count(people, "persona prevista", "personas previstas")} · ${count(coming, "confirmada", "confirmadas")}${waiting > 0 ? ` · ${waiting} sin responder` : ""}`,
  copyOpenLink: "Copiar enlace abierto",
  copyLink: "Copiar enlace",
  linkHint: "Comparte el enlace abierto con un grupo, o copia el enlace propio de un invitado para invitarlo por su nombre.",
  partyOf: (n: number) => `(grupo de ${n})`,
  replyFrom: (name: string) => `Respuesta de ${name}`,
  status: { pending: "Sin respuesta", yes: "Viene", maybe: "Quizá", no: "No viene" },
  name: "Nombre del invitado",
  add: "Añadir invitado",
  rsvp: {
    pageTitle: "Tienes una invitación",
    opening: "Abriendo tu invitación…",
    invited: "Te invitan a",
    invitedNamed: (name: string) => `${name}, te invitan a`,
    saved: "Tu respuesta está guardada. Conserva el enlace de esta página por si quieres cambiarla más tarde.",
    failed: "No hemos podido guardar tu respuesta. Revisa el formulario e inténtalo de nuevo.",
    yourName: "Tu nombre",
    coming: "¿Vas a venir?",
    replies: { yes: "Allí estaré", maybe: "Quizá", no: "No puedo ir" },
    howMany: "¿Cuántas personas, contándote a ti?",
    note: "Nota para quien organiza (opcional)",
    noteHint: "Alergias, hora de llegada…",
    send: "Enviar respuesta",
    sending: "Enviando…",
  },
};
