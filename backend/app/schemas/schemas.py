from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# --- Auth ---
class UserRegister(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    company: Optional[str] = Field(default="SocRep Workspace", max_length=120)
    role: Optional[str] = Field(default="Brand Manager", max_length=50)
    seed_demo_data: bool = True


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: str
    company: Optional[str] = None
    avatar_initials: str
    created_at: datetime


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


# --- Brand ---
class BrandCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    handle: str = Field(default="", max_length=120)
    industry: str = Field(default="Consumer Brand", max_length=100)
    description: Optional[str] = Field(default="", max_length=500)


class BrandOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    handle: str
    industry: str
    description: Optional[str] = None
    is_demo: bool
    negative_count_threshold: int
    negative_ratio_threshold: float
    volume_spike_multiplier: float
    keyword_alert_threshold: int
    watched_keywords: List[str]
    email_alerts_enabled: bool
    digest_frequency: str
    created_at: datetime


# --- Social Integrations ---
class SocialAccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand_id: int
    platform: str
    account_handle: str
    connection_status: str
    data_mode: str
    api_configured: bool
    last_synced_at: Optional[datetime] = None
    status_message: str


class SocialAccountUpdate(BaseModel):
    account_handle: Optional[str] = Field(default=None, max_length=120)
    data_mode: Optional[str] = Field(default=None, pattern="^(demo|csv_only|live)$")


# --- Sentiment ---
class SentimentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    mention_id: int
    original_text: str
    cleaned_text: str
    polarity: float
    subjectivity: float
    sentiment: str
    confidence: float
    engine: str
    analyzed_at: datetime


class SentimentAnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)


class SentimentAnalyzeResponse(BaseModel):
    original_text: str
    cleaned_text: str
    polarity: float
    subjectivity: float
    sentiment: str
    confidence: float
    engine: str
    keywords: List[str]
    topic: str
    explanation: str


# --- Mentions ---
class MentionCreate(BaseModel):
    brand_id: Optional[int] = None
    username: str = Field(..., min_length=1, max_length=120)
    display_name: Optional[str] = Field(default="", max_length=120)
    platform: str = Field(..., min_length=1, max_length=40)
    text: str = Field(..., min_length=2, max_length=5000)
    posted_at: Optional[datetime] = None
    url: Optional[str] = Field(default="", max_length=500)
    likes: int = Field(default=0, ge=0)
    shares: int = Field(default=0, ge=0)
    comments: int = Field(default=0, ge=0)
    reach: int = Field(default=0, ge=0)
    topic: Optional[str] = Field(default=None, max_length=80)
    keywords: Optional[List[str]] = None

    @field_validator("platform")
    @classmethod
    def normalize_platform(cls, v: str) -> str:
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
        return mapping.get(v.strip().lower(), v.strip())


class MentionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand_id: int
    username: str
    display_name: Optional[str] = None
    platform: str
    text: str
    posted_at: datetime
    url: Optional[str] = None
    likes: int
    shares: int
    comments: int
    reach: int
    engagement_count: int
    topic: str
    keywords: List[str]
    source: str
    is_demo: bool
    sentiment_analysis: Optional[SentimentOut] = None


class PaginatedMentions(BaseModel):
    items: List[MentionOut]
    total: int
    page: int
    page_size: int
    total_pages: int
    is_demo_present: bool


# --- Competitors ---
class CompetitorCreate(BaseModel):
    brand_id: Optional[int] = None
    name: str = Field(..., min_length=2, max_length=120)
    handle: str = Field(default="", max_length=120)
    industry: str = Field(default="Consumer Brand", max_length=100)
    description: Optional[str] = Field(default="", max_length=500)
    total_mentions: Optional[int] = Field(default=None, ge=0)
    positive_pct: Optional[float] = Field(default=None, ge=0, le=100)
    negative_pct: Optional[float] = Field(default=None, ge=0, le=100)
    total_engagement: Optional[int] = Field(default=None, ge=0)
    total_reach: Optional[int] = Field(default=None, ge=0)


class CompetitorOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand_id: int
    name: str
    handle: str
    industry: str
    description: Optional[str] = None
    total_mentions: int
    positive_pct: float
    neutral_pct: float
    negative_pct: float
    total_engagement: int
    avg_engagement_rate: float
    total_reach: int
    trend_data: List[Dict[str, Any]]
    is_demo: bool
    share_of_voice: Optional[float] = 0.0
    created_at: datetime


# --- Alerts ---
class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand_id: int
    title: str
    reason: str
    alert_type: str
    severity: str
    status: str
    metric_value: Optional[float] = None
    threshold_value: Optional[float] = None
    related_mention_ids: List[int]
    related_mentions: List[MentionOut] = []
    triggered_at: datetime
    resolved_at: Optional[datetime] = None
    is_demo: bool


class AlertUpdate(BaseModel):
    status: str = Field(..., pattern="^(New|Investigating|Resolved)$")


# --- Reports ---
class ReportGenerateRequest(BaseModel):
    brand_id: Optional[int] = None
    title: Optional[str] = Field(default=None, max_length=200)
    report_type: str = Field(
        ..., pattern="^(daily|weekly|monthly|sentiment|platform|competitor)$"
    )
    format: str = Field(default="pdf", pattern="^(pdf|csv)$")
    days: int = Field(default=30, ge=1, le=365)
    date_from: Optional[datetime] = None
    date_to: Optional[datetime] = None


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand_id: int
    title: str
    report_type: str
    format: str
    date_from: datetime
    date_to: datetime
    file_size: int
    summary: Dict[str, Any]
    created_at: datetime


# --- Notifications ---
class NotificationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    brand_id: Optional[int] = None
    title: str
    message: str
    level: str
    link: str
    is_read: bool
    created_at: datetime


# --- Settings ---
class SettingsUpdate(BaseModel):
    # Profile fields
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    role: Optional[str] = Field(default=None, max_length=50)
    company: Optional[str] = Field(default=None, max_length=120)
    # Brand & alert threshold fields
    brand_id: Optional[int] = None
    brand_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    brand_handle: Optional[str] = Field(default=None, max_length=120)
    industry: Optional[str] = Field(default=None, max_length=100)
    negative_count_threshold: Optional[int] = Field(default=None, ge=1, le=1000)
    negative_ratio_threshold: Optional[float] = Field(default=None, ge=1.0, le=100.0)
    volume_spike_multiplier: Optional[float] = Field(default=None, ge=1.1, le=10.0)
    keyword_alert_threshold: Optional[int] = Field(default=None, ge=1, le=500)
    watched_keywords: Optional[List[str]] = None
    email_alerts_enabled: Optional[bool] = None
    digest_frequency: Optional[str] = Field(default=None, pattern="^(realtime|daily|weekly)$")
