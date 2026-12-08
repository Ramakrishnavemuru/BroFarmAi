import json
import threading
import unittest
import urllib.request
from unittest.mock import patch

from server import DiseasePredictionHandler, LocalServer


class GroqRoutesTest(unittest.TestCase):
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

    def test_assistant_uses_groq_response(self):
        request = urllib.request.Request(
            self.base + '/api/assistant',
            data=json.dumps({'prompt': 'How should I water rice?'}).encode(),
            headers={'Content-Type': 'application/json', 'Origin': 'http://127.0.0.1:5173'},
        )
        with patch('server.API_KEY', 'test-key'), patch('server.groq_client.complete', return_value='Water according to soil moisture.') as complete:
            with urllib.request.urlopen(request) as response:
                self.assertEqual(json.load(response)['answer'], 'Water according to soil moisture.')
        self.assertEqual(complete.call_args.args[0], 'test-key')
        self.assertEqual(complete.call_args.args[2], 'How should I water rice?')

if __name__ == '__main__':
    unittest.main()
