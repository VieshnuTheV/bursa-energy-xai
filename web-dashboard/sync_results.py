"""
sync_results.py
===============
Copies the pipeline results the dashboard displays from ../results/ into
public/data/, keeping the paths the dashboard already fetches.

Run after re-executing the notebooks:
    python web-dashboard/sync_results.py
"""
import os
import shutil

BASE = os.path.dirname(os.path.abspath(__file__))
RESULTS = os.path.join(BASE, "..", "results")
DEST = os.path.join(BASE, "public", "data")

# (source folder under results/, file filter, destination folder under public/data/)
COPIES = [
    ("evaluation",          lambda f: True,             "eval"),
    ("ablation",            lambda f: True,             "eval"),
    ("improvement",         lambda f: True,             "eval"),
    ("explainability/shap", lambda f: True,             "shap"),
    ("explainability",      lambda f: f.endswith(".csv"), "xai"),
    ("explainability/lime", lambda f: True,             "lime"),
    ("weekly_horizon",      lambda f: True,             "eval"),
    ("training",            lambda f: f == "best_params.json", "models"),
    ("../data/interim",     lambda f: f == "daily_labels.csv", "."),
    # second phase; the per-day prediction files are large and not displayed
    ("walk_forward",        lambda f: "predictions" not in f, "walk_forward"),
    ("timing_robustness",   lambda f: "predictions" not in f, "timing"),
    ("close_safe",          lambda f: True,             "close_safe"),
    ("timing_check",        lambda f: True,             "timing_check"),
    ("lstm_walk_forward",   lambda f: "predictions" not in f, "lstm"),
    ("proxy_sensitivity",   lambda f: "predictions" not in f, "proxy"),
    ("attribution_audit",   lambda f: True,             "attribution"),
]


def copy_data():
    print(f"Copying results to {DEST} ...")
    for src_sub, keep, dest_sub in COPIES:
        src, dest = os.path.join(RESULTS, src_sub), os.path.join(DEST, dest_sub)
        if not os.path.isdir(src):
            continue
        os.makedirs(dest, exist_ok=True)
        for f in os.listdir(src):
            if os.path.isfile(os.path.join(src, f)) and keep(f):
                shutil.copy2(os.path.join(src, f), os.path.join(dest, f))
    print("Data copied successfully.")


if __name__ == "__main__":
    copy_data()
