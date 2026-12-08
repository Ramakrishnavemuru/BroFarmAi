"""Read dated Indian mandi prices from AGMARKNET's public price reports."""

from __future__ import annotations

import json
import threading
import time
from datetime import date, datetime, timezone
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

BASE_URL = 'https://api.agmarknet.gov.in/v1/'
SOURCE_URL = 'https://agmarknet.gov.in/home'
_filter_cache = None
_filter_cached_at = 0.0
_filter_lock = threading.Lock()


class MarketError(RuntimeError):
    pass


class MarketInputError(ValueError):
    pass


def _read_json(path: str, *, allow_not_found: bool = False):
    request = Request(BASE_URL + path, headers={
        'User-Agent': 'Mozilla/5.0 (compatible; BroFarmAi/1.0)',
        'Accept': 'application/json',
        'Referer': SOURCE_URL,
    })
    try:
        with urlopen(request, timeout=15) as response:
            return json.load(response)
    except HTTPError as error:
        if allow_not_found and error.code == 404:
            return {'success': True, 'columns': [], 'data': []}
        raise MarketError('AGMARKNET prices are temporarily unavailable. Please try again later.') from error
    except (URLError, TimeoutError, OSError, ValueError) as error:
        raise MarketError('AGMARKNET prices are temporarily unavailable. Please try again later.') from error


def options():
    global _filter_cache, _filter_cached_at
    with _filter_lock:
        if _filter_cache is not None and time.monotonic() - _filter_cached_at < 3600:
            return _filter_cache
        body = _read_json('daily-price-arrival/filters')
        if not body.get('status') or not isinstance(body.get('data'), dict):
            raise MarketError('AGMARKNET market lists are temporarily unavailable.')
        data = body['data']
        states = [{'id': row['state_id'], 'name': row['state_name'].strip()}
                  for row in data.get('state_data', [])
                  if isinstance(row.get('state_id'), int) and row['state_id'] < 100000]
        commodities = [{'id': row['cmdt_id'], 'name': row['cmdt_name'].strip()}
                       for row in data.get('cmdt_data', [])
                       if isinstance(row.get('cmdt_id'), int) and row['cmdt_id'] < 100000]
        markets = [{'id': row['id'], 'name': row['mkt_name'].strip(), 'state_id': row['state_id']}
                   for row in data.get('market_data', [])
                   if isinstance(row.get('id'), int) and row['id'] < 100000
                   and isinstance(row.get('state_id'), int)]
        if not states or not commodities or not markets:
            raise MarketError('AGMARKNET market lists are incomplete.')
        _filter_cache = {'states': states, 'commodities': commodities, 'markets': markets}
        _filter_cached_at = time.monotonic()
        return _filter_cache


def prices(state_id: int, market_id: int, commodity_id: int):
    listing = options()
    state = next((row for row in listing['states'] if row['id'] == state_id), None)
    market = next((row for row in listing['markets'] if row['id'] == market_id and row['state_id'] == state_id), None)
    commodity = next((row for row in listing['commodities'] if row['id'] == commodity_id), None)
    if not state or not market or not commodity:
        raise MarketInputError('Choose a listed state, mandi, and commodity.')
    query = urlencode({'marketId': market_id, 'stateId': state_id,
                       'commodityId': commodity_id, 'includeExcel': 'false'})
    body = _read_json('prices-and-arrivals/market-price/lastweek?' + query, allow_not_found=True)
    if not body.get('success') or not isinstance(body.get('data'), list):
        raise MarketError('AGMARKNET did not return a valid price report.')
    date_keys = []
    for column in body.get('columns', []):
        key = column.get('key', '')
        try:
            date.fromisoformat(key)
            date_keys.append(key)
        except (ValueError, TypeError):
            continue
    date_keys.sort(reverse=True)
    rows = []
    for row in body['data']:
        history = []
        for day in date_keys:
            value = row.get(day)
            if isinstance(value, (int, float)) and not isinstance(value, bool) and value > 0:
                history.append({'date': day, 'modal_price': value})
        if history:
            rows.append({'variety': str(row.get('variety') or commodity['name']),
                         'unit': str(row.get('unitOfPrice') or 'Rs./Quintal'),
                         'date': history[0]['date'], 'modal_price': history[0]['modal_price'],
                         'history': history})
    rows.sort(key=lambda row: row['date'], reverse=True)
    return {'source': 'AGMARKNET, Directorate of Marketing & Inspection',
            'source_url': SOURCE_URL,
            'fetched_at': datetime.now(timezone.utc).isoformat(),
            'state': state['name'], 'market': market['name'], 'commodity': commodity['name'],
            'latest_reported_date': max((row['date'] for row in rows), default=None),
            'prices': rows}
