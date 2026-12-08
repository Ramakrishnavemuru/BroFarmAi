import unittest
from unittest.mock import patch

import market_prices


FILTERS = {'status': True, 'data': {
    'state_data': [{'state_id': 32, 'state_name': 'Telangana'}, {'state_id': 100000, 'state_name': 'All States'}],
    'cmdt_data': [{'cmdt_id': 65, 'cmdt_name': 'Tomato'}],
    'market_data': [{'id': 1868, 'mkt_name': 'Bowenpally APMC', 'state_id': 32},
                    {'id': 100002, 'mkt_name': 'All Markets', 'state_id': None}],
}}
REPORT = {'success': True, 'columns': [
    {'key': '2026-11-05'}, {'key': '2026-11-04'}, {'key': 'unitOfPrice'}],
    'data': [{'variety': 'Bowenpally APMC - Hybrid', '2026-11-05': 'NR',
              '2026-11-04': 2100, 'unitOfPrice': 'Rs./Quintal'},
             {'variety': 'Bowenpally APMC - Local', '2026-11-05': 1600,
              '2026-11-04': 2000, 'unitOfPrice': 'Rs./Quintal'},
             {'variety': 'Unknown', '2026-11-05': 'NR', '2026-11-04': 'NR'}]}


class MarketPricesTest(unittest.TestCase):
    def setUp(self):
        market_prices._filter_cache = None
        market_prices._filter_cached_at = 0

    def test_latest_reported_price_is_dated_and_not_reported_is_omitted(self):
        with patch.object(market_prices, '_read_json', side_effect=[FILTERS, REPORT]) as upstream:
            result = market_prices.prices(32, 1868, 65)
        self.assertEqual(result['latest_reported_date'], '2026-11-05')
        self.assertEqual(len(result['prices']), 2)
        self.assertEqual(result['prices'][0]['modal_price'], 1600)
        self.assertEqual(result['prices'][1]['date'], '2026-11-04')
        self.assertEqual(result['prices'][0]['unit'], 'Rs./Quintal')
        self.assertIn('stateId=32', upstream.call_args.args[0])

    def test_invalid_market_cannot_query_upstream_report(self):
        with patch.object(market_prices, '_read_json', return_value=FILTERS) as upstream:
            with self.assertRaises(market_prices.MarketInputError):
                market_prices.prices(32, 9999, 65)
        self.assertEqual(upstream.call_count, 1)


if __name__ == '__main__':
    unittest.main()
