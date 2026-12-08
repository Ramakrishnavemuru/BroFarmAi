import json
import math
import threading
import unittest
import urllib.error
import urllib.request

from catboost import Pool

import yield_model
from server import DiseasePredictionHandler, LocalServer


SAMPLE = {
    'Year': 2012, 'Region': 'Hyderabad, Telangana', 'Crop': 'Rice', 'Season': 'Kharif',
    'Temperature': 29, 'Rainfall': 900, 'Humidity': 65, 'Soil Type': 'Inceptisols',
    'pH': 6.5, 'Nitrogen': 100, 'Phosphorus': 50, 'Potassium': 40, 'Pesticide': 0.3,
}


class YieldModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = LocalServer(('127.0.0.1', 0), DiseasePredictionHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.server.server_address[1]}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def request(self, path, payload=None, origin='http://127.0.0.1:5173'):
        headers = {'Origin': origin}
        if payload is not None:
            headers['Content-Type'] = 'application/json'
        request = urllib.request.Request(self.base + path,
            data=json.dumps(payload).encode() if payload is not None else None, headers=headers)
        try:
            with urllib.request.urlopen(request) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    def test_prediction_reverses_log_transform(self):
        service = yield_model.MODEL_SERVICE
        self.assertIsNotNone(service.model, service.error)
        ordered = [SAMPLE[field] for field in service.metadata['features']]
        pool = Pool([ordered], feature_names=service.metadata['features'],
                    cat_features=service.model.get_cat_feature_indices())
        expected = math.expm1(float(service.model.predict(pool)[0]))
        status, result = self.request('/api/yield-prediction/predict', SAMPLE)
        self.assertEqual(status, 200)
        self.assertAlmostEqual(result['estimated_yield'], expected)
        self.assertEqual(result['yield_unit'], 'kg/ha')
        self.assertEqual(result['warnings'], [])

    def test_options_and_invalid_inputs(self):
        status, options = self.request('/api/yield-prediction/options')
        self.assertEqual(status, 200)
        self.assertIn('Hyderabad, Telangana', options['Region'])
        self.assertIn('Rice', options['Crop'])
        for changed, field in [({'Region': 'Unknown'}, 'Region'), ({'pH': 15}, 'pH'),
                               ({'Pesticide': -1}, 'Pesticide'), ({'Year': 2012.5}, 'Year')]:
            with self.subTest(field=field):
                status, result = self.request('/api/yield-prediction/predict', {**SAMPLE, **changed})
                self.assertEqual(status, 400)
                self.assertIn(field, result['field_errors'])

    def test_newer_year_warning_and_origin(self):
        status, result = self.request('/api/yield-prediction/predict', {**SAMPLE, 'Year': 2026})
        self.assertEqual(status, 200)
        self.assertTrue(result['warnings'])
        status, _ = self.request('/api/yield-prediction/predict', SAMPLE, origin='https://example.com')
        self.assertEqual(status, 403)


if __name__ == '__main__':
    unittest.main()
