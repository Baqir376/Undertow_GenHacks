"""Turns the CC BY 4.0 research files (Gu et al., Zenodo 14050598) into the small files the site ships.
Usage: python -I tools/prepare_data.py <zenodo_dir> <out_dir> spectra|clip"""
import json, sys
import numpy as np
src, out, what = sys.argv[1:4]

if what == "spectra":
    with open(f"{src}/ED_time_frequency_exp_2023.txt") as f:
        f.readline()
        t = np.array(f.readline().split(":")[1].split(","), float)
        w = np.array(f.readline().split(":")[1].split(","), float)
        P, W = [], []
        for i, line in enumerate(f):
            if i < len(w) and 0.03 < w[i] <= 3.05:
                P.append(np.array(line.split(), float)); W.append(w[i])
    P = np.array(P); step = 10
    n = P.shape[1] // step
    P = P[:, : n * step].reshape(len(W), n, step).mean(2)
    tt = t[: n * step].reshape(n, step).mean(1)
    d = np.loadtxt(f"{src}/data_density_over_time.txt", skiprows=2, usecols=(2, 3))
    d = d[~np.isnan(d).any(1)]
    dens = [float(d[abs(d[:, 0] - x) <= step / 2, 1].mean()) for x in tt]
    json.dump({"source": "Gu et al., Nature 638 (2025), data doi:10.5281/zenodo.14050598, CC BY 4.0. Averaged to 10 s steps.",
               "t": [round(x, 1) for x in tt], "w": [round(x, 5) for x in W],
               "density": [round(x, 3) for x in dens],
               "log10P": [[round(float(v), 3) for v in col] for col in np.log10(P).T]},
              open(f"{out}/festival2023.json", "w"), separators=(",", ":"))
    print("spectra", P.shape, "density", min(dens), max(dens))
else:
    import cv2
    c = cv2.VideoCapture(f"{src}/video_crowd.mov")
    frames = []
    while True:
        ok, f = c.read()
        if not ok: break
        frames.append(cv2.resize(f, (1280, 720), interpolation=cv2.INTER_AREA))
    # Windows' built-in H.264 encoder: small file, plays in every browser
    v = cv2.VideoWriter(f"{out}/crowd.mp4", cv2.CAP_MSMF, cv2.VideoWriter_fourcc(*"H264"), 25, (1280, 720))
    print("crowd.mp4 opened", v.isOpened())
    for f in frames: v.write(f)
    v.release()
    cv2.imwrite(f"{out}/crowd-poster.jpg", frames[0], [cv2.IMWRITE_JPEG_QUALITY, 82])
