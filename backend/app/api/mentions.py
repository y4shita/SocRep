import csv
import io
import math
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import asc, desc, or_
from sqlalchemy.orm import Session, joinedload
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import Brand, Mention, SentimentAnalysis, User
from app.schemas.schemas import MentionCreate, MentionOut, PaginatedMentions
from app.services.alerts_engine import run_alert_checks
from app.services.sentiment_engine import analyze_text

router = APIRouter(prefix="/mentions", tags=["Brand Mentions"])


def _normalize_platform(value: str) -> str:
    mapping = {
        "x": "X",
        "twitter": "X",
        "x (twitter)": "X",
        "instagram": "Instagram",
        "ig": "Instagram",
        "facebook": "Facebook",
        "fb": "Facebook",
        "youtube": "YouTube",
        "yt": "YouTube",
        "pinterest": "Pinterest",
    }
    return mapping.get((value or "X").strip().lower(), (value or "X").strip())


def _parse_int(value, default: int = 0) -> int:
    try:
        return max(0, int(float(str(value).strip())))
    except Exception:
        return default


def _parse_date(value) -> datetime:
    if not value:
        return datetime.now(timezone.utc)
    s = str(value).strip()
    for fmt in ("%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d", "%m/%d/%Y"):
        try:
            dt = datetime.fromisoformat(s.replace("Z", "+00:00"))
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
        except Exception:
            try:
                return datetime.strptime(s, fmt).replace(tzinfo=timezone.utc)
            except Exception:
                continue
    return datetime.now(timezone.utc)


