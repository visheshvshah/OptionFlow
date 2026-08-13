import logging

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from auth import get_current_user
from quant.black_scholes import black_scholes_call, calculate_greeks
from quant.finite_difference import crank_nicolson_call
from quant.monte_carlo import monte_carlo_call

logger = logging.getLogger("optionflow.analyse")

router = APIRouter(tags=["analyse"])


class AnalyseRequest(BaseModel):
    ticker: str = Field(..., min_length=1)
    stock_price: float = Field(..., gt=0, description="Current stock price")
    strike_K: float = Field(..., gt=0, description="Strike price")
    sigma: float = Field(..., gt=0, le=5.0, description="Implied volatility")
    rate_r: float = Field(..., ge=0, le=1.0, description="Risk-free rate")
    expiry_T: float = Field(..., gt=0, le=10.0, description="Time to expiry (years)")


@router.post("/analyse")
def analyse(request: AnalyseRequest, current_user=Depends(get_current_user)):
    try:
        bs_price = black_scholes_call(
            request.stock_price,
            request.strike_K,
            request.rate_r,
            request.sigma,
            request.expiry_T,
        )
        fd_price = crank_nicolson_call(
            request.stock_price,
            request.strike_K,
            request.rate_r,
            request.sigma,
            request.expiry_T,
        )
        mc_result = monte_carlo_call(
            request.stock_price,
            request.strike_K,
            request.rate_r,
            request.sigma,
            request.expiry_T,
        )
        greeks = calculate_greeks(
            request.stock_price,
            request.strike_K,
            request.rate_r,
            request.sigma,
            request.expiry_T,
        )

        logger.info(
            "Analysis completed for %s — BS: %.2f, FD: %.2f, MC: %.2f",
            request.ticker,
            bs_price,
            fd_price,
            mc_result["price"],
        )

        return {
            "ticker": request.ticker,
            "stock_price": request.stock_price,
            "strike_K": request.strike_K,
            "sigma": request.sigma,
            "rate_r": request.rate_r,
            "expiry_T": request.expiry_T,
            "bs_price": round(bs_price, 2),
            "fd_price": round(fd_price, 2),
            "mc_price": round(mc_result["price"], 2),
            "mc_confidence_interval": {
                "lower": round(mc_result["ci_lower"], 2),
                "upper": round(mc_result["ci_upper"], 2),
            },
            "greeks": {
                "delta": round(greeks["delta"], 4),
                "gamma": round(greeks["gamma"], 6),
                "theta": round(greeks["theta"], 4),
                "vega": round(greeks["vega"], 4),
                "rho": round(greeks["rho"], 4),
            },
        }
    except Exception as e:
        logger.error("Analysis failed for %s: %s", request.ticker, str(e), exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Analysis computation failed. Please verify your input parameters.",
        )
