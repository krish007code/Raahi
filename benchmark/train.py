#!/usr/bin/env python3.12
"""
Raahi — AutoGluon bias correction training
==========================================
Trains a regression model to correct ECMWF IFS temperature forecasts
at Zojila Pass (3,528 m) using 24,786 hours of historical data.

Usage:
  python3.12 benchmark/train.py

Outputs:
  benchmark/results/
    leaderboard.csv          — model comparison table
    metrics.json             — baseline vs model RMSE/MAE
    bias_table.json          — 12x24 correction table for Lambda
    predictions.csv          — holdout predictions vs actuals

The bias_table.json is baked into pass.ts for live production use.
"""

import json
import os
import sys
import warnings
warnings.filterwarnings("ignore")

import numpy as np
import pandas as pd
from autogluon.tabular import TabularDataset, TabularPredictor

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

CSV_PATH    = os.path.join(os.path.dirname(__file__), "training-data.csv")
OUTPUT_DIR  = os.path.join(os.path.dirname(__file__), "results")
MODEL_DIR   = os.path.join(OUTPUT_DIR, "model")

TARGET      = "era5_temp"
DROP_COLS   = ["date", "bias_d1_temp"]  # date = leakage; bias = derived from target
BASELINE_COL = "forecast_d1_temp"       # raw ECMWF — what we're beating

os.makedirs(OUTPUT_DIR, exist_ok=True)

# ---------------------------------------------------------------------------
# Load + split chronologically (80/20)
# ---------------------------------------------------------------------------

print("\n── Loading data ─────────────────────────────────────────────")
df = pd.read_csv(CSV_PATH)
print(f"  Rows: {len(df):,}  |  Columns: {list(df.columns)}")

# Sort by date+hour to ensure chronological order
df = df.sort_values(["date", "hour"]).reset_index(drop=True)

split = int(len(df) * 0.8)
train_raw = df.iloc[:split].copy()
test_raw  = df.iloc[split:].copy()

print(f"  Train: {len(train_raw):,} rows  ({train_raw['date'].min()} → {train_raw['date'].max()})")
print(f"  Test:  {len(test_raw):,} rows   ({test_raw['date'].min()} → {test_raw['date'].max()})")

# Drop leakage columns for training
train_data = TabularDataset(train_raw.drop(columns=DROP_COLS))
test_data  = TabularDataset(test_raw.drop(columns=DROP_COLS))

# ---------------------------------------------------------------------------
# Baseline — raw forecast vs ERA5 on the TEST set
# ---------------------------------------------------------------------------

baseline_errors = test_raw[BASELINE_COL] - test_raw[TARGET]
baseline_rmse   = float(np.sqrt((baseline_errors ** 2).mean()))
baseline_mae    = float(baseline_errors.abs().mean())
baseline_bias   = float(baseline_errors.mean())

print(f"\n── Baseline (raw ECMWF d1 vs ERA5) ─────────────────────────")
print(f"  Mean bias : {baseline_bias:+.3f} °C  (positive = ECMWF runs warm)")
print(f"  MAE       : {baseline_mae:.3f} °C")
print(f"  RMSE      : {baseline_rmse:.3f} °C  ← target to beat")

# ---------------------------------------------------------------------------
# AutoGluon training
# ---------------------------------------------------------------------------

print(f"\n── Training AutoGluon (medium_quality preset) ───────────────")
print("  Models: LightGBM, CatBoost, XGBoost, RandomForest, ExtraTrees + stacking")
print("  Time limit: 300 s  (adjust with --time_limit if needed)")

predictor = TabularPredictor(
    label=TARGET,
    eval_metric="root_mean_squared_error",
    path=MODEL_DIR,
    verbosity=1,
).fit(
    train_data,
    presets="medium_quality",
    time_limit=300,         # 5 min — enough for 20k rows
    # exclude neural nets (slow on CPU for this dataset size)
    excluded_model_types=["NN_TORCH", "FASTAI"],
)

# ---------------------------------------------------------------------------
# Evaluate on holdout
# ---------------------------------------------------------------------------

print(f"\n── Holdout evaluation ───────────────────────────────────────")
leaderboard = predictor.leaderboard(test_data, silent=True)
print(leaderboard[["model", "score_test", "score_val", "fit_time"]].to_string(index=False))

