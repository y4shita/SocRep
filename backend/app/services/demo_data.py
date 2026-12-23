import csv
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Dict, List
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.security import hash_password
from app.models.models import (
    Alert,
    Brand,
    Competitor,
    Mention,
    Notification,
    SentimentAnalysis,
    SocialAccount,
    User,
)
from app.services.alerts_engine import run_alert_checks
from app.services.integrations import get_all_connector_statuses
from app.services.sentiment_engine import analyze_text


PLATFORMS = ["X", "Instagram", "Facebook", "YouTube", "Pinterest"]
PLATFORM_WEIGHTS = [0.30, 0.28, 0.16, 0.15, 0.11]

USERNAMES = [
    "@maya.creates", "@sophie.chen", "@liam_patel", "@chloe.designs", "@arjun.k",
    "@elena.rossi", "@noah_vance", "@priya.sharma", "@olivia_m", "@daniel.kim",
    "@zara.ali", "@lucas.b", "@amara.j", "@ethan.w", "@nina.glow",
    "@rhea_verma", "@omar.hassan", "@hannah.l", "@dev.nair", "@claire.v",
    "@tessa.rogers", "@kieran.d", "@sana.mirza", "@jason.reed", "@isabelle.f",
    "@aditi.rao", "@ben.holloway", "@mira.s", "@gabriel.c", "@ruby.thorne",
    "@kavya.m", "@owen.hart", "@freya.lind", "@marcus.t", "@ananya.b",
    "@jules.p", "@emily.wu", "@theo.grant", "@shreya.d", "@felix.m",
]

DISPLAY_NAMES = {
    "@maya.creates": "Maya Kapoor",
    "@sophie.chen": "Sophie Chen",
    "@liam_patel": "Liam Patel",
    "@chloe.designs": "Chloe Bennett",
    "@arjun.k": "Arjun Kulkarni",
    "@elena.rossi": "Elena Rossi",
    "@noah_vance": "Noah Vance",
    "@priya.sharma": "Priya Sharma",
    "@olivia_m": "Olivia Martinez",
    "@daniel.kim": "Daniel Kim",
    "@zara.ali": "Zara Ali",
    "@lucas.b": "Lucas Brooks",
    "@amara.j": "Amara Johnson",
    "@ethan.w": "Ethan Wright",
    "@nina.glow": "Nina Malhotra",
    "@rhea_verma": "Rhea Verma",
    "@omar.hassan": "Omar Hassan",
    "@hannah.l": "Hannah Lee",
    "@dev.nair": "Dev Nair",
    "@claire.v": "Claire Laurent",
}

