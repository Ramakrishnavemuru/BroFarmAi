"""Local Keras crop disease classifier and its validated class map."""

from __future__ import annotations

import io
import json
import os
import tempfile
import threading
import zipfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps, UnidentifiedImageError


PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = PROJECT_ROOT / 'crop_disease_cnn.keras'
CLASS_MAP_PATH = PROJECT_ROOT / 'class_names_corrected.json'
MAX_IMAGE_BYTES = 10 * 1024 * 1024
MAX_IMAGE_PIXELS = 20_000_000
SUPPORTED_FORMATS = {'JPEG', 'PNG', 'WEBP'}


class DiseaseInputError(ValueError):
    pass


def load_compatible_model(keras, path: Path):
    """Remove a null Keras 3.13 Dense field for Python 3.10's Keras 3.11.

    The original archive and weight bytes are unchanged. Keras loads a temporary
    copy with safe deserialization enabled.
    """
    with zipfile.ZipFile(path) as original:
        config = json.loads(original.read('config.json'))
        for layer in config.get('config', {}).get('layers', []):
            layer_config = layer.get('config', {})
            if layer.get('class_name') == 'Dense' and layer_config.get('quantization_config', False) is None:
                layer_config.pop('quantization_config')
        with tempfile.TemporaryDirectory() as directory:
            compatible_path = Path(directory) / 'disease-compatible.keras'
            with zipfile.ZipFile(compatible_path, 'w') as compatible:
                for member in original.infolist():
                    contents = json.dumps(config).encode('utf-8') if member.filename == 'config.json' else original.read(member.filename)
                    compatible.writestr(member, contents)
            return keras.saving.load_model(compatible_path, compile=False, safe_mode=True)


class DiseaseModelService:
    def __init__(self, model_path: Path = MODEL_PATH, class_map_path: Path = CLASS_MAP_PATH):
        self.model_path = model_path
        self.class_map_path = class_map_path
        self.model = None
        self.class_names: list[str] = []
        self.display_names: list[str] = []
        self.image_size: tuple[int, int] = (160, 160)
        self.error: str | None = None
        self._load_attempted = False
        self._lock = threading.Lock()

    def _load(self):
        try:
            mapping = json.loads(self.class_map_path.read_text())
            names = mapping['class_names']
            display = mapping['display_names']
            size = mapping['image_size']
            if (not isinstance(names, list) or not isinstance(display, list) or
                    len(names) != len(display) or not names or len(set(names)) != len(names)):
                raise ValueError('The disease class map is invalid.')
            if not isinstance(size, list) or len(size) != 2 or any(not isinstance(value, int) or value <= 0 for value in size):
                raise ValueError('The disease image size is invalid.')

            os.environ.setdefault('KERAS_BACKEND', 'tensorflow')
            os.environ.setdefault('TF_CPP_MIN_LOG_LEVEL', '2')
            import keras

            model = load_compatible_model(keras, self.model_path)
            expected_input = (None, size[0], size[1], 3)
            if tuple(model.input_shape) != expected_input or tuple(model.output_shape) != (None, len(names)):
                raise ValueError('Disease model dimensions do not match its class map.')
            self.model = model
            self.class_names = names
            self.display_names = display
            self.image_size = (size[0], size[1])
            self.error = None
        except Exception as error:
            self.error = f'Disease model could not load: {error}'

    def ensure_loaded(self):
        with self._lock:
            if not self._load_attempted:
                self._load_attempted = True
                self._load()
            if self.model is None:
                raise RuntimeError(self.error or 'Disease model is unavailable.')

    def predict(self, image_bytes: bytes) -> dict:
        if not image_bytes or len(image_bytes) > MAX_IMAGE_BYTES:
            raise DiseaseInputError('Choose an image smaller than 10 MB.')
        try:
            with Image.open(io.BytesIO(image_bytes)) as image:
                if image.format not in SUPPORTED_FORMATS:
                    raise DiseaseInputError('Choose a JPG, PNG, or WEBP image.')
                if image.width * image.height > MAX_IMAGE_PIXELS:
                    raise DiseaseInputError('Image dimensions are too large.')
                prepared = ImageOps.exif_transpose(image).convert('RGB').resize(self.image_size, Image.Resampling.BILINEAR)
                pixels = np.asarray(prepared, dtype=np.float32)[None, ...]
        except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as error:
            raise DiseaseInputError('Upload a valid JPG, PNG, or WEBP image.') from error

        self.ensure_loaded()
        with self._lock:
            # Direct inference avoids Keras predict() creating a tf.data worker
            # that can stall inside the threaded HTTP server on macOS.
            scores = np.asarray(self.model(pixels, training=False)[0], dtype=np.float64)
        if scores.shape != (len(self.class_names),) or not np.all(np.isfinite(scores)):
            raise RuntimeError('Disease model returned invalid scores.')
        top_indices = np.argsort(scores)[::-1][:3]
        best = int(top_indices[0])
        return {
            'disease': self.class_names[best],
            'display_name': self.display_names[best],
            'confidence': round(float(scores[best]) * 100, 1),
            'healthy': self.class_names[best].split('___')[-1].lower() == 'healthy',
            'top_predictions': [
                {
                    'class_name': self.class_names[int(index)],
                    'display_name': self.display_names[int(index)],
                    'score': round(float(scores[int(index)]) * 100, 1),
                }
                for index in top_indices
            ],
        }


MODEL_SERVICE = DiseaseModelService()
