import logging
import time
from typing import Optional, Tuple

import yfinance as yf
from fastapi import APIRouter, Depends, HTTPException, status

from auth import get_current_user

logger = logging.getLogger("optionflow.stock")

router = APIRouter(prefix="/stock", tags=["stock"])


# ──────────────────────────────────────────────
# Simple TTL cache for price lookups
# ──────────────────────────────────────────────
_price_cache: dict = {}
CACHE_TTL_SECONDS = 60  # Cache prices for 60 seconds


def _get_cached_price(ticker: str) -> Optional[Tuple[float, str]]:
    """Return (price, note) from cache if still valid, else None."""
    entry = _price_cache.get(ticker)
    if entry and (time.time() - entry["timestamp"]) < CACHE_TTL_SECONDS:
        logger.debug("Cache hit for %s", ticker)
        return entry["price"], entry["note"]
    return None


def _set_cached_price(ticker: str, price: float, note: str) -> None:
    """Store price in cache with current timestamp."""
    _price_cache[ticker] = {
        "price": price,
        "note": note,
        "timestamp": time.time(),
    }


# ──────────────────────────────────────────────
# Price providers — ordered fallback chain
# ──────────────────────────────────────────────

def _fetch_yfinance(ticker: str) -> Optional[Tuple[float, str]]:
    """Primary provider: yfinance (Yahoo Finance)."""
    try:
        stock = yf.Ticker(ticker)
        hist = stock.history(period="5d")
        if not hist.empty:
            price = float(hist["Close"].iloc[-1])
            return price, "LAST_CLOSE_PRICE"
    except Exception as e:
        logger.warning("yfinance failed for %s: %s", ticker, str(e))
    return None


def _fetch_yfinance_fast_info(ticker: str) -> Optional[Tuple[float, str]]:
    """Fallback provider: yfinance fast_info (different Yahoo endpoint)."""
    try:
        stock = yf.Ticker(ticker)
        info = stock.fast_info
        price = getattr(info, "last_price", None) or getattr(info, "previous_close", None)
        if price and price > 0:
            return float(price), "FAST_INFO_PRICE"
    except Exception as e:
        logger.warning("yfinance fast_info failed for %s: %s", ticker, str(e))
    return None


# Provider chain — tried in order, first success wins
PRICE_PROVIDERS = [
    ("yfinance_history", _fetch_yfinance),
    ("yfinance_fast_info", _fetch_yfinance_fast_info),
]


def get_reliable_price(ticker: str) -> Tuple[Optional[float], Optional[str]]:
    """
    Fetch price using a fallback provider chain with caching.

    Returns (price, note) or (None, None) if all providers fail.
    """
    # Check cache first
    cached = _get_cached_price(ticker)
    if cached:
        return cached

    # Try each provider in order
    for provider_name, provider_fn in PRICE_PROVIDERS:
        result = provider_fn(ticker)
        if result:
            price, note = result
            _set_cached_price(ticker, price, note)
            logger.info("Price fetched via %s for %s: %.2f", provider_name, ticker, price)
            return price, note
        logger.info("Provider %s returned no data for %s, trying next...", provider_name, ticker)

    logger.error("All price providers failed for %s", ticker)
    return None, None


@router.get("/price")
def get_stock_price(ticker: str, current_user=Depends(get_current_user)):
    ticker = ticker.strip().upper()

    # Auto-append .NS for NSE tickers (no exchange suffix provided)
    exchange_assumed = False
    if "." not in ticker:
        ticker += ".NS"
        exchange_assumed = True

    price, note = get_reliable_price(ticker)

    if price is None:
        detail = f"Could not fetch price for {ticker}. "
        if exchange_assumed:
            detail += f"Assumed NSE exchange (.NS suffix). "
        detail += "Market may be closed or ticker invalid. Try again or enter price manually."
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=detail,
        )

    return {"ticker": ticker, "price": price, "note": note or "LIVE_PRICE"}
