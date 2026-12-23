import html
import re
from dataclasses import dataclass
from typing import List
from textblob import TextBlob


STOP_WORDS = {
    "the", "and", "for", "that", "this", "with", "from", "your", "have", "has",
    "had", "are", "was", "were", "been", "being", "will", "would", "could",
    "should", "about", "just", "like", "very", "really", "their", "there",
    "they", "them", "then", "than", "when", "what", "which", "who", "how",
    "why", "all", "any", "some", "more", "most", "other", "into", "over",
    "also", "after", "before", "still", "even", "much", "many", "only",
    "does", "did", "done", "cant", "cannot", "dont", "didnt", "isnt", "wasnt",
    "our", "out", "you", "its", "not", "but", "got", "get", "getting", "make",
    "made", "brand", "using", "used", "one", "two", "day", "days", "week",
    "month", "time", "now", "new", "ever", "way", "back", "here", "well",
}

TOPIC_RULES = {
    "Customer Support": ["support", "service", "agent", "ticket", "help", "response", "reply", "team", "rude", "helpful", "chat"],
    "Delivery & Shipping": ["shipping", "delivery", "delivered", "package", "box", "late", "delay", "delayed", "arrived", "tracking", "courier"],
    "Product Quality": ["quality", "texture", "formula", "durable", "broken", "damaged", "defective", "amazing", "design", "finish", "packaging", "craftsmanship"],
    "Pricing & Value": ["price", "pricing", "expensive", "worth", "value", "cost", "discount", "sale", "refund", "overpriced", "affordable", "subscription"],
    "App & Checkout": ["app", "website", "checkout", "login", "bug", "crash", "slow", "payment", "error", "outage", "cart", "update"],
    "Brand Campaigns": ["campaign", "ad", "launch", "collab", "creator", "reel", "video", "aesthetic", "event", "giveaway", "influencer"],
}


@dataclass
class SentimentResult:
    original_text: str
    cleaned_text: str
    polarity: float
    subjectivity: float
    sentiment: str
    confidence: float
    keywords: List[str]
    topic: str
    engine: str = "TextBlob"


def clean_text(text: str) -> str:
    """Clean and normalize social media text before TextBlob scoring."""
    if not text:
        return ""
    cleaned = html.unescape(text)
    cleaned = re.sub(r"https?://\S+|www\.\S+", " ", cleaned)  # strip URLs
    cleaned = re.sub(r"@\w+", " ", cleaned)  # remove @mentions
    cleaned = cleaned.replace("#", " ")  # retain hashtag words without symbol
    cleaned = re.sub(r"[^\w\s'.,!?-]", " ", cleaned)  # strip emojis / unusual symbols
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned.lower()


def extract_keywords(cleaned: str, max_keywords: int = 5) -> List[str]:
    tokens = re.findall(r"[a-z]{3,}", cleaned)
    filtered = [t for t in tokens if t not in STOP_WORDS]
    seen = set()
    ordered = []
    for token in filtered:
        if token not in seen:
            seen.add(token)
            ordered.append(token)
        if len(ordered) >= max_keywords:
            break
    return ordered


def detect_topic(cleaned: str) -> str:
    best_topic = "General"
    best_score = 0
    for topic, words in TOPIC_RULES.items():
        score = sum(1 for w in words if re.search(rf"\b{re.escape(w)}\b", cleaned))
        if score > best_score:
            best_score = score
            best_topic = topic
    return best_topic


def classify_polarity(polarity: float) -> str:
    if polarity > 0.05:
        return "Positive"
    if polarity < -0.05:
        return "Negative"
    return "Neutral"


def compute_confidence(polarity: float, subjectivity: float) -> float:
    """Heuristic confidence score in [0.50, 0.99] based on polarity distance and subjectivity."""
    magnitude = abs(polarity)
    if polarity > 0.05 or polarity < -0.05:
        base = 0.58 + min(0.36, magnitude * 0.45) + (subjectivity * 0.05)
    else:
        # Neutral confidence increases when polarity sits near 0
        neutral_closeness = max(0.0, 0.05 - magnitude) / 0.05
        base = 0.56 + neutral_closeness * 0.22
    return round(min(0.99, max(0.50, base)), 2)


def analyze_text(text: str) -> SentimentResult:
    cleaned = clean_text(text)
    if not cleaned:
        return SentimentResult(
            original_text=text,
            cleaned_text="",
            polarity=0.0,
            subjectivity=0.0,
            sentiment="Neutral",
            confidence=0.50,
            keywords=[],
            topic="General",
        )

    blob = TextBlob(cleaned)
    polarity = round(float(blob.sentiment.polarity), 4)
    subjectivity = round(float(blob.sentiment.subjectivity), 4)
    sentiment = classify_polarity(polarity)
    confidence = compute_confidence(polarity, subjectivity)
    keywords = extract_keywords(cleaned)
    topic = detect_topic(cleaned)

    return SentimentResult(
        original_text=text,
        cleaned_text=cleaned,
        polarity=polarity,
        subjectivity=subjectivity,
        sentiment=sentiment,
        confidence=confidence,
        keywords=keywords,
        topic=topic,
        engine="TextBlob",
    )


def explain_classification(result: SentimentResult) -> str:
    if result.sentiment == "Positive":
        return (
            f"Polarity {result.polarity:+.3f} exceeds +0.05 threshold → classified as Positive "
            f"(subjectivity {result.subjectivity:.2f})."
        )
    if result.sentiment == "Negative":
        return (
            f"Polarity {result.polarity:+.3f} is below -0.05 threshold → classified as Negative "
            f"(subjectivity {result.subjectivity:.2f})."
        )
    return (
        f"Polarity {result.polarity:+.3f} falls inside [-0.05, +0.05] → classified as Neutral "
        f"(subjectivity {result.subjectivity:.2f})."
    )
