"""Load the user-provided crop model once and perform validated inference."""

from __future__ import annotations

import math
from pathlib import Path
from typing import Any

import joblib
import pandas as pd
import sklearn

FEATURES = ("N", "P", "K", "temperature", "humidity", "ph", "rainfall")
MODEL_VERSION = "1.6.1"
PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = PROJECT_ROOT / "crop_recommendation_model.pkl"
REFERENCE_DATASET = PROJECT_ROOT / "soil-recommendation-main" / "dataset" / "Crop_recommendation.csv"
UNITS = {
    "N": "kg/ha", "P": "kg/ha", "K": "kg/ha",
    "temperature": "°C", "humidity": "%", "ph": "", "rainfall": "mm",
}


class CropInputError(ValueError):
    def __init__(self, fields: dict[str, str]):
        super().__init__("Invalid crop inputs.")
        self.fields = fields


def validate_features(payload: dict[str, Any]) -> dict[str, float]:
    values: dict[str, float] = {}
    errors: dict[str, str] = {}
    for field in FEATURES:
        raw = payload.get(field)
        if raw is None or raw == "":
            errors[field] = "This value is required."
            continue
        if isinstance(raw, bool) or not isinstance(raw, (int, float, str)):
            errors[field] = "Enter a valid number."
            continue
        try:
            number = float(raw)
        except ValueError:
            errors[field] = "Enter a valid number."
            continue
        if not math.isfinite(number):
            errors[field] = "Enter a finite number."
        elif field in ("N", "P", "K", "rainfall") and number < 0:
            errors[field] = "Enter zero or a positive value."
        elif field == "humidity" and not 0 <= number <= 100:
            errors[field] = "Humidity must be between 0 and 100%."
        elif field == "ph" and not 0 <= number <= 14:
            errors[field] = "Soil pH must be between 0 and 14."
        elif field == "temperature" and not -50 <= number <= 70:
            errors[field] = "Temperature must be between -50 and 70 °C."
        else:
            values[field] = number
    if errors:
        raise CropInputError(errors)
    return values


def reference_ranges(path: Path = REFERENCE_DATASET) -> dict[str, tuple[float, float]]:
    """Read the repository CSV as reference data, without claiming it was training data."""
    try:
        frame = pd.read_csv(path, usecols=list(FEATURES))
        return {
            field: (float(frame[field].min()), float(frame[field].max()))
            for field in FEATURES
        }
    except (OSError, ValueError, KeyError):
        return {}


class CropModelService:
    def __init__(self, path: Path = MODEL_PATH):
        self.path = path.resolve()
        self.model = None
        self.error: str | None = None
        self.ranges = reference_ranges()
        try:
            if sklearn.__version__ != MODEL_VERSION:
                raise RuntimeError(
                    f"Crop model requires scikit-learn {MODEL_VERSION}; installed version is {sklearn.__version__}."
                )
            if not self.path.is_file():
                raise FileNotFoundError("Crop recommendation model file is missing.")
            model = joblib.load(self.path)
            names = getattr(model, "feature_names_in_", None)
            if names is not None and tuple(names) != FEATURES:
                raise RuntimeError("Crop model feature names or order do not match the expected seven inputs.")
            if getattr(model, "n_features_in_", len(FEATURES)) != len(FEATURES):
                raise RuntimeError("Crop model does not accept exactly seven features.")
            if not callable(getattr(model, "predict", None)):
                raise RuntimeError("Crop model has no prediction method.")
            self.model = model
        except Exception as error:
            self.error = str(error)

    def predict(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self.model is None:
            raise RuntimeError(self.error or "Crop recommendation model is unavailable.")
        values = validate_features(payload)
        frame = pd.DataFrame([[values[field] for field in FEATURES]], columns=list(FEATURES))
        raw_prediction = self.model.predict(frame)[0]
        crop = str(raw_prediction)
        confidence: float | None = None
        if callable(getattr(self.model, "predict_proba", None)):
            classes = list(getattr(self.model, "classes_", []))
            if raw_prediction in classes:
                confidence = float(self.model.predict_proba(frame)[0][classes.index(raw_prediction)])
        warnings = []
        for field, number in values.items():
            if field in self.ranges:
                low, high = self.ranges[field]
                if number < low or number > high:
                    unit = f" {UNITS[field]}" if UNITS[field] else ""
                    warnings.append(
                        f"{field} is outside the repository reference dataset range "
                        f"({low:g}–{high:g}{unit})."
                    )
        return {
            "success": True,
            "recommended_crop": crop,
            "confidence": confidence,
            "warnings": warnings,
        }


MODEL_SERVICE = CropModelService()
