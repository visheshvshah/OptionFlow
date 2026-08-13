from typing import Optional

import numpy as np


def monte_carlo_call(
    S: float,
    K: float,
    r: float,
    sigma: float,
    T: float,
    num_paths: int = 10000,
    seed: Optional[int] = None,
) -> dict:
    """
    Price a European call option via Monte Carlo simulation.

    Returns a dict with:
        - price: mean discounted payoff
        - ci_lower / ci_upper: 95% confidence interval bounds
        - std_error: standard error of the estimate
    """
    rng = np.random.default_rng(seed)  # None → truly random; pass int for reproducibility in tests
    Z = rng.standard_normal(num_paths)
    S_final = S * np.exp((r - 0.5 * sigma**2) * T + sigma * np.sqrt(T) * Z)
    payoffs = np.maximum(S_final - K, 0)
    discounted = payoffs * np.exp(-r * T)

    price = float(np.mean(discounted))
    std_error = float(np.std(discounted, ddof=1) / np.sqrt(num_paths))
    ci_lower = price - 1.96 * std_error
    ci_upper = price + 1.96 * std_error

    return {
        "price": price,
        "std_error": std_error,
        "ci_lower": ci_lower,
        "ci_upper": ci_upper,
    }
