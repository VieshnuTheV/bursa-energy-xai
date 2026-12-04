# Data

Only derived data is included. Raw inputs are excluded because they cannot be redistributed:

- **News headlines** (The Edge Malaysia, Google News) are copyrighted by their publishers.
- **Prices** (Yahoo Finance) and the **Nasdaq Malaysia Energy Index** (FRED series `NASDAQNQMY60`, data from Nasdaq, Inc.) have terms that limit redistribution.

| File | Contents | Built by |
|---|---|---|
| `interim/daily_labels.csv` | proxy index level, log return, next-day return, Brent and USD/MYR closes, next-day direction label | notebook 02 |
| `interim/daily_sentiment.csv` | daily FinBERT aggregates (headline count, mean probabilities, sentiment score, polarity, dispersion) | notebook 03 |
| `processed/feature_matrix.csv` | the 29-feature matrix with labels | notebook 04 |
| `processed/splits/*.json` | feature names and split manifest | notebook 05 |

## Rebuilding the raw data

1. In `notebooks/01_data_collection.ipynb`, set `DOWNLOAD_PRICES`, `SCRAPE_EDGE` and `COLLECT_GNEWS` to `True` and run it.
2. In `notebooks/03_finbert_sentiment.ipynb`, set `RUN_FINBERT` to `True`.
3. For notebook 20, download `NASDAQNQMY60` from FRED as CSV into `data/raw/price/`.

A new scrape will not return exactly the same headlines, so rebuilt results may differ slightly from those in `results/`.
