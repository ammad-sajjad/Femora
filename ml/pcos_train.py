"""Trains the deployed PCOS model (13 Dec 2026 version: 10 self-reported inputs, fast food removed).

Same recipe as ml/notebooks/pcos, minus the fast-food input: XGBoost, 300 trees, depth 3, learning rate 0.05,
monotonic constraints, SMOTE inside training data only, seed 42, 80/20 stratified split. Writes pcos_xgb.json and
pcos_meta.json (with the library versions, so it can be reproduced exactly) and prints every number in the Part D notes.

    python ml/pcos_train.py "<folder with PCOS_data_without_infertility.xlsx>" <output folder>
Needs pandas, scikit-learn, imbalanced-learn, openpyxl, xgboost.
"""
import json, os, sys, warnings
import numpy as np, pandas as pd, sklearn, imblearn, xgboost as xgb
from sklearn.model_selection import train_test_split, StratifiedKFold
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import accuracy_score, f1_score, roc_auc_score, recall_score, precision_score
from imblearn.over_sampling import SMOTE
warnings.filterwarnings("ignore")
DATA, OUT = sys.argv[1], sys.argv[2]
SEED = 42

df = pd.read_excel(os.path.join(DATA, "PCOS_data_without_infertility.xlsx"), sheet_name="Full_new")
df.columns = df.columns.str.strip()
df = df.drop(columns=["Sl. No", "Patient File No.", "Unnamed: 44"], errors="ignore")
for c in df.columns:
    df[c] = pd.to_numeric(df[c], errors="coerce")
df = df.fillna(df.median(numeric_only=True))
df["irregular_cycle"] = (df["Cycle(R/I)"] != 2).astype(int)
df["waist_hip_ratio"] = df["Waist(inch)"] / df["Hip(inch)"]

SR = {"bmi": "BMI", "irregular_cycle": "irregular_cycle", "period_days": "Cycle length(days)", "waist_hip_ratio": "waist_hip_ratio",
      "weight_gain": "Weight gain(Y/N)", "hair_growth": "hair growth(Y/N)", "skin_darkening": "Skin darkening (Y/N)",
      "hair_loss": "Hair loss(Y/N)", "pimples": "Pimples(Y/N)", "regular_exercise": "Reg.Exercise(Y/N)"}
MONO = {"bmi": 1, "irregular_cycle": 1, "period_days": 0, "waist_hip_ratio": 0, "weight_gain": 1, "hair_growth": 1,
        "skin_darkening": 1, "hair_loss": 1, "pimples": 1, "regular_exercise": -1}
FEATS = list(SR)
X = df[list(SR.values())].copy(); X.columns = FEATS
y = df["PCOS (Y/N)"].astype(int)
mono = tuple(MONO[f] for f in FEATS)

def xgbm(constrained=True):
    return xgb.XGBClassifier(n_estimators=300, max_depth=3, learning_rate=0.05, subsample=0.9, colsample_bytree=0.9,
                             eval_metric="logloss", random_state=SEED, **({"monotone_constraints": mono} if constrained else {}))
cands = {"XGBoost (used)": xgbm, "Logistic regression": lambda: make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
         "Random forest": lambda: RandomForestClassifier(n_estimators=300, random_state=SEED)}

