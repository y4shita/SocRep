from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from app.analytics.dashboard import get_dashboard_trends, get_sentiment_summary
from app.core.deps import get_current_user, resolve_user_brand
from app.database.session import get_db
from app.models.models import User
from app.schemas.schemas import SentimentAnalyzeRequest, SentimentAnalyzeResponse
from app.services.sentiment_engine import analyze_text, explain_classification

router = APIRouter(prefix="/sentiment", tags=["Sentiment Analysis"])


@router.get("/summary")
def sentiment_summary(
    brand_id: Optional[int] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    return get_sentiment_summary(db, brand, days=days, date_from=date_from, date_to=date_to)


@router.get("/trends")
def sentiment_trends(
    brand_id: Optional[int] = Query(default=None),
    days: int = Query(default=30, ge=1, le=365),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = resolve_user_brand(db, current_user, brand_id)
    return get_dashboard_trends(db, brand, days=days, date_from=date_from, date_to=date_to)


@router.post("/analyze", response_model=SentimentAnalyzeResponse)
def analyze_single_text(
    payload: SentimentAnalyzeRequest,
    current_user: User = Depends(get_current_user),
):
    result = analyze_text(payload.text)
    return SentimentAnalyzeResponse(
        original_text=result.original_text,
        cleaned_text=result.cleaned_text,
        polarity=result.polarity,
        subjectivity=result.subjectivity,
        sentiment=result.sentiment,
        confidence=result.confidence,
        engine=result.engine,
        keywords=result.keywords,
        topic=result.topic,
        explanation=explain_classification(result),
    )
