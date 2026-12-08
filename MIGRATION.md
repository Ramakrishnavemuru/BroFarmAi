# Application layout history

The supplied Desktop project already contained the React frontend and the local Python backend described below. This portfolio preparation did not perform that migration or remove legacy application source. The description that follows is retained as a historical project note; current test results and security findings are in [docs/VERIFICATION.md](docs/VERIFICATION.md).

The historical claim that all credentials were moved out of source was incomplete in the supplied Desktop project. The owner subsequently approved replacing the copied `Agri/groq_client.py` key with an environment lookup and archiving the copied key-bearing history. Desktop source/history remain untouched. No credential value is shown here.

<details>
<summary>Original migration note</summary>

# BroFarmAi frontend migration audit

The application now has one active frontend: React, TypeScript, Vite, React Router, Tailwind CSS, shared shadcn-style UI components, Motion, and Lucide React in frontend/. The existing Python server handles JSON APIs and serves the production build with SPA fallback. The original SimpleHTTPRequestHandler previously served files directly from Agri; that was the cause of old HTML pages loading. Dashboard links and the Vite proxy also pointed to /legacy. Those paths have been replaced.

## Migration checklist

- [x] Audit all 26 original HTML pages and their controls.
- [x] Remove the backend's static serving of application HTML.
- [x] Replace dashboard and sidebar navigation with React routes.
- [x] Rebuild home, dashboard, auth, weather, disease, advisory, calendar, market, community, guide, and assistant pages in React.
- [x] Move weather and AI credentials into ignored backend environment configuration.
- [x] Copy required imagery to Vite public assets and original guide/dealer content into structured data.
- [x] Restore browser voice navigation and the existing Google Translate widget inside React.
- [x] Remove 70 old HTML, CSS, and JavaScript frontend files plus obsolete image folders.
- [x] Build with TypeScript and Vite; run backend integration tests.
- [x] Verify nested React routes, legacy rejection, and API routing through Python and Vite.
- [x] Load the supplied crop recommendation Random Forest in the existing Python server and replace the rule-based crop page with seven-input model inference.
- [x] Connect the user-provided CatBoost crop yield model with validated 13-input inference and the original target transformation reversed.
- [x] Connect AGMARKNET's public dated mandi price reports in place of the old random figures.
- [ ] Complete interactive browser testing of every button, form, keyboard path, and viewport. Route rendering was smoke-tested in headless Chrome, but all interactions were not automated.
- [ ] Convert the remaining detailed custom stylesheet declarations to Tailwind utilities if strict utility-only styling is required. Tailwind is active; custom CSS is retained for the established design system and complex layouts.

## Route and feature status

| Original page(s) | React route | Data or API |
| --- | --- | --- |
| Home, dashboard, login, register | /, /dashboard, /login, /register | SQLite auth/session API |
| Weather, disease, alternate disease result | /weather, /disease | Backend weather proxy and local Keras disease classifier through /predict |
| Crop recommendation | /crop-recommendation | User-provided Random Forest model through /api/crop-recommendation/predict |
| Soil health | /soil-health | Ported original soil advisory thresholds |
| Crop planning | /crop-planning | Server-side Groq text API |
| Crop calendar | /crop-calendar | Original crop windows |
| Farmer network | /farmer-network | Local device storage, as before |
| Shopkeeper directory | /shopkeepers | 24 records extracted from original page |
| Organic, plantation, about | /organic, /plantation, /about | Original article text and references in structured data |
| Labour scheduling and alerts | /labour, /labour-alerts | Local device storage |
| Farmer forum | /forum | New SQLite forum API; old localhost:5000 endpoint was absent |
| AI assistant | /assistant | Server-side Groq text API |
| Feedback | /feedback | Local device storage |
| Loan guide | /loan | Basic original-form eligibility factors; lender decides actual eligibility |
| Crop yield prediction | /yield-prediction | User-provided CatBoost model through /api/yield-prediction/predict |
| Crop prices | /prices | AGMARKNET public weekly mandi reports with state, market, and commodity filters |
| Back to dashboard | /dashboard | React navigation |

## Final audit

| Audit item | Outcome |
| --- | --- |
| Application pages | React TSX routes |
| Frontend logic | TypeScript |
| Styling | Tailwind active; custom CSS remains for existing visual system |
| Shared UI | shadcn-style Button; other views use semantic React elements |
| Build system | Vite |
| Application routing | React Router and Python SPA fallback |
| Backend HTML rendering | No old application templates served |
| Legacy HTML dependencies | None |
| Backend integration | Auth, forum, weather, assistant, planning, crop model, and local disease model routes wired |
| React production build | Passed |

The only source HTML file is frontend/index.html, required by Vite. frontend/dist/index.html and generated JavaScript/CSS are build artifacts. frontend/src/index.css is the React application's stylesheet. Node dependencies contain their own HTML/JS/CSS but are not legacy application code. The soil-recommendation-main CSV files and Python helper remain as non-frontend project data.

## Verification

- npm run build passed TypeScript and Vite compilation.
- Six Python HTTP integration tests passed: auth/session/hash validation, SPA fallback and legacy 404, forum write/read, crop inference, validation, and unavailable model behavior.
- Python server returned the Vite app for /, /dashboard, /crop-calendar, and /forum; /legacy/chat.html returned 404.
- Headless Chrome rendered headings on all 19 migrated feature routes. Desktop dashboard screenshot was inspected.
- Headless Chrome showed the voice control and loaded the Google Translate language selector. Voice commands and language switching were not exercised automatically.
- Weather API returned current New Delhi conditions through the Python server and Vite proxy.
- Server-side AI assistant returned an answer through /api/assistant.
- Direct Random Forest inference and POST /api/crop-recommendation/predict both returned rice with probability 0.935 for the supplied sample values. The API also worked through Vite's /api proxy; the .pkl URL returned 404.
- Headless Chrome exercised the new crop form: seven empty-field errors appeared, sample values submitted, rice and 93.5% rendered, no runtime exceptions were captured, and a 390px viewport had no horizontal overflow.
- Disease upload now uses the user-supplied 49-class Keras model and class map locally; /predict does not call the text-only Groq model.
- No full automated browser interaction suite or console audit was run.

Production note: the Python server serves frontend/dist only after npm run build. Use a persistent volume for Agri/data/accounts.sqlite3 and set BROFARMAI_ALLOWED_ORIGIN for a separately hosted frontend.


</details>
