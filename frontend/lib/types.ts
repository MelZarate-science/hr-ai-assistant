/** Fragmento de un documento que leyó el modelo para responder. */
export interface Fragment {
  source: string;
  content: string;
}

/** Contrato de POST /ask (app/routes.py). */
export interface AskResponse {
  answer: string;
  sources: string[];
  is_grounded: boolean;
  groundedness_score: number;
  is_repaired: boolean;
  grading: { relevance: number; clarity: number; usefulness: number; total_score: number };
  reasoning?: string | null;
  telemetry?: {
    steps?: string[];
    total_tokens?: number;
    total_time?: string;
    fragments?: Fragment[];
  } | null;
  /** Lo agrega este frontend: fecha de la corrida si la respuesta es grabada. */
  recorded_on?: string;
}

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

export interface PolicyDocument {
  id: string;
  name: string;
  text: string;
}
