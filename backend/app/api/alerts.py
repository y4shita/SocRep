from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import Alert, Brand, Mention, User
from app.schemas.schemas import AlertOut, AlertUpdate, MentionOut
from app.services.alerts_engine import run_alert_checks

router = APIRouter(prefix="/alerts", tags=["Alerts & Crisis Monitoring"])


def _hydrate_alert(db: Session, alert: Alert) -> AlertOut:
    ids = alert.related_mention_ids or []
    mentions = []
    if ids:
        mentions = (
            db.query(Mention)
            .options(joinedload(Mention.sentiment_analysis))
            .filter(Mention.id.in_(ids))
            .all()
        )
    out = AlertOut.model_validate(alert)
    out.related_mentions = [MentionOut.model_validate(m) for m in mentions]
    return out


@router.get("", response_model=List[AlertOut])
def list_alerts(
    brand_id: Optional[int] = Query(default=None),
    severity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    query = db.query(Alert).filter(Alert.brand_id == brand.id)
    if severity and severity.lower() != "all":
        query = query.filter(Alert.severity == severity.title())
    if status_filter and status_filter.lower() != "all":
        query = query.filter(Alert.status == status_filter.title())

    alerts = query.order_by(Alert.triggered_at.desc()).all()
    return [_hydrate_alert(db, a) for a in alerts]


@router.patch("/{alert_id}", response_model=AlertOut)
def update_alert_status(
    alert_id: int,
    payload: AlertUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    alert = (
        db.query(Alert)
        .join(Brand, Alert.brand_id == Brand.id)
        .filter(Alert.id == alert_id, Brand.owner_id == current_user.id)
        .first()
    )
    if not alert:
        raise HTTPException(status_code=404, detail="Alert not found.")

    alert.status = payload.status
    if payload.status == "Resolved":
        alert.resolved_at = datetime.now(timezone.utc)
    else:
        alert.resolved_at = None

    db.commit()
    db.refresh(alert)
    return _hydrate_alert(db, alert)


@router.post("/check")
def trigger_alert_check(
    brand_id: Optional[int] = Query(default=None),
    window_days: int = Query(default=7, ge=1, le=90),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    created = run_alert_checks(db, brand, window_days=window_days)
    return {
        "checked": True,
        "new_alerts_count": len(created),
        "new_alerts": [_hydrate_alert(db, a) for a in created],
        "message": (
            f"Detected and created {len(created)} new alert(s)."
            if created
            else "Alert scan complete. No new threshold breaches detected."
        ),
    }
