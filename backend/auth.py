"""Password hashing via bcrypt, with async wrappers to keep the event loop free."""
import asyncio

from passlib.hash import bcrypt


# passlib's bcrypt handles salt generation internally; default rounds (12) are
# sufficient for current hardware. Bump if login latency budget allows it.
def hash_password(password: str) -> str:
    return bcrypt.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return bcrypt.verify(password, password_hash)


async def hash_password_async(password: str) -> str:
    """Async wrapper to avoid blocking the event loop during bcrypt hashing."""
    return await asyncio.to_thread(hash_password, password)


async def verify_password_async(password: str, password_hash: str) -> bool:
    """Async wrapper to avoid blocking the event loop during bcrypt verification."""
    return await asyncio.to_thread(verify_password, password, password_hash)
