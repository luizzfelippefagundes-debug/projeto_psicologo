"""Autenticação do profissional via Clerk. O token (Bearer) é validado em clerk_auth;
aqui ele vira profissional_id e o contexto de linha da requisição."""
from fastapi import Depends, HTTPException, status

from app import clerk_auth, db


async def get_current_profissional_id(clerk_user_id: str = Depends(clerk_auth.get_current_clerk_user_id)) -> int:
    # async de propósito: a ContextVar precisa ser definida no mesmo contexto do endpoint
    db.profissional_atual.set(None)
    async with db.pool.acquire() as conn:
        profissional_id = await conn.fetchval("SELECT fn_profissional_id_por_clerk($1)", clerk_user_id)
    if profissional_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="sem-acesso")
    db.profissional_atual.set(profissional_id)
    return profissional_id
