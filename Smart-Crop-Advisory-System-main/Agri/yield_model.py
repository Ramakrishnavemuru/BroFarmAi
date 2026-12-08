"""Validated inference for the user-provided CatBoost crop yield model."""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

from catboost import CatBoostRegressor, Pool

PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODEL_DIR = PROJECT_ROOT / 'crop_yield_model'
MODEL_PATH = MODEL_DIR / 'crop_yield_catboost.cbm'
METADATA_PATH = MODEL_DIR / 'crop_yield_metadata.json'
NUMERIC_FIELDS = ('Year', 'Temperature', 'Rainfall', 'Humidity', 'pH',
                  'Nitrogen', 'Phosphorus', 'Potassium', 'Pesticide')
OPTIONS_FIELDS = {'Region': 'regions', 'Crop': 'crops', 'Season': 'seasons', 'Soil Type': 'soil_types'}


class YieldInputError(ValueError):
    def __init__(self, fields: dict[str, str]):
        super().__init__('Invalid yield inputs.')
        self.fields = fields


class YieldModelService:
    def __init__(self, model_path: Path = MODEL_PATH, metadata_path: Path = METADATA_PATH):
        self.model = None
        self.error = None
        self.metadata = None
        try:
            self.metadata = json.loads(metadata_path.read_text(encoding='utf-8'))
            if self.metadata.get('target_transformation') != 'log1p':
                raise RuntimeError('Unsupported yield target transformation.')
            model = CatBoostRegressor()
            model.load_model(str(model_path))
            features = self.metadata['features']
            if model.feature_names_ != features:
                raise RuntimeError('Yield model features do not match its metadata.')
            if [features[index] for index in model.get_cat_feature_indices()] != self.metadata['categorical_features']:
                raise RuntimeError('Yield model categorical features do not match its metadata.')
            self.model = model
        except Exception as error:
            self.error = str(error)

    def options(self) -> dict[str, Any]:
        if self.model is None or self.metadata is None:
            raise RuntimeError(self.error or 'Yield model is unavailable.')
        return {field: self.metadata[key] for field, key in OPTIONS_FIELDS.items()}

    def predict(self, payload: dict[str, Any]) -> dict[str, Any]:
        if self.model is None or self.metadata is None:
            raise RuntimeError(self.error or 'Yield model is unavailable.')
        values: dict[str, float | str] = {}
        errors: dict[str, str] = {}
        for field in self.metadata['features']:
            raw = payload.get(field)
            if field in OPTIONS_FIELDS:
                if not isinstance(raw, str) or raw not in self.metadata[OPTIONS_FIELDS[field]]:
                    errors[field] = f'Choose a listed {field.lower()}.'
                else:
                    values[field] = raw
                continue
            if raw is None or raw == '' or isinstance(raw, bool) or not isinstance(raw, (str, int, float)):
                errors[field] = 'Enter a number.'
                continue
            try:
                number = float(raw)
            except ValueError:
                errors[field] = 'Enter a number.'
                continue
            if not math.isfinite(number):
                errors[field] = 'Enter a finite number.'
            elif field == 'Year' and (not number.is_integer() or not 1900 <= number <= 2100):
                errors[field] = 'Enter a year from 1900 to 2100.'
            elif field == 'Temperature' and not -50 <= number <= 70:
                errors[field] = 'Enter a temperature from -50 to 70.'
            elif field == 'Humidity' and not 0 <= number <= 100:
                errors[field] = 'Enter humidity from 0 to 100.'
            elif field == 'pH' and not 0 <= number <= 14:
                errors[field] = 'Enter soil pH from 0 to 14.'
            elif field not in ('Year', 'Temperature', 'Humidity', 'pH') and number < 0:
                errors[field] = 'Enter zero or a positive number.'
            else:
                values[field] = number
        if errors:
            raise YieldInputError(errors)
        ordered = [values[field] for field in self.metadata['features']]
        pool = Pool([ordered], feature_names=self.metadata['features'],
                    cat_features=self.model.get_cat_feature_indices())
        raw_prediction = float(self.model.predict(pool)[0])
        estimate = math.expm1(raw_prediction)
        if not math.isfinite(estimate) or estimate < 0:
            raise RuntimeError('The yield model returned an invalid estimate.')
        warnings = []
        year_borders = self.model.get_borders().get(self.metadata['features'].index('Year'), [])
        if year_borders and values['Year'] > max(year_borders) + 0.5:
            warnings.append('This year is newer than the years distinguished by the model; treat the estimate with extra caution.')
        return {'success': True, 'estimated_yield': estimate, 'yield_unit': 'kg/ha',
                'unit_note': 'Estimated crop yield per hectare, using the units supplied for this model.',
                'warnings': warnings}


MODEL_SERVICE = YieldModelService()
