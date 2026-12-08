import io
import json
import threading
import unittest
import urllib.error
import urllib.request

from PIL import Image

import disease_model
from server import DiseasePredictionHandler, LocalServer


def sample_image():
    image = Image.new('RGB', (160, 160), (45, 125, 55))
    output = io.BytesIO()
    image.save(output, format='PNG')
    return output.getvalue()


class DiseaseModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        disease_model.MODEL_SERVICE.ensure_loaded()
        cls.server = LocalServer(('127.0.0.1', 0), DiseasePredictionHandler)
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.server.server_address[1]}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join(timeout=2)

    def upload(self, data, filename='leaf.png'):
        boundary = 'test-boundary'
        body = (
            f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="{filename}"\r\n'
            'Content-Type: image/png\r\n\r\n'
        ).encode() + data + f'\r\n--{boundary}--\r\n'.encode()
        request = urllib.request.Request(
            self.base + '/predict', data=body,
            headers={'Content-Type': f'multipart/form-data; boundary={boundary}', 'Origin': 'http://127.0.0.1:5173'},
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    def test_supplied_model_predicts_with_matching_class_map(self):
        status, body = self.upload(sample_image())
        self.assertEqual(status, 200, body)
        self.assertEqual(body['status'], 'success')
        prediction = body['prediction']
        mapping = json.loads(disease_model.CLASS_MAP_PATH.read_text())
        self.assertEqual(len(mapping['class_names']), 49)
        self.assertEqual(disease_model.MODEL_SERVICE.image_size, (160, 160))
        index = mapping['class_names'].index(prediction['disease'])
        self.assertEqual(prediction['display_name'], mapping['display_names'][index])
        self.assertEqual(len(prediction['top_predictions']), 3)
        self.assertEqual(prediction['top_predictions'][0]['class_name'], prediction['disease'])
        self.assertGreaterEqual(prediction['confidence'], 0)
        self.assertLessEqual(prediction['confidence'], 100)

    def test_invalid_image_is_rejected(self):
        status, body = self.upload(b'not an image')
        self.assertEqual(status, 400)
        self.assertEqual(body['status'], 'error')


if __name__ == '__main__':
    unittest.main()
