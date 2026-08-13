"""
Unit tests for the OptionFlow quant module.

Tests the three pricing models (Black-Scholes, Crank-Nicolson FD, Monte Carlo)
against the README's stated validation numbers and known analytical properties.
"""
import math

import numpy as np
import pytest

from quant.black_scholes import black_scholes_call, calculate_d1, calculate_d2, calculate_greeks
from quant.finite_difference import crank_nicolson_call
from quant.monte_carlo import monte_carlo_call


# ──────────────────────────────────────────────
# Test parameters from the README's validation table
# ──────────────────────────────────────────────
# S=2500, K=2500, r=0.07, σ=0.25, T=0.25
# Expected: BS≈146.40, FD≈144.78, MC≈146.36
S = 2500.0
K = 2500.0
r = 0.07
sigma = 0.25
T = 0.25


class TestBlackScholes:
    """Tests for the analytical Black-Scholes pricing and Greeks."""

    def test_call_price_matches_readme_validation(self):
        price = black_scholes_call(S, K, r, sigma, T)
        # Allow ~₹1 tolerance for rounding differences
        assert abs(price - 146.40) < 2.0, f"BS price {price:.2f} too far from expected 146.40"

    def test_atm_call_price_positive(self):
        price = black_scholes_call(S, K, r, sigma, T)
        assert price > 0

    def test_deep_itm_call_approaches_intrinsic(self):
        # Deep in-the-money: S >> K
        price = black_scholes_call(5000, 1000, r, sigma, T)
        intrinsic = 5000 - 1000 * math.exp(-r * T)
        # Should be >= intrinsic (American lower bound for European call)
        assert price >= intrinsic * 0.99

    def test_deep_otm_call_near_zero(self):
        # Deep out-of-the-money: S << K
        price = black_scholes_call(100, 10000, r, sigma, T)
        assert price < 1.0

    def test_zero_vol_call(self):
        # With zero vol edge case (would cause div by zero without guard)
        # We test with very small sigma instead
        price = black_scholes_call(S, K, r, 0.001, T)
        # Should approach max(S - K*exp(-rT), 0) = max(2500 - 2500*exp(-0.0175), 0)
        forward_value = S - K * math.exp(-r * T)
        assert abs(price - max(forward_value, 0)) < 5.0

    def test_d1_d2_relationship(self):
        d1 = calculate_d1(S, K, r, sigma, T)
        d2 = calculate_d2(d1, sigma, T)
        assert abs(d2 - (d1 - sigma * math.sqrt(T))) < 1e-10

    def test_greeks_signs(self):
        greeks = calculate_greeks(S, K, r, sigma, T)
        # For a European call:
        assert greeks["delta"] > 0, "Call delta should be positive"
        assert greeks["gamma"] > 0, "Gamma should be positive"
        assert greeks["theta"] < 0, "Call theta should be negative (time decay)"
        assert greeks["vega"] > 0, "Vega should be positive"
        assert greeks["rho"] > 0, "Call rho should be positive"

    def test_delta_between_zero_and_one(self):
        greeks = calculate_greeks(S, K, r, sigma, T)
        assert 0 < greeks["delta"] < 1

    def test_atm_delta_near_half(self):
        greeks = calculate_greeks(S, K, r, sigma, T)
        # ATM delta should be approximately 0.5 (slightly above due to drift)
        assert 0.4 < greeks["delta"] < 0.7


class TestCrankNicolson:
    """Tests for the Crank-Nicolson finite difference solver."""

    def test_call_price_matches_readme_validation(self):
        price = crank_nicolson_call(S, K, r, sigma, T)
        # FD should converge to BS — allow ₹5 tolerance for the default grid
        assert abs(price - 146.40) < 5.0, f"FD price {price:.2f} too far from BS reference 146.40"

    def test_converges_to_bs(self):
        bs_price = black_scholes_call(S, K, r, sigma, T)
        fd_price = crank_nicolson_call(S, K, r, sigma, T)
        # Should be within ~2% of BS
        pct_diff = abs(fd_price - bs_price) / bs_price * 100
        assert pct_diff < 3.0, f"FD/BS difference {pct_diff:.2f}% exceeds 3%"

    def test_deep_itm(self):
        price = crank_nicolson_call(5000, 1000, r, sigma, T)
        assert price > 3900  # Should be close to intrinsic

    def test_deep_otm(self):
        price = crank_nicolson_call(100, 10000, r, sigma, T)
        assert price < 1.0

    def test_positive_price(self):
        price = crank_nicolson_call(S, K, r, sigma, T)
        assert price > 0


