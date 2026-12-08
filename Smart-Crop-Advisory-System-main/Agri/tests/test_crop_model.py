import json
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest.mock import patch

import pandas as pd

import crop_model
from server import DiseasePredictionHandler, LocalServer


SAMPLE = {
    "N": 90, "P": 42, "K": 43,
    "temperature": 20.8797437,
    "humidity": 82.0027442,
    "ph": 6.50298529,
    "rainfall": 202.935536,
}


class CropModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = LocalServer(("127.0.0.1", 0), DiseasePredictionHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.server.server_address[1]}"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def request(self, payload):
        request = urllib.request.Request(
            self.base + "/api/crop-recommendation/predict",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Origin": "http://127.0.0.1:5173",
            },
        )
        try:
            with urllib.request.urlopen(request) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    def test_model_loaded_and_api_matches_direct_inference(self):
        service = crop_model.MODEL_SERVICE
        self.assertIsNotNone(service.model, service.error)
        self.assertEqual(tuple(service.model.feature_names_in_), crop_model.FEATURES)
        frame = pd.DataFrame([SAMPLE], columns=list(crop_model.FEATURES))
        expected = service.model.predict(frame)[0]
        classes = list(service.model.classes_)
        probability = float(service.model.predict_proba(frame)[0][classes.index(expected)])
        with patch("crop_model.joblib.load") as load:
            first_status, first = self.request(SAMPLE)
            second_status, second = self.request(SAMPLE)
        load.assert_not_called()
        self.assertEqual((first_status, second_status), (200, 200))
        self.assertTrue(first["success"])
        self.assertEqual(first["recommended_crop"], str(expected))
        self.assertAlmostEqual(first["confidence"], probability)
        self.assertEqual(second["recommended_crop"], str(expected))

    def test_invalid_inputs(self):
        cases = [
            ({key: value for key, value in SAMPLE.items() if key != "N"}, "N"),
            ({**SAMPLE, "P": "abc"}, "P"),
            ({**SAMPLE, "K": -1}, "K"),
            ({**SAMPLE, "humidity": 101}, "humidity"),
            ({**SAMPLE, "ph": 15}, "ph"),
            ({**SAMPLE, "rainfall": -0.1}, "rainfall"),
            ({**SAMPLE, "temperature": 90}, "temperature"),
            ({**SAMPLE, "N": float("nan")}, "N"),
            ({**SAMPLE, "N": float("inf")}, "N"),
        ]
        for payload, field in cases:
            with self.subTest(field=field, value=payload.get(field)):
                status, body = self.request(payload)
                self.assertEqual(status, 400)
                self.assertIn(field, body["field_errors"])

    def test_missing_and_corrupt_model(self):
        with tempfile.TemporaryDirectory() as directory:
            missing = crop_model.CropModelService(Path(directory) / "missing.pkl")
            self.assertIsNone(missing.model)
            self.assertIn("missing", missing.error.lower())
            with patch.object(crop_model, "MODEL_SERVICE", missing):
                status, body = self.request(SAMPLE)
            self.assertEqual(status, 503)
            self.assertIn("missing", body["error"].lower())
            corrupt_path = Path(directory) / "corrupt.pkl"
            corrupt_path.write_bytes(b"not a joblib model")
            corrupt = crop_model.CropModelService(corrupt_path)
            self.assertIsNone(corrupt.model)
            self.assertTrue(corrupt.error)


if __name__ == "__main__":
    unittest.main()