# AutoGluon returns RMSE as negative (higher-is-better convention)
best_rmse = float(-leaderboard.iloc[0]["score_test"])
best_mae  = float(predictor.evaluate(test_data, silent=True).get("mean_absolute_error", 0))
best_mae  = abs(best_mae)

improvement_rmse = ((baseline_rmse - best_rmse) / baseline_rmse) * 100
improvement_mae  = ((baseline_mae  - best_mae)  / baseline_mae)  * 100

print(f"\n── Summary ──────────────────────────────────────────────────")
print(f"  Baseline RMSE : {baseline_rmse:.3f} °C")
print(f"  Model RMSE    : {best_rmse:.3f} °C")
print(f"  Improvement   : {improvement_rmse:.1f}%  ← the number for the README")
print(f"  Best model    : {leaderboard.iloc[0]['model']}")

# ---------------------------------------------------------------------------
# Generate predictions for predictions.csv
# ---------------------------------------------------------------------------

preds = predictor.predict(test_data)
pred_df = test_raw.copy()
pred_df["model_pred"]  = preds.values
pred_df["model_error"] = pred_df["model_pred"] - pred_df[TARGET]
pred_df.to_csv(os.path.join(OUTPUT_DIR, "predictions.csv"), index=False)

# ---------------------------------------------------------------------------
# Build 12x24 bias correction table
# ---------------------------------------------------------------------------
# For each (month, hour) bin, the correction = mean(forecast_d1 - model_pred)
# on the FULL dataset so the table covers all seasonal patterns.
# In production: correctedTemp = ecmwfTemp - biasTable[month][hour]

print(f"\n── Building 12×24 bias correction table ────────────────────")

full_preds = predictor.predict(TabularDataset(df.drop(columns=DROP_COLS)))
df["model_pred"]  = full_preds.values
df["correction"]  = df[BASELINE_COL] - df["model_pred"]  # how much to subtract from ECMWF

bias_table: dict[str, dict[str, float]] = {}
for month in range(1, 13):
    bias_table[str(month)] = {}
    for hour in range(24):
        mask  = (df["month"] == month) & (df["hour"] == hour)
        vals  = df.loc[mask, "correction"]
        value = round(float(vals.mean()), 3) if len(vals) > 0 else 0.0
        bias_table[str(month)][str(hour)] = value

# Spot-check
print("  Sample corrections (month=12, hours 0-5):")
for h in range(6):
    print(f"    Dec {h:02d}:00 → subtract {bias_table['12'][str(h)]:+.2f} °C from ECMWF")

# ---------------------------------------------------------------------------
# Save all outputs
# ---------------------------------------------------------------------------

leaderboard.to_csv(os.path.join(OUTPUT_DIR, "leaderboard.csv"), index=False)

metrics = {
    "baseline": {
        "model": "ECMWF IFS d1 raw",
        "rmse": round(baseline_rmse, 4),
        "mae":  round(baseline_mae,  4),
        "bias": round(baseline_bias, 4),
    },
    "autogluon": {
        "model": leaderboard.iloc[0]["model"],
        "rmse": round(best_rmse, 4),
        "mae":  round(best_mae,  4),
    },
    "improvement": {
        "rmse_pct": round(improvement_rmse, 2),
        "mae_pct":  round(improvement_mae,  2),
    },
    "dataset": {
        "total_rows": len(df),
        "train_rows": len(train_raw),
        "test_rows":  len(test_raw),
        "location": "Zojila Pass, 34.27889°N 75.47194°E, 3528m",
        "period": f"{df['date'].min()} to {df['date'].max()}",
    },
}

with open(os.path.join(OUTPUT_DIR, "metrics.json"), "w") as f:
    json.dump(metrics, f, indent=2)

with open(os.path.join(OUTPUT_DIR, "bias_table.json"), "w") as f:
    json.dump(bias_table, f, indent=2)

print(f"\n── Outputs saved ────────────────────────────────────────────")
print(f"  benchmark/results/metrics.json")
print(f"  benchmark/results/leaderboard.csv")
print(f"  benchmark/results/bias_table.json  ← paste into pass.ts")
print(f"  benchmark/results/predictions.csv")
print(f"\n✓ Done. RMSE improved from {baseline_rmse:.3f}°C → {best_rmse:.3f}°C ({improvement_rmse:.1f}% better)\n")
