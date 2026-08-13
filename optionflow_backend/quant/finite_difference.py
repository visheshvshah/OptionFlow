import numpy as np
from scipy.linalg import solve_banded


def crank_nicolson_call(
    S: float,
    K: float,
    r: float,
    sigma: float,
    T: float,
    S_max: float = None,
    M: int = 100,
    N: int = 1000,
) -> float:
    """
    Price a European call option via the Crank-Nicolson finite difference method.

    Uses scipy.linalg.solve_banded (O(n) per timestep) instead of dense np.linalg.solve
    (O(n³) per timestep), exploiting the tridiagonal structure of the system matrices.
    """
    if S_max is None:
        S_max = 4 * K

    S_grid = np.linspace(0, S_max, M + 1)
    dt = T / N
    V = np.maximum(S_grid - K, 0.0)

    size = M - 1
    i = np.arange(1, M)
    sigma2 = sigma**2

    # Tridiagonal coefficients
    a = 0.25 * dt * (sigma2 * i**2 - r * i)   # sub-diagonal
    b = -0.5 * dt * (sigma2 * i**2 + r)        # diagonal
    c = 0.25 * dt * (sigma2 * i**2 + r * i)    # super-diagonal

    # Left-hand side (implicit): A · V^{n+1} = rhs
    # A diagonal entries: 1 - b[idx]
    # A sub-diagonal: -a[idx]  (for idx > 0)
    # A super-diagonal: -c[idx] (for idx < size-1)
    #
    # Pack into banded form for solve_banded: shape (3, size)
    # Row 0 = super-diagonal (first element unused)
    # Row 1 = diagonal
    # Row 2 = sub-diagonal (last element unused)
    A_banded = np.zeros((3, size))
    A_banded[0, 1:] = -c[:-1]          # super-diagonal
    A_banded[1, :] = 1.0 - b           # diagonal
    A_banded[2, :-1] = -a[1:]          # sub-diagonal

    # Right-hand side (explicit): B · V^n + boundary corrections
    # B is also tridiagonal; we apply it via element-wise vector ops instead of matmul.
    # B diagonal entries: 1 + b[idx]
    # B sub-diagonal: a[idx]
    # B super-diagonal: c[idx]

    for n in range(N):
        t_curr = T - n * dt
        V_right = S_max - K * np.exp(-r * (T - t_curr))

        V_inner = V[1:-1].copy()

        # Compute rhs = B · V_inner + boundary terms (element-wise tridiag multiply)
        rhs = (1.0 + b) * V_inner
        rhs[:-1] += c[:-1] * V_inner[1:]     # super-diagonal contribution
        rhs[1:] += a[1:] * V_inner[:-1]      # sub-diagonal contribution

        # Boundary corrections
        rhs[0] += a[0] * 0.0              # V(S=0) = 0 for a call
        rhs[-1] += c[-1] * V_right

        # Solve tridiagonal system — O(n)
        V_inner = solve_banded((1, 1), A_banded, rhs)

        t_prev = T - (n + 1) * dt
        V_right_prev = S_max - K * np.exp(-r * (T - t_prev))
        V = np.concatenate(([0.0], V_inner, [V_right_prev]))

    return float(np.interp(S, S_grid, V))
