# An Explainable AI Framework for Forecasting Bursa Malaysia Energy Index Directional Movement Using Headline News Sentiment

Final Year Project, Bachelor of Computer Science with Honours (Data Science), Faculty of Computing and Informatics, Universiti Malaysia Sabah. Author: Vieshnu a/l Vagananthan. Supervisor: Prof. Dr. Ts. Rayner Alfred.

The project forecasts the **next-day direction** (up or down) of a Bursa Malaysia energy-sector index proxy. It combines FinBERT sentiment from energy news headlines with technical and macroeconomic features, then explains the models with SHAP and LIME.

All the code is in **Jupyter notebooks** in [`notebooks/`](notebooks/). Run them in order, from `01` to `20`.

---

## Repository layout

```
.
├── notebooks/                  the whole pipeline, one notebook per stage (run in order)
│   ├── 00_config.ipynb             paths, settings and shared helpers (loaded by every notebook)
│   ├── 01_data_collection.ipynb    prices (Yahoo Finance) + headlines (The Edge, Google News)
│   ├── 02_preprocessing.ipynb      next-day label, headline cleaning, trading-day alignment
│   ├── 03_finbert_sentiment.ipynb  FinBERT scoring + daily sentiment features
│   ├── 04_feature_engineering.ipynb  29-feature matrix + leakage checks
│   ├── 05_train_test_split.ipynb   chronological split (2020-22 / 2023 / 2024) + scaler
│   ├── 06_model_training.ipynb     Logistic Regression, Random Forest, XGBoost, LSTM
│   ├── 07_explainability.ipynb     SHAP (all models) + LIME (Random Forest)
│   ├── 08_evaluation_backtest.ipynb  test metrics, ROC, confusion matrices, trading backtest
│   ├── 09_ablation_study.ipynb     does sentiment help? (baseline vs +sentiment)
│   ├── 10_improvement_trials.ipynb feature selection, threshold tuning, ensembles
│   ├── 11_weekly_horizon.ipynb     5-day-ahead extension
│   ├── 12_walk_forward_significance.ipynb  2022/23/24 walk-forward + bootstrap, permutation, DM tests
│   ├── 13_attribution_vs_predictive_value.ipynb  SHAP / LIME / permutation vs leave-one-feature-out value
│   ├── 14_timing_robustness.ipynb  what is known at the Bursa close? lagged-Brent protocol + gap/intraday split
│   ├── 15_finbert_validation.ipynb FinBERT checked against 300 headlines labelled by two raters
│   ├── 16_close_safe_primary.ipynb ablation, backtest and attribution audit on close-safe inputs
│   ├── 17_sentiment_timing_check.ipynb construction check, lead-lag map, alignment sweep
│   ├── 18_lstm_walk_forward.ipynb  tuned LSTM on walk-forward folds under both protocols
│   ├── 19_proxy_sensitivity.ipynb  results on alternative index constructions
│   └── 20_external_index_check.ipynb proxy vs Nasdaq Malaysia Energy Index (FRED)
│
├── data/                       derived data only (see data/README.md)
│   ├── interim/                    daily_labels.csv, daily_sentiment.csv
│   └── processed/                  feature_matrix.csv + split manifest
│
├── results/                    every table (.csv) and figure (.png), by stage
│   ├── training/                   predictions, model comparison, best hyper-parameters
│   ├── explainability/             SHAP importance tables, shap/*.png, lime/*.html
│   ├── evaluation/                 test metrics, backtest, ROC, confusion matrices, equity curves
│   ├── ablation/                   sentiment ablation table + chart
│   ├── improvement/                improvement-trial results
│   ├── weekly_horizon/             weekly-horizon results
│   ├── walk_forward/               walk-forward metrics, significance tests, backtest + figures
│   ├── attribution_audit/          attribution vs leave-one-feature-out tables + figures
│   ├── timing_robustness/          same-day vs close-safe protocol, tradability check
│   ├── close_safe/                 ablation, backtest and attribution audit on close-safe inputs
│   ├── timing_check/               sentiment construction check, lead-lag, alignment sweep
│   ├── lstm_walk_forward/          tuned LSTM results and four-model comparison
│   ├── proxy_sensitivity/          results on alternative index constructions
│   └── external_index/             proxy vs Nasdaq Malaysia Energy Index
│
├── web-dashboard/              React dashboard of the results (deployed on Cloudflare Pages)
└── requirements.txt
```

---

## How to run

```bash
python -m venv venv
source venv/bin/activate            # Windows: venv\Scripts\activate
pip install -r requirements.txt
jupyter notebook notebooks/
```

Open the notebooks in order (`01` → `20`) and choose **Run All** in each one.

- Each notebook reads the previous one's outputs from `data/`, `models/` and `results/`.
- Each one ends with a **Verification** section of PASS/FAIL checks: leakage, chronology, class balance, and so on.
- To run everything from the command line instead:
  ```bash
  cd notebooks
  for nb in 0[1-9]_*.ipynb 1[0-9]_*.ipynb 20_*.ipynb; do jupyter nbconvert --to notebook --execute --inplace "$nb"; done
  ```

