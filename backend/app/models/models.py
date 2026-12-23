from datetime import datetime, timezone
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.database.session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="Brand Manager", nullable=False)
    company = Column(String(120), default="SocRep Workspace", nullable=True)
    avatar_initials = Column(String(4), default="SR", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    brands = relationship("Brand", back_populates="owner", cascade="all, delete-orphan")
    notifications = relationship("Notification", back_populates="user", cascade="all, delete-orphan")


class Brand(Base):
    __tablename__ = "brands"

    id = Column(Integer, primary_key=True, index=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    handle = Column(String(120), default="", nullable=False)
    industry = Column(String(100), default="Consumer Brand", nullable=False)
    description = Column(Text, default="", nullable=True)
    is_demo = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)

    # Alert threshold settings
    negative_count_threshold = Column(Integer, default=15, nullable=False)
    negative_ratio_threshold = Column(Float, default=30.0, nullable=False)
    volume_spike_multiplier = Column(Float, default=1.75, nullable=False)
    keyword_alert_threshold = Column(Integer, default=8, nullable=False)
    watched_keywords = Column(JSON, default=lambda: ["refund", "scam", "broken", "delay", "terrible", "crash", "outage"], nullable=False)
    email_alerts_enabled = Column(Boolean, default=True, nullable=False)
    digest_frequency = Column(String(20), default="daily", nullable=False)

    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    owner = relationship("User", back_populates="brands")
    social_accounts = relationship("SocialAccount", back_populates="brand", cascade="all, delete-orphan")
    mentions = relationship("Mention", back_populates="brand", cascade="all, delete-orphan")
    competitors = relationship("Competitor", back_populates="brand", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="brand", cascade="all, delete-orphan")
    reports = relationship("Report", back_populates="brand", cascade="all, delete-orphan")

    __table_args__ = (UniqueConstraint("owner_id", "name", name="uq_owner_brand_name"),)


class SocialAccount(Base):
    __tablename__ = "social_accounts"

    id = Column(Integer, primary_key=True, index=True)
    brand_id = Column(Integer, ForeignKey("brands.id", ondelete="CASCADE"), nullable=False, index=True)
    platform = Column(String(40), nullable=False)  # X, Instagram, Facebook, YouTube, Pinterest
    account_handle = Column(String(120), default="", nullable=False)
    connection_status = Column(String(30), default="disconnected", nullable=False)  # connected, disconnected, error, pending_oauth
    data_mode = Column(String(20), default="demo", nullable=False)  # live, demo, csv_only
    api_configured = Column(Boolean, default=False, nullable=False)
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    status_message = Column(String(255), default="API credentials not configured. Using demo/CSV data.", nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    brand = relationship("Brand", back_populates="social_accounts")

    __table_args__ = (UniqueConstraint("brand_id", "platform", name="uq_brand_platform"),)


class Mention(Base):
    __tablename__ = "mentions"

    id = Column(Integer, primary_key=True, index=True)
    brand_id = Column(Integer, ForeignKey("brands.id", ondelete="CASCADE"), nullable=False, index=True)
    username = Column(String(120), nullable=False, index=True)
    display_name = Column(String(120), default="", nullable=True)
    platform = Column(String(40), nullable=False, index=True)
    text = Column(Text, nullable=False)
    posted_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    url = Column(String(500), default="", nullable=True)
    likes = Column(Integer, default=0, nullable=False)
    shares = Column(Integer, default=0, nullable=False)
    comments = Column(Integer, default=0, nullable=False)
    reach = Column(Integer, default=0, nullable=False)
    engagement_count = Column(Integer, default=0, nullable=False, index=True)
    topic = Column(String(80), default="General", nullable=False, index=True)
    keywords = Column(JSON, default=list, nullable=False)
    source = Column(String(30), default="demo", nullable=False)  # demo, manual, csv, x_api
    is_demo = Column(Boolean, default=False, nullable=False)
    external_id = Column(String(120), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    brand = relationship("Brand", back_populates="mentions")
    sentiment_analysis = relationship(
        "SentimentAnalysis",
        back_populates="mention",
        uselist=False,
        cascade="all, delete-orphan",
    )

    __table_args__ = (
        Index("ix_mentions_brand_posted", "brand_id", "posted_at"),
        Index("ix_mentions_brand_platform", "brand_id", "platform"),
    )


class SentimentAnalysis(Base):
    __tablename__ = "sentiment_analyses"

    id = Column(Integer, primary_key=True, index=True)
    mention_id = Column(
        Integer,
        ForeignKey("mentions.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    original_text = Column(Text, nullable=False)
    cleaned_text = Column(Text, nullable=False)
    polarity = Column(Float, nullable=False, index=True)
    subjectivity = Column(Float, nullable=False)
    sentiment = Column(String(20), nullable=False, index=True)  # Positive, Neutral, Negative
    confidence = Column(Float, nullable=False)
    engine = Column(String(40), default="TextBlob", nullable=False)
    analyzed_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    mention = relationship("Mention", back_populates="sentiment_analysis")


class Competitor(Base):
    __tablename__ = "competitors"

    id = Column(Integer, primary_key=True, index=True)
    brand_id = Column(Integer, ForeignKey("brands.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(120), nullable=False)
    handle = Column(String(120), default="", nullable=False)
    industry = Column(String(100), default="Consumer Brand", nullable=False)
    description = Column(Text, default="", nullable=True)
    total_mentions = Column(Integer, default=0, nullable=False)
    positive_pct = Column(Float, default=0.0, nullable=False)
    neutral_pct = Column(Float, default=0.0, nullable=False)
    negative_pct = Column(Float, default=0.0, nullable=False)
    total_engagement = Column(Integer, default=0, nullable=False)
    avg_engagement_rate = Column(Float, default=0.0, nullable=False)
    total_reach = Column(Integer, default=0, nullable=False)
    trend_data = Column(JSON, default=list, nullable=False)  # list of {date, mentions, positive_pct}
    is_demo = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow, nullable=False)

    brand = relationship("Brand", back_populates="competitors")

    __table_args__ = (UniqueConstraint("brand_id", "name", name="uq_brand_competitor_name"),)


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    brand_id = Column(Integer, ForeignKey("brands.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    reason = Column(Text, nullable=False)
    alert_type = Column(String(50), nullable=False)  # negative_threshold, sentiment_surge, volume_spike, keyword_frequency, repeated_negative
    severity = Column(String(20), nullable=False, index=True)  # Low, Medium, High, Critical
    status = Column(String(20), default="New", nullable=False, index=True)  # New, Investigating, Resolved
    metric_value = Column(Float, nullable=True)
    threshold_value = Column(Float, nullable=True)
    related_mention_ids = Column(JSON, default=list, nullable=False)
    triggered_at = Column(DateTime(timezone=True), default=utcnow, nullable=False, index=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    is_demo = Column(Boolean, default=False, nullable=False)
    fingerprint = Column(String(120), nullable=True, index=True)

    brand = relationship("Brand", back_populates="alerts")


class Report(Base):
    __tablename__ = "reports"

    id = Column(Integer, primary_key=True, index=True)
    brand_id = Column(Integer, ForeignKey("brands.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    report_type = Column(String(60), nullable=False)  # daily, weekly, monthly, sentiment, platform, competitor
    format = Column(String(10), default="pdf", nullable=False)  # pdf, csv
    date_from = Column(DateTime(timezone=True), nullable=False)
    date_to = Column(DateTime(timezone=True), nullable=False)
    file_path = Column(String(500), nullable=False)
    file_size = Column(Integer, default=0, nullable=False)
    summary = Column(JSON, default=dict, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    brand = relationship("Brand", back_populates="reports")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    brand_id = Column(Integer, ForeignKey("brands.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(160), nullable=False)
    message = Column(Text, nullable=False)
    level = Column(String(20), default="info", nullable=False)  # info, warning, danger, success
    link = Column(String(200), default="/alerts", nullable=False)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=utcnow, nullable=False)

    user = relationship("User", back_populates="notifications")