VELORA_TEMPLATES = {
    "Positive": [
        "Absolutely love the new {brand} glow serum! My skin feels so smooth and radiant after just one week.",
        "Customer support at {brand} resolved my exchange quickly and warmly. Amazing service and super friendly team!",
        "The packaging aesthetic from {brand} is stunning. Thoughtful, minimal, and everything arrived in perfect condition.",
        "Best skincare investment I made this year. {brand} barrier cream is lightweight, soothing, and truly worth the price!",
        "Watched the latest {brand} creator reel and tried the hydration mist—instant favorite, smells fresh and works great.",
        "Fast shipping and wonderful quality! {brand} exceeded my expectations again with this spring launch.",
        "My dermatologist actually complimented my routine after switching to {brand}. Gentle, effective, and clean formula.",
        "Finally found a moisturizer that gives real luminosity without feeling heavy. Thank you {brand}!",
        "The loyalty rewards and bundle discount on {brand} made restocking so affordable. Super happy customer!",
        "Saved five pins from {brand}'s new botanical lookbook. Their brand design and storytelling are so inspiring.",
        "Just finished my second bottle of {brand} vitamin C drops—bright, even skin tone and zero irritation!",
        "Incredible tutorial on YouTube by {brand}. Easy routine steps and honest results on sensitive skin.",
    ],
    "Neutral": [
        "Anyone tried the {brand} overnight mask yet? Thinking about ordering it during the weekend sale.",
        "Received my {brand} order today. Standard cardboard packaging, planning to test the cleanser tonight.",
        "Comparing ingredients between {brand} and Lumina Botanics before buying a full-size bottle.",
        "Does {brand} ship internationally to Canada? Checking their checkout FAQ right now.",
        "{brand} just announced a new limited edition travel kit on Instagram for next month.",
        "Saw {brand} featured in a skincare routine video. Might pick up the travel size to try it out.",
        "Checking the price list for {brand} bundles. Roughly mid-range compared to similar indie brands.",
        "Restocked the basics from {brand}. Texture is fine and pretty much what the description says.",
        "Quick question for {brand}: is the new sunscreen fragrance-free and suitable under makeup?",
        "Stopped by the {brand} pop-up showcase today. Nice display and plenty of samples on hand.",
    ],
    "Negative": [
        "Very disappointed with {brand}. My delivery is delayed by 9 days and tracking hasn't updated at all!",
        "Terrible customer service experience with {brand}—still waiting for a refund reply after sending three tickets.",
        "The pump on my {brand} bottle arrived broken and leaked inside the box. Poor packaging quality.",
        "Checkout kept showing a payment error and the {brand} app crashed twice during the flash sale. Frustrating!",
        "Overpriced for how tiny the jar is. Expected much better quality and value from {brand}.",
        "My order from {brand} was delayed again and customer support gave me a vague copy-paste response. Awful!",
        "Honestly shocked at the damaged seal on my {brand} serum. Need an immediate replacement or refund.",
        "The new formula update from {brand} feels sticky and irritating. Please bring back the original version!",
        "Huge outage on the {brand} website right at launch time. Worst checkout experience I have had all year.",
        "Still no refund processed by {brand} after returning the defective kit two weeks ago. Never ordering again.",
    ],
}

NUVRA_TEMPLATES = {
    "Positive": [
        "The soundstage on the {brand} Studio Pro headphones is incredible! Crystal clear vocals and deep bass.",
        "Battery life on {brand} earbuds easily lasted my entire 12-hour flight. Fantastic build quality and comfort!",
        "Super fast warranty replacement from {brand} customer support. Friendly team and zero hassle!",
        "Best noise cancellation under $250. {brand} beats way more expensive brands for daily commuting.",
        "Sleek matte rose finish from {brand} looks gorgeous on my desk setup. Great design and lightweight feel.",
        "Just watched the {brand} audio review on YouTube and bought a pair—blown away by the clarity and fit!",
        "Pairing the {brand} speaker via Bluetooth was instant and seamless. Worth every single penny.",
        "Loving the spatial audio update in the {brand} app! Smooth interface and awesome EQ presets.",
    ],
    "Neutral": [
        "Comparing latency specs on {brand} versus PulseWave earbuds for video editing and meetings.",
        "Picked up the {brand} charging case accessory today. Will test durability over the next couple weeks.",
        "Does the {brand} firmware update support multipoint Bluetooth on Windows laptops?",
        "{brand} just released a colorway preview for their summer headphone drop.",
        "Watched an unboxing of {brand} wireless mics. Specs look pretty standard for the price bracket.",
        "Checking store availability for {brand} replacement ear cushions near downtown.",
    ],
    "Negative": [
        "My {brand} left earbud stopped charging after one month. Really disappointing and defective hardware!",
        "The {brand} mobile app keeps crashing every time I open the equalizer settings. Terrible update!",
        "Delivery for my {brand} headset is severely delayed and support won't approve a refund.",
        "Awful microphone clarity on calls with {brand}—sounds muffled and noisy indoors.",
        "Feels overpriced when Bluetooth drops randomly during workouts. Frustrating bug from {brand}.",
        "Returned my damaged {brand} speaker ten days ago and still no refund email. Bad service experience!",
    ],
}


def _seed_social_accounts(db: Session, brand: Brand) -> None:
    statuses = get_all_connector_statuses()
    for st in statuses:
        existing = (
            db.query(SocialAccount)
            .filter(SocialAccount.brand_id == brand.id, SocialAccount.platform == st["platform"])
            .first()
        )
        if existing:
            continue
        db.add(
            SocialAccount(
                brand_id=brand.id,
                platform=st["platform"],
                account_handle=brand.handle if st["platform"] in ("X", "Instagram") else "",
                connection_status="disconnected",
                data_mode="demo",
                api_configured=st["api_configured"],
                status_message=st["status_message"],
            )
        )


