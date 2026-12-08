import http.cookiejar
import json
import sqlite3
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path

import auth_store
from server import DiseasePredictionHandler, LocalServer


class AuthFlowTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.previous_path = auth_store.DATABASE_PATH
        auth_store.DATABASE_PATH = Path(self.directory.name) / 'accounts.sqlite3'
        self.server = LocalServer(('127.0.0.1', 0), DiseasePredictionHandler)
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.client = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
        self.base = f'http://127.0.0.1:{self.server.server_address[1]}'

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join(timeout=2)
        auth_store.DATABASE_PATH = self.previous_path
        self.directory.cleanup()

    def request(self, path, payload=None):
        headers = {'Origin': 'http://127.0.0.1:5173'}
        if payload is not None:
            headers['Content-Type'] = 'application/json'
        request = urllib.request.Request(self.base + path,
                                         data=json.dumps(payload).encode() if payload is not None else None,
                                         headers=headers)
        try:
            with self.client.open(request) as response:
                return response.status, json.load(response)
        except urllib.error.HTTPError as response:
            return response.code, json.load(response)

    def test_register_login_session_logout_and_hash(self):
        password = 'CorrectHorseBattery17!'
        status, body = self.request('/api/auth/register', {'username': 'farmer_1', 'email': 'Farmer@example.com', 'password': password})
        self.assertEqual(status, 201)
        self.assertEqual(body['user']['username'], 'farmer_1')
        with sqlite3.connect(auth_store.DATABASE_PATH) as connection:
            row = connection.execute('SELECT password_hash, password_salt FROM users').fetchone()
            self.assertNotEqual(row[0], password.encode())
            self.assertEqual(len(row[1]), 16)
        self.assertEqual(self.request('/api/auth/session')[1]['user'], None)
        self.assertEqual(self.request('/api/auth/login', {'identifier': 'farmer_1', 'password': 'incorrect'})[0], 401)
        status, body = self.request('/api/auth/login', {'identifier': 'FARMER@example.com', 'password': password})
        self.assertEqual(status, 200)
        self.assertEqual(body['user']['email'], 'farmer@example.com')
        self.assertEqual(self.request('/api/auth/session')[1]['user']['username'], 'farmer_1')
        self.assertEqual(self.request('/api/auth/logout', {})[0], 200)
        self.assertIsNone(self.request('/api/auth/session')[1]['user'])

    def test_duplicate_and_invalid_requests(self):
        details = {'username': 'farm_two', 'email': 'two@example.com', 'password': 'LongSecurePassword17!'}
        self.assertEqual(self.request('/api/auth/register', details)[0], 201)
        self.assertEqual(self.request('/api/auth/register', details)[0], 409)
        self.assertEqual(self.request('/api/auth/register', {**details, 'username': 'a'})[0], 400)
        self.assertEqual(self.request('/api/auth/register', {**details, 'username': 12})[0], 400)

    def test_spa_routes_and_forum(self):
        for route in ('/', '/dashboard', '/crop-calendar', '/forum'):
            with self.client.open(self.base + route) as response:
                self.assertEqual(response.status, 200)
                self.assertIn(b'id="root"', response.read())
        with self.assertRaises(urllib.error.HTTPError) as legacy:
            self.client.open(self.base + '/legacy/chat.html')
        self.assertEqual(legacy.exception.code, 404)
        with self.assertRaises(urllib.error.HTTPError) as head:
            self.client.open(urllib.request.Request(self.base + '/data/accounts.sqlite3', method='HEAD'))
        self.assertEqual(head.exception.code, 405)
        status, body = self.request('/api/forum', {'name': 'Test farmer', 'message': 'When should I sow wheat?'})
        self.assertEqual(status, 200)
        self.assertEqual(body['posts'][0]['author'], 'Test farmer')
        self.assertEqual(self.request('/api/forum')[1]['posts'][0]['message'], 'When should I sow wheat?')


if __name__ == '__main__':
    unittest.main()
