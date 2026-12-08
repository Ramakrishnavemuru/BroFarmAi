#!/usr/bin/env python3
import http.server
import socketserver
import json
import math
import os
import sqlite3
import time
from email import policy
from email.parser import BytesParser
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import urlparse, parse_qs
from urllib.parse import urlencode
from urllib.request import urlopen

BASE_DIR = Path(__file__).resolve().parent
DIST_DIR = BASE_DIR.parents[1] / 'frontend' / 'dist'
ENV_FILE = BASE_DIR / '.env'
if ENV_FILE.exists():
    for line in ENV_FILE.read_text().splitlines():
        if line.startswith('BROFARMAI_') and '=' in line:
            name, _, value = line.partition('=')
            os.environ.setdefault(name, value)
import auth_store
import crop_model
import disease_model
import yield_model
import market_prices
import groq_client
API_KEY = os.environ.get('BROFARMAI_GROQ_API_KEY', '')
WEATHER_KEY = os.environ.get('BROFARMAI_OPENWEATHER_API_KEY', '')


def ai_error_message(error):
    if error.status_code == 400:
        return 'Groq could not use the requested model. Check whether it is available to this account.'
    if error.status_code in (401, 403):
        return 'Groq denied the request. Check API access and network restrictions for this key.'
    if error.status_code == 429:
        return 'Groq rate limit reached. Please try again shortly.'
    return 'AI service is temporarily unavailable.'


