/** Preguntas de evaluation/golden_set.jsonl: así también funcionan en modo demostración. */
export const SUGGESTIONS = [
  {
    topic: "Vacaciones y licencias",
    questions: [
      "¿Cuántos días de vacaciones me corresponden si llevo 3 años en la empresa?",
      "¿Puedo partir mis vacaciones en varios tramos?",
      "¿Cuántos días de licencia dan por matrimonio?",
    ],
  },
  {
    topic: "Beneficios",
    questions: [
      "¿Cuánto me reintegran del gimnasio y cuál es el tope?",
      "¿Qué cubre el seguro médico y tiene copago?",
      "Soy Senior, ¿el fondo de capacitación me cubre un MBA?",
    ],
  },
  {
    topic: "Responsabilidad social",
    questions: [
      "¿Cuáles son los programas de voluntariado activos?",
      "Tengo 1 mes en la empresa, ¿a qué programas de RSE me puedo anotar?",
    ],
  },
  {
    topic: "Para ponerlo a prueba",
    questions: [
      "¿Cuál es la política de home office o trabajo remoto?",
      "Soy Junior y tengo 8 meses de antigüedad, ¿puedo ser mentor en Futuro Profesional?",
      "¿Quién ganó el último mundial de fútbol?",
    ],
  },
];

/** Ejemplos de la pantalla inicial: uno breve por tema. */
export const STARTERS = [
  "¿Cuántos días de licencia dan por matrimonio?",
  "¿Cuánto me reintegran del gimnasio y cuál es el tope?",
  "¿Cuáles son los programas de voluntariado activos?",
];

/** Hasta dos preguntas sin hacer, empezando por el mismo tema. */
export function nextQuestions(asked: string[], last: string): string[] {
  const same = SUGGESTIONS.find((g) => g.questions.includes(last))?.questions ?? [];
  const all = [...same, ...SUGGESTIONS.flatMap((g) => g.questions)];
  return [...new Set(all)].filter((q) => !asked.includes(q)).slice(0, 2);
}