class TestMonteCarlo:
    """Tests for the Monte Carlo simulation pricer."""

    def test_call_price_matches_readme_validation(self):
        result = monte_carlo_call(S, K, r, sigma, T, seed=42)
        # MC with fixed seed should be deterministic
        assert abs(result["price"] - 146.40) < 5.0, f"MC price {result['price']:.2f} too far from expected 146.40"

    def test_converges_to_bs(self):
        bs_price = black_scholes_call(S, K, r, sigma, T)
        result = monte_carlo_call(S, K, r, sigma, T, num_paths=50000, seed=123)
        pct_diff = abs(result["price"] - bs_price) / bs_price * 100
        assert pct_diff < 3.0, f"MC/BS difference {pct_diff:.2f}% exceeds 3%"

    def test_returns_confidence_interval(self):
        result = monte_carlo_call(S, K, r, sigma, T, seed=42)
        assert "ci_lower" in result
        assert "ci_upper" in result
        assert "std_error" in result
        assert result["ci_lower"] < result["price"] < result["ci_upper"]

    def test_ci_width_shrinks_with_more_paths(self):
        result_small = monte_carlo_call(S, K, r, sigma, T, num_paths=1000, seed=42)
        result_large = monte_carlo_call(S, K, r, sigma, T, num_paths=100000, seed=42)
        ci_width_small = result_small["ci_upper"] - result_small["ci_lower"]
        ci_width_large = result_large["ci_upper"] - result_large["ci_lower"]
        assert ci_width_large < ci_width_small

    def test_stochastic_without_seed(self):
        result1 = monte_carlo_call(S, K, r, sigma, T)
        result2 = monte_carlo_call(S, K, r, sigma, T)
        # Without seed, two calls should (almost certainly) differ
        # This could theoretically fail but the probability is astronomically low
        assert result1["price"] != result2["price"]

    def test_deterministic_with_seed(self):
        result1 = monte_carlo_call(S, K, r, sigma, T, seed=99)
        result2 = monte_carlo_call(S, K, r, sigma, T, seed=99)
        assert result1["price"] == result2["price"]

    def test_deep_otm(self):
        result = monte_carlo_call(100, 10000, r, sigma, T, seed=42)
        assert result["price"] < 1.0

    def test_positive_price(self):
        result = monte_carlo_call(S, K, r, sigma, T, seed=42)
        assert result["price"] > 0


class TestCrossModel:
    """Cross-model consistency checks."""

    def test_all_three_agree_within_tolerance(self):
        bs = black_scholes_call(S, K, r, sigma, T)
        fd = crank_nicolson_call(S, K, r, sigma, T)
        mc = monte_carlo_call(S, K, r, sigma, T, num_paths=50000, seed=42)

        # All three should agree within 3% of BS
        assert abs(fd - bs) / bs * 100 < 3.0
        assert abs(mc["price"] - bs) / bs * 100 < 3.0

    def test_price_increases_with_stock_price(self):
        """Call option price should increase as stock price increases."""
        prices_bs = [black_scholes_call(s, K, r, sigma, T) for s in [2000, 2500, 3000]]
        assert prices_bs[0] < prices_bs[1] < prices_bs[2]

    def test_price_increases_with_volatility(self):
        """Call option price should increase as volatility increases."""
        prices_bs = [black_scholes_call(S, K, r, sig, T) for sig in [0.1, 0.25, 0.5]]
        assert prices_bs[0] < prices_bs[1] < prices_bs[2]
