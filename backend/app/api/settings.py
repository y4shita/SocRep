from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import Brand, Mention, Notification, SentimentAnalysis, SocialAccount, User
from app.schemas.schemas import (
    BrandCreate,
    BrandOut,
    NotificationOut,
    SettingsUpdate,
    SocialAccountOut,
    SocialAccountUpdate,
    UserOut,
)
from app.services.demo_data import _seed_social_accounts, reset_user_demo_data
from app.services.integrations import get_all_connector_statuses, get_connector
from app.services.sentiment_engine import analyze_text

router = APIRouter(tags=["Settings, Brands & Integrations"])


@router.get("/settings")
def get_settings(
    brand_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    brands = db.query(Brand).filter(Brand.owner_id == current_user.id, Brand.is_active.is_(True)).order_by(Brand.id.asc()).all()
    accounts = db.query(SocialAccount).filter(SocialAccount.brand_id == brand.id).all()
    connector_meta = {c["platform"]: c for c in get_all_connector_statuses()}

    integrations = []
    for acc in accounts:
        meta = connector_meta.get(acc.platform, {})
        integrations.append({
            **SocialAccountOut.model_validate(acc).model_dump(),
            "api_configured": meta.get("api_configured", False),
            "official_api_name": meta.get("official_api_name", ""),
            "auth_method": meta.get("auth_method", ""),
            "required_env_vars": meta.get("required_env_vars", []),
            "docs_url": meta.get("docs_url", ""),
        })

    return {
        "user": UserOut.model_validate(current_user),
        "brand": BrandOut.model_validate(brand),
        "brands": [BrandOut.model_validate(b) for b in brands],
        "integrations": integrations,
    }


@router.patch("/settings")
def update_settings(
    payload: SettingsUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, payload.brand_id)

    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
        parts = [p for p in current_user.full_name.split() if p]
        current_user.avatar_initials = (parts[0][0] + parts[-1][0]).upper() if len(parts) > 1 else current_user.full_name[:2].upper()
    if payload.role is not None:
        current_user.role = payload.role.strip()
    if payload.company is not None:
        current_user.company = payload.company.strip()

    if payload.brand_name is not None:
        brand.name = payload.brand_name.strip()
    if payload.brand_handle is not None:
        brand.handle = payload.brand_handle.strip()
    if payload.industry is not None:
        brand.industry = payload.industry.strip()
    if payload.negative_count_threshold is not None:
        brand.negative_count_threshold = payload.negative_count_threshold
    if payload.negative_ratio_threshold is not None:
        brand.negative_ratio_threshold = payload.negative_ratio_threshold
    if payload.volume_spike_multiplier is not None:
        brand.volume_spike_multiplier = payload.volume_spike_multiplier
    if payload.keyword_alert_threshold is not None:
        brand.keyword_alert_threshold = payload.keyword_alert_threshold
    if payload.watched_keywords is not None:
        brand.watched_keywords = [k.strip().lower() for k in payload.watched_keywords if k.strip()]
    if payload.email_alerts_enabled is not None:
        brand.email_alerts_enabled = payload.email_alerts_enabled
    if payload.digest_frequency is not None:
        brand.digest_frequency = payload.digest_frequency

    db.commit()
    db.refresh(current_user)
    db.refresh(brand)

    return {
        "updated": True,
        "user": UserOut.model_validate(current_user),
        "brand": BrandOut.model_validate(brand),
    }


@router.get("/brands", response_model=List[BrandOut])
def list_brands(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brands = (
        db.query(Brand)
        .filter(Brand.owner_id == current_user.id, Brand.is_active.is_(True))
        .order_by(Brand.id.asc())
        .all()
    )
    return [BrandOut.model_validate(b) for b in brands]


@router.post("/brands", response_model=BrandOut, status_code=status.HTTP_201_CREATED)
def create_brand(
    payload: BrandCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    existing = db.query(Brand).filter(Brand.owner_id == current_user.id, Brand.name == payload.name.strip()).first()
    if existing:
        raise HTTPException(status_code=409, detail="You already monitor a brand with this name.")

    brand = Brand(
        owner_id=current_user.id,
        name=payload.name.strip(),
        handle=payload.handle.strip(),
        industry=payload.industry.strip(),
        description=(payload.description or "").strip(),
        is_demo=False,
    )
    db.add(brand)
    db.flush()
    _seed_social_accounts(db, brand)
    db.commit()
    db.refresh(brand)
    return BrandOut.model_validate(brand)


@router.patch("/integrations/{platform}")
def update_integration(
    platform: str,
    payload: SocialAccountUpdate,
    brand_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    acc = (
        db.query(SocialAccount)
        .filter(SocialAccount.brand_id == brand.id, SocialAccount.platform == platform)
        .first()
    )
    if not acc:
        raise HTTPException(status_code=404, detail="Integration platform not found.")

    connector = get_connector(platform)
    configured = connector.is_configured() if connector else False

    if payload.account_handle is not None:
        acc.account_handle = payload.account_handle.strip()

    if payload.data_mode == "live" and not configured:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot switch {platform} to live mode: official API credentials are not configured in server .env.",
        )

    if payload.data_mode is not None:
        acc.data_mode = payload.data_mode
    acc.api_configured = configured
    acc.connection_status = "ready_to_connect" if configured else "disconnected"
    db.commit()
    db.refresh(acc)
    return SocialAccountOut.model_validate(acc)


@router.post("/integrations/{platform}/sync")
def sync_integration(
    platform: str,
    brand_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    connector = get_connector(platform)
    if not connector:
        raise HTTPException(status_code=404, detail="Unsupported platform.")

    query_term = brand.handle or brand.name
    result = connector.fetch_recent_mentions(query=query_term, max_results=20)
    saved = 0
    if result.get("ok") and result.get("mentions"):
        for item in result["mentions"]:
            dup = db.query(Mention).filter(Mention.brand_id == brand.id, Mention.external_id == item["external_id"]).first()
            if dup:
                continue
            analysis = analyze_text(item["text"])
            eng = item["likes"] + item["shares"] + item["comments"]
            m = Mention(
                brand_id=brand.id,
                username=item["username"],
                display_name=item["display_name"],
                platform=item["platform"],
                text=item["text"],
                posted_at=item["posted_at"],
                url=item["url"],
                likes=item["likes"],
                shares=item["shares"],
                comments=item["comments"],
                reach=item["reach"],
                engagement_count=eng,
                topic=analysis.topic,
                keywords=analysis.keywords,
                source=item["source"],
                is_demo=False,
                external_id=item["external_id"],
            )
            db.add(m)
            db.flush()
            db.add(
                SentimentAnalysis(
                    mention_id=m.id,
                    original_text=analysis.original_text,
                    cleaned_text=analysis.cleaned_text,
                    polarity=analysis.polarity,
                    subjectivity=analysis.subjectivity,
                    sentiment=analysis.sentiment,
                    confidence=analysis.confidence,
                    engine="TextBlob",
                )
            )
            saved += 1

        acc = (
            db.query(SocialAccount)
            .filter(SocialAccount.brand_id == brand.id, SocialAccount.platform == platform)
            .first()
        )
        if acc:
            acc.last_synced_at = datetime.now(timezone.utc)
            acc.connection_status = "connected"
            acc.data_mode = "live"
            acc.status_message = f"Last synced {saved} live mentions via official API."
        db.commit()

    return {**result, "saved_count": saved}


@router.get("/notifications", response_model=List[NotificationOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notifs = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(20)
        .all()
    )
    return [NotificationOut.model_validate(n) for n in notifs]


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(Notification.id == notification_id, Notification.user_id == current_user.id)
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"ok": True}


@router.post("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read.is_(False)).update({"is_read": True})
    db.commit()
    return {"ok": True}


@router.post("/demo/reset")
def reset_demo(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return reset_user_demo_data(db, current_user)
