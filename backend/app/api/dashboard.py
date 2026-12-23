from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.analytics.dashboard import (
    get_dashboard_summary,
    get_dashboard_trends,
    get_platform_breakdown,
)
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import User

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/summary")
def dashboard_summary(
    brand_id: Optional[int] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    return get_dashboard_summary(db, brand, days=days, date_from=date_from, date_to=date_to)


@router.get("/trends")
def dashboard_trends(
    brand_id: Optional[int] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    return get_dashboard_trends(db, brand, days=days, date_from=date_from, date_to=date_to)


@router.get("/platforms")
def dashboard_platforms(
    brand_id: Optional[int] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    return get_platform_breakdown(db, brand, days=days, date_from=date_from, date_to=date_to)
