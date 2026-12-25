# How Undertow is tested

Run everything on your own computer:

```
npm install
npx playwright install
npm test                  # types, unit, component and detector tests
npm run build
npm run test:e2e          # every browser
npm run test:privacy
npm run test:load
npm run test:lighthouse
```

The same checks are set up to run on GitHub for every push (`.github/workflows/test.yml`). GitHub's computers have no graphics card, so they get more time, and the picture comparisons and the speed test are skipped there.

## Every kind of test, and what it found

| Kind | Tool | What it checks | Result |
|---|---|---|---|
| Static | TypeScript | Types across the whole project | No errors |
| Unit | Vitest | Detector, motion tracking, simulator, game rules, colours | Pass |
| Property-based | fast-check | Rules that must hold for random input, such as "zooming in never changes the verdict" | Pass |
| Component and integration | Testing Library | Real festival data through the real detector to the words on screen, plus every error message | Pass |
| System (end to end) | Playwright | Whole journeys as a visitor would make them | 265 pass across three browsers and two phone screens, 22 skipped (see Browsers) |
| Detector on simulated video | Our own script | 10 situations with 6 random crowds each, from pixels to verdict | 60 of 60 correct |
| Detector on real data | Our own script | San Fermín 2023: first lasting alarm 23 minutes before the opening, 0 false alarms in 108 readings | Pass |
| Accessibility | axe-core, Playwright | WCAG 2.2 A and AA on every page and state, plus keyboard use | No violations |
| Contrast | Our own test | Text measured from the pixels on screen, over the moving background | Pass |
| Visual | Playwright | Five screens at two sizes against saved pictures | Pass |
| Resilience | Playwright | No 3D, a slow connection, missing data, broken files, blocked storage, reduced motion | Pass |
| Load | Our own script | 100 visitors at once on the preview server, 1,700 requests | 0 failed |
| Privacy and security | Our own script, npm audit | No uploads, no outside requests, no secrets, no known vulnerable packages | Pass |
| Speed | Lighthouse | Home 75 to 84, app 69 to 80 out of 100, depending on how busy the computer is. Both score 100 for accessibility, best practices and SEO | Pass |

114 unit, property, component and integration tests cover 100% of the lines in the detector and the motion tracking. The 3D and page code is covered by the browser tests, not by that figure.

## Browsers

Desktop Chromium, Firefox and WebKit (Safari's engine), plus an Android and an iPhone screen. The phones are simulated, so a real phone is still worth trying. WebKit on Windows can't play MP4 video, so the video tests are skipped there. The Tab key test is skipped where there is no Tab key or Safari ignores links by default. The contrast, speed and layout-jump tests run only where the browser supports them. The simulated Safari has no graphics card, so it's slow: when another suite shares the computer, some of its crowd tests can run out of time. Run `npx playwright test --project=webkit` by itself for a fair result.

## Bugs the tests caught

- The Real event tab could go blank if a frame's clock started before the page's own. It happened only sometimes, so nobody had seen it by hand.
- Screen readers could miss the alarm, because the message was rebuilt on each change.
- On phones, cards sliding in made the page too wide and pushed the button off screen.
- On slow computers, holding the button took over 40 seconds instead of 7.5.
- On slow computers, moving a slider before the crowd had loaded was ignored, so the app showed an alarm for a crowd nobody had asked for.
- The browser's own page-change animation sometimes stalled the link to the app. It has been removed.
- Two lines of text in the app were hard to read over the moving background.
- On a big screen, the crowd view ran at 3 to 5 frames a second. It now runs at about 35 to 46 on our computer.
- Without 3D graphics, the alarm took 29 seconds to arrive. It now takes 12.
- The festival landscape could load at the wrong size, because it was measured while its card was still turning in.
- On a slow connection, a choice made before the page was ready was quietly undone.
- On a busy phone, the real footage sometimes never loaded.
- On short phones, the big letters covered the "Let them out" button.
- The home page jumped as it loaded, and text waiting to light up was too faint.

## What isn't tested

- The alarm on long, real crowd video. None is openly available.
- Any event other than the festival the alarm level was chosen on.
- Real people using it. No crowd-safety professional has tried it yet.
