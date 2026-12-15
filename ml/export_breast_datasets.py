"""Writes the Part E (Breast Health tab) datasets next to the study notes: the original downloads and the
final, cleaned data each breast model was trained and tested on.

Same rules as the training code; nothing else is changed:
  - scan classifier:   ml/notebooks/breast_ultrasound_busbra (labels, de-duplication, pinned split ml/busbra_split.csv,
                       grayscale + pad to square + 224 px)
  - lesion outline:    ml/notebooks/breast_segment (same split, 256 px, all lesion masks of a scan merged into one)
  - risk questionnaire: ml/notebooks/breast_risk (BCSC risk.txt, 10 questions, code 9 = unknown, BCSC's own train/validation flag)
  - ultrasound check:  ml/train_gate_v2.py (final gate: which negative images were picked, with the same seed)
  - Wisconsin:         comparison model only

    python ml/export_breast_datasets.py "<Femora Datasets folder>" "<modules details folder>"

Originals are copied with APFS clones (cp -c), so they take no extra disk space on a Mac.
"""
import glob, os, random, re, shutil, subprocess, sys
import numpy as np, pandas as pd
from PIL import Image, ImageOps

SRC, NOTES = sys.argv[1], sys.argv[2]
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(NOTES, "Part E dataset (Breast ultrasound and BCSC)")
US, RISK, GATE, WIS = (os.path.join(OUT, d) for d in (
    "1 Breast ultrasound (scan check and lesion outline)", "2 Breast risk questionnaire (BCSC)",
    "3 Ultrasound check (is it a breast ultrasound)", "4 Wisconsin (comparison only, not in the app)"))
for d in (US, RISK, GATE, WIS):
    os.makedirs(d, exist_ok=True)

def clone(src, dst):
    if not os.path.exists(dst):
        subprocess.run(["cp", "-cR", src, dst], check=True)

