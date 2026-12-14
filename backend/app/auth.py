"""Autenticação do profissional via Clerk. O token (Bearer) é validado em clerk_auth;
aqui ele vira profissional_id e o contexto de linha da requisição.

Contas listadas em settings.superadmin_emails podem enviar o cabeçalho
X-Admin-Profissional-Id para inspecionar a conta de outro profissional."""
import contextvars
from fastapi import Depends, Header, HTTPException, status

from app import clerk_auth, db
from app.config import settings

# Guarda informações da sessão real (para /auth/me informar se é superadmin)
sessao_superadmin: contextvars.ContextVar[bool] = contextvars.ContextVar("sessao_superadmin", default=False)
profissional_real_ctx: contextvars.ContextVar[int | None] = contextvars.ContextVar("profissional_real_ctx", default=None)


def _emails_superadmin() -> set[str]:
    return {
        e.strip().lower()
        for e in (settings.superadmin_emails or "").split(",")
        if e.strip()
    }


async def _resolver_identidade_real(clerk_user_id: str) -> tuple[int, bool]:
    db.profissional_atual.set(None)
    async with db.pool.acquire() as conn:
        profissional_id = await conn.fetchval("SELECT fn_profissional_id_por_clerk($1)", clerk_user_id)
        if profissional_id is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="sem-acesso")
        email = await conn.fetchval("SELECT fn_email_profissional_por_clerk($1)", clerk_user_id)
    eh_superadmin = bool(email and email.strip().lower() in _emails_superadmin())
    return profissional_id, eh_superadmin


async def get_current_profissional_id(
    clerk_user_id: str = Depends(clerk_auth.get_current_clerk_user_id),
    x_admin_profissional_id: str | None = Header(default=None, alias="X-Admin-Profissional-Id"),
) -> int:
    # async de propósito: a ContextVar precisa ser definida no mesmo contexto do endpoint
    profissional_real_id, eh_superadmin = await _resolver_identidade_real(clerk_user_id)
    sessao_superadmin.set(eh_superadmin)
    profissional_real_ctx.set(profissional_real_id)

    alvo_id = profissional_real_id
    if eh_superadmin and x_admin_profissional_id and x_admin_profissional_id.strip().isdigit():
        candidato = int(x_admin_profissional_id.strip())
        async with db.pool.acquire() as conn:
            existe = await conn.fetchval("SELECT fn_admin_profissional_existe($1)", candidato)
        if existe:
            alvo_id = candidato

    db.profissional_atual.set(alvo_id)
    return alvo_id


async def require_superadmin(
    clerk_user_id: str = Depends(clerk_auth.get_current_clerk_user_id),
) -> int:
    profissional_real_id, eh_superadmin = await _resolver_identidade_real(clerk_user_id)
    if not eh_superadmin:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso restrito ao administrador")
    sessao_superadmin.set(True)
    profissional_real_ctx.set(profissional_real_id)
    return profissional_real_id
