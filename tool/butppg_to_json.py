"""Converts the BUT PPG database (PhysioNet, https://physionet.org/content/butppg/2.0.0/, CC BY 4.0) to one JSON file
for tool/pulse_eval.dart. Standard library only.

    python3 -I tool/butppg_to_json.py <unzipped butppg folder> butppg.json
    dart run tool/pulse_eval.dart butppg.json
"""
import sys, csv, json, struct, os
root, out = sys.argv[1], sys.argv[2]
ann = {r['ID']: r for r in csv.DictReader(open(os.path.join(root, 'quality-hr-ann.csv'), encoding='utf-8-sig'))}
info = {r['ID']: r for r in csv.DictReader(open(os.path.join(root, 'subject-info.csv'), encoding='utf-8-sig'))}
recs = []
for rid, a in ann.items():
    hea = os.path.join(root, rid, rid + '_PPG.hea'); dat = os.path.join(root, rid, rid + '_PPG.dat')
    if not os.path.exists(hea): continue
    lines = [l for l in open(hea).read().splitlines() if l and not l.startswith('#')]
    head = lines[0].split(); nsig, fs, nsamp = int(head[1]), float(head[2]), int(head[3])
    raw = open(dat, 'rb').read()
    d = struct.unpack('<%dh' % (len(raw) // 2), raw)
    chans = {}
    for i, l in enumerate(lines[1:1 + nsig]):
        p = l.split(); g = p[2]; gain = float(g.split('(')[0]); base = int(g.split('(')[1].split(')')[0]) if '(' in g else 0
        name = p[-1] if len(p) > 8 else 'PPG_R'
        if nsamp == 1:  # release 1: one "signal" per frame
            chans.setdefault(name, []).append((d[i] - base) / gain)
        else:  # release 2: channels interleaved frame by frame
            chans[name] = [(d[f * nsig + i] - base) / gain for f in range(nsamp)]
    inf = info.get(rid, {})
    recs.append({'id': rid, 'hr': float(a['HR']), 'q': int(a['Quality']), 'fs': fs, 'finger': inf.get('Ear/finger'),
                 'motion': inf.get('Motion'), 'subj': rid[:3], 'ch': {k: [round(x, 4) for x in v] for k, v in chans.items()}})
json.dump(recs, open(out, 'w'))
print(len(recs), {k: len(v) for k, v in recs[0]['ch'].items()}, {k: len(v) for k, v in recs[-1]['ch'].items()}, recs[0]['ch']['PPG_R'][:5])
