# Local HTTP routes

The stdlib HTTP server listens on 127.0.0.1:8001. This reference follows the dispatch in `Smart-Crop-Advisory-System-main/Agri/server.py`.

| Route | Behavior |
| --- | --- |
| POST `/api/auth/register`, `/api/auth/login`, `/api/auth/logout` | Account and session operations with trusted-origin checks |
| GET `/api/auth/session` | Current cookie session |
| POST `/api/crop-recommendation/predict` | Seven-feature scikit-learn inference |
| GET `/api/yield-prediction/options` | Metadata-defined categorical choices |
| POST `/api/yield-prediction/predict` | Validated CatBoost yield estimate |
| POST `/predict` | Multipart image classification; field name `file` |
| GET `/api/weather/locations`, `/api/weather/current`, `/api/weather/forecast` | Backend-mediated location/weather services |
| GET `/api/market/options`, `/api/market/prices` | Dated market records; query requires state, market and commodity IDs |
| POST `/api/assistant`, `/api/planning` | Groq text assistance; requires a local environment key |
| GET/POST `/api/forum` | Local forum listing and creation |

Crop prediction JSON fields are `N`, `P`, `K`, `temperature`, `humidity`, `ph`, `rainfall`. The services validate finite numbers and applicable value ranges. CORS/trusted-origin checks are not a substitute for server-side authentication or production deployment hardening.
