# E.D.I.T.H. Browser Assistant

A standalone Chrome Manifest V3 side-panel extension built for the E.D.I.T.H. project.

## Features
- Persistent Chrome side panel, opened from the extension toolbar icon.
- Bring your own API key and choose OpenAI, Google Gemini, or Anthropic Claude.
- Custom model name field.
- Normal chat, with optional context from the current page.
- Handy mode reads the visible page, asks the selected AI to solve the visible assignment, and prepares suggested answers for editable fields.
- Preview answers before applying them.
- Fills supported text inputs, textareas, select elements, and contenteditable fields.
- API keys are kept in Chrome session storage and removed when Chrome fully closes.
- Page access is requested one website at a time.

## Install locally
1. Download or clone this repository.
2. Open Chrome and visit chrome://extensions.
3. Enable Developer mode.
4. Choose Load unpacked.
5. Select the repository folder (the folder containing manifest.json).
6. Click the E.D.I.T.H. toolbar icon to open the side panel.
7. Open Instellingen, select a provider, enter the model name and API key, then choose Opslaan.
8. Use Test verbinding to check the selected key and model.

## Handy workflow
1. Open a page that contains an assignment.
2. Open the E.D.I.T.H. side panel and choose Handy.
3. Press Lees opdracht & maak. Chrome asks permission for the current website the first time.
4. E.D.I.T.H. reads the visible page text and supported answer fields, then sends that context to the selected AI provider.
5. Review the suggested answers.
6. Press Vul antwoorden in to fill the supported fields.

Handy does not click page buttons, submit forms, send messages, or hand in assignments. It does not execute code supplied by the AI or the webpage. Review all generated work before using it.

## Permissions
- storage: provider/model settings and a temporary session API key.
- tabs: identify the current tab and make sure answers are applied to the same tab that was scanned.
- scripting: load the bundled page reader/filler after access is granted.
- sidePanel: provide the persistent browser side panel.
- API host permissions: send requests directly from the extension service worker to the selected AI provider.
- Optional http/https host permissions: requested per website only when you choose to read or work with that page.

The extension does not request the broad debugger permission. It interacts with supported page form fields using Chrome's scripting API.

## Privacy and limitations
- Page text and field labels/current values may be sent to the AI provider you selected when you use page context or Handy.
- API keys are stored in chrome.storage.session, not in the repository or a remote E.D.I.T.H. server. They are cleared when the browser session ends.
- Chrome's built-in pages, the Chrome Web Store, some protected pages, cross-origin embedded frames, and browser PDF viewer contents cannot be read.
- Handy supports visible text inputs, textareas, select controls, and contenteditable fields. It intentionally does not fill password, email, phone, payment, or other sensitive fields.
- The extension is not published to the Chrome Web Store. Load it unpacked for local use.

## Development
No build step or npm dependencies are required. The extension is plain HTML, CSS, and JavaScript.