cv = StratifiedKFold(5, shuffle=True, random_state=SEED)
cv_rows = []
print("5-fold CV (SMOTE inside training folds only)")
for name, mk in cands.items():
    r = {k: [] for k in ["tr_acc", "acc", "recall", "auc"]}
    for a, b in cv.split(X, y):
        Xs, ys = SMOTE(random_state=SEED).fit_resample(X.iloc[a], y.iloc[a])
        m = mk().fit(Xs, ys)
        p = m.predict_proba(X.iloc[b])[:, 1]; ptr = m.predict_proba(X.iloc[a])[:, 1]
        r["tr_acc"].append(accuracy_score(y.iloc[a], ptr >= .5)); r["acc"].append(accuracy_score(y.iloc[b], p >= .5))
        r["recall"].append(recall_score(y.iloc[b], p >= .5)); r["auc"].append(roc_auc_score(y.iloc[b], p))
    row = {"model": name, **{k: round(float(np.mean(v)), 4) for k, v in r.items()}, "auc_sd": round(float(np.std(r["auc"])), 4)}
    cv_rows.append(row); print(" ", row)

Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=0.2, stratify=y, random_state=SEED)
Xs, ys = SMOTE(random_state=SEED).fit_resample(Xtr, ytr)
print(f"Train {len(ytr)} ({ytr.sum()} PCOS) -> after SMOTE {len(ys)} ({ys.sum()} PCOS); test {len(yte)} ({yte.sum()} PCOS)")
model = xgbm().fit(Xs, ys)
p = model.predict_proba(Xte)[:, 1]; pred = p >= .5
tn = int(((~pred) & (yte == 0)).sum()); tp = int((pred & (yte == 1)).sum())
metrics = {"test_size": int(len(yte)), "accuracy": round(accuracy_score(yte, pred), 4), "precision": round(precision_score(yte, pred), 4),
           "recall": round(recall_score(yte, pred), 4), "f1": round(f1_score(yte, pred), 4), "roc_auc": round(roc_auc_score(yte, p), 4),
           "true_positives": tp, "true_negatives": tn, "flagged": int(pred.sum()), "pcos_in_test": int(yte.sum()),
           "train_accuracy": round(accuracy_score(ytr, model.predict_proba(Xtr)[:, 1] >= .5), 4)}
print("Test:", metrics)
bands = []
for lo, hi, nm in [(0, .3, "Low"), (.3, .6, "Medium"), (.6, 1.01, "High")]:
    s = (p >= lo) & (p < hi)
    bands.append({"band": nm, "women": int(s.sum()), "pcos_rate": round(float(yte[s].mean()), 4) if s.sum() else None,
                  "mean_predicted": round(float(p[s].mean()), 4) if s.sum() else None})
print("Bands:", bands)
imp = dict(sorted({f: round(float(v), 4) for f, v in zip(FEATS, model.feature_importances_)}.items(), key=lambda t: -t[1]))
print("Importance:", imp)

def ex(kg=55, irr=0, wg=0, hg=0, sd=0, hl=0, pim=0, exer=1):
    return {"bmi": kg / 1.6 ** 2, "irregular_cycle": irr, "period_days": 5, "waist_hip_ratio": 0.89, "weight_gain": wg, "hair_growth": hg,
            "skin_darkening": sd, "hair_loss": hl, "pimples": pim, "regular_exercise": exer}
examples = {"healthy": ex(), "irregular only": ex(irr=1), "irregular + acne + excess hair": ex(irr=1, pim=1, hg=1),
            "72 kg, irregular, all five symptoms, no exercise": ex(72, 1, 1, 1, 1, 1, 1, 0),
            "72 kg, weight gain, no exercise, regular, no other symptoms": ex(72, wg=1, exer=0),
            "same high case but exercises": ex(72, 1, 1, 1, 1, 1, 1, 1),
            "same high case 5% lighter (68.4 kg)": ex(68.4, 1, 1, 1, 1, 1, 1, 0)}
print("Examples:", {k: round(float(model.predict_proba(pd.DataFrame([v])[FEATS])[0, 1]), 3) for k, v in examples.items()})
lr = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(Xs, ys)
print("LR weights:", {f: round(float(c), 2) for f, c in zip(FEATS, lr[-1].coef_[0])})

os.makedirs(OUT, exist_ok=True)
model.get_booster().save_model(os.path.join(OUT, "pcos_xgb.json"))
json.dump({"features": FEATS, "risk_bands": {"low": [0, 0.30], "medium": [0.30, 0.60], "high": [0.60, 1.0]},
           "monotone_constraints": MONO, "removed_features": {"fast_food": "not a medical criterion; accuracy about the same without it"},
           "test_metrics": metrics, "risk_band_validation": bands, "cv_results": cv_rows, "feature_importance": imp,
           "smote": {"train": int(len(ytr)), "train_pcos": int(ytr.sum()), "after": int(len(ys)), "synthetic": int(len(ys) - len(ytr))},
           "versions": {"xgboost": xgb.__version__, "scikit-learn": sklearn.__version__, "imbalanced-learn": imblearn.__version__,
                        "pandas": pd.__version__, "numpy": np.__version__},
           "dataset": "prasoonkottarathil/polycystic-ovary-syndrome-pcos (n=541)", "trained": "2026-12-13, ml/pcos_train.py"},
          open(os.path.join(OUT, "pcos_meta.json"), "w"), indent=2)
print("wrote", os.listdir(OUT))
