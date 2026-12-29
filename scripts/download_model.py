"""Descarga el modelo de embeddings durante el build.

Evita bajarlo en cada arranque, cuando el servidor ya tiene que responder.
"""
import os
import sys

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from core.embeddings import EmbeddingManager

if __name__ == "__main__":
    vector = EmbeddingManager().generate_single_embedding("prueba")
    print(f"Modelo listo ({len(vector)} dimensiones)")
