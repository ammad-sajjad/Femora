"""Writes a copy of the scope document whose dataset/model statements match the shipped app."""
import sys
import fitz

SRC, DST = sys.argv[1], sys.argv[2]
doc = fitz.open(SRC)

# colour of the blue citation numbers, sampled from the document
BLUE = "#2e74b5"
for b in doc[3].get_text("dict")["blocks"]:
    for l in b.get("lines", []):
        for s in l["spans"]:
            if s["text"].strip() == "[24]":
                BLUE = "#%06x" % s["color"]

FONTS = fitz.Archive("/System/Library/Fonts/Supplemental")
FACE = ("@font-face {font-family: TNR; src: url('Times New Roman.ttf');} "
        "@font-face {font-family: TNR; src: url('Times New Roman Bold.ttf'); font-weight: bold;} "
        "@font-face {font-family: ARL; src: url('Arial.ttf');} "
        "@font-face {font-family: ARL; src: url('Arial Bold.ttf'); font-weight: bold;} ")

pending = {}   # page number -> list of (rect, html, size, align)


def ref(n):
    return f'<b style="color:{BLUE}">[{n}]</b>'


def put(pno, rect, html, size=10, align="left", redact=None, family="TNR", url=None):
    page = doc[pno - 1]
    page.add_redact_annot(redact or rect, fill=(1, 1, 1) if url else False)
    pending.setdefault(pno, []).append((fitz.Rect(rect), html, size, align, family, url))


def reference(pno, rect, num, body, url):
    page = doc[pno - 1]
    for l in page.get_links():
        if fitz.Rect(l["from"]).intersects(rect):
            page.delete_link(l)
    put(pno, rect, f"<b>[{num}]</b> {body}<u>{url}</u>", 10, "justify", family="ARL", url=url)


def cell(pno, tab, r, c, html, size=10, align="left"):
    t = doc[pno - 1].find_tables().tables[tab]
    x0, y0, x1, y1 = t.rows[r].cells[c]
    put(pno, fitz.Rect(x0 + 5, y0 + 3, x1 - 4, y1 - 1), html, size, align, redact=fitz.Rect(x0 + 1.5, y0 + 1.5, x1 - 1.5, y1 - 1.5))


def text_area(pno, anchor, y1, html, size=11, x1=553.3, align="justify", y0_pad=0):
    """Replace text starting at the anchor's line down to y1 (keeps the bullet glyph to the left)."""
    page = doc[pno - 1]
    a = page.search_for(anchor)[0]
    for b in page.get_text("dict")["blocks"]:
        for l in b.get("lines", []):
            for sp in l["spans"]:
                if fitz.Rect(sp["bbox"]).intersects(a) and "Symbol" not in sp["font"]:
                    size = sp["size"]
    put(pno, fitz.Rect(a.x0, a.y0 - y0_pad, x1, y1), html, size, align)


def token(pno, old, html, size=11, which=0, family="TNR"):
    page = doc[pno - 1]
    r = page.search_for(old)[which]
    put(pno, fitz.Rect(r.x0, r.y0 - 1.5, r.x1 + 30, r.y1 + 2), html, size, redact=r, family=family)


# ---------- page 4: streamlined modules ----------
text_area(4, "General Model: Random Forest", 163.4,
          "General Model: user's average + Fehring study average (~67% within 3 days, day 1)", align="left", x1=560)
text_area(4, "Personalized Model: LSTM", 180.0,
          "Personalized Model: own history counts more after 3+ cycles (~82%)", align="left", x1=560)

# page 4 dataset table
cell(4, 0, 1, 1, "159 women, 1,665 cycles")
cell(4, 0, 1, 2, "Next-period prediction (General + Personalized)")
cell(4, 0, 2, 2, "Not used in the current build (phase model planned)")
cell(4, 0, 4, 0, "<b>Breast Cancer</b><p style='margin-top:6px'><b>1.</b> BUSI Dataset</p>"
                 "<p style='margin-top:6px'><b>2.</b> BrEaST-Lesions-USG + BUS-BRA</p>"
                 "<p style='margin-top:6px'><b>3.</b> BCSC Risk Estimation Dataset</p>")
cell(4, 0, 5, 1, "256 + 1,875 biopsy-confirmed images")
cell(4, 0, 5, 3, f"Pawłowska et al. (2024) {ref(26)}; Gómez-Flores et al. (2024) {ref(25)}")
cell(4, 0, 6, 1, "2.39M mammograms, 11,638 cancers")
cell(4, 0, 6, 3, f"Breast Cancer Surveillance Consortium, NCI (HHSN261201100031C) {ref(22)}")

# ---------- page 5: Flo comparison ----------
text_area(5, "Femora uses Random Forest", 644.2,
          f"Femora's cycle prediction is built and tested on the Fehring peer-reviewed clinical dataset {ref(8)} "
          f"(159 women, 1,665 cycles). Includes PCOS risk scoring, breast cancer image classification {ref(24)}, "
          "and pregnancy care in one unified platform.", x1=535.9)

# ---------- page 6: citation for the risk questionnaire ----------
token(6, "[25]", ref(22))

