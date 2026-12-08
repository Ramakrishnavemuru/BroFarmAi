# Supplied model artifacts

## Crop recommendation

`crop_recommendation_model.pkl` is loaded with joblib and requires scikit-learn 1.6.1. The loader verifies its seven feature names/order when available and checks the prediction interface. Reference CSV ranges produce out-of-range warnings; the CSV is not asserted to be the training dataset. Pickle/joblib loading is only appropriate for trusted artifacts.

## Plant disease

`crop_disease_cnn.keras` is paired with `class_names_corrected.json`: the map contains 49 classes and a 160 × 160 input size. The service verifies model input/output dimensions. It accepts JPEG, PNG and WEBP with a 10 MiB upload limit and 20-million-pixel cap, applies EXIF orientation and RGB resizing, then returns the top three model scores.

The existing compatibility loader removes a null Dense configuration field in a temporary archive and uses Keras safe loading. This behavior was already part of the supplied application; the publishing preparation does not change archive or weight bytes.

## Yield

`crop_yield_model/crop_yield_catboost.cbm` is loaded by CatBoost and checked against its JSON feature/categorical metadata. The target is `log1p`; the service reverses it with `expm1` and rejects non-finite/negative results. It warns about years newer than the model's distinguished year borders.

No held-out evaluation pipeline, independently verified accuracy or complete training provenance was supplied for these three artifacts. Public redistribution rights for models, datasets and bundled media require owner confirmation.
