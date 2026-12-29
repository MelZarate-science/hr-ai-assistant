"""Una caida de Gemini en el guardrail no es una consulta fuera de ambito.

No usa Gemini ni la base de datos. Uso:
    python -m unittest tests.test_guardrail_unavailable
"""
import os
import unittest
from unittest.mock import AsyncMock, patch

os.environ.setdefault("DATABASE_URL", "postgresql://test-offline")
os.environ.setdefault("GOOGLE_API_KEY", "test-offline")

from core.constants import UNAVAILABLE_MESSAGE
from core.llm import LLMError
from core.orchestrator import orchestrator


class GuardrailTest(unittest.IsolatedAsyncioTestCase):
    async def ask(self, guardrail_call):
        with (
            patch.object(orchestrator.llm, "call", AsyncMock(return_value=("consulta", 1))),
            patch.object(orchestrator.guardrail.llm, "call", guardrail_call),
            patch("core.orchestrator.db_manager.log_interaction"),
            patch("core.orchestrator.retriever.get_relevant_context") as retrieve,
        ):
            result = await orchestrator.process_query("¿Cuántas vacaciones tengo?", [])
        retrieve.assert_not_called()
        return result[0]

    async def test_error_de_gemini_informa_que_no_esta_disponible(self):
        answer = await self.ask(AsyncMock(side_effect=LLMError("429")))
        self.assertEqual(answer, UNAVAILABLE_MESSAGE)

    async def test_consulta_rechazada_sigue_fuera_de_ambito(self):
        answer = await self.ask(AsyncMock(return_value=("FAIL", 1)))
        self.assertEqual(answer, "Fuera de ámbito.")


if __name__ == "__main__":
    unittest.main()
