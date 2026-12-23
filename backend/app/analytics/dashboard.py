from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple
from sqlalchemy.orm import Session, joinedload
from app.models.models import Alert, Brand, Mention
from app.services.sentiment_engine import STOP_WORDS


def resolve_date_range(
    days: int = 30,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> Tuple[datetime, datetime, datetime, datetime]:
    now = datetime.now(timezone.utc)
    end = date_to if date_to else now
    if end.tzinfo is None:
        end = end.replace(tzinfo=timezone.utc)

    if date_from:
        start = date_from
        if start.tzinfo is None:
            start = start.replace(tzinfo=timezone.utc)
    else:
        start = end - timedelta(days=max(1, days))

    span = max(timedelta(days=1), end - start)
    prev_end = start
    prev_start = start - span
    return start, end, prev_start, prev_end


def _pct_change(current: float, previous: float) -> float:
    if previous == 0:
        return 100.0 if current > 0 else 0.0
    return round(((current - previous) / previous) * 100.0, 1)


def _load_mentions(db: Session, brand_id: int, start: datetime, end: datetime) -> List[Mention]:
    return (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .filter(
            Mention.brand_id == brand_id,
            Mention.posted_at >= start,
            Mention.posted_at <= end,
        )
        .order_by(Mention.posted_at.desc())
        .all()
    )


def _compute_metrics(mentions: List[Mention]) -> Dict[str, Any]:
    total = len(mentions)
    pos = neu = neg = 0
    total_eng = total_reach = total_likes = total_shares = total_comments = 0
    polarity_sum = 0.0

    for m in mentions:
        total_eng += m.engagement_count or 0
        total_reach += m.reach or 0
        total_likes += m.likes or 0
        total_shares += m.shares or 0
        total_comments += m.comments or 0
        sa = m.sentiment_analysis
        if sa:
            polarity_sum += sa.polarity
            if sa.sentiment == "Positive":
                pos += 1
            elif sa.sentiment == "Negative":
                neg += 1
            else:
                neu += 1
        else:
            neu += 1

    pos_pct = round((pos / total) * 100.0, 1) if total else 0.0
    neu_pct = round((neu / total) * 100.0, 1) if total else 0.0
    neg_pct = round((neg / total) * 100.0, 1) if total else 0.0
    eng_rate = round((total_eng / total_reach) * 100.0, 2) if total_reach else 0.0
    avg_polarity = round(polarity_sum / total, 3) if total else 0.0

    return {
        "total_mentions": total,
        "positive_count": pos,
        "neutral_count": neu,
        "negative_count": neg,
        "positive_pct": pos_pct,
        "neutral_pct": neu_pct,
        "negative_pct": neg_pct,
        "total_engagement": total_eng,
        "total_reach": total_reach,
        "total_likes": total_likes,
        "total_shares": total_shares,
        "total_comments": total_comments,
        "engagement_rate": eng_rate,
        "avg_polarity": avg_polarity,
    }


def _extract_top_keywords(mentions: List[Mention], limit: int = 12) -> List[Dict[str, Any]]:
    counter: Counter[str] = Counter()
    sentiment_by_kw: Dict[str, Counter[str]] = defaultdict(Counter)
    for m in mentions:
        sent = m.sentiment_analysis.sentiment if m.sentiment_analysis else "Neutral"
        kws = m.keywords or []
        for kw in kws:
            k = str(kw).strip().lower()
            if len(k) < 3 or k in STOP_WORDS:
                continue
            counter[k] += 1
            sentiment_by_kw[k][sent] += 1

    results = []
    for kw, count in counter.most_common(limit):
        dominant = sentiment_by_kw[kw].most_common(1)[0][0]
        results.append({
            "keyword": kw,
            "count": count,
            "sentiment": dominant,
        })
    return results


def _mention_to_dict(m: Mention) -> Dict[str, Any]:
    sa = m.sentiment_analysis
    return {
        "id": m.id,
        "brand_id": m.brand_id,
        "username": m.username,
        "display_name": m.display_name,
        "platform": m.platform,
        "text": m.text,
        "posted_at": m.posted_at.isoformat() if m.posted_at else None,
        "url": m.url,
        "likes": m.likes,
        "shares": m.shares,
        "comments": m.comments,
        "reach": m.reach,
        "engagement_count": m.engagement_count,
        "topic": m.topic,
        "keywords": m.keywords or [],
        "source": m.source,
        "is_demo": m.is_demo,
        "sentiment": sa.sentiment if sa else "Neutral",
        "polarity": sa.polarity if sa else 0.0,
        "subjectivity": sa.subjectivity if sa else 0.0,
        "confidence": sa.confidence if sa else 0.5,
    }


def get_dashboard_summary(
    db: Session,
    brand: Brand,
    days: int = 30,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> Dict[str, Any]:
    start, end, prev_start, prev_end = resolve_date_range(days, date_from, date_to)
    current_mentions = _load_mentions(db, brand.id, start, end)
    prev_mentions = _load_mentions(db, brand.id, prev_start, prev_end)

    cur = _compute_metrics(current_mentions)
    prv = _compute_metrics(prev_mentions)

    active_alerts_count = (
        db.query(Alert)
        .filter(Alert.brand_id == brand.id, Alert.status != "Resolved")
        .count()
    )
    prev_alerts_count = (
        db.query(Alert)
        .filter(
            Alert.brand_id == brand.id,
            Alert.triggered_at >= prev_start,
            Alert.triggered_at < prev_end,
        )
        .count()
    )

    recent_alerts_q = (
        db.query(Alert)
        .filter(Alert.brand_id == brand.id)
        .order_by(Alert.triggered_at.desc())
        .limit(5)
        .all()
    )

    topic_counter: Counter[str] = Counter()
    topic_pos: Counter[str] = Counter()
    for m in current_mentions:
        t = m.topic or "General"
        topic_counter[t] += 1
        if m.sentiment_analysis and m.sentiment_analysis.sentiment == "Positive":
            topic_pos[t] += 1

    most_discussed_topics = [
        {
            "topic": topic,
            "count": count,
            "share_pct": round((count / max(1, cur["total_mentions"])) * 100.0, 1),
            "positive_pct": round((topic_pos[topic] / count) * 100.0, 1),
        }
        for topic, count in topic_counter.most_common(6)
    ]

    platform_stats = get_platform_breakdown(db, brand, days, date_from, date_to)["platforms"]
    top_platforms = sorted(platform_stats, key=lambda p: p["engagement"], reverse=True)[:4]

    neg_mentions = [
        m for m in current_mentions
        if m.sentiment_analysis and m.sentiment_analysis.sentiment == "Negative"
    ][:6]

    is_demo_present = any(m.is_demo for m in current_mentions) or brand.is_demo
    is_live_present = any(not m.is_demo for m in current_mentions)

    return {
        "brand": {"id": brand.id, "name": brand.name, "handle": brand.handle, "industry": brand.industry},
        "date_range": {
            "start": start.isoformat(),
            "end": end.isoformat(),
            "days": max(1, (end - start).days),
        },
        "data_mode": "mixed" if (is_demo_present and is_live_present) else ("demo" if is_demo_present else "live"),
        "is_demo_present": is_demo_present,
        "kpis": {
            "total_mentions": {
                "value": cur["total_mentions"],
                "previous": prv["total_mentions"],
                "change_pct": _pct_change(cur["total_mentions"], prv["total_mentions"]),
            },
            "positive_sentiment": {
                "value": cur["positive_pct"],
                "previous": prv["positive_pct"],
                "change_pct": round(cur["positive_pct"] - prv["positive_pct"], 1),
                "count": cur["positive_count"],
            },
            "negative_sentiment": {
                "value": cur["negative_pct"],
                "previous": prv["negative_pct"],
                "change_pct": round(cur["negative_pct"] - prv["negative_pct"], 1),
                "count": cur["negative_count"],
            },
            "engagement_rate": {
                "value": cur["engagement_rate"],
                "previous": prv["engagement_rate"],
                "change_pct": round(cur["engagement_rate"] - prv["engagement_rate"], 2),
                "total_engagement": cur["total_engagement"],
            },
            "total_reach": {
                "value": cur["total_reach"],
                "previous": prv["total_reach"],
                "change_pct": _pct_change(cur["total_reach"], prv["total_reach"]),
            },
            "active_alerts": {
                "value": active_alerts_count,
                "previous": prev_alerts_count,
                "change_pct": _pct_change(active_alerts_count, prev_alerts_count) if prev_alerts_count else 0.0,
            },
        },
        "sentiment_distribution": [
            {"name": "Positive", "value": cur["positive_count"], "percentage": cur["positive_pct"], "color": "#65B89C"},
            {"name": "Neutral", "value": cur["neutral_count"], "percentage": cur["neutral_pct"], "color": "#E7B66F"},
            {"name": "Negative", "value": cur["negative_count"], "percentage": cur["negative_pct"], "color": "#D75B70"},
        ],
        "engagement_totals": {
            "likes": cur["total_likes"],
            "shares": cur["total_shares"],
            "comments": cur["total_comments"],
            "total": cur["total_engagement"],
            "avg_polarity": cur["avg_polarity"],
        },
        "recent_mentions": [_mention_to_dict(m) for m in current_mentions[:6]],
        "latest_negative_reviews": [_mention_to_dict(m) for m in neg_mentions],
        "trending_keywords": _extract_top_keywords(current_mentions, limit=12),
        "top_platforms": top_platforms,
        "most_discussed_topics": most_discussed_topics,
        "recent_alerts": [
            {
                "id": a.id,
                "title": a.title,
                "reason": a.reason,
                "severity": a.severity,
                "status": a.status,
                "triggered_at": a.triggered_at.isoformat(),
                "is_demo": a.is_demo,
            }
            for a in recent_alerts_q
        ],
    }


def get_dashboard_trends(
    db: Session,
    brand: Brand,
    days: int = 30,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> Dict[str, Any]:
    start, end, _, _ = resolve_date_range(days, date_from, date_to)
    mentions = _load_mentions(db, brand.id, start, end)

    buckets: Dict[str, Dict[str, Any]] = {}
    cursor = start.replace(hour=0, minute=0, second=0, microsecond=0)
    end_day = end.replace(hour=0, minute=0, second=0, microsecond=0)
    while cursor <= end_day:
        key = cursor.strftime("%Y-%m-%d")
        buckets[key] = {
            "date": key,
            "label": cursor.strftime("%b %d"),
            "mentions": 0,
            "positive": 0,
            "neutral": 0,
            "negative": 0,
            "engagement": 0,
            "reach": 0,
            "polarity_sum": 0.0,
        }
        cursor += timedelta(days=1)

    for m in mentions:
        key = m.posted_at.strftime("%Y-%m-%d")
        if key not in buckets:
            continue
        b = buckets[key]
        b["mentions"] += 1
        b["engagement"] += m.engagement_count or 0
        b["reach"] += m.reach or 0
        sa = m.sentiment_analysis
        if sa:
            b["polarity_sum"] += sa.polarity
            if sa.sentiment == "Positive":
                b["positive"] += 1
            elif sa.sentiment == "Negative":
                b["negative"] += 1
            else:
                b["neutral"] += 1
        else:
            b["neutral"] += 1

    series = []
    for key in sorted(buckets.keys()):
        b = buckets[key]
        total = b["mentions"]
        series.append({
            "date": b["date"],
            "label": b["label"],
            "mentions": total,
            "positive": b["positive"],
            "neutral": b["neutral"],
            "negative": b["negative"],
            "positive_pct": round((b["positive"] / total) * 100.0, 1) if total else 0.0,
            "negative_pct": round((b["negative"] / total) * 100.0, 1) if total else 0.0,
            "neutral_pct": round((b["neutral"] / total) * 100.0, 1) if total else 0.0,
            "engagement": b["engagement"],
            "reach": b["reach"],
            "avg_polarity": round(b["polarity_sum"] / total, 3) if total else 0.0,
        })

    return {"series": series, "total_days": len(series)}


def get_platform_breakdown(
    db: Session,
    brand: Brand,
    days: int = 30,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> Dict[str, Any]:
    start, end, _, _ = resolve_date_range(days, date_from, date_to)
    mentions = _load_mentions(db, brand.id, start, end)

    platforms_order = ["X", "Instagram", "Facebook", "YouTube", "Pinterest"]
    stats: Dict[str, Dict[str, Any]] = {
        p: {
            "platform": p,
            "mentions": 0,
            "positive": 0,
            "neutral": 0,
            "negative": 0,
            "likes": 0,
            "shares": 0,
            "comments": 0,
            "engagement": 0,
            "reach": 0,
        }
        for p in platforms_order
    }

    for m in mentions:
        p = m.platform or "Other"
        if p not in stats:
            stats[p] = {
                "platform": p,
                "mentions": 0,
                "positive": 0,
                "neutral": 0,
                "negative": 0,
                "likes": 0,
                "shares": 0,
                "comments": 0,
                "engagement": 0,
                "reach": 0,
            }
        s = stats[p]
        s["mentions"] += 1
        s["likes"] += m.likes or 0
        s["shares"] += m.shares or 0
        s["comments"] += m.comments or 0
        s["engagement"] += m.engagement_count or 0
        s["reach"] += m.reach or 0
        sa = m.sentiment_analysis
        if sa:
            if sa.sentiment == "Positive":
                s["positive"] += 1
            elif sa.sentiment == "Negative":
                s["negative"] += 1
            else:
                s["neutral"] += 1
        else:
            s["neutral"] += 1

    result = []
    for s in stats.values():
        total = s["mentions"]
        result.append({
            **s,
            "positive_pct": round((s["positive"] / total) * 100.0, 1) if total else 0.0,
            "neutral_pct": round((s["neutral"] / total) * 100.0, 1) if total else 0.0,
            "negative_pct": round((s["negative"] / total) * 100.0, 1) if total else 0.0,
            "engagement_rate": round((s["engagement"] / s["reach"]) * 100.0, 2) if s["reach"] else 0.0,
            "avg_engagement": round(s["engagement"] / total, 1) if total else 0.0,
        })

    return {"platforms": result}


def get_sentiment_summary(
    db: Session,
    brand: Brand,
    days: int = 30,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
) -> Dict[str, Any]:
    start, end, _, _ = resolve_date_range(days, date_from, date_to)
    mentions = _load_mentions(db, brand.id, start, end)
    metrics = _compute_metrics(mentions)

    pos_mentions = [m for m in mentions if m.sentiment_analysis and m.sentiment_analysis.sentiment == "Positive"]
    neg_mentions = [m for m in mentions if m.sentiment_analysis and m.sentiment_analysis.sentiment == "Negative"]

    subjectivity_vals = [m.sentiment_analysis.subjectivity for m in mentions if m.sentiment_analysis]
    avg_subjectivity = round(sum(subjectivity_vals) / len(subjectivity_vals), 3) if subjectivity_vals else 0.0
    confidence_vals = [m.sentiment_analysis.confidence for m in mentions if m.sentiment_analysis]
    avg_confidence = round(sum(confidence_vals) / len(confidence_vals), 2) if confidence_vals else 0.0

    # Polarity histogram (-1 to +1 in 8 bins)
    bins = [
        {"range": "-1.0 to -0.5", "min": -1.01, "max": -0.5, "count": 0, "sentiment": "Negative"},
        {"range": "-0.5 to -0.05", "min": -0.5, "max": -0.05, "count": 0, "sentiment": "Negative"},
        {"range": "-0.05 to +0.05", "min": -0.05, "max": 0.05, "count": 0, "sentiment": "Neutral"},
        {"range": "+0.05 to +0.5", "min": 0.05, "max": 0.5, "count": 0, "sentiment": "Positive"},
        {"range": "+0.5 to +1.0", "min": 0.5, "max": 1.01, "count": 0, "sentiment": "Positive"},
    ]
    for m in mentions:
        if not m.sentiment_analysis:
            continue
        p = m.sentiment_analysis.polarity
        for b in bins:
            if b["min"] < p <= b["max"]:
                b["count"] += 1
                break

    platform_data = get_platform_breakdown(db, brand, days, date_from, date_to)["platforms"]

    return {
        "totals": metrics,
        "avg_subjectivity": avg_subjectivity,
        "avg_confidence": avg_confidence,
        "distribution": [
            {"name": "Positive", "value": metrics["positive_count"], "percentage": metrics["positive_pct"], "color": "#65B89C"},
            {"name": "Neutral", "value": metrics["neutral_count"], "percentage": metrics["neutral_pct"], "color": "#E7B66F"},
            {"name": "Negative", "value": metrics["negative_count"], "percentage": metrics["negative_pct"], "color": "#D75B70"},
        ],
        "polarity_histogram": [{"range": b["range"], "count": b["count"], "sentiment": b["sentiment"]} for b in bins],
        "platform_sentiment": platform_data,
        "positive_keywords": _extract_top_keywords(pos_mentions, limit=12),
        "negative_keywords": _extract_top_keywords(neg_mentions, limit=12),
        "engine_info": {
            "name": "TextBlob",
            "rules": {
                "positive": "Polarity > +0.05",
                "neutral": "-0.05 ≤ Polarity ≤ +0.05",
                "negative": "Polarity < -0.05",
            },
            "limitations": (
                "TextBlob is a lexicon-based baseline sentiment classifier. "
                "It provides fast, explainable polarity and subjectivity scoring, "
                "but can misinterpret sarcasm, slang, irony, emojis, and domain-specific context."
            ),
        },
        "is_demo_present": any(m.is_demo for m in mentions),
    }