class DiseasePredictionHandler(http.server.SimpleHTTPRequestHandler):

    def _read_json(self):
        length = int(self.headers.get('Content-Length', '0'))
        if not 0 < length <= 16_384 or 'application/json' not in self.headers.get('Content-Type', ''):
            raise ValueError('Expected a JSON body under 16 KB.')
        value = json.loads(self.rfile.read(length))
        if not isinstance(value, dict):
            raise ValueError('Expected a JSON object.')
        return value

    def _trusted_origin(self):
        origin = self.headers.get('Origin')
        allowed = {'http://127.0.0.1:5173', 'http://localhost:5173',
                   'http://127.0.0.1:8000', 'http://localhost:8000',
                   'http://127.0.0.1:8001', 'http://localhost:8001'}
        configured = os.environ.get('BROFARMAI_ALLOWED_ORIGIN')
        if configured:
            allowed.add(configured.rstrip('/'))
        return origin in allowed

    def _forum(self, payload=None):
        with auth_store._connect() as connection:
            connection.execute('''CREATE TABLE IF NOT EXISTS forum_posts (
                id INTEGER PRIMARY KEY, author TEXT NOT NULL, message TEXT NOT NULL,
                created_at INTEGER NOT NULL)''')
            if payload is not None:
                author = str(payload.get('name', '')).strip()[:60]
                message = str(payload.get('message', '')).strip()[:2000]
                if not author or not message:
                    self._send_json(400, {'error': 'Name and message are required.'})
                    return
                connection.execute('INSERT INTO forum_posts (author, message, created_at) VALUES (?, ?, ?)',
                                   (author, message, int(time.time())))
            rows = connection.execute('SELECT id, author, message, created_at FROM forum_posts ORDER BY id DESC LIMIT 100').fetchall()
            self._send_json(200, {'posts': [dict(row) for row in rows]})

    def _weather(self):
        if not WEATHER_KEY:
            self._send_json(503, {'error': 'Weather service key is not configured.'})
            return
        parsed = urlparse(self.path)
        kind = parsed.path.rsplit('/', 1)[-1]
        params = parse_qs(parsed.query)
        if kind == 'locations':
            search = params.get('q', [''])[0].strip()
            if not 2 <= len(search) <= 100:
                self._send_json(400, {'error': 'Enter at least two characters.'})
                return
            query = urlencode({'q': search, 'limit': 12, 'lang': 'en'})
            try:
                with urlopen(f'https://photon.komoot.io/api/?{query}', timeout=10) as response:
                    features = json.load(response).get('features', [])
                places = []
                for feature in features:
                    details = feature.get('properties', {})
                    coordinates = feature.get('geometry', {}).get('coordinates', [])
                    if not details.get('name') or not details.get('countrycode') or len(coordinates) < 2:
                        continue
                    places.append({'name': details['name'], 'state': details.get('state', ''),
                                   'country': details['countrycode'].upper(),
                                   'lat': coordinates[1], 'lon': coordinates[0],
                                   '_city': details.get('type') == 'city' or details.get('osm_value') == 'city'})
                places.sort(key=lambda place: (place['country'] != 'IN', not place['_city'],
                                               not place['name'].lower().startswith(search.lower())))
                self._send_json(200, {'locations': [
                    {key: value for key, value in place.items() if key != '_city'} for place in places[:5]
                ]})
            except Exception:
                self._send_json(502, {'error': 'City suggestions are temporarily unavailable.'})
            return
        if kind not in ('current', 'forecast'):
            self._send_json(404, {'error': 'Unknown weather route.'})
            return
        city = params.get('city', [''])[0].strip()
        latitude, longitude = params.get('lat', [''])[0], params.get('lon', [''])[0]
        if latitude or longitude:
            try:
                lat, lon = float(latitude), float(longitude)
                if not math.isfinite(lat) or not math.isfinite(lon) or not -90 <= lat <= 90 or not -180 <= lon <= 180:
                    raise ValueError
            except ValueError:
                self._send_json(400, {'error': 'Choose a valid location.'})
                return
            location_query = {'lat': lat, 'lon': lon}
        elif 1 <= len(city) <= 100:
            location_query = {'q': city}
        else:
            self._send_json(400, {'error': 'Enter a valid city.'})
            return
        endpoint = 'weather' if kind == 'current' else 'forecast'
        query = urlencode({**location_query, 'appid': WEATHER_KEY, 'units': 'metric'})
        try:
            with urlopen(f'https://api.openweathermap.org/data/2.5/{endpoint}?{query}', timeout=10) as response:
                data = json.load(response)
            self._send_json(200, data)
        except Exception:
            self._send_json(502, {'error': 'Weather service is temporarily unavailable.'})

    def _ai_post(self):
        if not self._trusted_origin():
            self._send_json(403, {'error': 'Request origin is not allowed.'})
            return
        try:
            payload = self._read_json()
            prompt = str(payload.get('prompt', '')).strip()
            if not 2 <= len(prompt) <= 4000:
                raise ValueError('Enter a question of 2–4000 characters.')
            if not API_KEY:
                self._send_json(503, {'error': 'AI service key is not configured.'})
                return
            role = ('You are a practical agricultural advisor. Give concise, safety-conscious answers, '
                    'state uncertainty, and recommend local experts for crop-specific pesticide or financial decisions. ')
            if self.path == '/api/planning':
                role += 'Provide a crop recommendation and a seasonal planting, watering, and harvest plan. '
            answer = groq_client.complete(API_KEY, role, prompt)
            self._send_json(200, {'answer': answer})
        except (ValueError, json.JSONDecodeError, TypeError) as error:
            self._send_json(400, {'error': str(error)})
        except groq_client.GroqError as error:
            self._send_json(503, {'error': ai_error_message(error)})
        except Exception:
            self._send_json(502, {'error': 'AI service is temporarily unavailable.'})

    def _crop_post(self):
        if not self._trusted_origin():
            self._send_json(403, {'success': False, 'error': 'Request origin is not allowed.'})
            return
        try:
            payload = self._read_json()
            result = crop_model.MODEL_SERVICE.predict(payload)
            self._send_json(200, result)
        except crop_model.CropInputError as error:
            self._send_json(400, {'success': False, 'error': str(error), 'field_errors': error.fields})
        except RuntimeError as error:
            self._send_json(503, {'success': False, 'error': str(error)})
        except (ValueError, TypeError, json.JSONDecodeError) as error:
            self._send_json(400, {'success': False, 'error': str(error)})
        except Exception:
            self._send_json(502, {'success': False, 'error': 'Crop prediction failed. Please try again.'})

    def _yield_post(self):
        if not self._trusted_origin():
            self._send_json(403, {'success': False, 'error': 'Request origin is not allowed.'})
            return
        try:
            self._send_json(200, yield_model.MODEL_SERVICE.predict(self._read_json()))
        except yield_model.YieldInputError as error:
            self._send_json(400, {'success': False, 'error': str(error), 'field_errors': error.fields})
        except RuntimeError as error:
            self._send_json(503, {'success': False, 'error': str(error)})
        except (ValueError, TypeError, json.JSONDecodeError) as error:
            self._send_json(400, {'success': False, 'error': str(error)})
        except Exception:
            self._send_json(502, {'success': False, 'error': 'Yield prediction failed. Please try again.'})

    def _disease_post(self):
        if not self._trusted_origin():
            self._send_json(403, {'status': 'error', 'message': 'Request origin is not allowed.'})
            return
        try:
            content_type = self.headers.get('Content-Type', '')
            if not content_type.lower().startswith('multipart/form-data;'):
                raise disease_model.DiseaseInputError('Upload an image using the file form.')
            length = int(self.headers.get('Content-Length', '0'))
            if length <= 0:
                raise disease_model.DiseaseInputError('Choose an image to analyze.')
            if length > disease_model.MAX_IMAGE_BYTES + 65_536:
                self._send_json(413, {'status': 'error', 'message': 'Image is too large (10 MB maximum).'})
                return
            raw = self.rfile.read(length)
            header = f'Content-Type: {content_type}\r\nMIME-Version: 1.0\r\n\r\n'.encode('utf-8')
            message = BytesParser(policy=policy.default).parsebytes(header + raw)
            if not message.is_multipart():
                raise disease_model.DiseaseInputError('Invalid image upload.')
            image_bytes = next(
                (part.get_payload(decode=True) for part in message.iter_parts()
                 if part.get_param('name', header='content-disposition') == 'file'),
                None,
            )
            if not image_bytes:
                raise disease_model.DiseaseInputError('Choose an image to analyze.')
            prediction = disease_model.MODEL_SERVICE.predict(image_bytes)
            self._send_json(200, {'status': 'success', 'prediction': prediction})
        except disease_model.DiseaseInputError as error:
            self._send_json(400, {'status': 'error', 'message': str(error)})
        except (ValueError, TypeError):
            self._send_json(400, {'status': 'error', 'message': 'Invalid image upload.'})
        except RuntimeError as error:
            self._send_json(503, {'status': 'error', 'message': str(error)})
        except Exception:
            self._send_json(502, {'status': 'error', 'message': 'Disease prediction failed. Please try again.'})

    def _send_json(self, status, payload, cookie=None):
        body = json.dumps(payload).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        if cookie:
            self.send_header('Set-Cookie', cookie)
        self.end_headers()
        self.wfile.write(body)

    def _session_token(self):
        cookie = SimpleCookie()
        try:
            cookie.load(self.headers.get('Cookie', ''))
            return cookie['brofarm_session'].value if 'brofarm_session' in cookie else None
        except Exception:
            return None

    def _session_cookie(self, token='', max_age=0):
        secure = '; Secure' if self.headers.get('X-Forwarded-Proto') == 'https' else ''
        return f'brofarm_session={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{secure}'

    def _auth_post(self):
        origin = self.headers.get('Origin')
        allowed = {'http://127.0.0.1:5173', 'http://localhost:5173',
                   'http://127.0.0.1:8000', 'http://localhost:8000',
                   'http://127.0.0.1:8001', 'http://localhost:8001'}
        configured = os.environ.get('BROFARMAI_ALLOWED_ORIGIN')
        if configured:
            allowed.add(configured.rstrip('/'))
        if origin not in allowed:
            self._send_json(403, {'error': 'Request origin is not allowed.'})
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= 16_384 or 'application/json' not in self.headers.get('Content-Type', ''):
                raise auth_store.AuthError('Expected a JSON body under 16 KB.')
            payload = json.loads(self.rfile.read(length))
            if not isinstance(payload, dict):
                raise auth_store.AuthError('Expected a JSON object.')
            if self.path == '/api/auth/register':
                user = auth_store.register(payload.get('username', ''), payload.get('email', ''), payload.get('password', ''))
                self._send_json(201, {'user': user})
            elif self.path == '/api/auth/login':
                user, token = auth_store.login(payload.get('identifier', ''), payload.get('password', ''))
                self._send_json(200, {'user': user}, self._session_cookie(token, auth_store.SESSION_SECONDS))
            elif self.path == '/api/auth/logout':
                auth_store.logout(self._session_token())
                self._send_json(200, {'ok': True}, self._session_cookie())
            else:
                self._send_json(404, {'error': 'Unknown auth route.'})
        except auth_store.AuthError as error:
            self._send_json(error.status, {'error': str(error)})
        except (ValueError, json.JSONDecodeError, TypeError):
            self._send_json(400, {'error': 'Invalid request body.'})

    def do_GET(self):
        if self.path == '/api/auth/session':
            self._send_json(200, {'user': auth_store.current_user(self._session_token())})
            return
        if urlparse(self.path).path == '/api/forum':
            self._forum()
            return
        if urlparse(self.path).path == '/api/yield-prediction/options':
            try:
                self._send_json(200, yield_model.MODEL_SERVICE.options())
            except RuntimeError as error:
                self._send_json(503, {'error': str(error)})
            return
        if urlparse(self.path).path == '/api/market/options':
            try:
                self._send_json(200, market_prices.options())
            except market_prices.MarketError as error:
                self._send_json(502, {'error': str(error)})
            return
        if urlparse(self.path).path == '/api/market/prices':
            try:
                params = parse_qs(urlparse(self.path).query)
                ids = [int(params.get(name, [''])[0]) for name in ('state_id', 'market_id', 'commodity_id')]
                self._send_json(200, market_prices.prices(*ids))
            except (ValueError, market_prices.MarketInputError):
                self._send_json(400, {'error': 'Choose a listed state, mandi, and commodity.'})
            except market_prices.MarketError as error:
                self._send_json(502, {'error': str(error)})
            return
        if urlparse(self.path).path.startswith('/api/weather/'):
            self._weather()
            return
        path = urlparse(self.path).path
        if path.startswith('/api/') or path == '/predict' or path.startswith('/legacy/'):
            self.send_error(404, 'Route not found')
            return
        if not DIST_DIR.is_dir():
            self.send_error(503, 'Build the React frontend first: cd frontend && npm run build')
            return
        asset = (DIST_DIR / path.lstrip('/')).resolve()
        if asset.is_relative_to(DIST_DIR.resolve()) and asset.is_file():
            self.directory = str(DIST_DIR)
            super().do_GET()
            return
        if '.' in Path(path).name:
            self.send_error(404, 'Asset not found')
            return
        body = (DIST_DIR / 'index.html').read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_HEAD(self):
        self.send_error(405, 'HEAD is not supported')

    def do_POST(self):
        if self.path == '/api/crop-recommendation/predict':
            self._crop_post()
            return
        if self.path == '/api/yield-prediction/predict':
            self._yield_post()
            return
        if self.path.startswith('/api/auth/'):
            self._auth_post()
            return
        if self.path in ('/api/assistant', '/api/planning'):
            self._ai_post()
            return
        if self.path == '/api/forum':
            if not self._trusted_origin():
                self._send_json(403, {'error': 'Request origin is not allowed.'})
                return
            try:
                self._forum(self._read_json())
            except (ValueError, json.JSONDecodeError, TypeError) as error:
                self._send_json(400, {'error': str(error)})
            return
        if self.path == '/predict':
            self._disease_post()
            return
        self.send_error(404, 'Endpoint not found')

    def do_OPTIONS(self):
        self.send_response(200)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.end_headers()

    def log_message(self, format, *args):
        # Clean up server logs
        print(f"[{self.address_string()}] {format % args}")


class LocalServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


if __name__ == "__main__":
    PORT = 8001
    os.chdir(Path(__file__).resolve().parent)

    print(f"🌱 Starting BroFarmAi server on port {PORT}...")
    if crop_model.MODEL_SERVICE.model is None:
        print(f"⚠️ Crop recommendation unavailable: {crop_model.MODEL_SERVICE.error}")
    else:
        print(f"🌾 Crop model loaded: {crop_model.MODEL_SERVICE.path}")
    if yield_model.MODEL_SERVICE.model is None:
        print(f"⚠️ Yield prediction unavailable: {yield_model.MODEL_SERVICE.error}")
    else:
        print(f"🌿 Yield model loaded: {yield_model.MODEL_PATH}")
    try:
        disease_model.MODEL_SERVICE.ensure_loaded()
        print(f"🔬 Disease model loaded: {disease_model.MODEL_SERVICE.model_path}")
    except RuntimeError as error:
        print(f"⚠️ Disease prediction unavailable: {error}")
    with LocalServer(("127.0.0.1", PORT), DiseasePredictionHandler) as httpd:
        print(f"✅ Server running at http://localhost:{PORT}")
        
        httpd.serve_forever()
