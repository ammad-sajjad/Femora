// Part E: Breast Health tab (modules 15, 16 and 17).
module.exports = function build(c, { P, H1, H2, H3, B, N, PB, table, gap, box, qa }) {
  const { Paragraph, TextRun, AlignmentType, TableOfContents } = require('docx');
  const BERRY = '9B1B4E';

  // Cover
  c.push(new Paragraph({ spacing: { before: 2400, after: 200 }, alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'Femora', bold: true, size: 72, color: BERRY })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 },
    children: [new TextRun({ text: 'Module Details, Part E: Breast Health Tab', size: 36, bold: true })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 },
    children: [new TextRun({ text: 'Module 15: Self-exam guide    |    Module 16: Ultrasound scan screening    |    Module 17: Breast cancer risk questionnaire', size: 20, color: '555555' })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 },
    children: [new TextRun({ text: 'FYP presentation preparation notes', size: 22, color: '555555' })] }));
  c.push(new Paragraph({ alignment: AlignmentType.CENTER,
    children: [new TextRun({ text: 'How it works, what it is made of, why we chose it, alternatives, costs, privacy, problems, fixes and likely panel questions', size: 20, italics: true, color: '777777' })] }));
  c.push(PB());
  c.push(new Paragraph({ children: [new TextRun({ text: 'Contents', bold: true, size: 32, color: BERRY })], spacing: { after: 200 } }));
  c.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-2' }));
  c.push(P('(If the contents list looks empty in Word, right-click it and choose "Update Field".)'));
  c.push(PB());

  // ===== overview
  c.push(H1('Part E at a glance'));
  c.push(P('Breast cancer is the most common cancer in Pakistani women, and it is often found late. The Breast Health tab (the flower icon) gives three ways in: a **guided monthly self-exam**, an **AI check of a breast ultrasound image** she already has, and a **risk questionnaire** for women with no scan. It holds **4 of Femora\'s 5 trained models**. Like the rest of Femora it is **screening and awareness, not diagnosis**: every result sends her to a doctor for the final word.'));
  c.push(table(['#', 'Module', 'What it does', 'Made with'], [
    ['15', 'Self-exam guide', '5-step illustrated tutorial, "Log today", next-due countdown and a monthly reminder', 'Flutter screens, on-phone storage, local notifications. No AI'],
    ['16', 'Ultrasound scan screening', 'She uploads or photographs a breast ultrasound. Femora checks it really is one, rates it Likely Normal / Likely Benign / Suspicious Finding, shows where the model looked and outlines the lump', '3 models on our server: an "is this a breast ultrasound?" gate (logistic regression), a ResNet50 classifier and a U-Net outline model; trained on 2,897 scans from 3 public datasets'],
    ['17', 'Breast cancer risk questionnaire', 'About 3 minutes of questions. Estimates her chance of a diagnosis in the next year, compares it with the average woman her age (Low / Moderate / High), shows the answers that raised it, and flags warning symptoms using doctors\' referral rules', 'XGBoost with monotonic constraints, trained on the BCSC dataset (2.4 million mammograms); symptom rules from NICE NG12'],
  ], [500, 2000, 4038, 3100]));
  c.push(gap());
  c.push(box('The one-line story for the panel', [
    '"If she has an ultrasound, a ResNet50 trained on 2,897 scans from Egypt, Poland and Brazil checks it, catches about 9 in 10 cancers on scans it never saw, and outlines the lump. If she has no scan, an XGBoost model trained on 2.4 million American mammograms compares her risk with women her age, and doctors\' rules flag symptoms that need a visit within 2 weeks. Both always send her to a doctor."',
  ]));
  c.push(gap());
  c.push(table(['Model', 'Type', 'Job', 'Key number'], [
    ['Ultrasound gate', 'Logistic regression on ResNet50 features', 'Refuses photos, X-rays, MRI and other organs', 'Lets 99.7% of breast scans through; refuses 99% of photos'],
    ['Scan classifier', 'ResNet50 CNN (fine-tuned, ONNX)', 'Normal / benign / malignant', 'Finds 89% of cancers on 710 unseen scans (AUC 0.87)'],
    ['Lesion outline', 'U-Net with ResNet34 encoder (ONNX)', 'Draws the lump\'s edge, shape and size', 'Overlap with radiologists\' outlines: Dice 0.86'],
    ['Risk model', 'XGBoost with monotonic constraints', '1-year risk vs women her age', 'AUC 0.64 (published models: 0.60 to 0.67); well calibrated'],
  ], [1800, 2700, 2638, 2500]));
  c.push(PB());

  // ===== MODULE 15
  c.push(H1('Module 15: Self-exam guide'));
  c.push(H2('15.1 What it is'));
  [
    '**Card on the Breast Health tab**: "Self-Exam Guide", the last exam date and when the next is due ("Last: 2 Dec • Next due in 18 days", or "Due now", or "No self-exam logged yet"), **Start Tutorial**, **Log today** and a **Monthly reminder** switch.',
    '**"Your Guide to Breast Self-Exam"** preview with 4 tips: observe in the mirror, check for discharge, use finger pads, follow a pattern.',
    '**Tutorial: 5 illustrated steps** with Back / Next: 1. Look in the Mirror, 2. Raise Your Arms, 3. Check Your Nipples, 4. Lie Down and Feel, 5. Repeat Standing Up. The last button, **I\'ve Done My Self-Exam**, logs it: "Self-exam logged. Your next one is due in 30 days."',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('15.2 How it works'));
  [
    'Logging stores the date (day only) on the phone. Next due = 30 days later.',
    'The monthly reminder is a local notification on the same day each month (the exam day, at most the 28th so it exists in every month). Logging a new exam moves the reminder to the new day.',
    'If notifications are blocked she is told: "Allow notifications for Femora in your phone settings to get reminders." Nothing is sent to the server.',
    'The buttons and messages are in English and Urdu; **the step texts are English only** (see E20). The guidance cards advise checking a few days after the period ends, when breasts are least tender.',
  ].forEach((t) => c.push(B(t)));
  c.push(H2('15.3 Why this design, and alternatives'));
  c.push(table(['Choice', 'Why', 'Alternative we did not use'], [
    ['Illustrated steps', 'Works for women who have never been taught; no video data cost', 'Video tutorial (heavy to download, hard to translate)'],
    ['Local reminder', 'Works offline, no server, nothing about her body leaves the phone', 'Push notifications from a server (needs her device token and a schedule on our side)'],
    ['30-day cycle', 'Simple and matches common advice ("once a month")', 'Tying it to her predicted period (planned: see future work)'],
    ['No AI', 'A self-exam is a habit, not a prediction; AI adds nothing here', 'Camera-based lump detection (not reliable, not validated)'],
  ], [2300, 4000, 3338]));
  c.push(H2('15.4 Panel questions and answers'));
  c.push(...qa([
    ['Is self-exam proven to reduce deaths?', 'Large trials did not show that teaching self-exam alone lowers deaths. Its value is **awareness**: women who know their normal notice changes sooner. That is why Femora calls it "breast awareness" and still sends her to a doctor and to screening from 40.'],
    ['Why 30 days?', 'Common advice is once a month. It is a simple, predictable rhythm.'],
    ['Does the reminder need internet?', 'No. It is scheduled on the phone.'],
    ['Where is the exam date stored?', 'On the phone only. (It is in the plain app settings store, not the encrypted store: see Problems, E10.)'],
  ]));
  c.push(PB());

  // ===== MODULE 16
  c.push(H1('Module 16: Ultrasound scan screening'));
  c.push(H2('16.1 What it is'));
  [
    '**Upload Scan** card: "Choose from Gallery" or "Take a Photo of the Scan"; PNG or JPG, up to 10 MB. Hint: use the grayscale image itself, cropped to the scan if possible.',
    'While it works: "Analysing your ultrasound…" (about 1 second on the server).',
    '**Result ("Analysis Complete")**: the title (**Likely Normal**, **Likely Benign** or **Suspicious Finding**), the calibrated percentage for each class, and three views of her scan: **Original**, **AI Focus** (heatmap: "Red = where the model looked most") and **Outline** ("Pink line = the area the result is about").',
    '**Outline details**: shape ("Wider than tall" or "Taller than wide"), how much of the scan it covers, and an approximate size in cm once she types the scan depth from the ruler on the image.',
    '**What this means**: a plain summary (also shown to the AI companion), guidance cards, the model\'s accuracy on unseen scans, **Find a breast imaging centre near you**, **Ask Femora AI** and **New Scan**.',
    '**Refusals**: a colour photo or Doppler scan ("Please upload a grayscale (B-mode) breast ultrasound image"), anything that is not a breast ultrasound ("This doesn\'t look like a breast ultrasound scan"), unreadable files, and files over 10 MB.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('16.2 How it works, step by step'));
  [
    'The phone sends the image to our FastAPI server on Railway, over HTTPS with her Firebase sign-in token.',
    'The server checks the size (≤ 10 MB), opens the image, turns it the right way up (EXIF), and makes it grayscale (16-bit hospital exports are stretched to 8 bits).',
    '**Colour check**: if more than 10% of pixels are clearly coloured, it is a photo or Doppler scan and is refused.',
    'The image is padded to a square with black, resized to 224 × 224 and normalised the same way as in training.',
    '**One pass through the ResNet50** gives three things at once: the 3 class scores, a 2,048-number description of the image (the embedding) and the class activation maps.',
    '**Gate**: a logistic regression reads the embedding and gives the chance it is a breast ultrasound. Below 0.45 it is refused.',
    '**Calibration**: the scores are divided by a temperature of 1.14 and turned into percentages, so "80%" means right about 80% of the time.',
    '**Screening rule**: if the malignant percentage is **25% or more**, the result is **Suspicious Finding**, even if another class is higher. Otherwise the highest class wins. This catches more cancers at the cost of more false alarms.',
    'For benign or suspicious results: the **heatmap** (class activation map) is drawn over the scan, and the **U-Net** draws the lesion outline and measures it. Normal results get neither.',
    'The server returns the result and forgets the image. The phone shows it; Home, the PDF report and the doctor QR keep only the class and confidence.',
  ].forEach((t) => c.push(N(t)));

  c.push(H2('16.3 The datasets'));
  c.push(table(['Dataset', 'Where', 'Images used', 'Normal / benign / malignant', 'Notes'], [
    ['BUSI (Al-Dhabyani et al., 2020)', 'Baheya Hospital, Cairo, Egypt', '766', '131 / 429 / 206', 'The only source with normal scans; has near-duplicates'],
    ['BrEaST-Lesions-USG (Pawłowska et al., 2024)', 'Poland (TCIA)', '256', '4 / 154 / 98', 'Biopsy-confirmed; CC BY 4.0'],
    ['BUS-BRA (Gómez-Flores et al., 2024)', 'Brazil', '1,875', '0 / 1,268 / 607', '4 scanner models recorded; no normal scans'],
    ['**Total**', '3 countries', '**2,897**', '**135 / 1,851 / 911**', 'All with radiologists\' lesion outlines'],
  ], [2500, 1700, 1100, 1900, 2438]));
  [
    '**Near-duplicates removed from the split**: a perceptual hash found 148 images in 67 near-duplicate groups (mostly in BUSI). Each group is kept in one split, so a copy of a test image can never be in training. 14 copies with **conflicting labels** were dropped.',
    '**Split**: 1,851 training, 336 validation, 710 test. BUSI and BrEaST keep the earlier (v7) split: 5/7, 1/7, 1/7, stratified by class and grouped by duplicates. BUS-BRA is split **by patient** (both breasts stay together): 60% train, 10% validation, 30% test. BUS-BRA scans that were near-copies of BUSI or BrEaST scans were dropped. The 710 test scans were used only at the end.',
    '**Not Pakistani**: no public Pakistani breast ultrasound dataset with labels exists. Three countries and several scanner makes were used so the model does not learn one hospital\'s machine.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('16.4 Model 1: the classifier (ResNet50)'));
  [
    '**What**: ResNet50, a 50-layer convolutional neural network pretrained on ImageNet (1.2 million everyday photos), then fine-tuned on ultrasounds. Its last layer was replaced with 3 outputs: normal, benign, malignant.',
    '**Input**: grayscale scan copied into 3 channels, padded square, 224 × 224 pixels.',
    '**Training, 2 phases**: 4 epochs training only the new last layer (backbone frozen, learning rate 0.001), then 26 epochs fine-tuning everything (backbone 0.0001, head 0.0005), AdamW with weight decay, cosine schedule, batch 32, label smoothing 0.05. Best epoch on the validation split: 23.',
    '**Two recipes compared in 5-fold cross-validation**, the winner chosen by a rule fixed in advance: "baseline" (mild augmentation, classes weighted) and **"source-balanced + scanner augmentation"** (chosen): each hospital gets equal total weight, and augmentation imitates different scanners (stronger crops, small rotations, left-right flips, brightness and contrast changes, blur and sharpening; no up-down flips, because the probe is always at the top). Without it, a model can score well by learning what BUSI\'s machine looks like.',
    '**Cross-validation (chosen recipe)**: accuracy 82.4% ± 1.4, macro F1 0.81, malignant sensitivity 79.6%, malignant AUC 0.90.',
    '**Deployed as ONNX** (runs without PyTorch on the server) with 16-bit weights to halve the file to 47 MB. Checked: the largest change in any probability was 0.019, and only 2 of 710 test predictions changed.',
  ].forEach((t) => c.push(B(t)));
  c.push(H3('Inside the classifier: architecture and settings'));
  c.push(table(['Part', 'Detail'], [
    ['Pretrained model', 'ResNet50 (He et al., 2015), torchvision weights IMAGENET1K_V2: trained on ImageNet-1K (1.28 million everyday photos, 1,000 classes) with torchvision\'s improved recipe (about 600 epochs), 80.9% top-1 accuracy. **Never trained on ultrasound or any medical image**'],
    ['Why 50 layers', '1 first convolution + 16 bottleneck blocks × 3 convolutions (3, 4, 6 and 3 blocks in 4 stages) + 1 final layer = 50'],
    ['Inside each block', '1×1 convolution → 3×3 convolution → 1×1 convolution, each followed by batch normalisation and **ReLU**, plus a skip connection that adds the input back (this is what lets very deep networks train)'],
    ['Activation functions', '**ReLU** in all hidden layers; **softmax** at the output (after dividing by the temperature 1.14) to turn 3 scores into percentages'],
    ['Hidden layers', 'The 49 convolution layers of the backbone. Our head adds **no extra hidden layer**: 2,048 features → global average pooling → dropout 0.3 → one linear layer 2,048 → 3'],
    ['Size', 'About 23.5 million parameters in the backbone + 6,147 in our head (2,048 × 3 + 3); 47 MB as deployed (16-bit weights)'],
    ['Input', '224 × 224 pixels; grayscale copied into the 3 colour channels; ImageNet mean and standard deviation; padded to a square, not stretched, so the lesion shape is kept'],
    ['Loss', 'Cross-entropy with label smoothing 0.05, each image weighted by inverse class frequency × inverse hospital frequency'],
    ['Optimiser', 'AdamW, weight decay 0.0001. Phase 1 (4 epochs): only the head, learning rate 0.001, backbone frozen. Phase 2 (26 epochs): everything, backbone 0.0001, head 0.0005, cosine decay'],
    ['Epochs and selection', '30 in total; the epoch with the best validation macro-F1 was kept: epoch 23'],
    ['Batch and hardware', 'Batch 32, mixed precision on a Kaggle NVIDIA Tesla T4 GPU; seed 42'],
    ['Regularisation', 'Dropout 0.3, weight decay, label smoothing, augmentation, best-epoch selection'],
  ], [2400, 7238]));
  c.push(P('**How a photo model becomes an ultrasound model (transfer learning)**: the early layers learned edges, textures, blobs and shapes from photos, and these are useful in any image. We removed ResNet50\'s last layer (1,000 photo classes), added our own 3-class layer, trained only that layer first so its random start could not damage the pretrained features, then fine-tuned the whole network gently with a 5× lower learning rate for the pretrained part. Grayscale scans are copied into 3 channels so the network gets the input shape it expects. The frozen-network baseline (logistic regression on unchanged ImageNet features) found only 58% of cancers; fine-tuning raised it to 78% (argmax) and the screening rule to 89%.'));
  c.push(H3('Results on the 710 unseen test scans'));
  c.push(table(['Setting', 'Accuracy', 'Cancers found (sensitivity)', 'Non-cancers cleared (specificity)', 'Malignant AUC'], [
    ['Highest class wins (argmax)', '80.4%', '77.5%', '82.6%', '0.87'],
    ['**Screening rule, malignant ≥ 25% (deployed)**', '**71.8%**', '**89.2%**', '**63.6%**', '**0.87**'],
    ['Screening rule at 21% (notebook choice)', '68.3%', '90.8%', '57.5%', '0.87'],
    ['Frozen ResNet50 + logistic regression (no fine-tuning)', '72.1%', '57.9%', '81.5%', '0.77'],
  ], [3600, 1200, 1800, 1900, 1138]));
  [
    'There were 240 cancers among the 710 test scans. The deployed rule finds about **214 of them**, at the price of more false alarms (about 1 in 3 non-cancers is flagged).',
    'Macro AUC (all three classes) 0.91. **Calibration**: expected calibration error 0.029 after temperature scaling (0.039 before).',
  ].forEach((t) => c.push(B(t)));
  c.push(H3('Results by source and scanner (notebook threshold)'));
  c.push(table(['Group', 'Scans', 'Accuracy', 'Sensitivity', 'Malignant AUC'], [
    ['BUSI (Egypt)', '113', '82.3%', '100%', '0.96'],
    ['BUS-BRA (Brazil)', '562', '66.0%', '91.2%', '0.87'],
    ['BrEaST (Poland)', '35', '60.0%', '70.6%', '0.65'],
    ['GE Logiq 5', '242', '69.4%', '92.6%', '0.89'],
    ['GE Logiq 7', '268', '64.6%', '91.5%', '0.85'],
    ['Toshiba Aplio 300', '41', '53.7%', '86.7%', '0.80'],
  ], [3200, 1200, 1600, 1800, 1838]));
  c.push(P('**What this shows**: the model is best on BUSI-style scans and weaker on new hospitals and scanners. It still catches most cancers everywhere because of the screening rule, but it raises more false alarms on unfamiliar machines.'));

  c.push(H2('16.5 Model 2: the "is this a breast ultrasound?" gate'));
  [
    '**Why**: a classifier always answers with one of its 3 classes, even for a selfie. Without a gate, a cat photo could come back "Likely Benign".',
    '**What**: logistic regression on the 2,048-number embedding from the same ResNet50 pass, so it costs almost nothing extra. Threshold 0.45.',
    '**Retrained on 20 September 2026** (ml/train_gate_v2.py) with "not breast" examples: 600 photos, 148 chest X-rays, 500 thyroid ultrasounds (2 datasets), 250 fetal head and 250 kidney ultrasounds.',
    '**Plus a colour check before it**: more than 10% clearly coloured pixels means a photo or Doppler scan.',
  ].forEach((t) => c.push(B(t)));
  c.push(table(['Images', 'How many', 'Refused'], [
    ['Breast test ultrasounds (must pass)', '710', '0.3% (2 wrongly refused)'],
    ['Colour and grayscale photos, unseen categories', '300', '99.3%'],
    ['Chest X-rays', '40', '100%'],
    ['Brain MRI (never seen)', '250', '98.8%'],
    ['Thyroid ultrasound, second dataset', '300', '92.3%'],
    ['Kidney ultrasound', '300', '100%'],
    ['Fetal head ultrasound', '200', '100%'],
    ['**Honest estimate: thyroid, never seen in training**', '300', '**43%**'],
    ['**Honest estimate: kidney, organ never seen**', '300', '**60%**'],
  ], [5000, 1500, 3138]));
  c.push(P('The last two rows come from a version trained **without** kidney and the second thyroid set, so they show what happens with an organ or hospital it has never seen: **about half of other-organ ultrasounds could slip through**. Photos, X-rays and MRI are reliably refused.'));

  c.push(H2('16.6 Model 3: the lesion outline (U-Net)'));
  [
    '**Why**: the heatmap shows where the classifier looked, but only loosely (it lands on the lesion 31% of the time, against 10% by chance; overlap IoU 0.14). Radiologists\' outlines exist for every lesion scan, so a dedicated model can draw the actual edge.',
    '**What**: U-Net with a ResNet34 encoder pretrained on ImageNet (segmentation_models_pytorch), input 256 × 256. Trained 45 epochs on the **same split** as the classifier; best epoch 25 (validation Dice 0.86).',
    '**After the network**: pixels above 0.5 form the mask; only the largest connected region is kept; tiny regions (under 0.2% of the image) are ignored.',
    '**Measurements**: width and height relative to the scan height, share of the scan covered, and orientation. **Taller than wide** is one of the features radiologists treat as suspicious. Because an uploaded image has no centimetre scale, the app turns it into cm only after she types the scan depth from the ruler on the image.',
  ].forEach((t) => c.push(B(t)));
  c.push(table(['Test (688 lesion scans)', 'Dice (mean)', 'Dice (median)', 'IoU', 'Dice ≥ 0.5', 'Missed completely'], [
    ['All', '0.86', '0.92', '0.79', '94.8%', '0.7%'],
    ['Benign (448)', '0.88', '0.93', '0.82', '95.8%', '0.9%'],
    ['Malignant (240)', '0.83', '0.90', '0.75', '92.9%', '0.4%'],
    ['BUS-BRA (562)', '0.89', '0.93', '0.82', '97.0%', '0.4%'],
    ['BUSI (92)', '0.74', '0.89', '0.67', '82.6%', '3.3%'],
    ['BrEaST (34)', '0.79', '0.85', '0.69', '91.2%', '0%'],
  ], [2600, 1300, 1300, 1100, 1500, 1838]));
  c.push(P('Dice measures overlap with the radiologist\'s outline: 1.0 is perfect, 0.86 is good for ultrasound. On the 22 normal test scans it correctly drew nothing 68% of the time; the app only shows an outline when the classifier did not say normal.'));

  c.push(H2('16.7 Why this approach, and alternatives'));
  c.push(table(['Alternative', 'Why we did not use it'], [
    ['Train a CNN from scratch', '2,897 images is far too few; transfer learning from ImageNet is the standard answer'],
    ['Smaller network (MobileNet, EfficientNet-B0) on the phone', 'Possible future work; ResNet50 on the server was simpler to train, explain and update without an app release'],
    ['Vision Transformer', 'Needs much more data than we have; harder to explain; no heatmap as simple as CAM'],
    ['Only argmax (highest class wins)', 'Misses more cancers (77.5% vs 89.2%). For screening, a missed cancer is worse than a false alarm'],
    ['Grad-CAM', 'With a global-average-pool head, plain CAM is exact and free; Grad-CAM needs a second backward pass'],
    ['Heatmap only, no outline', 'The heatmap is too loose to show the lump; the U-Net draws its real edge'],
    ['A general "out-of-distribution" detector', 'The gate on the same embedding is cheap, explainable and tested on 7 kinds of wrong images'],
    ['Gemini or another general AI reading the scan', 'Not trained or validated for breast ultrasound; cannot give tested sensitivity; would send her image to a third party'],
  ], [3600, 6038]));

  c.push(H2('16.8 Cost, speed and what if we did not have it'));
  c.push(P('**Cost: none extra.** It runs on the same Railway server: about 0.68 seconds of CPU per scan (gate, classifier and U-Net together), against 0.015 s for a PCOS check. The two model files are 47 MB and 49 MB. **Without it**, a woman holding an ultrasound report she does not understand would have nothing to help her decide how urgently to see a doctor.'));

  c.push(H2('16.9 Privacy and security'));
  [
    'The image goes to our server over HTTPS with her sign-in token, is analysed **in memory** and is **never saved** on the server, in the database, the backup or the research copy. Heatmaps and outlines are not saved either.',
    'The phone keeps the image only while the result is on screen. Home, the PDF report and the doctor QR keep only the class and confidence.',
    'The anonymous research copy (only if "Help improve Femora" is on) keeps only the prediction and confidence, never the image.',
    'Ultrasound images can have the patient\'s name, hospital and date printed on them. They are not stored, but they still travel to the server; the upload hint asks her to crop to the scan.',
    '"Ask Femora AI" sends the **text summary** to the companion (Gemini), never the image.',
    'Requests need a Firebase sign-in token and share a rate limit with the chat (20 a minute, 400 a day), because a scan is the most expensive request.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('16.10 Panel questions and answers'));
  c.push(...qa([
    ['Is this a diagnosis?', 'No. It is a second look for awareness. Only a radiologist\'s report and a biopsy can diagnose. Every result says so.'],
    ['Who would have an ultrasound but no answer?', 'Women often get the images first and wait for the report, or get a report they cannot read. Femora helps her understand urgency and prepares her questions.'],
    ['Why is accuracy only 72%?', 'Because we chose to catch cancers: the screening rule finds 89% of cancers but flags about 1 in 3 non-cancers. If the highest class always won, accuracy would be 80% but 1 in 4 cancers would be missed.'],
    ['How do you know it is not just learning the hospital?', 'Three sources from three countries, hospital-balanced training, scanner-style augmentation, near-duplicate removal, and results reported per source and per scanner. It is weaker on new machines, and we say so.'],
    ['What stops a selfie getting a result?', 'A colour check and the gate. On 300 unseen photos 99% were refused; X-rays 100%, brain MRI 99%.'],
    ['What is the heatmap?', 'A class activation map: which parts of the image pushed the decision. It is approximate, so we added the U-Net outline for the lump itself.'],
    ['Why 25% for malignant?', 'It was tuned for high sensitivity. The notebook chose 21% from out-of-fold predictions; we moved it to 25% after looking at the test set, which is mild test-set tuning and is recorded in breast_meta.json. A fresh test on new data is needed to confirm it.'],
    ['Why the percentages, if they are not certain?', 'They are calibrated (temperature scaling), so "80% benign" really is right about 80% of the time on test data.'],
    ['Can it measure the lump?', 'Only roughly, and only if she enters the scan depth from the image ruler. A radiologist measures it properly; the app says so.'],
    ['Why not run it on the phone?', 'Two 50 MB models, and the server lets us update them without a new app. On-phone (smaller, quantised) models are future work; it would also keep the image on the phone.'],
    ['Is the data allowed to be used?', 'All three are public research datasets released for research use; BrEaST is CC BY 4.0. The images themselves are not in our app or server, only the trained models.'],
  ]));
  c.push(PB());

  // ===== MODULE 17
  c.push(H1('Module 17: Breast cancer risk questionnaire'));
  c.push(H2('17.1 What it is'));
  [
    '**"No Scan? Check Your Risk"** card → **Start Questionnaire** ("Breast Health Check", about 3 minutes; "If you are not sure about something, choose Not sure").',
    '**About you**: age (18 to 100), height, weight (pre-filled from onboarding).',
    '**Periods and pregnancy**: menopause (yes / no / not sure); if yes, hormone therapy (HRT) and whether the ovaries were removed; age at first birth (under 30, 30 or older, never, not sure).',
    '**Family and medical history**: how many of her mother, sisters or daughters had breast cancer (0, 1, 2 or more, not sure); ever had a breast biopsy.',
    '**Mammogram (optional)**: had one before (normal or a false alarm), and the breast density on the report (BI-RADS a to d).',
    '**Symptoms** noticed recently: breast lump, armpit lump, nipple discharge, nipple change, skin change, change in size or shape, breast pain.',
    '**Result ("Risk Profile")**: Low / Moderate / High compared with the average woman her age, "Estimated chance of a diagnosis in the next year: 0.67% (average 0.34%)", up to 3 tags for the answers that raised it, red-flag symptoms with urgency, guidance cards, notes, **How is this calculated?**, **Ask Femora AI** and **Retake**.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('17.2 How it works, step by step'));
  [
    'The phone checks every answer is in range, then sends them to the server with her sign-in token.',
    'The server turns her answers into the BCSC coding: 5-year age group (35 to 84), menopause, BMI group (<25, 25 to 30, 30 to 35, 35+), first birth, relatives (0, 1, 2+), biopsy, HRT, surgical menopause, density, last mammogram. "Not sure" becomes **missing**, which XGBoost handles natively (BCSC code 9).',
    'XGBoost gives her **1-year probability** of a breast cancer diagnosis.',
    'It is divided by the **average 1-year risk for women her age** (from the same data) to give her **relative risk**. Age alone therefore never makes her "high risk".',
    '**Levels**: Low under 1.35×, Moderate 1.35× to 2.4×, High 2.4× or more. These follow the NICE familial-risk categories (about 17% and 30% lifetime risk against 12.5% for the population).',
    '**Reasons**: SHAP values (pred_contribs) for each answer; age is left out because it is already the comparison; up to 3 tags such as "Strong Family History", "Previous Biopsy", "Dense Breasts", "BMI 31.2", "Hormone Therapy".',
    '**Red flags** use the NICE NG12 suspected-cancer rules, **separately from the model**: lump in breast or armpit from age 30 → see a doctor within 2 weeks (under 30: soon); nipple discharge or nipple change from 50 → within 2 weeks; skin change at any age → within 2 weeks; change in shape → soon; breast pain alone → reassurance, not a warning sign.',
    'Guidance cards (at most 4) follow the urgency and level; notes explain when she is outside 35 to 84 or when density would make it more precise.',
  ].forEach((t) => c.push(N(t)));

  c.push(H2('17.3 The dataset'));
  [
    '**BCSC Risk Estimation Dataset** (Breast Cancer Surveillance Consortium, USA; Barlow et al., JNCI 2006): **2,392,998 mammograms**, **11,638 cancers diagnosed within 1 year**, stored as 280,660 combinations of risk factors with a count each.',
    'It comes with its own training and validation split, used as it is. Rows are weighted by their count.',
    '**Reference model**: Breast Cancer Wisconsin (Diagnostic) (569 women, named in the scope document): accuracy 96.5%, AUC 0.99, but its inputs are microscope measurements from a biopsy, so a woman at home cannot use it. It is kept only as a comparison.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('17.4 How the model was made'));
  [
    'XGBoost: up to 1,000 trees, depth 4, learning rate 0.03, subsample 0.8, min_child_weight 20, early stopping on 15% of the **training** rows (the validation split stays untouched).',
    '**Monotonic constraints**: older age group, more relatives, previous biopsy, HRT and denser breasts can only raise the risk.',
    '**No SMOTE and no re-weighting of cases**: the goal is a true probability (calibrated), not a yes/no classifier. Cancer within a year is rare (about 5 in 1,000), and the output must keep that scale.',
  ].forEach((t) => c.push(B(t)));
  c.push(H3('Results on the BCSC validation split'));
  c.push(table(['Model', 'ROC-AUC', 'Brier score', 'Expected ÷ observed cancers'], [
    ['Age only (logistic regression)', '0.603', '0.004776', '1.01'],
    ['All questions (logistic regression)', '0.640', '0.004773', '1.02'],
    ['**All questions (XGBoost, monotone): deployed**', '**0.642**', '**0.004773**', '**1.01**'],
  ], [4300, 1500, 1800, 2038]));
  [
    '**An AUC of 0.64 is normal for risk questionnaires**: published models such as Gail and the BCSC calculator reach about 0.60 to 0.67. Risk factors only shift the odds; most women who get breast cancer have no strong risk factor.',
    '**The key strength is calibration**: across all women, the model expected 1.01 cancers for every cancer that really happened.',
    '**Top inputs**: age group 46%, breast density 22%, relatives 8%, biopsy 7%, last mammogram 4%, BMI 4%.',
  ].forEach((t) => c.push(B(t)));
  c.push(H3('Do the levels mean something? (validation women)'));
  c.push(table(['Level', 'Share of women', 'Cancers per 1,000 in a year', 'Compared with age average'], [
    ['Low', '94.0%', '4.5', '0.93×'],
    ['Moderate', '6.0%', '9.4', '1.87×'],
    ['High', '0.03% (208 women)', '24.0', '3.80×'],
  ], [2000, 2400, 2800, 2438]));

  c.push(H2('17.5 Worked examples (run on the real model, 14 December 2026)'));
  c.push(P('160 cm, 60 kg, first child under 30, no biopsy unless stated.'));
  c.push(table(['Her answers', '1-year chance (age average)', 'Relative', 'Level', 'Tags / urgency'], [
    ['45, nothing special', '0.33% (0.34%)', '0.99×', 'Low', '-'],
    ['45, mother had breast cancer', '0.42%', '1.26×', 'Low', 'Family History'],
    ['45, two or more relatives', '0.49%', '1.47×', 'Moderate', 'Strong Family History'],
    ['45, 2+ relatives, biopsy, density d', '0.67%', '2.02×', 'Moderate', 'Strong Family History, Previous Biopsy, Dense Breasts'],
    ['45, density d only', '0.37%', '1.10×', 'Low', 'Dense Breasts'],
    ['60, after menopause, BMI 31, on HRT', '0.70% (0.60%)', '1.17×', 'Low', 'BMI 31.2, Hormone Therapy'],
    ['25, nothing special', '0.23% (0.28%)', '0.83×', 'Low', 'Note: model starts at 35'],
    ['25, breast lump', '0.23%', '0.83×', 'Low', 'Red flag: see a doctor soon'],
    ['45, breast lump', '0.33%', '0.99×', 'Low', 'Red flag: see a doctor within 2 weeks'],
    ['45, breast pain only', '0.33%', '0.99×', 'Low', '"About Breast Pain" reassurance'],
    ['Every optional answer "Not sure"', '0.31%', '0.93×', 'Low', '-'],
  ], [2900, 1900, 1000, 1100, 2738]));
  c.push(P('**The symptom rules matter more than the level**: a 45-year-old with a lump is "Low" by risk factors but is told to see a doctor within 2 weeks. The level answers "how likely am I to develop it?"; the red flag answers "does what I feel now need checking?".'));

  c.push(H2('17.6 Why this approach, and alternatives'));
  c.push(table(['Alternative', 'Why we did not use it'], [
    ['Gail model (NCI calculator)', 'Formula needs race-specific US tables and age at first period; not trainable or explainable with our pipeline. BCSC data let us train, test and explain our own'],
    ['Tyrer-Cuzick (IBIS)', 'Needs detailed family trees and genetics; too long for a phone check'],
    ['Logistic regression', 'Same AUC (0.640 vs 0.642); XGBoost handles "Not sure" natively and keeps the monotonic rules'],
    ['Wisconsin dataset classifier', 'AUC 0.99 but needs biopsy cell measurements; impossible at home'],
    ['Absolute risk only (e.g. "0.4%")', 'Tiny numbers look reassuring or meaningless; comparing with her age group is easier to understand'],
    ['Model decides symptom urgency', 'Symptoms need a doctor whatever the risk; fixed NICE rules are safer and explainable'],
  ], [3200, 6438]));

  c.push(H2('17.7 Privacy and security'));
  [
    'Answers are sent over HTTPS with her sign-in token, scored and **not stored** on the server.',
    'On the phone, the summary (probability, relative risk, level, age group) is kept in the encrypted store for Home, the PDF report and the doctor QR; in the backup only if she turned backup on.',
    'The anonymous research copy (only if "Help improve Femora" is on) keeps only probability, relative risk, level and age group.',
    'Family history is sensitive; it never leaves the request and is never logged.',
  ].forEach((t) => c.push(B(t)));

  c.push(H2('17.8 Panel questions and answers'));
  c.push(...qa([
    ['Why is the AUC only 0.64?', 'Questionnaire models are limited by nature; Gail and BCSC published models are 0.60 to 0.67. What matters for a risk estimate is calibration, and ours expects 1.01 cancers per real cancer.'],
    ['Why compare with women her age?', 'Age is the strongest factor. Without the comparison every older woman would be "high risk" and every young woman "low", which tells her nothing new.'],
    ['Why is High so rare?', 'High means 2.4 times her age average; only 0.03% of BCSC women reach it, usually with strong family history plus other factors. It is a deliberate, cautious threshold (see E3 in Problems).'],
    ['The data is American. Does it fit Pakistan?', 'The risk factors (age, family, density, biopsy, hormones) act the same way, but Pakistani women get breast cancer younger and the age averages differ. We say so, and recalibrating with local data is future work.'],
    ['She is 25. Is the number right?', 'The data starts at 35, so she gets the 35 to 39 group and a note that it is an upper estimate. Her symptoms are still checked by the referral rules at her real age.'],
    ['Why not use her symptoms in the model?', 'BCSC has no symptom data, and a lump needs a doctor whatever the model says. The NICE NG12 rules handle symptoms on their own.'],
    ['What does "Not sure" do?', 'It becomes a missing value; XGBoost learned where missing values should go, so she still gets an estimate.'],
    ['Where do the bands come from?', 'NICE familial-risk categories: moderate ≈ 17% and high ≈ 30% lifetime risk against 12.5% for the population, so about 1.35× and 2.4×.'],
  ]));
  c.push(PB());

  // ===== testing findings
  c.push(H1('Findings from testing (14 December 2026)'));
  c.push(P('Run on the real server code and models in Docker, with BUSI test scans the model never saw, a photo, a grayscale photo, an illustration and 12 questionnaire cases.'));
  c.push(table(['Input', 'Result', 'Verdict'], [
    ['Malignant test scan 1', 'Suspicious Finding: malignant 88%; outline "taller than wide", 11% of scan', 'Correct'],
    ['Malignant test scan 2', 'Suspicious Finding: malignant 99%; outline 10% of scan', 'Correct'],
    ['Benign test scan 1', 'Likely Benign 89%; outline 2% of scan', 'Correct'],
    ['Benign test scan 2', 'Likely Benign 43% (normal 39%); **no outline drawn**', 'Right, but unsure; see E2'],
    ['Normal test scan', '**Suspicious Finding**: normal 56%, malignant 30%; a tiny outline (0.3% of scan)', 'False alarm; see E1'],
    ['Colour app logo', 'Refused: colour photo', 'Correct'],
    ['Same logo in grayscale', 'Refused by the gate: not a breast ultrasound', 'Correct'],
    ['Colour illustration', 'Refused: colour photo', 'Correct'],
    ['Questionnaire, age 17', 'Refused (18 to 100)', 'Correct'],
    ['Questionnaire, 2+ relatives + biopsy + density d', 'Moderate (2.0×)', 'High is nearly unreachable; see E3'],
  ], [2700, 4700, 2238]));
  c.push(PB());

  // ===== problems
  c.push(H1('Problems, fixes needed and risks'));
  c.push(P('Every weakness found while preparing Part E. None of these is fixed yet; "Fix" says what we would do.'));
  c.push(H2('P.1 Model and result problems'));
  c.push(table(['#', 'Problem', 'Fix needed / answer'], [
    ['E1', 'A normal scan can show "Suspicious Finding" while "normal" is its highest percentage (screening rule at 25%); about 1 in 3 non-cancers are flagged', 'Show why: "Flagged because the malignant score passed the safety threshold". Recalibrate the threshold on new data. Keep the rule: missing cancers is worse'],
    ['E2', 'Some benign scans are unsure (43% vs 39%) and get no outline', 'Show "the model is unsure" when the top two classes are close; ask for a clearer image'],
    ['E3', 'High risk is almost unreachable (0.03% of women); 2+ relatives + biopsy + dense breasts is only Moderate', 'Explain in "How is this calculated?"; consider a family-history rule like PCOS\'s two-signs rule (2+ relatives → at least Moderate, and suggest genetic counselling)'],
    ['E4', 'One relative with breast cancer stays Low (1.26×)', 'Correct for BCSC data, but add a note: "Family history: tell your doctor"'],
    ['E7', 'The 25% threshold was moved after looking at the test set (mild test-set tuning)', 'Disclosed in breast_meta.json. Fix: test once on a new dataset (e.g. BUSI-WHU, already downloaded, never used)'],
    ['E8', 'Weaker on unfamiliar scanners (Toshiba 54%, BrEaST 60% accuracy)', 'More scanners and Pakistani scans; report per-scanner results'],
    ['E9', 'The gate lets about half of never-seen other-organ ultrasounds through', 'Add more organs to the gate\'s training; tell her the result is only for breast scans'],
    ['E13', 'Only 135 normal scans (all but 4 from BUSI), so "normal" is the weakest class', 'Collect normal scans; or report only benign vs suspicious'],
    ['E14', 'The heatmap only roughly points at the lesion (31% pointing game)', 'Already answered with the U-Net outline; label the heatmap "approximate"'],
    ['E15', 'Most app users are under 35, but the risk model starts at 35', 'Note already shown; future: a model with younger women (local data)'],
    ['E16', 'No Pakistani data in any breast model', 'Partner hospital data with ethics approval; the anonymous research copy can measure local accuracy'],
    ['E17', 'The summary says "right 72% of the time", which sounds low and is hard to read next to "89% of cancers found"', 'Say instead: "On unseen scans it found about 9 in 10 cancers"'],
  ], [600, 4400, 4638]));
  c.push(H2('P.2 App and server problems'));
  c.push(table(['#', 'Problem', 'Fix needed / answer'], [
    ['E5', 'Scans share the chat\'s limit (20 a minute, 400 a day) and a blocked scan says "You are sending messages too quickly"', 'Give scans their own limit and message ("Too many scans, try again in a minute")'],
    ['E6', '/predict/breast/risk has no request limit (cheap, but unlimited)', 'Same limit as PCOS (60 a minute, 1,000 a day)'],
    ['E10', 'The self-exam date and reminder setting are in the plain settings store, not the encrypted store', 'Move them to the AES-256-GCM store like the rest of her health data'],
    ['E11', 'The full scan and risk result cards live only in memory: after the app restarts, only the summary on Home / report remains', 'Save the last result (without the image) in the encrypted store and show it again, as the PCOS tab does'],
    ['E12', '"Take a Photo of the Scan" (photo of a screen or print) was never tested: glare, angle and screen lines', 'Test with photographed scans; add tips (flat, no glare, fill the frame)'],
    ['E18', 'Patient name, hospital and date printed on the scan travel to the server', 'Not stored, but auto-crop to the scan area on the phone before upload'],
    ['E19', 'Needs internet; the scan cannot run offline', 'On-phone quantised models are future work'],
    ['E20', 'The 5 self-exam step texts are English only (buttons are Urdu)', 'Translate the steps, reviewed by a native speaker'],
  ], [600, 4400, 4638]));
  c.push(H2('P.3 Issues we could face'));
  [
    '**A missed cancer**: a woman reads "Likely Benign" and delays seeing a doctor. Answer: every result says it is not a diagnosis and sends her to a doctor; benign results still say "follow up with your doctor"; the threshold favours catching cancers.',
    '**Anxiety from false alarms**: "Suspicious Finding" on a normal scan. Answer: the result says many suspicious-looking areas are benign and tells her what to do next; "Find a breast imaging centre" and "Ask Femora AI" give support.',
    '**Wrong image types**: Doppler, elastography, mammograms, MRI. Colour and gate checks refuse most; mammograms were not in the gate\'s test, so this should be tested.',
    '**Medical device rules**: software that analyses medical images can count as a medical device (e.g. EU MDR, FDA). Femora is a student research prototype for awareness; a public release would need regulatory review (DRAP in Pakistan).',
    '**Server load**: 0.68 s of CPU per scan on one process. Heavy use needs more instances; rate limits protect it now.',
    '**Model drift**: new scanners and settings can lower accuracy over time; the anonymous research copy (prediction plus doctor\'s answer, with consent) is how we would notice.',
  ].forEach((t) => c.push(B(t)));
  c.push(PB());

  // ===== privacy (whole tab)
  c.push(H1('Privacy policy for the Breast Health tab'));
  c.push(table(['Data', 'Where it goes', 'Stored?'], [
    ['Ultrasound image', 'Our server (HTTPS, sign-in token), analysed in memory', '**Never stored** anywhere off the phone; on the phone only while the result is open'],
    ['Heatmap and outline', 'Made on the server, sent back to her phone', 'Never stored'],
    ['Scan result', 'Phone', 'Class and confidence in the encrypted store; backup only if on; research copy (class and confidence only) only if on'],
    ['Questionnaire answers', 'Our server, scored and forgotten', 'Not stored on the server; the phone keeps her last answers in memory to fill in Retake'],
    ['Risk result', 'Phone', 'Probability, relative risk, level, age group in the encrypted store; same rules for backup and research copy'],
    ['Self-exam dates and reminder', 'Phone only', 'Plain settings store (see E10)'],
    ['Text to the AI companion', 'Gemini (Google), only when she taps "Ask Femora AI"', 'The result summary as text; never the image'],
  ], [2400, 3500, 3738]));
  [
    'Every server request needs her Firebase sign-in token; nothing works for an outsider calling the API.',
    'Nothing in this tab is shown to other users, and there is no admin view of images.',
    'She can delete all her data on the phone, or her whole account, from the profile menu; backup and research copy are both switches she can turn off, explained in a notice.',
  ].forEach((t) => c.push(B(t)));
  c.push(PB());

  // ===== all panel questions
  c.push(H1('Extra panel questions for Part E'));
  c.push(...qa([
    ['Why three models for one scan?', 'Each does one job well: the gate refuses wrong images, the classifier decides how worrying it is, the U-Net shows where the lump is. They share one ResNet50 pass where they can, so the extra cost is small.'],
    ['What is transfer learning?', 'Starting from a network that already learned edges, textures and shapes from 1.2 million photos, then teaching it ultrasounds. It needs far fewer images than starting from zero.'],
    ['What is sensitivity vs specificity?', 'Sensitivity: of all cancers, how many we flag (89%). Specificity: of all non-cancers, how many we clear (64%). Screening favours sensitivity.'],
    ['What is AUC?', 'The chance the model ranks a random cancer above a random non-cancer. 0.5 is a coin toss, 1.0 is perfect. Scan model 0.87; risk model 0.64.'],
    ['What is Dice?', 'Overlap between our outline and the radiologist\'s: twice the shared area divided by both areas. 0.86 means a close match.'],
    ['What is calibration and temperature scaling?', 'Making percentages honest. We divide the scores by one number (1.14) fitted on held-out predictions, so "80%" is right about 80% of the time.'],
    ['How did you prevent leakage?', 'Near-duplicates grouped into one split; conflicting copies dropped; test scans used only at the end; the U-Net uses the same split; the risk model uses BCSC\'s own validation split. One exception is disclosed: the 25% threshold.'],
    ['Why ONNX?', 'A standard format that runs fast on CPU without PyTorch, so the server image is smaller and the result is identical (checked: max difference 0.0001 before 16-bit weights).'],
    ['What would you do with more time?', 'Test on BUSI-WHU and Pakistani scans; on-phone models; save results across restarts; a family-history rule; recalibrate the risk model for Pakistani women; better tips for photographing a scan.'],
    ['Did doctors check it?', 'The labels come from radiologists and biopsies in the datasets, and the symptom rules are NICE NG12. A clinical evaluation with a Pakistani hospital is future work.'],
    ['What happens if the server is down?', 'She sees an error and can try again; the self-exam guide and her saved summaries still work offline.'],
  ]));
  c.push(PB());

  // ===== cheat sheet
  c.push(H1('Quick revision sheet'));
  c.push(table(['Fact', 'Value'], [
    ['What it is', 'Breast awareness and screening support, not a diagnosis'],
    ['Modules', '15 self-exam guide, 16 ultrasound scan screening, 17 risk questionnaire'],
    ['Self-exam', '5 steps; log; due every 30 days; monthly local reminder; no AI'],
    ['Scan data', 'BUSI (Egypt) + BrEaST (Poland) + BUS-BRA (Brazil): 2,897 scans; 1,851 train / 336 val / 710 test'],
    ['Classifier', 'ResNet50, ImageNet then fine-tuned; hospital-balanced, scanner augmentation; ONNX, 47 MB'],
    ['Classifier test', 'Sensitivity 89.2%, specificity 63.6%, accuracy 71.8%, malignant AUC 0.87; argmax 80.4%'],
    ['Screening rule', 'Malignant ≥ 25% → Suspicious Finding'],
    ['Calibration', 'Temperature 1.14; ECE 0.029'],
    ['Gate', 'Logistic regression on the 2,048 embedding, threshold 0.45; colour check > 10%; photos 99% refused'],
    ['Outline', 'U-Net, ResNet34 encoder; Dice 0.86 (median 0.92) on 688 lesion scans'],
    ['Heatmap', 'Class activation map; pointing game 31% (chance 10%)'],
    ['Risk data', 'BCSC: 2.39 million mammograms, 11,638 cancers in 1 year (USA)'],
    ['Risk model', 'XGBoost, monotone; AUC 0.64 (published 0.60 to 0.67); expected ÷ observed 1.01'],
    ['Levels', 'Relative to age average: Low < 1.35×, Moderate 1.35 to 2.4×, High ≥ 2.4×'],
    ['Symptoms', 'NICE NG12: lump 30+ → 2 weeks; discharge / nipple 50+ → 2 weeks; skin change → 2 weeks; pain alone → reassurance'],
    ['Speed', 'Scan ≈ 0.68 s CPU; risk ≈ instant'],
    ['Privacy', 'Images never stored; results on the phone, encrypted; text only to Gemini'],
    ['Biggest open problems', 'False alarms on normal scans, unfamiliar scanners, no Pakistani data, High rarely reached, results not kept after restart'],
  ], [3000, 6638]));
  c.push(PB());

  // ===== plain-language summary
  c.push(H1('Breast models explained simply'));
  c.push(H2('1. The scan model'));
  c.push(P('Think of a student who first learned to recognise millions of everyday pictures, then studied 1,851 breast ultrasounds with a teacher who knew the answers. Now it looks at a new scan and says how much it looks like the normal, benign and cancer scans it studied.'));
  c.push(H2('2. The doorman (gate)'));
  c.push(P('Before the student answers, a doorman checks the picture really is a breast ultrasound. Selfies, X-rays and brain scans are turned away.'));
  c.push(H2('3. The pen (outline)'));
  c.push(P('A second student learned from radiologists\' drawings to trace the edge of a lump, so she can see exactly what the result is about.'));
  c.push(H2('4. Why it raises the alarm early'));
  c.push(P('If the cancer score reaches 25%, Femora says "Suspicious Finding" even when another answer is higher. A false alarm costs a doctor visit; a missed cancer costs much more.'));
  c.push(H2('5. The questionnaire'));
  c.push(P('It compares her with 2.4 million real mammograms: "Women with answers like yours were this likely to be diagnosed within a year, compared with women your age." Warning symptoms are handled by doctors\' rules, not the model.'));
  c.push(H2('Five points to remember'));
  c.push(N('Three ways in: self-exam, scan check, risk questions.', 'steps2'));
  c.push(N('The scan model finds about 9 in 10 cancers on unseen scans (AUC 0.87).', 'steps2'));
  c.push(N('A gate refuses wrong images; a U-Net outlines the lump (Dice 0.86).', 'steps2'));
  c.push(N('The risk model compares her with women her age; symptoms use NICE rules.', 'steps2'));
  c.push(N('Images are never stored, and every result sends her to a doctor.', 'steps2'));
};
