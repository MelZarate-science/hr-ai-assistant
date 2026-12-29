"""Completar la seccion de los fragmentos elegidos por el reranker.

No usa Gemini ni la base de datos. Uso:
    python -m unittest tests.test_expand_to_sections
"""
import os
import unittest

os.environ.setdefault("DATABASE_URL", "postgresql://test-offline")
os.environ.setdefault("GOOGLE_API_KEY", "test-offline")

from core.reranker import expand_to_sections

CHUNKS = [
    "[CONTEXTO: RSE > 2. PROGRAMAS]\nTecho para Todos",
    "[CONTEXTO: RSE > 3. IMPACTO]\nSeguro",
    "[CONTEXTO: RSE > 2. PROGRAMAS]\nCuidado Verde",
    "sin prefijo",
    "tampoco tiene prefijo",
]
SOURCES = ["rse", "rse", "rse", "otro", "otro"]


class ExpandToSectionsTest(unittest.TestCase):
    def test_suma_los_fragmentos_de_la_misma_seccion(self):
        self.assertEqual(expand_to_sections([2], CHUNKS, SOURCES), [2, 0])

    def test_seleccion_vacia_sigue_vacia(self):
        self.assertEqual(expand_to_sections([], CHUNKS, SOURCES), [])

    def test_no_duplica_ni_agrupa_fragmentos_sin_prefijo(self):
        self.assertEqual(expand_to_sections([0, 2, 3], CHUNKS, SOURCES), [0, 2, 3])

    def test_no_mezcla_documentos(self):
        self.assertEqual(expand_to_sections([0], CHUNKS, ["a", "a", "b", "c", "c"]), [0])


if __name__ == "__main__":
    unittest.main()