def _generate_competitor_trend(rng: random.Random, base_mentions: int, base_pos: float, days: int = 14) -> List[Dict]:
    now = datetime.now(timezone.utc)
    points = []
    for i in range(days - 1, -1, -1):
        d = (now - timedelta(days=i)).strftime("%b %d")
        vol = max(4, int((base_mentions / 30) * rng.uniform(0.7, 1.38)))
        pos = round(max(30.0, min(90.0, base_pos + rng.uniform(-6.0, 6.0))), 1)
        points.append({"date": d, "mentions": vol, "positive_pct": pos})
    return points


def _seed_competitors(db: Session, brand: Brand, rng: random.Random) -> None:
    if brand.name == "Velora Skincare":
        comp_specs = [
            ("Lumina Botanics", "@luminabotanics", "Clean beauty & botanical serums", 340, 62.4, 17.1, 21450, 5.2),
            ("AuraPure Labs", "@aurapurelabs", "Clinical barrier-care skincare", 285, 56.8, 22.4, 16820, 4.6),
            ("Solis Beauty", "@solisbeauty", "Minimalist daily glow essentials", 220, 68.2, 11.8, 18940, 6.1),
            ("Petal & Dew", "@petalanddew", "Affordable Gen-Z skincare line", 195, 49.5, 28.0, 12100, 3.8),
        ]
    else:
        comp_specs = [
            ("PulseWave Audio", "@pulsewave", "Consumer wireless headphones & buds", 310, 59.0, 19.5, 24100, 5.4),
            ("Sonora Acoustics", "@sonoraaudio", "Audiophile portable speakers", 210, 67.1, 12.2, 15200, 4.9),
            ("EchoPeak Tech", "@echopeak", "Gaming & creator microphones", 245, 52.4, 25.6, 17400, 4.1),
        ]

    for name, handle, desc, mentions, pos_pct, neg_pct, engagement, eng_rate in comp_specs:
        neu_pct = round(max(0.0, 100.0 - pos_pct - neg_pct), 1)
        reach = int(engagement / max(0.01, eng_rate / 100.0))
        db.add(
            Competitor(
                brand_id=brand.id,
                name=name,
                handle=handle,
                industry=brand.industry,
                description=desc,
                total_mentions=mentions,
                positive_pct=pos_pct,
                neutral_pct=neu_pct,
                negative_pct=neg_pct,
                total_engagement=engagement,
                avg_engagement_rate=eng_rate,
                total_reach=reach,
                trend_data=_generate_competitor_trend(rng, mentions, pos_pct),
                is_demo=True,
            )
        )


