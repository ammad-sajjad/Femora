"""Writes the final, cleaned datasets the Part C and Part D results were made from, next to the study notes.

Same cleaning as ml/cycle_eval.py (cycle) and ml/pcos_train.py (PCOS); nothing else is changed.
    python ml/export_final_datasets.py "<Femora Datasets folder>" "<modules details folder>"
"""
import os, sys
import numpy as np, pandas as pd
from sklearn.model_selection import train_test_split

SRC, OUT = sys.argv[1], sys.argv[2]

# Part C: Fehring cycles, as ml/cycle_eval.py reads them
d = pd.read_csv(os.path.join(SRC, "cycle", "fehring", "FedCycleData071012 (2).csv"))
cols = ["ClientID", "CycleNumber", "LengthofCycle", "EstimatedDayofOvulation", "LengthofLutealPhase", "LengthofMenses", "Age", "BMI"]
for c in cols[1:]:
    d[c] = pd.to_numeric(d[c].astype(str).str.strip().replace({"": np.nan}), errors="coerce")
d = d.sort_values(["ClientID", "CycleNumber"]).reset_index(drop=True)
for c in ("Age", "BMI"):  # recorded once per woman: spread over all her cycles
    d[c] = d.groupby("ClientID")[c].transform(lambda s: s.dropna().iloc[0] if s.notna().any() else np.nan)
cyc = d[cols]
cyc.to_csv(os.path.join(OUT, "Part C dataset (Fehring cycles)", "final_cycles_cleaned.csv"), index=False)
print("cycle:", len(cyc), "cycles,", cyc.ClientID.nunique(), "women")

# Part D: Kaggle PCOS, as ml/pcos_train.py reads it (10 self-reported inputs + diagnosis)
df = pd.read_excel(os.path.join(SRC, "pcos", "PCOS_data_without_infertility.xlsx"), sheet_name="Full_new")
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
X = df[list(SR.values())].copy(); X.columns = list(SR)
y = df["PCOS (Y/N)"].astype(int)
_, te = train_test_split(X.index, test_size=0.2, stratify=y, random_state=42)  # same split as pcos_train.py
final = X.round(4).assign(pcos=y, used_for=np.where(X.index.isin(te), "test", "train"))
final.to_csv(os.path.join(OUT, "Part D dataset (Kaggle PCOS)", "final_pcos_cleaned.csv"), index_label="row")
print("pcos:", len(final), "women,", int(y.sum()), "with PCOS,", (final.used_for == "test").sum(), "test,", int(final[final.used_for == "test"].pcos.sum()), "test PCOS")
