import Assistant from "@/components/Assistant";
import documents from "@/content/documents.json";
import recorded from "@/content/recorded.json";

// BACKEND_URL se lee en cada pedido, igual que en /api/ask, para que ambos coincidan.
export const dynamic = "force-dynamic";

export default function Page() {
  return (
    <Assistant
      documents={documents}
      recordedOn={process.env.BACKEND_URL ? null : recorded.date}
    />
  );
}
