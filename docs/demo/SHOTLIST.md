# NextShift Ledger walkthrough

Mock mode. Synthetic gauge JPEG only. No Firebase config, no key, and no spoken audio. The captions below are synthetic text written by `app/scripts/record-demo.mjs`.

Recorder clock: 14.2s from the first Playwright page until the last pause. WebM container duration: 14.2s. Limit: 180s. Regenerate with `npm run demo:record` in `app/`. That command also rewrites this file and `evidence/video.yaml` from the same clock.

What the screen is allowed to say in mock mode: the route line is `mock` or `offline-queue`. It does not say on-device. The badges show the requested inference mode and the stand-in source, then ` · mock`.

## Shot list

### 1.1s — scale

The product page is on screen. The lede names the night-shift handover. The banner says mock mode, no Firebase config. The first encoded frame can be blank while the page paints.

### 2.9s — hero

Both columns are on screen: the same synthetic gauge and the typed line AHU-3 supply 52F, setpoint 55, once for airplane mode and once online.

### 4.6s — impact

The handover result is on screen. Proof lines say 0 image bytes sent. The online route line says Photo route: mock and Text route: mock. The badges show the requested modes: photo only_on_device, online text only_in_cloud, airplane text not called. Each badge is suffixed mock. This is the stand-in source, not a live Gemini call.

### 7.1s — routes

Diagnostics JSON is on screen. mode is mock. routes copy the mock labels (mock or offline-queue). A cloud fallback is not relabeled on-device.

### 9.1s — csv

The morning spreadsheet panel shows the text-only CSV preview. There is no image column.

### 11.2s — queue

The offline queue holds one text row. The photo is not stored in the row.

### 12.7s — sync

Sync rewrites the queued text inside this browser. Mock mode does not call Firebase. The pending count returns to 0.

## On-screen text this run checked

- Banner: Mock mode. This page is in mock mode, no Firebase config. No Firebase key is loaded, so Firebase AI Logic is not called. The online column uses stand-in replies so the routing can be clicked through. The image stays in this browser.
- Airplane route: Photo route: mock. Text route: offline-queue.
- Online route: Photo route: mock. Text route: mock.
- Airplane photo badge: Photo path: only_on_device · source on_device · mock
- Airplane text badge: Text path: not called · requested only_in_cloud · mock
- Online photo badge: Photo path: only_on_device · source on_device · mock
- Online text badge: Text path: only_in_cloud · source in_cloud · mock
- Airplane proof: Image bytes sent to cloud: 0. Cloud calls: 0. Cloud request included the image: no.
- Online proof: Image bytes sent to cloud: 0. Cloud calls: 1. Cloud request included the image: no.

