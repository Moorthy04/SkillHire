"""Write to the admin's activity log. Logging must never break the action being logged."""

import logging

logger = logging.getLogger(__name__)


def log(kind, verb, summary, *, actor=None, target=None, detail="", link="", failed=False):
    from apps.core.models import ActivityLog

    try:
        ActivityLog.objects.create(
            kind=kind, verb=verb, summary=summary[:300], detail=detail or "",
            actor=actor if actor is not None and getattr(actor, "pk", None) else None,
            actor_label=(actor.email if actor is not None and getattr(actor, "pk", None) else "")[:200],
            target_type=target._meta.model_name if target is not None else "",
            target_id=target.pk if target is not None else None,
            link=link[:300], failed=failed,
        )
    except Exception:  # noqa: BLE001 - an audit line is never worth failing the request for
        logger.exception("Could not write activity log line: %s", summary)
