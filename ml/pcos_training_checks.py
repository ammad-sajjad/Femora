"""PCOS model training checks (13 Dec 2026): overfitting (training vs unseen scores), SMOTE counts, calibration of the
risk levels, with/without SMOTE, learning curve, and why logistic regression was not used (its weights point the wrong
medical way). Reruns the notebook's recipe (ml/notebooks/pcos) on the Kaggle data, which is not in the repository.

    python ml/pcos_training_checks.py "<folder with PCOS_data_without_infertility.xlsx>" backend/models
Needs pandas, scikit-learn, imbalanced-learn, openpyxl, xgboost.
"""
import sys
DATA, MODELS = sys.argv[1], sys.argv[2]
import warnings, json, numpy as np, pandas as pd, xgboost as xgb
warnings.filterwarnings("ignore")
from sklearn.model_selection import train_test_split, StratifiedKFold
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.metrics import accuracy_score, roc_auc_score, recall_score, precision_score, brier_score_loss
from imblearn.over_sampling import SMOTE
SEED=42
df = pd.read_excel(DATA + "/PCOS_data_without_infertility.xlsx", sheet_name="Full_new")
df.columns = df.columns.str.strip()
df = df.drop(columns=["Sl. No", "Patient File No.", "Unnamed: 44"], errors="ignore")
for c in df.columns: df[c] = pd.to_numeric(df[c], errors="coerce")
df = df.fillna(df.median(numeric_only=True))
df["irregular_cycle"] = (df["Cycle(R/I)"] != 2).astype(int)
df["waist_hip_ratio"] = df["Waist(inch)"] / df["Hip(inch)"]
SR = {"bmi":"BMI","irregular_cycle":"irregular_cycle","period_days":"Cycle length(days)","waist_hip_ratio":"waist_hip_ratio",
 "weight_gain":"Weight gain(Y/N)","hair_growth":"hair growth(Y/N)","skin_darkening":"Skin darkening (Y/N)","hair_loss":"Hair loss(Y/N)",
 "pimples":"Pimples(Y/N)","fast_food":"Fast food (Y/N)","regular_exercise":"Reg.Exercise(Y/N)"}
X = df[list(SR.values())].copy(); X.columns=list(SR.keys()); y = df["PCOS (Y/N)"].astype(int)
mono = (1,1,0,0,1,1,1,1,1,1,-1)
def xg(m=True, depth=3, n=300): return xgb.XGBClassifier(n_estimators=n, max_depth=depth, learning_rate=0.05, subsample=0.9, colsample_bytree=0.9,
    eval_metric="logloss", random_state=SEED, **({"monotone_constraints": mono} if m else {}))
models = {"XGBoost monotone (deployed)": lambda: xg(), "XGBoost no constraints": lambda: xg(False),
          "XGBoost deep (depth 8, 1000 trees)": lambda: xg(False, 8, 1000),
          "Logistic regression": lambda: make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)),
          "Random forest": lambda: RandomForestClassifier(n_estimators=300, random_state=SEED)}
cv = StratifiedKFold(5, shuffle=True, random_state=SEED)
print("5-fold CV, SMOTE inside training folds only. train = scored on the real (not synthetic) training rows")
for name, mk in models.items():
    tr_acc, va_acc, tr_auc, va_auc = [], [], [], []
    for a, b in cv.split(X, y):
        Xs, ys = SMOTE(random_state=SEED).fit_resample(X.iloc[a], y.iloc[a])
        m = mk().fit(Xs, ys)
        for XX, yy, acc, auc in [(X.iloc[a], y.iloc[a], tr_acc, tr_auc), (X.iloc[b], y.iloc[b], va_acc, va_auc)]:
            p = m.predict_proba(XX)[:, 1]; acc.append(accuracy_score(yy, p >= .5)); auc.append(roc_auc_score(yy, p))
    print(f"  {name:36s} train acc {np.mean(tr_acc):.3f} / val acc {np.mean(va_acc):.3f} (gap {np.mean(tr_acc)-np.mean(va_acc):+.3f})   train AUC {np.mean(tr_auc):.3f} / val AUC {np.mean(va_auc):.3f}")
# final split as deployed
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=.2, stratify=y, random_state=SEED)
Xs, ys = SMOTE(random_state=SEED).fit_resample(Xtr, ytr)
m = xg().fit(Xs, ys)
ptr, pte = m.predict_proba(Xtr)[:, 1], m.predict_proba(Xte)[:, 1]
print(f"\nFinal model: train acc {accuracy_score(ytr, ptr>=.5):.3f}, test acc {accuracy_score(yte, pte>=.5):.3f}; train AUC {roc_auc_score(ytr, ptr):.3f}, test AUC {roc_auc_score(yte, pte):.3f}")
dep = xgb.Booster(); dep.load_model(MODELS + "/pcos_xgb.json")
pd_ = dep.predict(xgb.DMatrix(Xte.values.astype(float), feature_names=list(SR.keys())))
print(f"Same as the deployed file? max difference in test predictions: {np.abs(pd_ - pte).max():.6f}")
# calibration
print(f"\nPCOS share: real data {y.mean():.2f}; after SMOTE {ys.mean():.2f}")
print(f"Mean predicted risk on test women {pte.mean():.2f} vs real PCOS share {yte.mean():.2f}; Brier {brier_score_loss(yte, pte):.3f}")
for lo, hi, nm in [(0, .3, "Low"), (.3, .6, "Medium"), (.6, 1.01, "High")]:
    s = (pte >= lo) & (pte < hi)
    print(f"  {nm:6s} n={s.sum():3d} model says avg {pte[s].mean():.2f}, really had PCOS {yte[s].mean():.2f}")
