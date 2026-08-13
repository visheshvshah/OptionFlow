from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field


# ──────────────────────────────────────────────
# User schemas
# ──────────────────────────────────────────────

class UserBase(BaseModel):
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=8, description="Password must be at least 8 characters")


class User(UserBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# Analysis schemas
# ──────────────────────────────────────────────

class AnalysisBase(BaseModel):
    ticker: str = Field(..., min_length=1, description="Stock ticker symbol")
    stock_price: float = Field(..., gt=0, description="Current stock price (must be positive)")
    strike_K: float = Field(..., gt=0, description="Strike price (must be positive)")
    sigma: float = Field(..., gt=0, le=5.0, description="Implied volatility (must be positive)")
    rate_r: float = Field(..., ge=0, le=1.0, description="Risk-free rate (0 to 1)")
    expiry_T: float = Field(..., gt=0, le=10.0, description="Time to expiry in years (must be positive)")


class AnalysisCreate(AnalysisBase):
    pass


class Analysis(AnalysisBase):
    id: int
    user_id: int
    bs_price: Optional[float] = None
    fd_price: Optional[float] = None
    mc_price: Optional[float] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ──────────────────────────────────────────────
# Greeks schemas
# ──────────────────────────────────────────────

class GreeksBase(BaseModel):
    delta: float
    gamma: float
    theta: float
    vega: float
    rho: float


class GreeksCreate(GreeksBase):
    pass


class Greeks(GreeksBase):
    id: int
    analysis_id: int

    class Config:
        from_attributes = True