def seed_brand_mentions(
    db: Session,
    brand: Brand,
    count: int = 320,
    seed: int = 42,
    templates: Dict[str, List[str]] | None = None,
) -> List[Dict]:
    rng = random.Random(seed)
    tpl = templates or VELORA_TEMPLATES
    now = datetime.now(timezone.utc)
    csv_rows: List[Dict] = []

    for i in range(count):
        # Create a realistic spike of activity & slightly higher negative feedback in last 6 days
        if i < int(count * 0.28):
            days_ago = rng.uniform(0, 6.2)
            sentiment_pick = rng.choices(["Positive", "Neutral", "Negative"], weights=[0.46, 0.22, 0.32])[0]
        elif i < int(count * 0.68):
            days_ago = rng.uniform(6.2, 24.0)
            sentiment_pick = rng.choices(["Positive", "Neutral", "Negative"], weights=[0.60, 0.23, 0.17])[0]
        else:
            days_ago = rng.uniform(24.0, 48.0)
            sentiment_pick = rng.choices(["Positive", "Neutral", "Negative"], weights=[0.57, 0.25, 0.18])[0]

        posted_at = now - timedelta(days=days_ago, minutes=rng.randint(0, 59))
        platform = rng.choices(PLATFORMS, weights=PLATFORM_WEIGHTS)[0]
        username = rng.choice(USERNAMES)
        display_name = DISPLAY_NAMES.get(username, username.lstrip("@").replace(".", " ").replace("_", " ").title())

        raw_text = rng.choice(tpl[sentiment_pick]).format(brand=brand.name)
        # Add minor natural variance for uniqueness
        suffixes = ["", " #skincare" if "Skincare" in brand.name else " #audio", " Highly recommend checking this out!" if sentiment_pick == "Positive" else "", " Please look into this." if sentiment_pick == "Negative" else ""]
        text = raw_text + (rng.choice(suffixes) if rng.random() < 0.35 else "")

        # Platform-realistic engagement numbers
        base_mult = {"Instagram": 1.6, "YouTube": 1.4, "X": 1.0, "Facebook": 0.9, "Pinterest": 1.1}[platform]
        likes = int(rng.lognormvariate(3.6, 0.85) * base_mult)
        shares = int(likes * rng.uniform(0.08, 0.28))
        comments = int(likes * rng.uniform(0.06, 0.25))
        if sentiment_pick == "Negative":
            comments = int(comments * 1.6)
            shares = int(shares * 1.3)
        engagement = likes + shares + comments
        reach = max(engagement * 10, int(engagement * rng.uniform(11, 28)))

        analysis = analyze_text(text)

        mention = Mention(
            brand_id=brand.id,
            username=username,
            display_name=display_name,
            platform=platform,
            text=text,
            posted_at=posted_at,
            url=f"https://example-demo.socrep.app/{platform.lower()}/{brand.id}/{i+1}",
            likes=likes,
            shares=shares,
            comments=comments,
            reach=reach,
            engagement_count=engagement,
            topic=analysis.topic,
            keywords=analysis.keywords,
            source="demo",
            is_demo=True,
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
                analyzed_at=posted_at + timedelta(minutes=2),
            )
        )

        csv_rows.append({
            "brand": brand.name,
            "username": username,
            "platform": platform,
            "text": text,
            "posted_at": posted_at.isoformat(),
            "likes": likes,
            "shares": shares,
            "comments": comments,
            "reach": reach,
            "topic": analysis.topic,
            "sentiment": analysis.sentiment,
            "polarity": analysis.polarity,
            "subjectivity": analysis.subjectivity,
        })

    # Add repeated negative feedback from one user to trigger alert rule 5 naturally
    repeat_user = "@angry.buyer_99"
    for r_idx in range(3):
        posted_at = now - timedelta(days=r_idx + 0.5, hours=r_idx * 2)
        text = f"Still waiting on a refund for my delayed and damaged {brand.name} order #{4020 + r_idx}. Terrible support!"
        analysis = analyze_text(text)
        m = Mention(
            brand_id=brand.id,
            username=repeat_user,
            display_name="Jordan Ellis",
            platform="X",
            text=text,
            posted_at=posted_at,
            url=f"https://example-demo.socrep.app/x/{brand.id}/repeat-{r_idx}",
            likes=18 + r_idx * 7,
            shares=9 + r_idx * 4,
            comments=14 + r_idx * 5,
            reach=1900 + r_idx * 500,
            engagement_count=41 + r_idx * 16,
            topic=analysis.topic,
            keywords=analysis.keywords,
            source="demo",
            is_demo=True,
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
                analyzed_at=posted_at + timedelta(minutes=1),
            )
        )

    db.commit()
    return csv_rows


def export_demo_csv(rows: List[Dict], path: Path | None = None) -> Path:
    target = path or (settings.DATA_DIR / "demo_mentions.csv")
    if not rows:
        return target
    target.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = list(rows[0].keys())
    with target.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
    return target