# ---------- page 8: modules ----------
text_area(8, "General Model predicts", 405.0,
          "General Model predicts the next period from day one by blending the user's average cycle length with the "
          f"Fehring study average {ref(8)}: next period within 3 days about 67% of the time on day one (tested on unseen women).", size=12)
text_area(8, "Personalized Model adapts", 440.0,
          "Personalized Model gives the user's own cycles more weight as they are logged: about 82% within 3 days "
          "after 3+ cycles.", size=12)
text_area(8, "Component A", 614.3,
          "<b>Component A CNN Image Classification:</b> User uploads a hospital ultrasound image (PNG/JPG). A ResNet50 CNN "
          f"model using transfer learning, fine-tuned on the combined BUSI {ref(24)}, BrEaST-Lesions-USG {ref(26)} and "
          f"BUS-BRA {ref(25)} datasets.", size=12)
text_area(8, "Component B", 676.4,
          "<b>Component B Symptom-Based Risk Assessment:</b> For users without an ultrasound scan, a questionnaire-based "
          f"XGBoost model trained on the BCSC Risk Estimation dataset {ref(22)} computes a risk score from age, menopause, BMI, "
          "family history, previous biopsy and hormone therapy.", size=12)

# ---------- page 10: limitations + data table ----------
text_area(10, "Prediction accuracy on day one", fitz.Rect(doc[9].search_for("Prediction accuracy on day one")[0]).y1 + 1,
          "Next period predicted within 3 days: about 67% on day one, about 82% after 3+ cycles. As", size=12, x1=553.3)
cell(10, 0, 1, 1, "159 women, 1,665 cycles")

# ---------- page 11: data table + tools ----------
cell(11, 0, 1, 2, "Not used in the current build (phase model planned)")
cell(11, 0, 4, 0, "BrEaST-Lesions-USG + BUS-BRA")
cell(11, 0, 4, 1, "256 + 1,875 biopsy-confirmed images")
cell(11, 0, 4, 3, f"Pawłowska et al. (2024), Cancer Imaging Archive {ref(26)}; Gómez-Flores et al. (2024), Medical Physics {ref(25)}")
cell(11, 0, 5, 0, "BCSC Risk Estimation Dataset")
cell(11, 0, 5, 1, "2.39M mammograms, 11,638 cancers within 1 year")
cell(11, 0, 5, 3, f"Breast Cancer Surveillance Consortium, National Cancer Institute (HHSN261201100031C) {ref(22)}")
cell(11, 1, 3, 2, "XGBoost for PCOS and breast cancer risk assessment; cycle prediction tuned on Fehring data.", 11, "center")
cell(11, 1, 4, 2, "LSTM for daily phase detection (planned, not in the current build).", 11, "center")
cell(11, 1, 5, 2, "ResNet50 transfer learning for CNN breast cancer ultrasound image classification "
                  "(BUSI + BrEaST-Lesions-USG + BUS-BRA datasets).", 11, "center")

# ---------- page 12: work division ----------
token(12, "Wisconsin", "BCSC", size=10, family="ARL")

# ---------- references ----------
r12 = doc[19].search_for("[12]")[0]
reference(20, fitz.Rect(r12.x0, r12.y0, 553, r12.y1 + 2), 12, "",
          "https://www.kaggle.com/datasets/prasoonkottarathil/polycystic-ovary-syndrome-pcos")

p21 = doc[20]
r22 = p21.search_for("[22]")[0]
reference(21, fitz.Rect(r22.x0, r22.y0, 553, r22.y1 + 2), 22, "Breast Cancer Surveillance Consortium. Risk Estimation Dataset. ",
          "https://www.bcsc-research.org/datasets/rfdataset")
r25 = p21.search_for("[25]")[0]
r26 = p21.search_for("[26]")[0]
reference(21, fitz.Rect(r25.x0, r25.y0, 553, r26.y0 - 4), 25,
          "Gómez-Flores, W., Gregorio-Calas, M. J., & Coelho de Albuquerque Pereira, W. (2024). BUS-BRA: A breast ultrasound "
          "dataset for assessing computer-aided diagnosis systems. Medical Physics, 51(4), 3110–3123. (1,875 images, 1,064 patients) ",
          "https://doi.org/10.1002/mp.16812")

# apply: remove old text (keep table lines and images), then write new text
for pno, items in pending.items():
    page = doc[pno - 1]
    page.apply_redactions(images=fitz.PDF_REDACT_IMAGE_NONE, graphics=fitz.PDF_REDACT_LINE_ART_NONE)
    for rect, html, size, align, family, url in items:
        if url:
            page.insert_link({"kind": fitz.LINK_URI, "from": rect, "uri": url})
        css = FACE + f"* {{font-family: {family}; font-size: {size}px; text-align: {align}; line-height: 1.15; margin: 0}}"
        spare, scale = page.insert_htmlbox(rect, html, css=css, archive=FONTS)
        if spare < 0 or scale < 0.85:
            print(f"page {pno}: text squeezed (scale {scale:.2f}, spare {spare:.0f}) in {rect}: {html[:60]}")

doc.save(DST, garbage=3, deflate=True)
print("saved", DST)
