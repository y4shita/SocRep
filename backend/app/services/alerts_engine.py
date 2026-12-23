from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import List
from sqlalchemy.orm import Session, joinedload
from app.models.models import Alert, Brand, Mention, Notification


def _create_alert_if_new(
    db: Session,
    brand: Brand,
    fingerprint: str,
    title: str,
    reason: str,
    alert_type: str,
    severity: str,
    metric_value: float,
    threshold_value: float,
    related_mention_ids: List[int],
    is_demo: bool = False,
) -> Alert | None:
    existing = (
        db.query(Alert)
        .filter(
            Alert.brand_id == brand.id,
            Alert.fingerprint == fingerprint,
            Alert.status != "Resolved",
        )
        .first()
    )
    if existing:
        return None

    alert = Alert(
        brand_id=brand.id,
        title=title,
        reason=reason,
        alert_type=alert_type,
        severity=severity,
        status="New",
        metric_value=round(metric_value, 2),
        threshold_value=round(threshold_value, 2),
        related_mention_ids=related_mention_ids[:10],
        triggered_at=datetime.now(timezone.utc),
        is_demo=is_demo,
        fingerprint=fingerprint,
    )
    db.add(alert)
    db.add(
        Notification(
            user_id=brand.owner_id,
            brand_id=brand.id,
            title=f"{severity} Alert: {title}",
            message=reason,
            level="danger" if severity in ("Critical", "High") else "warning",
            link="/alerts",
            is_read=False,
        )
    )
    return alert


