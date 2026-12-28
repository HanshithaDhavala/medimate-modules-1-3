# MediMate | Modules 1–3

A responsive React, TypeScript, Tailwind and Vite app with English, Telugu and Hindi interfaces. It opens on Home. The three-step guide and the practice prescription are available in Quick actions and More.

## Try it

1. Open the hosted link, or double-click **MediMate.html** in the separate offline download. Read-aloud uses offline voices installed on the device. Use the small button next to the speaker to change its speed.
2. On Home, open **Welcome guide**. Choose the reading settings, continue through the safety step and finish to return Home. The sample prescription never writes to the list.
3. Choose **Add medicine**. For a test, type “Test entry” and pick a date and time. Review the details and confirm. No name, time, dose or strength is filled in by the app.
4. Expand a period on Home. Open **Schedule** to see entries by date. Mark an entry Taken or Skipped and select Undo to reverse it. Future dates cannot be marked. Counters on Home use today's local calendar date. Times from midnight to before 5 AM and from 9 PM onwards are grouped under Night on their own calendar date.
5. Use **My Medicines** to edit an unmarked entry or remove a record after confirmation. To change a recorded entry, undo its status in Schedule first. More includes a separate confirmation to clear the whole list.
6. Open **Scan** and try the printed sample or a photo. Follow the instructions below.
7. Try the sun button, A− and A+ and the language selector. Check the keyboard controls with Tab, Shift+Tab, Enter and Escape.

## Scan printed text

1. Open **Scan**. Choose **Try a sample scan** to exercise the same OCR engine without saving anything. The sample uses a clean, printed English name. You can follow it into the original practice prescription.
2. Take a photo or choose a JPG, PNG or WebP file up to 15 MB and 48 megapixels. Use bright, even light. Avoid glare on foil. Hold the label still. Do not rely on the scanner for handwriting.
3. Rotate as needed. **Crop photo** lets you drag the edges or use keyboard-accessible sliders. Leave a small margin around the full name and strength. Check the enlarged view. Retake the photo if it is too dark, bright or blurry.
4. Select the language printed on the label, independently of the interface. Hindi and Telugu modes also load English. Press **Read text** and wait for both passes. Cancel to return to the photo.
5. Compare every selected line with the original prescription and packet. A line may contain unrelated text. Check all letters, decimals, units and strength. Correct errors. If unsure, stop and ask a pharmacist or your doctor instead of guessing. You can enter details by hand even if OCR fails.
6. To add a medicine, explicitly select a line, verify the name and strength, check the confirmation box and enter the date and time yourself. Review and confirm the entry. Editing the name clears the verification box. Repeat for another line or finish the scan. The photo and raw results are discarded when leaving the scanner.

## How recognition works

Tesseract.js runs locally in a Web Worker. The app checks dimensions, exposure, contrast and sharpness before OCR. It reads the crop twice with different contrast and page segmentation. The displayed text must agree across both passes with a line score of at least 80 and a minimum word score of 65. Those thresholds are engineering choices, not accuracy percentages. The same error can occur in both passes. It can also miss correctly printed text. No accuracy rate on real prescriptions has been established.

The hosted app loads the engine and selected models from its own origin. The offline HTML embeds the worker and all models. Use a browser with WebAssembly, Web Workers and IndexedDB support. Camera permission typically requires HTTPS or localhost. Use **Choose a photo** when camera access is unavailable.

## Safety and privacy

This release provides printed text recognition and a single-entry calendar. It does not verify products, send reminders, recognize ingredients, check interactions or recommend doses. It detects only a repeated typed name at the same date and time, ignoring whitespace and letter case. A missed time is marked for review without suggesting a replacement dose.

Always follow the doctor's prescription. MediMate does not replace a doctor or pharmacist. The [practice record](src/data/sample.json) was checked against [NHS guidance on paracetamol for adults](https://www.nhs.uk/medicines/paracetamol-for-adults/) on 28 December 2026. It has no dose. This example and its translations have not received independent clinical review.

Use test data when evaluating this version. Entries and preferences live in IndexedDB in the local browser profile. They are not synced, backed up or encrypted by the application. Other people with access to that browser profile may see them. Private browsing, clearing site data or moving a standalone file can cause loss of access. The hosted site and local HTML have separate storage. File-based IndexedDB support varies by browser. An error is shown when saving is unavailable.

Camera frames and uploaded photos are processed in memory and never sent to a server by the app. The selected and confirmed name is saved locally. There are no analytics, external fonts or remote speech requests. The NHS source link needs a connection. Hosting access controls are separate from the app, which has no sign-in. The standalone file includes the code, fonts and illustrations and works offline. The hosted build does not yet include the installable PWA.

## Development and deployment

Use Node.js 22.13+ or Node.js 24 and npm. On Windows use npm.cmd if PowerShell restricts script execution. From the project root run

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
npm run portable
```

The production build goes to **dist/**. The portable command regenerates **MediMate.html** with a hash-based Content Security Policy. Use the project folder as the root directory on Vercel, the Vite preset, npm run build and dist as output. This project does not need API keys or a server database. The static build includes a CSP meta tag. Vercel headers and local preview settings come from **vercel.json**.

The predev and prebuild scripts generate **public/ocr/** from the packages in package-lock.json. The worker combines the pinned Tesseract core and worker script with a small initialization adapter for in-memory language data. The portable command embeds these files. Re-test both the hosted and offline builds when updating OCR packages. The camera preview stops its media tracks after capture, cancellation or leaving the scanner.

## Project map

| Directory | Contents |
| --- | --- |
| src/app | Shared navigation, focus management and state |
| src/components | Accessibility and language controls |
| src/features/welcome | Guide and isolated practice prescription |
| src/features/home | Dashboard, medicine list, editor, schedule, photo viewer, navigation |
| src/features/scan | Web Worker integration, confidence checks, camera, crop and image preparation |
| src/data | Practice record with source and date |
| src/i18n | Interface text for all three languages |
| src/lib | IndexedDB, validation, time grouping, speech and practice matching |
| src/styles | Themes, local fonts and responsive layouts |
| tests | Vitest tests for preferences, speech, safety, scheduling, storage and scanner checks |
| public | Artwork, logo and third-party notices |
| scripts | OCR asset preparation and standalone HTML packaging |

Automated accessibility checks cover selected screens and do not certify full WCAG conformance. [Artwork notes](ARTWORK.md) include the original prompts.
