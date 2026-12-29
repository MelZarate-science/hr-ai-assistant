from typing import List
import numpy as np
import onnxruntime as ort
from huggingface_hub import hf_hub_download
from sentencepiece import SentencePieceProcessor
from config.settings import settings

# Mismo tope que aplica sentence-transformers a este modelo.
MAX_TOKENS = 128
# Ids de XLM-RoBERTa: reserva los primeros para tokens especiales, por eso los
# de SentencePiece se corren un lugar.
BOS_ID, EOS_ID, UNK_ID, ID_OFFSET = 0, 2, 3, 1


class EmbeddingManager:
    """Embeddings con ONNX Runtime en vez de PyTorch.

    Es el mismo modelo, en la version ONNX que publica su propio repositorio.
    Evita cargar PyTorch para que el backend entre en 512 MB de RAM.
    """

    def __init__(self):
        """Inicializa el modelo de HuggingFace configurado."""
        self.model_name = settings.EMBEDDING_MODEL
        # El modelo se descarga la primera vez y luego se usa localmente
        # SentencePiece directo: el tokenizer.json equivalente ocupa ~250 MB en RAM.
        self.tokenizer = SentencePieceProcessor(
            model_file=hf_hub_download(self.model_name, "sentencepiece.bpe.model")
        )

        options = ort.SessionOptions()
        options.intra_op_num_threads = 1
        options.enable_cpu_mem_arena = False
        self.session = ort.InferenceSession(
            hf_hub_download(self.model_name, settings.EMBEDDING_ONNX_FILE),
            options,
            providers=["CPUExecutionProvider"],
        )
        self.input_names = {i.name for i in self.session.get_inputs()}
        print(f"✅ Modelo de embeddings cargado: {self.model_name}")

    def _tokenize(self, text: str) -> List[int]:
        pieces = self.tokenizer.encode(text)[:MAX_TOKENS - 2]
        unk = self.tokenizer.unk_id()
        return [BOS_ID, *(UNK_ID if p == unk else p + ID_OFFSET for p in pieces), EOS_ID]

    def _encode(self, text: str) -> np.ndarray:
        # De a un texto por vez: no hace falta padding y la memoria queda acotada.
        ids = np.array([self._tokenize(text)], dtype=np.int64)
        inputs = {
            "input_ids": ids,
            "attention_mask": np.ones_like(ids),
            "token_type_ids": np.zeros_like(ids),
        }
        inputs = {name: value for name, value in inputs.items() if name in self.input_names}
        token_vectors = self.session.run(None, inputs)[0][0]
        return token_vectors.mean(axis=0)

    def generate_embeddings(self, texts: List[str]) -> List[List[float]]:
        """
        Convierte una lista de textos en una lista de vectores (embeddings).
        Aplica normalización L2 para permitir búsquedas eficientes por Producto Punto.
        """
        try:
            embeddings = np.stack([self._encode(text) for text in texts])
            # Normalización L2: cada vector tendrá longitud 1
            norms = np.linalg.norm(embeddings, axis=1, keepdims=True)
            normalized_embeddings = embeddings / norms
            return normalized_embeddings.tolist()
        except Exception as e:
            print(f"❌ Error generando embeddings: {e}")
            return []

    def generate_single_embedding(self, text: str) -> List[float]:
        """Genera el vector para un solo texto (útil para consultas)."""
        return self.generate_embeddings([text])[0]