def run_alert_checks(db: Session, brand: Brand, window_days: int = 7) -> List[Alert]:
    """Evaluate automated crisis & reputation alert rules for a brand."""
    now = datetime.now(timezone.utc)
    current_start = now - timedelta(days=window_days)
    prev_start = now - timedelta(days=window_days * 2)

    recent_mentions = (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .filter(Mention.brand_id == brand.id, Mention.posted_at >= current_start)
        .order_by(Mention.posted_at.desc())
        .all()
    )
    prev_mentions = (
        db.query(Mention)
        .options(joinedload(Mention.sentiment_analysis))
        .filter(
            Mention.brand_id == brand.id,
            Mention.posted_at >= prev_start,
            Mention.posted_at < current_start,
        )
        .all()
    )

    if not recent_mentions:
        return []

    is_demo_mix = all(m.is_demo for m in recent_mentions)
    created: List[Alert] = []
    date_key = now.strftime("%Y-%m-%d")

    neg_mentions = [
        m for m in recent_mentions
        if m.sentiment_analysis and m.sentiment_analysis.sentiment == "Negative"
    ]
    prev_neg = [
        m for m in prev_mentions
        if m.sentiment_analysis and m.sentiment_analysis.sentiment == "Negative"
    ]

    neg_count = len(neg_mentions)
    neg_ratio = (neg_count / len(recent_mentions)) * 100.0 if recent_mentions else 0.0
    prev_neg_ratio = (len(prev_neg) / len(prev_mentions)) * 100.0 if prev_mentions else 0.0

    # Rule 1: Negative mentions exceed threshold
    if neg_count >= brand.negative_count_threshold:
        severity = "Critical" if neg_count >= brand.negative_count_threshold * 1.8 else "High"
        alert = _create_alert_if_new(
            db,
            brand,
            fingerprint=f"neg_count_{brand.id}_{date_key}",
            title="Negative Mention Threshold Exceeded",
            reason=(
                f"{neg_count} negative mentions recorded in the last {window_days} days, "
                f"exceeding the configured threshold of {brand.negative_count_threshold}."
            ),
            alert_type="negative_threshold",
            severity=severity,
            metric_value=float(neg_count),
            threshold_value=float(brand.negative_count_threshold),
            related_mention_ids=[m.id for m in neg_mentions[:8]],
            is_demo=is_demo_mix,
        )
        if alert:
            created.append(alert)

    # Rule 2: Negative sentiment percentage surge
    if neg_ratio >= brand.negative_ratio_threshold or (prev_neg_ratio > 0 and neg_ratio - prev_neg_ratio >= 8.0):
        delta = neg_ratio - prev_neg_ratio
        severity = "Critical" if neg_ratio >= 40 else ("High" if neg_ratio >= 28 else "Medium")
        alert = _create_alert_if_new(
            db,
            brand,
            fingerprint=f"neg_surge_{brand.id}_{date_key}",
            title="Negative Sentiment Share Surge",
            reason=(
                f"Negative sentiment reached {neg_ratio:.1f}% over the last {window_days} days "
                f"(change: {delta:+.1f} pp vs previous period; threshold: {brand.negative_ratio_threshold:.1f}%)."
            ),
            alert_type="sentiment_surge",
            severity=severity,
            metric_value=neg_ratio,
            threshold_value=brand.negative_ratio_threshold,
            related_mention_ids=[m.id for m in neg_mentions[:8]],
            is_demo=is_demo_mix,
        )
        if alert:
            created.append(alert)

    # Rule 3: Mention volume spike
    if prev_mentions and len(recent_mentions) >= len(prev_mentions) * brand.volume_spike_multiplier:
        ratio = len(recent_mentions) / max(1, len(prev_mentions))
        alert = _create_alert_if_new(
            db,
            brand,
            fingerprint=f"vol_spike_{brand.id}_{date_key}",
            title="Unusual Mention Volume Spike",
            reason=(
                f"Mention volume surged to {len(recent_mentions)} posts ({ratio:.2f}x the prior "
                f"{window_days}-day count of {len(prev_mentions)})."
            ),
            alert_type="volume_spike",
            severity="High" if ratio >= 2.2 else "Medium",
            metric_value=float(len(recent_mentions)),
            threshold_value=float(len(prev_mentions) * brand.volume_spike_multiplier),
            related_mention_ids=[m.id for m in recent_mentions[:8]],
            is_demo=is_demo_mix,
        )
        if alert:
            created.append(alert)

    # Rule 4: Watched keyword frequency spike
    watched = [k.strip().lower() for k in (brand.watched_keywords or []) if k.strip()]
    if watched:
        kw_hits = Counter()
        kw_mentions = {}
        for m in recent_mentions:
            lower_text = m.text.lower()
            for kw in watched:
                if kw in lower_text:
                    kw_hits[kw] += 1
                    kw_mentions.setdefault(kw, []).append(m.id)

        for kw, count in kw_hits.most_common(3):
            if count >= brand.keyword_alert_threshold:
                alert = _create_alert_if_new(
                    db,
                    brand,
                    fingerprint=f"kw_{brand.id}_{kw}_{date_key}",
                    title=f"Keyword Spike: '{kw}'",
                    reason=(
                        f"Watched keyword '{kw}' appeared in {count} mentions within {window_days} days "
                        f"(threshold: {brand.keyword_alert_threshold})."
                    ),
                    alert_type="keyword_frequency",
                    severity="High" if count >= brand.keyword_alert_threshold * 1.6 else "Medium",
                    metric_value=float(count),
                    threshold_value=float(brand.keyword_alert_threshold),
                    related_mention_ids=kw_mentions.get(kw, [])[:8],
                    is_demo=is_demo_mix,
                )
                if alert:
                    created.append(alert)

    # Rule 5: Repeated negative feedback from the same user
    author_neg_counts = Counter(m.username for m in neg_mentions)
    for username, count in author_neg_counts.most_common(2):
        if count >= 3:
            user_m_ids = [m.id for m in neg_mentions if m.username == username]
            alert = _create_alert_if_new(
                db,
                brand,
                fingerprint=f"repeat_neg_{brand.id}_{username}_{date_key}",
                title=f"Repeated Negative Feedback ({username})",
                reason=f"Account {username} posted {count} negative mentions in the past {window_days} days.",
                alert_type="repeated_negative",
                severity="Low" if count < 5 else "Medium",
                metric_value=float(count),
                threshold_value=3.0,
                related_mention_ids=user_m_ids[:8],
                is_demo=is_demo_mix,
            )
            if alert:
                created.append(alert)

    db.commit()
    return created
