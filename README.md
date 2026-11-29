# KiranaVoice

Voice-first udhaar and stock tracking for neighbourhood kirana stores.
Say "Suresh udhaar 185 for oil" or "Sold 4 sugar" and the ledger and shelf update themselves.

This is a working prototype built for the hackathon. It has a motion-driven landing page and an
"Enter your store" demo dashboard with a working voice interface.

## Run it (one command)

```bash
docker compose up --build
```

Then open http://localhost:8080 . No API keys or environment variables are needed.

No Docker? Any static server works, for example `python3 -m http.server 8080`.

## Using the voice feature

- Use Chrome, Edge or Safari and allow the microphone when asked.
- It works on `http://localhost` and on any `https://` address. Browsers block the microphone on plain
  `http://` addresses that are not localhost.
- Speech to text uses the browser's built-in Web Speech API, so no key is required. Chrome sends the
  audio to Google's speech service, so an internet connection is needed.
- Live level bars use the Web Audio API, so you can see the device is listening.
- Cannot use the mic? Type the same sentence, or tap a sample chip.

Example commands: `Suresh udhaar 185 for oil`, `Meena paid 100`, `Received ₹150 from Suresh`,
`Add 12 milk packets to stock`, `Sold 4 sugar`, `Ramesh ne 200 diya`, `सुरेश ने 185 का उधार लिया`.

## Project layout

| Path | What it does |
| --- | --- |
| `index.html` | Page markup: landing sections and the store overlay |
| `css/styles.css` | Design: cream editorial canvas, violet accents, dark sections, motion |
| `js/parser.js` | Turns a sentence into an intent (credit, payment, stock in/out); English, Hindi, Tamil keywords |
| `js/store.js` | Demo data, localStorage persistence, applying intents |
| `js/voice.js` | Speech recognition and live microphone level bars |
| `js/app.js` | Rendering, panels, store overlay, scroll story, navigation |
| `tests/` | Unit tests and a simulated-browser test of the mic flow |

## Tests

```bash
npm install
npm test
```

## Known limits

- Demo data lives only in the browser (localStorage). There is no backend yet.
- Hindi and Tamil parsing covers common words, not full grammar.
