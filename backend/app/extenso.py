"""Módulo utilitário para converter valores monetários em reais por extenso."""

UNIDADES = ["", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove"]
DEZ_A_DEZENOVE = [
    "dez", "onze", "doze", "treze", "quatorze", "quinze",
    "dezesseis", "dezessete", "dezoito", "dezenove"
]
DEZENAS = [
    "", "", "vinte", "trinta", "quarenta", "cinquenta",
    "sessenta", "setenta", "oitenta", "noventa"
]
CENTENAS = [
    "", "cento", "duzentos", "trezentos", "quatrocentos", "quinhentos",
    "seiscentos", "setecentos", "oitocentos", "novecentos"
]


def _centena_por_extenso(n: int) -> str:
    if n == 0:
        return ""
    if n == 100:
        return "cem"
    c = n // 100
    resto = n % 100
    partes = []
    if c > 0:
        partes.append(CENTENAS[c])
    if resto > 0:
        if resto < 10:
            partes.append(UNIDADES[resto])
        elif 10 <= resto < 20:
            partes.append(DEZ_A_DEZENOVE[resto - 10])
        else:
            d = resto // 10
            u = resto % 10
            if u == 0:
                partes.append(DEZENAS[d])
            else:
                partes.append(f"{DEZENAS[d]} e {UNIDADES[u]}")
    return " e ".join(partes)


def valor_por_extenso(valor: float) -> str:
    """Converte um valor decimal em reais por extenso (até R$ 999.999,99)."""
    if valor <= 0:
        return "zero reais"

    reais = int(valor)
    centavos = int(round((valor - reais) * 100))

    partes_reais = []
    milhares = reais // 1000
    centenas = reais % 1000

    if milhares > 0:
        if milhares == 1:
            partes_reais.append("um mil")
        else:
            partes_reais.append(f"{_centena_por_extenso(milhares)} mil")

    if centenas > 0:
        partes_reais.append(_centena_por_extenso(centenas))

    texto_reais = " e ".join([p for p in partes_reais if p])
    if reais == 1:
        texto_reais += " real"
    elif reais > 1 or reais == 0:
        texto_reais += " reais"

    texto_centavos = ""
    if centavos > 0:
        c_ext = _centena_por_extenso(centavos)
        if centavos == 1:
            texto_centavos = f"{c_ext} centavo"
        else:
            texto_centavos = f"{c_ext} centavos"

    if texto_reais and texto_centavos:
        return f"{texto_reais} e {texto_centavos}"
    elif texto_reais:
        return texto_reais
    elif texto_centavos:
        return texto_centavos
    return "zero reais"
