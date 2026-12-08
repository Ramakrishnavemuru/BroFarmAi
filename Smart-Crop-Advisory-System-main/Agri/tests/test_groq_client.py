import unittest
from types import SimpleNamespace
from unittest.mock import patch

import groq_client


class GroqClientTest(unittest.TestCase):
    def test_text_request_uses_configured_model_and_key(self):
        completion = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content='  Ready.  '))])
        with patch.object(groq_client, 'Groq') as client:
            client.return_value.chat.completions.create.return_value = completion
            answer = groq_client.complete('test-key', 'System instructions', 'How is the crop?')
        self.assertEqual(answer, 'Ready.')
        self.assertEqual(client.call_args.kwargs['api_key'], 'test-key')
        request = client.return_value.chat.completions.create.call_args.kwargs
        self.assertEqual(request['model'], groq_client.MODEL)
        self.assertEqual(request['messages'][1], {'role': 'user', 'content': 'How is the crop?'})


if __name__ == '__main__':
    unittest.main()