### Data in this repository

Raw news headlines and raw price downloads are **not** redistributed here: the headlines are copyrighted by their publishers, and Yahoo Finance and FRED limit redistribution. The repository includes only derived data (daily labels, daily FinBERT sentiment aggregates, the feature matrix) and all results. See [`data/README.md`](data/README.md).

| Notebooks | Runs from this repo? |
|---|---|
| 04–13, 16, 18 | Yes, from the included derived data |
| 01–03 | Need the raw data: set `DOWNLOAD_PRICES`, `SCRAPE_EDGE`, `COLLECT_GNEWS` (01) and `RUN_FINBERT` (03) to `True` |
| 14, 19, 20 | Need raw constituent prices (notebook 01 with `DOWNLOAD_PRICES = True`); 20 also needs FRED series `NASDAQNQMY60` |
| 15, 17 | Need the scored headline file from notebook 03 |

Scraping five years of news takes hours, websites change over time, and a re-scrape will not return exactly the same headlines, so a full rebuild can differ slightly from the published results.

---

## Method summary

| Stage | Design choice |
|---|---|
| Target | next-day direction of a 14-stock energy proxy, equal-weighted at the base date and not rebalanced (`y_t = 1 if r_{t+1} > 0`) |
| News | 11,926 keyword-filtered, de-duplicated energy headlines; 10,776 after rolling forward to trading days and de-duplicating within each day |
| Sentiment | FinBERT (`ProsusAI/finbert`) probabilities averaged per day; zero-news days neutral-filled and flagged |
| Features | 29 = 10 technical + 5 price/macro (incl. Brent, USD/MYR) + 14 sentiment |
| Split | chronological: train 2020–2022, validation 2023, test 2024 (no shuffling, no SMOTE) |
| Models | Logistic Regression, Random Forest, XGBoost, LSTM, tuned on validation ROC-AUC (LSTM tuned per fold in notebook 18) |
| Explainability | SHAP (Tree / Linear / Kernel) with grouped importance, plus LIME case studies |
| Evaluation | accuracy, F1, ROC-AUC, **MCC**, cost-aware long/flat and long/short backtests |
| Robustness | expanding-window walk-forward (test 2022, 2023, 2024), block-bootstrap MCC CIs, permutation tests with Holm correction, Diebold–Mariano tests, naive baselines |
| Information timing | same-day vs **close-safe** inputs (Brent, USD/MYR and sentiment lagged one trading day), overnight-gap vs intraday split, sentiment construction check, lead-lag map, alignment sweep |
| Validation | FinBERT against 300 manually labelled headlines (notebook 15); four index constructions (notebook 19) |

## Key findings

The primary results use **close-safe** inputs, meaning only information known at the Bursa close (17:00 MYT), pooled over the 2022–2024 walk-forward. Same-day results are kept to show how much input timing changes them.

- **No reliable next-day skill once timing is enforced.** Close-safe baseline MCC is 0.040–0.047 for all four models, and none of 26 close-safe configurations is significant after Holm correction (notebooks 14, 16, 18). This holds on all four index constructions (notebook 19).
- **The same-day edge is a timing effect.** With same-day inputs, Logistic Regression reaches MCC 0.192, and 0.270 in 2024 as the best single year. This depends on Brent prices that settle after the Bursa close (about 03:00 MYT next day) and mostly predicts the next opening gap. Traded from the open, it loses 5.0% after costs (notebook 14).
- **Sentiment gives no statistically reliable gain** under either protocol. The largest close-safe gain, Logistic Regression +0.046 (95% CI −0.013 to 0.103), shrinks on other index variants, and the sentiment series is only weakly related to returns at every lag (notebooks 16, 17, 19). Against 300 headlines labelled by two independent raters, FinBERT agrees only moderately with the manual labels (corpus-weighted accuracy 68.2%, Cohen's κ 0.57, against inter-rater κ 0.71), so measurement noise may weaken the sentiment signal (notebook 15).
- **Explanations describe models, not value or timing.** SHAP and LIME ranked same-day Brent first in every model but could not reveal its post-close timing. With close-safe inputs no feature measurably helps, yet SHAP and LIME still agree closely, with rank correlation 0.89–0.96 (notebooks 13, 16).
- **No close-safe strategy beats buy-and-hold** after 10 bps costs: +0.4% for the best strategy against +19.2% (notebook 16).
- **Tuning the LSTM does not change the picture** (notebook 18), and at the weekly horizon every model is at or below chance (notebook 11).
- **Same-day walk-forward detail (notebook 12):** the Logistic Regression market model scores a pooled MCC of 0.192 (95% CI 0.124–0.265), significant after Holm correction. The 2024 figure of 0.270 is the top of the range, and threshold tuning adds nothing on average across the three years. Brent return alone reaches MCC 0.184–0.214.

These findings apply to the features, models and data tested here, and do not show that the sector cannot be forecast.

---

## License

Code is released under the MIT License (see [`LICENSE`](LICENSE)). Results and figures may be reused with attribution.