def seed_workspace_for_user(db: Session, user: User, write_csv: bool = False) -> None:
    """Create realistic demo brands, 550+ mentions, competitors, integrations, and alerts for a user."""
    rng = random.Random(2026)

    brand1 = Brand(
        owner_id=user.id,
        name="Velora Skincare",
        handle="@veloraskincare",
        industry="Beauty & Skincare",
        description="Botanical skincare and barrier-care essentials monitored in SocRep Demo Mode.",
        is_demo=True,
        negative_count_threshold=14,
        negative_ratio_threshold=26.0,
        volume_spike_multiplier=1.6,
        keyword_alert_threshold=6,
        watched_keywords=["refund", "delayed", "broken", "damaged", "terrible", "outage", "crash"],
    )
    brand2 = Brand(
        owner_id=user.id,
        name="Nuvra Audio",
        handle="@nuvraaudio",
        industry="Consumer Audio Tech",
        description="Modern wireless audio & creator gear monitored in SocRep Demo Mode.",
        is_demo=True,
        negative_count_threshold=12,
        negative_ratio_threshold=25.0,
        volume_spike_multiplier=1.6,
        keyword_alert_threshold=5,
        watched_keywords=["defective", "crashing", "refund", "delayed", "terrible", "bug"],
    )
    db.add_all([brand1, brand2])
    db.flush()

    all_rows: List[Dict] = []
    for brand, cnt, sd, tpl in [
        (brand1, 340, 101, VELORA_TEMPLATES),
        (brand2, 220, 202, NUVRA_TEMPLATES),
    ]:
        _seed_social_accounts(db, brand)
        _seed_competitors(db, brand, rng)
        db.commit()
        rows = seed_brand_mentions(db, brand, count=cnt, seed=sd, templates=tpl)
        all_rows.extend(rows)
        run_alert_checks(db, brand, window_days=7)

    # Welcome notification explaining demo mode
    db.add(
        Notification(
            user_id=user.id,
            brand_id=brand1.id,
            title="Welcome to SocRep Demo Workspace",
            message=(
                f"Seeded {len(all_rows)}+ realistic social mentions across 2 sample brands "
                "using Python TextBlob sentiment scoring. Connect official APIs or upload CSVs anytime."
            ),
            level="info",
            link="/settings",
            is_read=False,
        )
    )
    db.commit()

    if write_csv or not (settings.DATA_DIR / "demo_mentions.csv").exists():
        export_demo_csv(all_rows)


def reset_user_demo_data(db: Session, user: User) -> Dict:
    """Delete user's demo brands & notifications and re-seed fresh demo dataset."""
    existing_brands = db.query(Brand).filter(Brand.owner_id == user.id, Brand.is_demo.is_(True)).all()
    for b in existing_brands:
        db.delete(b)
    db.query(Notification).filter(Notification.user_id == user.id).delete()
    db.commit()

    seed_workspace_for_user(db, user, write_csv=True)
    brands = db.query(Brand).filter(Brand.owner_id == user.id).all()
    total_mentions = (
        db.query(Mention)
        .join(Brand, Mention.brand_id == Brand.id)
        .filter(Brand.owner_id == user.id)
        .count()
    )
    return {
        "brands_count": len(brands),
        "mentions_count": total_mentions,
        "message": f"Demo workspace reset with {total_mentions} mentions across {len(brands)} brands.",
    }


def ensure_initial_demo_user(db: Session) -> None:
    """Ensure the built-in portfolio demo account exists on first boot."""
    demo_email = "demo@socrep.app"
    existing = db.query(User).filter(User.email == demo_email).first()
    if existing:
        # Ensure CSV file exists on disk
        if not (settings.DATA_DIR / "demo_mentions.csv").exists():
            mentions = (
                db.query(Mention)
                .join(Brand, Mention.brand_id == Brand.id)
                .filter(Brand.owner_id == existing.id)
                .limit(600)
                .all()
            )
            rows = [
                {
                    "brand": m.brand.name if m.brand else "Velora Skincare",
                    "username": m.username,
                    "platform": m.platform,
                    "text": m.text,
                    "posted_at": m.posted_at.isoformat(),
                    "likes": m.likes,
                    "shares": m.shares,
                    "comments": m.comments,
                    "reach": m.reach,
                    "topic": m.topic,
                    "sentiment": m.sentiment_analysis.sentiment if m.sentiment_analysis else "Neutral",
                    "polarity": m.sentiment_analysis.polarity if m.sentiment_analysis else 0.0,
                    "subjectivity": m.sentiment_analysis.subjectivity if m.sentiment_analysis else 0.0,
                }
                for m in mentions
            ]
            export_demo_csv(rows)
        return

    user = User(
        full_name="Maya Laurent",
        email=demo_email,
        hashed_password=hash_password("socrep123"),
        role="Head of Brand Insights",
        company="Velora Studio Group",
        avatar_initials="ML",
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    seed_workspace_for_user(db, user, write_csv=True)
