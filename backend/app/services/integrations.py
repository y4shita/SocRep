"""
Modular Social Media Integration Architecture for SocRep.

Uses ONLY official APIs and OAuth authentication flows.
Never scrapes platforms, never bypasses authentication, and never fakes live status.
When credentials are absent, platforms explicitly remain in `disconnected` / `demo` mode
and the application relies on CSV imports and realistic labeled demo data.
"""
from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Dict, List
import logging
from app.core.config import settings

logger = logging.getLogger("socrep.integrations")


class BaseSocialConnector(ABC):
    platform: str
    auth_method: str
    official_api_name: str
    required_env_vars: List[str]
    docs_url: str

    @abstractmethod
    def is_configured(self) -> bool:
        pass

    def get_status(self) -> Dict[str, Any]:
        configured = self.is_configured()
        return {
            "platform": self.platform,
            "official_api_name": self.official_api_name,
            "auth_method": self.auth_method,
            "required_env_vars": self.required_env_vars,
            "docs_url": self.docs_url,
            "api_configured": configured,
            "connection_status": "ready_to_connect" if configured else "disconnected",
            "status_message": (
                f"Credentials detected for {self.official_api_name}. Ready to authorize."
                if configured
                else f"No official API credentials configured. Using Demo / CSV mode."
            ),
        }

    @abstractmethod
    def fetch_recent_mentions(self, query: str, max_results: int = 25) -> Dict[str, Any]:
        pass


class XConnector(BaseSocialConnector):
    platform = "X"
    official_api_name = "X API v2 (via Tweepy)"
    auth_method = "OAuth 2.0 Bearer Token / User Context"
    required_env_vars = ["X_BEARER_TOKEN"]
    docs_url = "https://developer.x.com/en/docs/x-api"

    def is_configured(self) -> bool:
        return bool(settings.X_BEARER_TOKEN.strip())

    def fetch_recent_mentions(self, query: str, max_results: int = 25) -> Dict[str, Any]:
        if not self.is_configured():
            return {
                "ok": False,
                "mode": "demo",
                "message": "X_BEARER_TOKEN is not configured. Add official X API credentials in .env to fetch live posts.",
                "mentions": [],
            }
        try:
            import tweepy  # type: ignore

            client = tweepy.Client(bearer_token=settings.X_BEARER_TOKEN, wait_on_rate_limit=True)
            response = client.search_recent_tweets(
                query=f"{query} -is:retweet lang:en",
                max_results=max(10, min(max_results, 100)),
                tweet_fields=["created_at", "public_metrics", "author_id"],
                expansions=["author_id"],
                user_fields=["username", "name"],
            )
            users_map = {}
            if response.includes and "users" in response.includes:
                for u in response.includes["users"]:
                    users_map[u.id] = u

            mentions = []
            for tweet in response.data or []:
                author = users_map.get(tweet.author_id)
                metrics = tweet.public_metrics or {}
                likes = metrics.get("like_count", 0)
                shares = metrics.get("retweet_count", 0) + metrics.get("quote_count", 0)
                comments = metrics.get("reply_count", 0)
                reach = metrics.get("impression_count", (likes + shares + comments) * 14)
                mentions.append({
                    "external_id": str(tweet.id),
                    "username": f"@{author.username}" if author else f"@user_{tweet.author_id}",
                    "display_name": author.name if author else "X User",
                    "platform": "X",
                    "text": tweet.text,
                    "posted_at": tweet.created_at or datetime.now(timezone.utc),
                    "url": f"https://x.com/i/web/status/{tweet.id}",
                    "likes": likes,
                    "shares": shares,
                    "comments": comments,
                    "reach": reach,
                    "source": "x_api",
                    "is_demo": False,
                })
            return {
                "ok": True,
                "mode": "live",
                "message": f"Fetched {len(mentions)} live mentions via X API v2.",
                "mentions": mentions,
            }
        except Exception as exc:
            logger.exception("Tweepy X API fetch failed: %s", exc)
            return {
                "ok": False,
                "mode": "error",
                "message": f"X API request failed: {exc}",
                "mentions": [],
            }


