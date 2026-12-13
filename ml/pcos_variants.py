"""Does the PCOS model need `fast_food`, and is XGBoost the right model?

Reproduces the deployed recipe from ml/build_notebooks.py exactly (SEED 42, 5-fold stratified CV with SMOTE
inside each training fold, XGBoost 300 x depth 3 with monotone constraints, held-out 20% test at threshold
0.5), then re-runs it for every combination of feature set and model so the choice rests on measurement.

Why this exists: `fast_food` is the second strongest feature in the deployed model, and eating fast food is
not a diagnostic criterion for PCOS. The notebook already drops `age` for the same kind of reason ("the
unconstrained model learned a spurious 'younger = higher risk' rule"). Recall matters more than accuracy for
a screening tool, so it is reported alongside.

Run:  ml/.venv/Scripts/python.exe ml/pcos_variants.py
Data: ml/.venv/Scripts/kaggle.exe datasets download -d prasoonkottarathil/polycystic-ovary-syndrome-pcos \
          -p ml/data/pcos --unzip            (CC-BY-NC-SA-4.0; 541 women, 10 hospitals in Kerala, India)
"""
from __future__ import annotations

import glob
import json
import warnings

import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImbPipeline
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, f1_score, precision_score, recall_score,
                             roc_auc_score)
from sklearn.model_selection import StratifiedKFold, cross_validate, train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from xgboost import XGBClassifier

warnings.filterwarnings("ignore")
SEED = 42

# Field name in the app  <-  column in the spreadsheet. Same mapping as the deployed notebook.
SELF_REPORT = {
    "bmi": "BMI",
    "irregular_cycle": "irregular_cycle",
    "period_days": "Cycle length(days)",
    "waist_hip_ratio": "waist_hip_ratio",
    "weight_gain": "Weight gain(Y/N)",
    "hair_growth": "hair growth(Y/N)",
    "skin_darkening": "Skin darkening (Y/N)",
    "hair_loss": "Hair loss(Y/N)",
    "pimples": "Pimples(Y/N)",
    "fast_food": "Fast food (Y/N)",
    "regular_exercise": "Reg.Exercise(Y/N)",
}
MONOTONE = {"bmi": 1, "irregular_cycle": 1, "period_days": 0, "waist_hip_ratio": 0, "weight_gain": 1,
            "hair_growth": 1, "skin_darkening": 1, "hair_loss": 1, "pimples": 1, "fast_food": 1,
            "regular_exercise": -1}


def load() -> tuple[pd.DataFrame, pd.Series]:
    """The cleaning steps from the deployed notebook, unchanged."""
    path = glob.glob("ml/data/pcos/**/PCOS_data_without_infertility.xlsx", recursive=True)[0]
    df = pd.read_excel(path, sheet_name="Full_new")
    df.columns = df.columns.str.strip()
    df = df.drop(columns=["Sl. No", "Patient File No.", "Unnamed: 44"], errors="ignore")
    for c in df.columns:
        df[c] = pd.to_numeric(df[c], errors="coerce")
    df = df.fillna(df.median(numeric_only=True))
    df["irregular_cycle"] = (df["Cycle(R/I)"] != 2).astype(int)
    df["waist_hip_ratio"] = df["Waist(inch)"] / df["Hip(inch)"]

    X = df[list(SELF_REPORT.values())].copy()
    X.columns = list(SELF_REPORT.keys())
    return X, df["PCOS (Y/N)"].astype(int)


def models(columns: list[str]) -> dict:
    """The same three candidates the notebook compares, with constraints matched to the feature set."""
    mono = tuple(MONOTONE[c] for c in columns)
    return {
        "XGBoost (monotone)": XGBClassifier(n_estimators=300, max_depth=3, learning_rate=0.05, subsample=0.9,
                                            colsample_bytree=0.9, eval_metric="logloss", random_state=SEED,
                                            monotone_constraints=mono),
        "Logistic Regression": make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
        "Random Forest": RandomForestClassifier(n_estimators=300, random_state=SEED),
    }


