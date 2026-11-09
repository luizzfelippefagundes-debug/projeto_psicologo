import re
import unicodedata


def slugificar(nome: str) -> str:
    base = unicodedata.normalize("NFKD", nome.strip().lower()).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", base).strip("-") or "profissional"
