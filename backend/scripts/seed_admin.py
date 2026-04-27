"""Seed or promote a user to admin role.

Usage:
    # Create a new admin user:
    python -m backend.scripts.seed_admin --email admin@example.com --password SecurePass1 --name Admin

    # Promote an existing user to admin:
    python -m backend.scripts.seed_admin --email existing@example.com --promote
"""
from __future__ import annotations

import argparse
import asyncio
import sys
from typing import Optional

from backend.auth import hash_password
from backend.dal import users as dal_users
from backend.database import ensure_indexes


async def _seed_admin(
    email: str,
    password: Optional[str],
    name: str,
    promote: bool,
) -> None:
    await ensure_indexes()
    existing = await dal_users.get_user_by_email(email)

    if promote:
        if not existing:
            print(f"Error: No user found with email {email}", file=sys.stderr)
            sys.exit(1)
        roles = existing.get("roles", [existing.get("role", "user")])
        if "admin" in roles:
            print(f"User {email} is already an admin.")
            return
        roles.append("admin")
        await dal_users.update_user_roles(existing["user_id"], roles)
        print(f"Promoted {email} to admin.")
        return

    if existing:
        print(
            f"Error: User with email {email} already exists. "
            "Use --promote to upgrade an existing user.",
            file=sys.stderr,
        )
        sys.exit(1)

    if not password:
        print("Error: --password is required when creating a new admin.", file=sys.stderr)
        sys.exit(1)

    hashed = hash_password(password)
    user_id = await dal_users.create_user(
        email=email,
        name=name,
        password_hash=hashed,
        auth_type="email",
        role="admin",
    )
    print(f"Created admin user {email} (id: {user_id})")


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or promote an admin user")
    parser.add_argument("--email", required=True, help="Admin email address")
    parser.add_argument("--password", help="Password (required for new users)")
    parser.add_argument("--name", default="Admin", help="Display name (default: Admin)")
    parser.add_argument(
        "--promote",
        action="store_true",
        help="Promote an existing user instead of creating a new one",
    )
    args = parser.parse_args()
    asyncio.run(_seed_admin(args.email, args.password, args.name, args.promote))


if __name__ == "__main__":
    main()