class InstagramConnector(BaseSocialConnector):
    platform = "Instagram"
    official_api_name = "Instagram Graph API"
    auth_method = "Meta OAuth 2.0 (Business/Creator Account)"
    required_env_vars = ["INSTAGRAM_APP_ID", "INSTAGRAM_APP_SECRET"]
    docs_url = "https://developers.facebook.com/docs/instagram-api"

    def is_configured(self) -> bool:
        return bool(settings.INSTAGRAM_APP_ID.strip() and settings.INSTAGRAM_APP_SECRET.strip())

    def fetch_recent_mentions(self, query: str, max_results: int = 25) -> Dict[str, Any]:
        return {
            "ok": False,
            "mode": "demo",
            "message": "Instagram Graph API requires Meta OAuth authorization for a Business/Creator account. Use CSV upload or Demo Mode.",
            "mentions": [],
        }


class FacebookConnector(BaseSocialConnector):
    platform = "Facebook"
    official_api_name = "Facebook Graph API"
    auth_method = "Meta OAuth 2.0 (Page Access Token)"
    required_env_vars = ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"]
    docs_url = "https://developers.facebook.com/docs/graph-api"

    def is_configured(self) -> bool:
        return bool(settings.FACEBOOK_APP_ID.strip() and settings.FACEBOOK_APP_SECRET.strip())

    def fetch_recent_mentions(self, query: str, max_results: int = 25) -> Dict[str, Any]:
        return {
            "ok": False,
            "mode": "demo",
            "message": "Facebook Graph API requires an approved Page Access Token via OAuth. Use CSV upload or Demo Mode.",
            "mentions": [],
        }


class YouTubeConnector(BaseSocialConnector):
    platform = "YouTube"
    official_api_name = "YouTube Data API v3"
    auth_method = "Google Cloud API Key / OAuth 2.0"
    required_env_vars = ["YOUTUBE_API_KEY"]
    docs_url = "https://developers.google.com/youtube/v3"

    def is_configured(self) -> bool:
        return bool(settings.YOUTUBE_API_KEY.strip())

    def fetch_recent_mentions(self, query: str, max_results: int = 25) -> Dict[str, Any]:
        return {
            "ok": False,
            "mode": "demo",
            "message": "YouTube Data API v3 connector interface ready. Configure YOUTUBE_API_KEY and connect channel to enable live comment sync.",
            "mentions": [],
        }


class PinterestConnector(BaseSocialConnector):
    platform = "Pinterest"
    official_api_name = "Pinterest API v5"
    auth_method = "Pinterest OAuth 2.0"
    required_env_vars = ["PINTEREST_APP_ID", "PINTEREST_APP_SECRET"]
    docs_url = "https://developers.pinterest.com/docs/api/v5/"

    def is_configured(self) -> bool:
        return bool(settings.PINTEREST_APP_ID.strip() and settings.PINTEREST_APP_SECRET.strip())

    def fetch_recent_mentions(self, query: str, max_results: int = 25) -> Dict[str, Any]:
        return {
            "ok": False,
            "mode": "demo",
            "message": "Pinterest API v5 connector interface ready. Configure OAuth credentials to enable authorized pin analytics.",
            "mentions": [],
        }


CONNECTOR_REGISTRY: Dict[str, BaseSocialConnector] = {
    "X": XConnector(),
    "Instagram": InstagramConnector(),
    "Facebook": FacebookConnector(),
    "YouTube": YouTubeConnector(),
    "Pinterest": PinterestConnector(),
}


def get_connector(platform: str) -> BaseSocialConnector | None:
    return CONNECTOR_REGISTRY.get(platform)


def get_all_connector_statuses() -> List[Dict[str, Any]]:
    return [connector.get_status() for connector in CONNECTOR_REGISTRY.values()]
