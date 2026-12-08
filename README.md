![BroFarmAi — crop, yield and plant-health tools](docs/assets/banner.svg)

# BroFarmAi

A farming workspace that combines local model inference with weather, market information and optional agricultural text assistance.

**React · TypeScript · Python HTTP server · scikit-learn · Keras · CatBoost**

## Three local inference paths

| Tool | Inputs | Implemented output |
| --- | --- | --- |
| Crop recommendation | N, P, K, temperature, humidity, pH and rainfall | Supplied scikit-learn model prediction, optional probability and reference-range warnings |
| Plant disease | JPG, PNG or WEBP leaf image | Keras classification, class-map labels and top three model scores |
| Yield estimate | Metadata-defined crop, region, season, soil and numeric fields | CatBoost prediction with the stored `log1p` target transform reversed |

No independent accuracy or agronomic validation is claimed for the supplied models. A model score is not a calibrated guarantee.

```mermaid
flowchart TD
  UI[React farming workspace] --> Server[Local Python HTTP server]
  Server --> Crop[scikit-learn crop model]
  Server --> Disease[Keras image model and class map]
  Server --> Yield[CatBoost yield model and metadata]
  Server --> DB[(SQLite accounts, sessions and forum)]
  Server --> External[Weather, market data and optional Groq]
```

![Actual BroFarmAi application](docs/assets/application.jpg)

*Actual local crop-model prediction from example field inputs. No external API keys were used.*

Weather and assistant calls stay on the backend. Market routes retrieve dated upstream records. Account sessions and forum posts use local SQLite. Planning/community screens also contain static or browser-local tools; they do not imply external marketplace, payments or notification infrastructure.

## Run locally

Use **Python 3.10**, **Node 22.12+** and npm. The crop loader explicitly checks scikit-learn **1.6.1**. TensorFlow/Keras and CatBoost versions are specified in the existing backend requirements.

```bash
python3.10 -m venv .venv
.venv/bin/python -m pip install -r Smart-Crop-Advisory-System-main/Agri/requirements.txt
cp Smart-Crop-Advisory-System-main/Agri/.env.example Smart-Crop-Advisory-System-main/Agri/.env
```

Set `BROFARMAI_GROQ_API_KEY` and `BROFARMAI_OPENWEATHER_API_KEY` in that local `.env` only if those integrations are needed. Crop, disease and yield inference use the included model files. The current Groq client default is `openai/gpt-oss-120b`; provider availability is account dependent.

Build the frontend and launch the existing single-server setup:

```bash
cd frontend
npm ci
npm run build
cd ../Smart-Crop-Advisory-System-main/Agri
../../.venv/bin/python server.py
```

Open `http://127.0.0.1:8001`. For frontend development, run `npm run dev` from `frontend/` in a separate terminal; its proxy forwards API calls to port 8001.

<details>
<summary>Repository map and model requirements</summary>

`Smart-Crop-Advisory-System-main/Agri/` contains the Python server, authentication store, model services and existing unittest suite. `frontend/src/` contains routed pages, API clients and local tools.

The project root contains `crop_recommendation_model.pkl`, `crop_disease_cnn.keras` and `class_names_corrected.json`. `crop_yield_model/` holds the CatBoost model and feature metadata. `soil-recommendation-main/dataset/` supplies reference-range data; its presence alone does not establish model training provenance.

</details>

## Boundaries and verification

The server is a local development server. Some tools rely on third-party network services; browser speech, translation and local storage depend on browser support. The app has not been established as a multi-user production service.

The owner-approved publishing copy reads the standalone Groq key from the environment. Prior key-bearing Git history is archived locally and excluded from this repository; Desktop source and history remain untouched. Local accounts and environment files are excluded. Dependency advisories are documented, and dataset, model and stock-image redistribution rights still need confirmation before public release.

[API reference](docs/API.md) · [Model notes](docs/MODELS.md) · [Verification](docs/VERIFICATION.md)

No new license has been assigned. Application source is preserved apart from the approved key lookup; model bytes are unchanged.