def evaluate(X: pd.DataFrame, y: pd.Series, model) -> dict:
    """5-fold CV (SMOTE inside each training fold only) plus the held-out 20% test the notebook reports."""
    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    pipe = ImbPipeline([("smote", SMOTE(random_state=SEED)), ("model", model)])
    s = cross_validate(pipe, X, y, cv=cv, scoring=["accuracy", "f1", "recall", "roc_auc"])

    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
    X_sm, y_sm = SMOTE(random_state=SEED).fit_resample(X_tr, y_tr)
    pipe.named_steps["model"].fit(X_sm, y_sm)
    proba = pipe.named_steps["model"].predict_proba(X_te)[:, 1]
    pred = (proba >= 0.5).astype(int)
    return {
        "cv_accuracy": s["test_accuracy"].mean(), "cv_accuracy_sd": s["test_accuracy"].std(),
        "cv_recall": s["test_recall"].mean(), "cv_recall_sd": s["test_recall"].std(),
        "cv_auc": s["test_roc_auc"].mean(), "cv_auc_sd": s["test_roc_auc"].std(),
        "test_accuracy": accuracy_score(y_te, pred), "test_precision": precision_score(y_te, pred),
        "test_recall": recall_score(y_te, pred), "test_f1": f1_score(y_te, pred),
        "test_auc": roc_auc_score(y_te, proba), "test_size": len(y_te),
    }


def main() -> None:
    X, y = load()
    print(f"{len(y)} women, {y.mean():.1%} with PCOS, {X.shape[1]} self-reported features\n")

    print("=" * 108)
    print("Raw association with PCOS for the two levers in the what-if simulator")
    print("=" * 108)
    for col in ("fast_food", "regular_exercise"):
        rate = y.groupby(X[col]).mean()
        n = y.groupby(X[col]).size()
        print(f"  {col:17s}  no: {rate.get(0, float('nan')):.1%} of {n.get(0, 0):3d} women   "
              f"yes: {rate.get(1, float('nan')):.1%} of {n.get(1, 0):3d} women")
    print("  (regular_exercise runs the wrong way in this data, which is why a -1 monotone constraint")
    print("   flattens it to almost no effect: the constraint forbids the direction the data shows.)\n")

    sets = {
        "all 11 (deployed)": list(SELF_REPORT.keys()),
        "without fast_food": [c for c in SELF_REPORT if c != "fast_food"],
        "without fast_food + exercise": [c for c in SELF_REPORT if c not in ("fast_food", "regular_exercise")],
    }

    results = {}
    print("=" * 108)
    print(f"{'feature set':30s} {'model':21s} {'CV acc':>13s} {'CV recall':>13s} {'CV AUC':>13s} "
          f"{'test acc':>9s} {'test rec':>9s}")
    print("=" * 108)
    for set_name, cols in sets.items():
        for model_name, model in models(cols).items():
            r = evaluate(X[cols], y, model)
            results[f"{set_name} | {model_name}"] = r
            print(f"{set_name:30s} {model_name:21s} "
                  f"{r['cv_accuracy']:.3f}±{r['cv_accuracy_sd']:.3f} "
                  f"{r['cv_recall']:.3f}±{r['cv_recall_sd']:.3f} "
                  f"{r['cv_auc']:.3f}±{r['cv_auc_sd']:.3f} "
                  f"{r['test_accuracy']:9.3f} {r['test_recall']:9.3f}")
        print("-" * 108)

    # Does the reproduction match what is committed in backend/models/pcos_meta.json?
    print("\n" + "=" * 108)
    print("Reproduction check against the committed model")
    print("=" * 108)
    deployed = json.load(open("backend/models/pcos_meta.json"))["test_metrics"]
    mine = results["all 11 (deployed) | XGBoost (monotone)"]
    for key, label in (("accuracy", "accuracy"), ("recall", "recall"), ("precision", "precision"),
                       ("f1", "f1"), ("roc_auc", "auc")):
        got, want = mine[f"test_{label}"], deployed[key]
        mark = "match" if abs(got - want) < 0.005 else "DIFFERS"
        print(f"  test {key:10s} committed {want:.4f}   reproduced {got:.4f}   {mark}")
    print(f"  test_size      committed {deployed['test_size']}        reproduced {mine['test_size']}")

    with open("ml/pcos_variants_results.json", "w") as f:
        json.dump({k: {m: round(v, 4) for m, v in r.items()} for k, r in results.items()}, f, indent=1)
    print("\nwrote ml/pcos_variants_results.json")


if __name__ == "__main__":
    main()
