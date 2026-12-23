import random
from datetime import datetime, timedelta, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.analytics.dashboard import get_dashboard_summary
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import Competitor, User
from app.schemas.schemas import CompetitorCreate, CompetitorOut

router = APIRouter(prefix="/competitors", tags=["Competitors"])


def _build_trend(total_mentions: int, pos_pct: float, days: int = 14):
    rng = random.Random(total_mentions + int(pos_pct * 10))
    now = datetime.now(timezone.utc)
    return [
        {
            "date": (now - timedelta(days=i)).strftime("%b %d"),
            "mentions": max(2, int((total_mentions / 30) * rng.uniform(0.65, 1.35))),
            "positive_pct": round(max(20.0, min(95.0, pos_pct + rng.uniform(-6.0, 6.0))), 1),
        }
        for i in range(days - 1, -1, -1)
    ]


@router.get("", response_model=List[CompetitorOut])
def list_competitors(
    brand_id: Optional[int] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    summary = get_dashboard_summary(db, brand, days=30)
    brand_mentions = summary["kpis"]["total_mentions"]["value"]
    competitors = db.query(Competitor).filter(Competitor.brand_id == brand.id).order_by(Competitor.total_mentions.desc()).all()

    total_sov = brand_mentions + sum(c.total_mentions for c in competitors)
    results = []
    for c in competitors:
        out = CompetitorOut.model_validate(c)
        out.share_of_voice = round((c.total_mentions / max(1, total_sov)) * 100.0, 1)
        results.append(out)
    return results


@router.post("", response_model=CompetitorOut, status_code=status.HTTP_201_CREATED)
def add_competitor(
    payload: CompetitorCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, payload.brand_id)
    exists = (
        db.query(Competitor)
        .filter(Competitor.brand_id == brand.id, Competitor.name == payload.name.strip())
        .first()
    )
    if exists:
        raise HTTPException(status_code=409, detail="Competitor with this name already exists.")

    rng = random.Random(len(payload.name) * 97 + brand.id)
    mentions = payload.total_mentions if payload.total_mentions is not None else rng.randint(120, 320)
    pos_pct = payload.positive_pct if payload.positive_pct is not None else round(rng.uniform(48.0, 70.0), 1)
    neg_pct = payload.negative_pct if payload.negative_pct is not None else round(rng.uniform(10.0, min(32.0, 100.0 - pos_pct)), 1)
    neu_pct = round(max(0.0, 100.0 - pos_pct - neg_pct), 1)
    engagement = payload.total_engagement if payload.total_engagement is not None else int(mentions * rng.uniform(45, 85))
    reach = payload.total_reach if payload.total_reach is not None else int(engagement * rng.uniform(18, 28))
    eng_rate = round((engagement / max(1, reach)) * 100.0, 2)

    comp = Competitor(
        brand_id=brand.id,
        name=payload.name.strip(),
        handle=payload.handle.strip(),
        industry=payload.industry.strip(),
        description=(payload.description or "Benchmark competitor added by user (sample data if no live API configured).").strip(),
        total_mentions=mentions,
        positive_pct=pos_pct,
        neutral_pct=neu_pct,
        negative_pct=neg_pct,
        total_engagement=engagement,
        avg_engagement_rate=eng_rate,
        total_reach=reach,
        trend_data=_build_trend(mentions, pos_pct),
        is_demo=True,
    )
    db.add(comp)
    db.commit()
    db.refresh(comp)
    out = CompetitorOut.model_validate(comp)
    out.share_of_voice = 0.0
    return out


@router.get("/compare")
def compare_competitors(
    brand_id: Optional[int] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    summary = get_dashboard_summary(db, brand, days=days)
    competitors = db.query(Competitor).filter(Competitor.brand_id == brand.id).all()

    brand_row = {
        "id": f"brand-{brand.id}",
        "name": brand.name,
        "handle": brand.handle,
        "is_own_brand": True,
        "is_demo": summary["is_demo_present"],
        "total_mentions": summary["kpis"]["total_mentions"]["value"],
        "positive_pct": summary["kpis"]["positive_sentiment"]["value"],
        "neutral_pct": summary["sentiment_distribution"][1]["percentage"],
        "negative_pct": summary["kpis"]["negative_sentiment"]["value"],
        "total_engagement": summary["engagement_totals"]["total"],
        "avg_engagement_rate": summary["kpis"]["engagement_rate"]["value"],
        "total_reach": summary["kpis"]["total_reach"]["value"],
    }

    rows = [brand_row]
    for c in competitors:
        rows.append({
            "id": c.id,
            "name": c.name,
            "handle": c.handle,
            "is_own_brand": False,
            "is_demo": c.is_demo,
            "total_mentions": c.total_mentions,
            "positive_pct": c.positive_pct,
            "neutral_pct": c.neutral_pct,
            "negative_pct": c.negative_pct,
            "total_engagement": c.total_engagement,
            "avg_engagement_rate": c.avg_engagement_rate,
            "total_reach": c.total_reach,
            "trend_data": c.trend_data or [],
        })

    total_mentions_pool = sum(r["total_mentions"] for r in rows)
    for r in rows:
        r["share_of_voice"] = round((r["total_mentions"] / max(1, total_mentions_pool)) * 100.0, 1)

    return {
        "brand_name": brand.name,
        "comparison": rows,
        "total_market_mentions": total_mentions_pool,
        "is_demo_note": "Competitor benchmarks use clearly labeled sample data because third-party private API access is not connected.",
    }


@router.delete("/{competitor_id}")
def delete_competitor(
    competitor_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comp = (
        db.query(Competitor)
        .filter(Competitor.id == competitor_id)
        .first()
    )
    if not comp:
        raise HTTPException(status_code=404, detail="Competitor not found.")
    resolve_user_brand(db, current_user, comp.brand_id)
    db.delete(comp)
    db.commit()
    return {"deleted": True, "id": competitor_id}
