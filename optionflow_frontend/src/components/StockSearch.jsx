import { useEffect, useMemo, useRef, useState } from "react";
import { NSE_STOCKS } from "../data/stocks";
import { fetchStockPrice } from "../api/client";

const MAX_RESULTS = 50;

export default function StockSearch({ value, onChange, onStockSelect }) {
  const [query, setQuery] = useState(value || "");
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualPrice, setManualPrice] = useState("");
  const [manualPriceSet, setManualPriceSet] = useState(false);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const wrapperRef = useRef(null);
  const listboxId = "stock-search-listbox";

  const filtered = useMemo(() => {
    const lower = query.trim().toLowerCase();
    if (!lower) return NSE_STOCKS.slice(0, MAX_RESULTS);
    return NSE_STOCKS.filter(
      (stock) =>
        stock.ticker.toLowerCase().includes(lower) ||
        stock.name.toLowerCase().includes(lower)
    ).slice(0, MAX_RESULTS);
  }, [query]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  useEffect(() => {
    setQuery(value || "");
  }, [value]);

  const handleSelect = async (selectedStock) => {
    setQuery(`${selectedStock.ticker} - ${selectedStock.name}`);
    setIsOpen(false);
    setActiveIndex(0);
    setError("");
    setSelected(selectedStock);

    if (onChange) {
      onChange(selectedStock.ticker);
    }

    if (onStockSelect) {
      try {
        setLoading(true);
        const token = localStorage.getItem('optionflow_token');
        if (!token) {
          throw new Error('[ERROR] NO_AUTH_TOKEN — Login required to fetch price');
        }

        const response = await fetchStockPrice(selectedStock.ticker);

        const livePrice = response?.data?.price;
        if (typeof livePrice !== "number") {
          throw new Error("INVALID_PRICE_DATA");
        }
        const note = response?.data?.note || "";
        onStockSelect(selectedStock.ticker, selectedStock.name, livePrice, note);
      } catch (fetchError) {
        setError(
          fetchError?.response?.data?.detail || fetchError.message || "ERR: FETCH_PRICE_FAILED"
        );
        setManualPriceSet(false);
      } finally {
        setLoading(false);
      }
    }
  };

  const handleManualPriceConfirm = () => {
    if (!selected) return;
    const price = parseFloat(manualPrice);
    if (isNaN(price) || price <= 0) {
      setError("INVALID_MANUAL_PRICE — Enter a positive number");
      return;
    }
    // Sanity check for implausible prices
    if (price < 0.01 || price > 10000000) {
      const confirmed = window.confirm(
        `Price ₹${price} seems unusual. Are you sure you want to proceed?`
      );
      if (!confirmed) return;
    }
    onStockSelect(selected.ticker, selected.name, price, "MANUAL_PRICE_SET");
    setError("");
    setManualPriceSet(true);
  };

  const handleInputChange = (event) => {
    const nextValue = event.target.value;
    setQuery(nextValue);
    // Clear any existing selection when user edits the text — this prevents
    // the ticker/price desync bug where ticker text doesn't match the fetched price.
    if (selected) {
      setSelected(null);
      setManualPriceSet(false);
      if (onChange) {
        onChange("");  // Signal to parent that no valid ticker is selected
      }
    }
    setIsOpen(true);
    setActiveIndex(0);
    setError("");
  };

  const handleKeyDown = (event) => {
    if (!filtered.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      handleSelect(filtered[activeIndex]);
    } else if (event.key === "Escape") {
      setIsOpen(false);
    }
  };

  const activeDescendantId = isOpen && filtered.length > 0
    ? `stock-option-${filtered[activeIndex]?.ticker}`
    : undefined;

  return (
    <div className="stock-search" ref={wrapperRef} style={{ position: "relative" }}>
      <label className="form-label" htmlFor="stock-search-input" style={{ display: 'block', marginBottom: 8, color: 'var(--cyan)', textTransform: 'uppercase' }}>
        TICKER_SEARCH
      </label>
      <input
        id="stock-search-input"
        type="text"
        value={query}
        autoComplete="off"
        onChange={handleInputChange}
        onFocus={() => setIsOpen(true)}
        onKeyDown={handleKeyDown}
        className="form-input"
        placeholder="ENTER_SYMBOL..."
        role="combobox"
        aria-expanded={isOpen && filtered.length > 0}
        aria-controls={listboxId}
        aria-activedescendant={activeDescendantId}
        aria-autocomplete="list"
      />
      {isOpen && filtered.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Stock search results"
          className="autocomplete-list"
          style={{ position: "absolute", zIndex: 20, width: "100%", background: "#000", border: "1px solid var(--blue)", borderRadius: 0, marginTop: 4, listStyle: "none", padding: 0, maxHeight: 280, overflowY: "auto" }}
        >
          {filtered.map((stock, index) => (
            <li
              key={stock.ticker}
              id={`stock-option-${stock.ticker}`}
              role="option"
              aria-selected={index === activeIndex}
              className={`autocomplete-item ${index === activeIndex ? "active" : ""}`}
              onMouseDown={() => handleSelect(stock)}
              style={{
                padding: "10px 14px",
                cursor: "pointer",
                background: index === activeIndex ? "rgba(245, 166, 35, 0.2)" : "transparent",
                color: index === activeIndex ? "var(--blue)" : "var(--text)",
                borderBottom: "1px solid var(--border-light)"
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                <span style={{ fontWeight: 700 }}>{stock.ticker}</span>
                <span style={{ opacity: 0.66, fontSize: '0.85rem' }}>{stock.name}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      {loading && (
        <p className="text-blue cursor-blink" style={{ marginTop: 8, fontSize: '0.85rem' }}>
          [~] FETCHING_LIVE_DATA
        </p>
      )}
      {error && !manualPriceSet && (
        <div style={{ marginTop: 8 }}>
          <p className="text-red" style={{ fontSize: '0.85rem' }}>[!] {error}</p>
          <p style={{ margin: '8px 0', color: 'var(--cyan)', fontSize: '0.85rem' }}>AUTO-FETCH FAILED. ENTER PRICE MANUALLY:</p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <input
              type="number"
              value={manualPrice}
              onChange={(e) => setManualPrice(e.target.value)}
              placeholder="e.g. 1450.50"
              aria-label="Manual stock price"
              style={{
                flex: 1,
                padding: '6px 8px',
                background: '#000',
                border: '1px solid var(--border)',
                color: 'var(--text)',
                fontFamily: 'monospace',
                fontSize: '0.85rem'
              }}
            />
            <button
              onClick={handleManualPriceConfirm}
              className="button"
              style={{ padding: '6px 12px', fontSize: '0.8rem' }}
            >
              [ CONFIRM PRICE ]
            </button>
          </div>
        </div>
      )}
      {manualPriceSet && (
        <p className="text-green" style={{ marginTop: 8, fontSize: '0.85rem' }}>
          [✓] MANUAL_PRICE_SET: ₹{manualPrice}
        </p>
      )}
    </div>
  );
}