def pad_square(img, fill=0):
    w, h = img.size
    s = max(w, h)
    canvas = Image.new(img.mode, (s, s), fill)
    canvas.paste(img, ((s - w) // 2, (s - h) // 2))
    return canvas

def to_gray(path, size):
    return pad_square(ImageOps.exif_transpose(Image.open(path)).convert("L")).resize((size, size), Image.BILINEAR)

def to_mask(paths, img_size, size):
    m = np.zeros(img_size[::-1], bool)
    for p in paths:
        m |= np.asarray(Image.open(p).convert("L").resize(img_size, Image.NEAREST)) > 127
    return Image.fromarray(((np.asarray(pad_square(Image.fromarray(m.astype(np.uint8) * 255)).resize((size, size), Image.NEAREST)) > 127)
                            .astype(np.uint8) * 255))

# ------------------------------------------------------------------ 1. breast ultrasound
B = os.path.join(SRC, "breast_ultrasound")
for name, folder in [("original_BUSI", "BUSI"), ("original_BrEaST-Lesions-USG", "BrEaST-Lesions-USG"),
                     ("original_BUS-BRA", "BUS-BRA"), ("original_BUSI-WHU (outside-hospital check only)", "BUSI-WHU")]:
    clone(os.path.join(B, folder), os.path.join(US, name))

busi = os.path.join(B, "BUSI", "Dataset_BUSI_with_GT")
breast_dir = os.path.join(B, "BrEaST-Lesions-USG", "BrEaST-Lesions_USG-images_and_masks")
clin = pd.read_excel(os.path.join(B, "BrEaST-Lesions-USG", "clinical-data.xlsx")).set_index("Image_filename")
bra_dir = os.path.join(B, "BUS-BRA", "BUSBRA")
bra = pd.read_csv(os.path.join(bra_dir, "bus_data.csv")).assign(file=lambda d: d["ID"] + ".png").set_index("file")

rows = []
for r in pd.read_csv(os.path.join(ROOT, "ml", "busbra_split.csv")).itertuples():
    if r.source == "BUSI":
        label = r.file.split(" (")[0]
        path = os.path.join(busi, label, r.file)
        masks = sorted(glob.glob(glob.escape(path[:-4]) + "_mask*.png"))
        patient, device = "", ""
    elif r.source == "BrEaST":
        c = clin.loc[r.file]
        label, path = c["Classification"], os.path.join(breast_dir, r.file)
        masks = [os.path.join(breast_dir, m) for m in c["Mask_tumor_filename"].split("&")] if isinstance(c["Mask_tumor_filename"], str) else []
        patient, device = f"BrEaST {c['CaseID']}", ""
    else:
        c = bra.loc[r.file]
        label, path = c["Pathology"], os.path.join(bra_dir, "Images", r.file)
        mask = os.path.join(bra_dir, "Masks", f"mask_{c['ID'][4:]}.png")
        masks = [mask] if os.path.exists(mask) else []
        patient, device = f"BUS-BRA {c['Case']}", c["Device"]
    rows.append({"source": r.source, "file": r.file, "label": label, "split": r.split, "patient": patient,
                 "scanner": device, "lesion_outline": ("empty (normal scan)" if label == "normal" else "lesion outlined") if masks else "none", "src_path": path, "src_masks": masks})
df = pd.DataFrame(rows)
assert len(df) == 2897 and set(df.label) == {"normal", "benign", "malignant"}, (len(df), set(df.label))

img_dir, seg_dir = os.path.join(US, "final_scans_224px"), os.path.join(US, "final_outline_pairs_256px")
for r in df.itertuples():
    name = f"{r.source}__{r.file}"
    d = os.path.join(img_dir, r.split, r.label); os.makedirs(d, exist_ok=True)
    to_gray(r.src_path, 224).save(os.path.join(d, name))
    if r.src_masks:   # U-Net trains on scans with a lesion outline
        for kind in ("scans", "outlines"):
            os.makedirs(os.path.join(seg_dir, r.split, kind), exist_ok=True)
        to_gray(r.src_path, 256).save(os.path.join(seg_dir, r.split, "scans", name))
        to_mask(r.src_masks, Image.open(r.src_path).size, 256).save(os.path.join(seg_dir, r.split, "outlines", name))
df.drop(columns=["src_path", "src_masks"]).to_csv(os.path.join(US, "final_ultrasound_cleaned.csv"), index=False)
print("ultrasound:", len(df), "scans;", df.split.value_counts().to_dict(), df.label.value_counts().to_dict(),
      df.lesion_outline.value_counts().to_dict())

# ------------------------------------------------------------------ 2. BCSC risk questionnaire
risk_txt = os.path.join(SRC, "breast_risk", "bcsc", "risk.txt")
clone(risk_txt, os.path.join(RISK, "original_risk.txt"))
COLUMNS = ["menopaus", "agegrp", "density", "race", "Hispanic", "bmi", "agefirst", "nrelbc", "brstproc",
           "lastmamm", "surgmeno", "hrt", "invasive", "cancer", "training", "count"]
with open(risk_txt) as f:
    has_header = any(ch.isalpha() for ch in f.readline())
bcsc = pd.read_csv(risk_txt, sep=r"[,\s]+", engine="python", header=0 if has_header else None, names=None if has_header else COLUMNS)
bcsc.columns = bcsc.columns.str.strip()
FEATURES = ["agegrp", "menopaus", "bmi", "agefirst", "nrelbc", "brstproc", "hrt", "surgmeno", "density", "lastmamm"]
final = bcsc[FEATURES].astype(float)
coded = [f for f in FEATURES if f != "agegrp"]
final[coded] = final[coded].mask(final[coded] == 9)   # 9 = unknown -> blank, as in training
final = final.astype("Int64").assign(cancer_within_1_year=bcsc["cancer"].astype(int), women=bcsc["count"].astype(int),
                                     used_for=np.where(bcsc["training"] == 1, "train", "validation"))
final.to_csv(os.path.join(RISK, "final_bcsc_cleaned.csv"), index=False)
print("bcsc:", len(final), "rows,", int(final.women.sum()), "women,", final.used_for.value_counts().to_dict())

# ------------------------------------------------------------------ 3. ultrasound check (gate)
G = os.path.join(SRC, "ultrasound_gate")
for folder in sorted(os.listdir(G)):
    if os.path.isdir(os.path.join(G, folder)):
        clone(os.path.join(G, folder), os.path.join(GATE, f"original_{folder}"))
SEED = 42
def imgs(pattern, n, exclude=()):
    files = sorted(p for p in glob.glob(pattern, recursive=True)
                   if p.lower().endswith((".jpg", ".jpeg", ".png", ".bmp")) and not any(x in os.path.basename(p) for x in exclude))
    random.Random(SEED).shuffle(files)
    return files[:n]
nat_train_cls = ["airplane", "car", "cat", "dog"]
nat_cls = lambda p: os.path.basename(os.path.dirname(p))
nat_all = sorted({(nat_cls(p), os.path.basename(p)): p for p in glob.glob(f"{G}/natural_images/**/*.jpg", recursive=True)}.values())
train_neg = {
    "photos": sorted(p for p in nat_all if nat_cls(p) in nat_train_cls),
    "chest X-rays": imgs(f"{G}/xray_small/**/train/**/*", 400),
    "thyroid ultrasound (DDTI)": imgs(f"{G}/thyroid_ddti/*", 250),
    "fetal head ultrasound": imgs(f"{G}/fetal_head/training_set/**/*", 250, exclude=("Annotation",)),
    "thyroid ultrasound (AUITD)": imgs(f"{G}/thyroid_auitd/**/*", 250),
    "kidney ultrasound": imgs(f"{G}/kidney/**/*", 250),
}
rr = random.Random(SEED); rr.shuffle(train_neg["photos"]); train_neg["photos"] = train_neg["photos"][:600]
held = {
    "photos, unseen categories": random.Random(SEED).sample([p for p in nat_all if nat_cls(p) not in nat_train_cls], 300),
    "chest X-rays": imgs(f"{G}/xray_small/**/test/**/*", 300),
    "brain MRI (never seen)": imgs(f"{G}/brain_mri/**/*", 250),
    "thyroid ultrasound (AUITD)": imgs(f"{G}/thyroid_auitd/**/*", 550)[250:550],
    "kidney ultrasound": imgs(f"{G}/kidney/**/*", 550)[250:550],
    "fetal head ultrasound": imgs(f"{G}/fetal_head/test_set/**/*", 200, exclude=("Annotation",)),
}
grows = []
for role, groups in [("train", train_neg), ("test", held)]:
    for cat, paths in groups.items():
        d = os.path.join(GATE, "final_not_breast_224px", role, cat); os.makedirs(d, exist_ok=True)
        for k, p in enumerate(paths):
            name = f"{k:04d}__{os.path.basename(p)}"
            to_gray(p, 224).save(os.path.join(d, os.path.splitext(name)[0] + ".png"))
            grows.append({"used_for": role, "category": cat, "file": name, "original": os.path.relpath(p, G)})
pd.DataFrame(grows).to_csv(os.path.join(GATE, "final_gate_images.csv"), index=False)
print("gate:", pd.DataFrame(grows).groupby(["used_for", "category"]).size().to_dict())

# ------------------------------------------------------------------ 4. Wisconsin
W = os.path.join(SRC, "breast_risk", "wisconsin")
for f in ("wdbc.data", "wdbc.names"):
    clone(os.path.join(W, f), os.path.join(WIS, f"original_{f}"))
feat = [f"{a}_{b}" for b in ("mean", "error", "worst") for a in
        ("radius", "texture", "perimeter", "area", "smoothness", "compactness", "concavity", "concave_points", "symmetry", "fractal_dimension")]
wis = pd.read_csv(os.path.join(W, "wdbc.data"), header=None, names=["id", "diagnosis"] + feat)
wis["diagnosis"] = wis["diagnosis"].map({"M": "malignant", "B": "benign"})
wis.to_csv(os.path.join(WIS, "final_wisconsin_cleaned.csv"), index=False)
print("wisconsin:", len(wis), "biopsies", wis.diagnosis.value_counts().to_dict())