s = pte >= .9; print(f"  >=90%  n={s.sum():3d} model says avg {pte[s].mean():.2f}, really had PCOS {yte[s].mean():.2f}")
# without SMOTE
m2 = xg().fit(Xtr, ytr); p2 = m2.predict_proba(Xte)[:, 1]
print(f"\nWithout SMOTE: test acc {accuracy_score(yte, p2>=.5):.3f}, recall {recall_score(yte, p2>=.5):.3f}, AUC {roc_auc_score(yte, p2):.3f}, mean risk {p2.mean():.2f}")
print(f"With SMOTE:    test acc {accuracy_score(yte, pte>=.5):.3f}, recall {recall_score(yte, pte>=.5):.3f}, AUC {roc_auc_score(yte, pte):.3f}")
# learning curve
print("\nLearning curve (CV AUC with less data):")
for frac in [.25, .5, .75, 1.0]:
    aucs = []
    for a, b in cv.split(X, y):
        a = np.random.RandomState(SEED).permutation(a)[:int(len(a)*frac)]
        Xs2, ys2 = SMOTE(random_state=SEED).fit_resample(X.iloc[a], y.iloc[a])
        aucs.append(roc_auc_score(y.iloc[b], xg().fit(Xs2, ys2).predict_proba(X.iloc[b])[:, 1]))
    print(f"  {int(frac*100):3d}% of training data: val AUC {np.mean(aucs):.3f} ± {np.std(aucs):.3f}")


print("\n===== SMOTE counts and logistic regression =====")
print(f"All: {len(y)} women, PCOS {y.sum()}, no PCOS {len(y)-y.sum()}")
Xtr, Xte, ytr, yte = train_test_split(X, y, test_size=.2, stratify=y, random_state=SEED)
print(f"Training split: {len(ytr)} (PCOS {ytr.sum()}, no PCOS {len(ytr)-ytr.sum()}); test: {len(yte)} (PCOS {yte.sum()}, no PCOS {len(yte)-yte.sum()})")
Xs, ys = SMOTE(random_state=SEED).fit_resample(Xtr, ytr)
print(f"After SMOTE: {len(ys)} (PCOS {ys.sum()}, no PCOS {len(ys)-ys.sum()}), synthetic added {len(ys)-len(ytr)}")
# LR coefficients signs
lr = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(Xs, ys)
coef = lr[-1].coef_[0]
print("\nLogistic regression weights (per 1 SD): " + ", ".join(f"{k} {v:+.2f}" for k, v in sorted(zip(SR, coef), key=lambda t: -abs(t[1]))))
p = lr.predict_proba(Xte)[:, 1]
print(f"LR test: acc {accuracy_score(yte,p>=.5):.3f} recall {recall_score(yte,p>=.5):.3f} precision {precision_score(yte,p>=.5):.3f} AUC {roc_auc_score(yte,p):.3f}")
# does LR break any medical direction? check across CV folds
cv = StratifiedKFold(5, shuffle=True, random_state=SEED); expect = {"bmi":1,"irregular_cycle":1,"weight_gain":1,"hair_growth":1,"skin_darkening":1,"hair_loss":1,"pimples":1,"fast_food":1,"regular_exercise":-1}
bad = {}
for a, b in cv.split(X, y):
    X2, y2 = SMOTE(random_state=SEED).fit_resample(X.iloc[a], y.iloc[a])
    c2 = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(X2, y2)[-1].coef_[0]
    for k, v in zip(SR, c2):
        if k in expect and np.sign(v) != expect[k]: bad[k] = bad.get(k, 0) + 1
print("LR weights pointing the wrong medical way (folds out of 5):", bad or "none")
# compare explanations on the 98% example
ex = pd.DataFrame([{"bmi":72/1.6**2,"irregular_cycle":1,"period_days":5,"waist_hip_ratio":.89,"weight_gain":1,"hair_growth":1,"skin_darkening":1,"hair_loss":1,"pimples":1,"fast_food":1,"regular_exercise":0},
                   {"bmi":55/1.6**2,"irregular_cycle":1,"period_days":5,"waist_hip_ratio":.89,"weight_gain":0,"hair_growth":1,"skin_darkening":0,"hair_loss":0,"pimples":1,"fast_food":0,"regular_exercise":1},
                   {"bmi":55/1.6**2,"irregular_cycle":0,"period_days":5,"waist_hip_ratio":.89,"weight_gain":0,"hair_growth":0,"skin_darkening":0,"hair_loss":0,"pimples":0,"fast_food":0,"regular_exercise":1}])
dep = xgb.Booster(); dep.load_model(MODELS + "/pcos_xgb.json")
print("\nExamples (high / moderate / healthy): XGBoost deployed", np.round(dep.predict(xgb.DMatrix(ex.values.astype(float), feature_names=list(SR))), 2), " LR", np.round(lr.predict_proba(ex)[:, 1], 2))
# extreme input behaviour
ex2 = ex.iloc[[2]].copy(); ex2["bmi"] = 60
print("Healthy answers but BMI 60: XGBoost", np.round(dep.predict(xgb.DMatrix(ex2.values.astype(float), feature_names=list(SR))), 2), " LR", np.round(lr.predict_proba(ex2)[:, 1], 2))
