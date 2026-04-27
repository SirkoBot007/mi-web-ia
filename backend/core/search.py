"""Full-word search tokenization and MongoDB query builder.

Tokenization strategy: input values are lowercased and split into alphanumeric
tokens via the regex ``[a-z0-9]+``. This produces whole-word tokens (no partial
matches, no punctuation) that are stored in a ``search_terms`` array field on
each document.

``build_search_query`` uses ``$all`` (not ``$in``) so that multi-word searches
require ALL tokens to be present -- giving AND semantics rather than OR. This
avoids returning irrelevant results when the user types "john booking".
"""
from __future__ import annotations

import re
from collections.abc import Iterable
from typing import Any

_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _iter_search_values(value: Any) -> Iterable[str]:
    if value is None:
        return
    if isinstance(value, dict):
        for nested in value.values():
            yield from _iter_search_values(nested)
        return
    if isinstance(value, (list, tuple, set)):
        for nested in value:
            yield from _iter_search_values(nested)
        return
    yield str(value)


def build_search_terms(*values: Any) -> list[str]:
    """Tokenize *values* into a deduplicated list of lowercase terms."""
    seen: set[str] = set()
    terms: list[str] = []
    for value in values:
        for text in _iter_search_values(value):
            for token in _TOKEN_RE.findall(text.lower()):
                if token and token not in seen:
                    seen.add(token)
                    terms.append(token)
    return terms


def build_search_query(search: str, field: str = "search_terms") -> dict:
    """Build a MongoDB ``$all`` query from a search string."""
    terms = build_search_terms(search)
    if not terms:
        return {}
    return {field: {"$all": terms}}
