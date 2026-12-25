# Undertow

**Crowds packed too tightly start to slosh together, too slowly for anyone to notice. Undertow notices.**

Most crowd-safety tools count heads. Undertow measures how the crowd *moves*. In 2025, physicists showed that above roughly 4 people per square metre, a confined crowd stops jittering at random and begins to drift back and forth together in slow cycles. They found the same behaviour in footage of the 2010 Love Parade disaster. Undertow turns that discovery into an alarm that runs in a browser.

## Try it

**Live: https://baqir376.github.io/Undertow_GenHacks/** (nothing to install)

Or run it yourself:

```
npm install
npm run build
npm run preview
```

Open http://localhost:8000. The build is a folder of plain files (`out/`), so any static host can serve it.

**The app** is at `/app`: a board of cards over a sheet of satin that takes the colour of the verdict. The cards behave like a crowd. They tip towards the pointer, give way when a neighbour is touched, and all sway together in an alarm. On a computer that struggles, the frosted glass switches off by itself. It has three tabs:

1. **Try a crowd**: pick one of four simulated crowds and watch the verdict arrive in a few seconds. Turn the 3D view, or switch to exactly what the camera sees. Forty small squares draw where each patch of the picture has drifted, so you can see them fall into step.
2. **Real event**: 55 minutes of published festival measurements as a landscape you can drag through. The clear sheet is the alarm level. When a hill breaks through it, the alarm sounds.
3. **Your video**: any fixed-camera clip of 60 seconds or more. It never leaves your computer. Two sample recordings of the simulated crowd are included.

**The home page** is at `/`. The word CROWD fills the screen. Hold the button, or just scroll, and more O's push in. The letters squeeze up, and past about four people per square metre they start to sway together. A little longer and Undertow catches it. It works with a mouse, a finger, a keyboard or a screen reader. A line at the side draws itself as you go, with a stop for each section. Letters open under your pointer, and a click shoves them.

### Using a Spline scene

The security camera on the landing page can run in [Spline](https://spline.design). Create a scene there, delete everything in it, choose Export > Code > React, and paste the `.splinecode` link into `lib/spline.ts`. The site builds the camera inside that scene. With no link, or if the scene fails, the same model is drawn with Three.js.

## How it works

1. `lib/engine/flow.js` splits each frame into 8 × 5 blocks and finds how far each block moved (Lucas-Kanade optical flow, written from scratch).
2. `lib/engine/detector.js` takes the last 60 to 90 seconds and works out how much motion there is at each rhythm.
3. If rhythms of 5 to 31 seconds stand 3.5× above the faster background, form a real hump rather than slow drift, and last 5 seconds, it raises the alarm. If every block moves identically, it reports a moving camera instead.

There is no AI model, no face detection and no head count. The home page and the 3D people are illustration, and the detector never sees them. In the app it reads only the flat top-down picture.

## What we tested

| Test | Result |
|---|---|
| Real festival, 2023 | First lasting alarm at 4.2 people/m², 23 minutes before the opening. 0 alarms in 108 readings below 3.5 people/m² |
| Simulated video, 10 situations, 6 new random crowds each | 60 of 60 correct |
| Real 10-second clip | Shows the crowd reversing direction. Too short to run the alarm |

`npm test` runs the code and detector tests. [TESTING.md](TESTING.md) covers the rest: five browser setups, accessibility, load, privacy and speed.

## Limits

- The alarm level was chosen using the same festival we report, so that result is not independent proof.
- The full video alarm has only been tested on simulated crowds. The simulator's onset at 4 people/m² is copied from the paper, so it tests the detector, not the science.
- It detects a known danger sign. It does not predict crushes and must not replace trained crowd-safety staff.
- It needs a fixed camera.

## Credits

- **The discovery and the data:** F. Gu, B. Guiselin, N. Bain, I. Zuriguel, D. Bartolo, [*Emergence of collective oscillations in massive human crowds*](https://www.nature.com/articles/s41586-024-08514-6), Nature 638 (2025). [Data and video](https://zenodo.org/records/14050598), CC BY 4.0. We resized the video and averaged the 2023 measurements into 10-second steps. We did not use the authors' code.
- **Tools:** the motion tracking and alarm use no libraries. The site uses Next.js, React, TypeScript, Tailwind CSS, Three.js, React Three Fiber, Drei, GSAP, Motion and the Spline runtime, with the Anybody and Plus Jakarta Sans typefaces from Google Fonts. The 3D people and camera are our own models, built in code. Python, NumPy and OpenCV prepared the data. Tests use Vitest, fast-check, Testing Library, Playwright, axe-core and Lighthouse. AI tools helped with research, code and writing.

Built for GenHacks 2026.
