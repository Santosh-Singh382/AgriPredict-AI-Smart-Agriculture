"""Unit tests for the data.gov.in client (mocked API responses only)."""

import json

import httpx
import pytest

from app.pipeline.source import (
    DataGovAuthError,
    DataGovClient,
    download_resource,
)


def _record(i):
    return {
        "state": "Maharashtra",
        "district": "Pune",
        "market": "Moshi APMC",
        "commodity": "Onion",
        "variety": "Other",
        "grade": "FAQ",
        "arrival_date": "09/08/2026",
        "min_price": 2200,
        "max_price": 2600,
        "modal_price": 2400,
        "_i": i,
    }


def _envelope(total, offset, limit, cap):
    n = max(0, min(limit, cap, total - offset))
    records = [_record(offset + i) for i in range(n)]
    return {"total": total, "count": n, "limit": limit, "offset": offset, "records": records}


def _client(handler, **kwargs):
    transport = httpx.MockTransport(handler)
    return DataGovClient(
        api_key="test-key",
        resource_id="test-resource",
        max_retries=5,
        rate_delay=0.0,
        transport=transport,
        **kwargs,
    )


def test_client_sends_user_agent():
    """The tyk gateway stalls clients that send no User-Agent, so the client
    must always attach one to every request."""

    def handler(request):
        assert request.headers.get("user-agent"), "request is missing a User-Agent"
        return httpx.Response(200, json=_envelope(0, 0, 1, 1))

    client = _client(handler)
    try:
        client.get_total()
    finally:
        client.close()


def test_pagination_respects_per_request_cap(tmp_path):
    """With a 10-record cap and 25 records, the client must page to the end."""
    offsets = []
    total = 25
    cap = 10

    def handler(request):
        params = request.url.params
        offset = int(params.get("offset", 0))
        limit = int(params.get("limit", 0))
        offsets.append(offset)
        return httpx.Response(200, json=_envelope(total, offset, limit, cap))

    client = _client(handler)
    try:
        fetched, pages, got_total = download_resource(
            client, tmp_path, mode="full", state=None, page_size=500, rate_delay=0.0
        )
    finally:
        client.close()

    assert got_total == 25
    assert fetched == 25
    # [0] is the total-probe request; the remaining offsets page to the end.
    assert offsets == [0, 0, 10, 20]
    assert sorted(p.name for p in tmp_path.glob("page_*.json")) == [
        "page_000000.json",
        "page_000010.json",
        "page_000020.json",
    ]


def test_full_redownloads_and_incremental_resumes(tmp_path):
    total = 25
    cap = 10
    downloads = {"n": 0}

    def handler(request):
        params = request.url.params
        offset = int(params.get("offset", 0))
        limit = int(params.get("limit", 0))
        downloads["n"] += 1
        return httpx.Response(200, json=_envelope(total, offset, limit, cap))

    client = _client(handler)
    try:
        f1, _, _ = download_resource(client, tmp_path, "full", page_size=500, rate_delay=0.0)
        first_downloads = downloads["n"]
        f2, _, _ = download_resource(client, tmp_path, "incremental", page_size=500, rate_delay=0.0)
        # Incremental must not re-download pages that already exist.
        assert downloads["n"] == first_downloads
        assert f1 == f2 == 25
    finally:
        client.close()


def test_retry_on_500_then_success(tmp_path):
    total = 12
    cap = 10
    calls = {"500": 0}

    def handler(request):
        params = request.url.params
        offset = int(params.get("offset", 0))
        limit = int(params.get("limit", 0))
        if offset == 0 and calls["500"] < 2:
            calls["500"] += 1
            return httpx.Response(500, json={"status": "error"})
        return httpx.Response(200, json=_envelope(total, offset, limit, cap))

    client = _client(handler)
    try:
        fetched, pages, _ = download_resource(client, tmp_path, "full", page_size=500, rate_delay=0.0)
    finally:
        client.close()

    assert calls["500"] == 2
    assert fetched == 12
    assert pages == 2


def test_retry_on_429_then_success(tmp_path):
    total = 5
    cap = 5

    def handler(request):
        params = request.url.params
        offset = int(params.get("offset", 0))
        limit = int(params.get("limit", 0))
        return httpx.Response(200, json=_envelope(total, offset, limit, cap))

    calls = {"429": 0}

    def rate_limited_first(request):
        if calls["429"] == 0:
            calls["429"] += 1
            return httpx.Response(429, headers={"Retry-After": "0"}, json={})
        return handler(request)

    client = _client(rate_limited_first)
    try:
        fetched, _, _ = download_resource(client, tmp_path, "full", page_size=500, rate_delay=0.0)
    finally:
        client.close()

    assert calls["429"] == 1
    assert fetched == 5


def test_auth_error_raises(tmp_path):
    def handler(request):
        return httpx.Response(403, json={"status": "error"})

    client = _client(handler)
    try:
        with pytest.raises(DataGovAuthError):
            download_resource(client, tmp_path, "full", page_size=500, rate_delay=0.0)
    finally:
        client.close()


def test_malformed_json_then_success(tmp_path):
    total = 5
    cap = 5
    calls = {"bad": 0}

    def handler(request):
        params = request.url.params
        offset = int(params.get("offset", 0))
        limit = int(params.get("limit", 0))
        if offset == 0 and calls["bad"] < 2:
            calls["bad"] += 1
            return httpx.Response(200, text="<html>not json</html>")
        return httpx.Response(200, json=_envelope(total, offset, limit, cap))

    client = _client(handler)
    try:
        fetched, _, _ = download_resource(client, tmp_path, "full", page_size=500, rate_delay=0.0)
    finally:
        client.close()

    assert calls["bad"] == 2
    assert fetched == 5


def test_missing_api_key_raises():
    with pytest.raises(DataGovAuthError):
        DataGovClient(api_key="", resource_id="x", transport=httpx.MockTransport(lambda r: None))


def test_state_filter_passed_to_api():
    seen = {}

    def handler(request):
        seen["state"] = request.url.params.get("filters[state.keyword]")
        return httpx.Response(200, json=_envelope(2, 0, 1, 1))

    client = _client(handler)
    try:
        client.get_total(state="Maharashtra")
    finally:
        client.close()
    assert seen["state"] == "Maharashtra"


def test_raw_pages_are_valid_json(tmp_path):
    total = 3
    cap = 3

    def handler(request):
        params = request.url.params
        offset = int(params.get("offset", 0))
        limit = int(params.get("limit", 0))
        return httpx.Response(200, json=_envelope(total, offset, limit, cap))

    client = _client(handler)
    try:
        download_resource(client, tmp_path, "full", page_size=500, rate_delay=0.0)
    finally:
        client.close()

    with open(tmp_path / "page_000000.json", "r", encoding="utf-8") as fh:
        data = json.load(fh)
    assert data["total"] == 3
    assert len(data["records"]) == 3
