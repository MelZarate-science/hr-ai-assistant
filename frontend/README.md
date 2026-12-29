# Frontend del Asistente de RRHH

Interfaz en Next.js: la conversación a la izquierda y el documento oficial a la derecha, con las frases clave de la respuesta resaltadas en el texto. Cada respuesta incluye su auditoría (veracidad, calidad y recorrido del pipeline).

## Dos modos

| `BACKEND_URL` | Qué pasa |
|---|---|
| Vacía | **Demostración.** Responde con 33 respuestas reales del Run 8 de evaluación, y lo avisa en pantalla. |
| URL de la API | **En vivo.** `/api/ask` reenvía la consulta a `POST /ask` de FastAPI desde el servidor, así que no hace falta CORS. |

## Desarrollo

```bash
npm install
npm run dev
```

Para usarlo en vivo, levanta la API desde la raíz del repo (`uvicorn app.main:app --port 8000`) y crea `frontend/.env.local` con `BACKEND_URL=http://localhost:8000`.

Otros comandos: `npm test`, `npm run typecheck` y `npm run sync`, que regenera `content/` si cambian los documentos o la corrida de evaluación.

## Desplegar en Vercel

1. Importa el repositorio en Vercel.
2. En **Root Directory** elige `frontend`.
3. Despliega. Sin variables queda en modo demostración.
4. Para el modo en vivo, agrega `BACKEND_URL` y vuelve a desplegar.

La API necesita su propio hosting: carga un modelo de `sentence-transformers` en memoria. Hoy `/ask` no tiene autenticación ni límite de uso, y cada consulta gasta cuota de Gemini, así que conviene agregar un límite antes de publicarla.

## Limitaciones

- La API devuelve qué documento usó, pero no qué fragmento. El resaltado busca en el documento las frases en negrita de la respuesta; si el modelo parafrasea, no hay nada que resaltar.
- La API no expone el estado (respondida, bloqueada, sin información). `lib/audit.ts` lo deduce del texto, así que hay que actualizarlo si cambian los mensajes del backend.
