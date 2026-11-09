#!/usr/bin/env bash
# Falha se o código do Ambiente 2 citar a infraestrutura do sistema em produção da Jamilly.
set -euo pipefail
cd "$(dirname "$0")/.."
PADROES='jamil|tassinari|consultoriopsicologia|nexosystem|projeto_jamily|179\.199\.133\.37|frontend-theta-weld|ep-[a-z0-9-]+\.[a-z0-9-]+\.aws\.neon\.tech'
ACHADOS=$(grep -rniEI "$PADROES" backend frontend/src frontend/public db scripts .env.example docker-compose.yml \
  --exclude-dir=node_modules --exclude-dir=.next --exclude-dir=.venv --exclude=checar-isolamento.sh --exclude=migrar.py 2>/dev/null || true)
if [ -n "$ACHADOS" ]; then
  echo "ERRO: referência à infraestrutura da Jamilly encontrada:" >&2
  echo "$ACHADOS" >&2
  exit 1
fi
echo "ok: nenhuma referência à infraestrutura da Jamilly."