@router.get("", response_model=PaginatedMentions)
def list_mentions(
    brand_id: Optional[int] = Query(default=None),
    search: Optional[str] = Query(default=None),
    platform: Optional[str] = Query(default=None),
    sentiment: Optional[str] = Query(default=None),
    keyword: Optional[str] = Query(default=None),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    sort_by: str = Query(default="posted_at", pattern="^(posted_at|engagement_count|likes|reach|polarity)$"),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=15, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)

    query = (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .outerjoin(SentimentAnalysis, Mention.id == SentimentAnalysis.mention_id)
        .filter(Mention.brand_id == brand.id)
    )

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Mention.text.ilike(pattern),
                Mention.username.ilike(pattern),
                Mention.topic.ilike(pattern),
            )
        )

    if platform and platform.lower() != "all":
        query = query.filter(Mention.platform == _normalize_platform(platform))

    if sentiment and sentiment.lower() != "all":
        query = query.filter(SentimentAnalysis.sentiment == sentiment.title())

    if keyword and keyword.strip():
        kw_pattern = f"%{keyword.strip()}%"
        query = query.filter(Mention.text.ilike(kw_pattern))

    if date_from:
        df = date_from if date_from.tzinfo else date_from.replace(tzinfo=timezone.utc)
        query = query.filter(Mention.posted_at >= df)

    if date_to:
        dt = date_to if date_to.tzinfo else date_to.replace(tzinfo=timezone.utc)
        query = query.filter(Mention.posted_at <= dt)

    total = query.count()

    sort_col = {
        "posted_at": Mention.posted_at,
        "engagement_count": Mention.engagement_count,
        "likes": Mention.likes,
        "reach": Mention.reach,
        "polarity": SentimentAnalysis.polarity,
    }[sort_by]
    order_fn = desc if sort_order == "desc" else asc

    items = (
        query.order_by(order_fn(sort_col), desc(Mention.id))
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    total_pages = max(1, math.ceil(total / page_size)) if total else 1
    return PaginatedMentions(
        items=[MentionOut.model_validate(m) for m in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        is_demo_present=any(m.is_demo for m in items),
    )


@router.post("", response_model=MentionOut, status_code=status.HTTP_201_CREATED)
def create_mention(
    payload: MentionCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, payload.brand_id)
    analysis = analyze_text(payload.text)

    engagement = payload.likes + payload.shares + payload.comments
    reach = payload.reach if payload.reach > 0 else max(engagement * 12, 120)
    posted_at = payload.posted_at or datetime.now(timezone.utc)
    if posted_at.tzinfo is None:
        posted_at = posted_at.replace(tzinfo=timezone.utc)

    username = payload.username.strip()
    if not username.startswith("@"):
        username = f"@{username}"

    mention = Mention(
        brand_id=brand.id,
        username=username,
        display_name=(payload.display_name or username.lstrip("@")).strip(),
        platform=_normalize_platform(payload.platform),
        text=payload.text.strip(),
        posted_at=posted_at,
        url=payload.url or "",
        likes=payload.likes,
        shares=payload.shares,
        comments=payload.comments,
        reach=reach,
        engagement_count=engagement,
        topic=payload.topic or analysis.topic,
        keywords=payload.keywords if payload.keywords else analysis.keywords,
        source="manual",
        is_demo=False,
    )
    db.add(mention)
    db.flush()

    sa = SentimentAnalysis(
        mention_id=mention.id,
        original_text=analysis.original_text,
        cleaned_text=analysis.cleaned_text,
        polarity=analysis.polarity,
        subjectivity=analysis.subjectivity,
        sentiment=analysis.sentiment,
        confidence=analysis.confidence,
        engine="TextBlob",
    )
    db.add(sa)
    db.commit()

    # Check if this new mention triggers an alert
    run_alert_checks(db, brand, window_days=7)

    created = (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .filter(Mention.id == mention.id)
        .first()
    )
    return MentionOut.model_validate(created)


@router.post("/import")
async def import_mentions_csv(
    file: UploadFile = File(...),
    brand_id: Optional[int] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid .csv file.",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV file size exceeds the 5 MB limit.",
        )

    try:
        decoded = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        decoded = raw_bytes.decode("latin-1", errors="ignore")

    reader = csv.DictReader(io.StringIO(decoded))
    if not reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV file appears empty or missing headers.")

    imported = 0
    skipped = 0
    sentiment_counts = {"Positive": 0, "Neutral": 0, "Negative": 0}

    for row in reader:
        lower_row = {str(k).strip().lower(): v for k, v in row.items() if k is not None}
        text_val = (
            lower_row.get("text")
            or lower_row.get("comment")
            or lower_row.get("content")
            or lower_row.get("mention")
            or ""
        ).strip()
        if not text_val:
            skipped += 1
            continue

        username = (
            lower_row.get("username")
            or lower_row.get("author")
            or lower_row.get("user")
            or "@csv_user"
        ).strip()
        if not username.startswith("@"):
            username = f"@{username}"

        platform = _normalize_platform(lower_row.get("platform") or lower_row.get("channel") or "X")
        likes = _parse_int(lower_row.get("likes"))
        shares = _parse_int(lower_row.get("shares") or lower_row.get("retweets"))
        comments = _parse_int(lower_row.get("comments") or lower_row.get("replies"))
        engagement = likes + shares + comments
        reach = _parse_int(lower_row.get("reach"), max(engagement * 12, 100))
        posted_at = _parse_date(lower_row.get("posted_at") or lower_row.get("date") or lower_row.get("timestamp"))

        analysis = analyze_text(text_val)
        sentiment_counts[analysis.sentiment] += 1

        mention = Mention(
            brand_id=brand.id,
            username=username,
            display_name=username.lstrip("@"),
            platform=platform,
            text=text_val,
            posted_at=posted_at,
            likes=likes,
            shares=shares,
            comments=comments,
            reach=reach,
            engagement_count=engagement,
            topic=lower_row.get("topic") or analysis.topic,
            keywords=analysis.keywords,
            source="csv",
            is_demo=False,
        )
        db.add(mention)
        db.flush()

        db.add(
            SentimentAnalysis(
                mention_id=mention.id,
                original_text=analysis.original_text,
                cleaned_text=analysis.cleaned_text,
                polarity=analysis.polarity,
                subjectivity=analysis.subjectivity,
                sentiment=analysis.sentiment,
                confidence=analysis.confidence,
                engine="TextBlob",
            )
        )
        imported += 1
        if imported >= 2000:
            break

    db.commit()
    new_alerts = run_alert_checks(db, brand, window_days=7)

    return {
        "imported": imported,
        "skipped": skipped,
        "sentiment_breakdown": sentiment_counts,
        "alerts_triggered": len(new_alerts),
        "message": f"Imported {imported} mentions and analyzed them with TextBlob.",
    }


@router.get("/{mention_id}", response_model=MentionOut)
def get_mention(
    mention_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mention = (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .join(Brand, Mention.brand_id == Brand.id)
        .filter(Mention.id == mention_id, Brand.owner_id == current_user.id)
        .first()
    )
    if not mention:
        raise HTTPException(status_code=404, detail="Mention not found.")
    return MentionOut.model_validate(mention)


@router.delete("/{mention_id}")
def delete_mention(
    mention_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mention = (
        db.query(Mention)
        .join(Brand, Mention.brand_id == Brand.id)
        .filter(Mention.id == mention_id, Brand.owner_id == current_user.id)
        .first()
    )
    if not mention:
        raise HTTPException(status_code=404, detail="Mention not found.")
    db.delete(mention)
    db.commit()
    return {"deleted": True, "id": mention_id}
