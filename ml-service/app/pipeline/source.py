"""data.gov.in API client and resumable page downloader.

Verified against the live resource (id 9ef84268-d588-465a-a308-a864a43d0070):

    GET https://api.data.gov.in/resource/<id>?api-key=...&format=json
        &limit=<N>&offset=<M>[&filters[state.keyword]=<State>]

    Response envelope: { total, count, limit, offset, records: [...] }

The publicly documented sample API key is capped at 10 records per request;
registered keys allow more (the resource swagger lists a max limit of 1000).
The downloader adapts to whatever cap the key has by shrinking the page size
when the server returns fewer records than requested while more remain.

The API key is only ever used in the HTTP request - it is never logged or
written to any output file.
"""

from __future__ import annotations

import json
import logging
import time
from pathlib import Path

import httpx

logger = logging.getLogger("pipeline.source")


class DataGovAPIError(Exception):
    """A non-transient API error."""


class DataGovAuthError(DataGovAPIError):
    """The API key was rejected (HTTP 401/403)."""


class DataGovRateLimitError(DataGovAPIError):
    """The API rate limit was hit repeatedly."""


class DataGovClient:
    def __init__(
        self,
        api_key,
        resource_id,
        base_url="https://api.data.gov.in/resource",
        timeout=30.0,
        max_retries=5,
        rate_delay=0.4,
        transport=None,
    ):
        if not api_key:
            raise DataGovAuthError(
                "DATA_GOV_API_KEY is not set. Register a free API key at "
                "https://data.gov.in and add it to ml-service/.env."
            )
        self.api_key = api_key
        self.resource_id = resource_id
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self.max_retries = max_retries
        self.rate_delay = rate_delay
        self._client = httpx.Client(
            timeout=timeout,
            # The tyk gateway that fronts the API stalls connections from
            # clients that send no User-Agent (ReadTimeout), so one is required.
            headers={"Accept": "application/json", "User-Agent": "AgriPredict-ML/1.0"},
            transport=transport,
        )

    def _url(self):
        return f"{self.base_url}/{self.resource_id}"

    def fetch_page(self, offset, limit, state=None):
        """Fetch one page. Returns the parsed JSON envelope or raises."""
        params = {
            "api-key": self.api_key,
            "format": "json",
            "offset": offset,
            "limit": limit,
        }
        if state:
            params["filters[state.keyword]"] = state

        last_error = None
        for attempt in range(1, self.max_retries + 1):
            if attempt > 1:
                backoff = min(2 ** attempt, 60)
                logger.warning(
                    "Retry %d/%d for offset=%d after %.1fs",
                    attempt, self.max_retries, offset, backoff,
                )
                time.sleep(backoff)
            try:
                resp = self._client.get(self._url(), params=params)
            except httpx.HTTPError as exc:
                last_error = exc
                logger.warning("Network error offset=%d: %s", offset, exc)
                continue

            if resp.status_code == 429:
                retry_after = resp.headers.get("Retry-After")
                try:
                    delay = float(retry_after)
                except (TypeError, ValueError):
                    delay = self.rate_delay * (attempt + 1) * 2
                logger.warning("Rate limited (429) offset=%d; waiting %.1fs", offset, delay)
                time.sleep(delay)
                last_error = DataGovRateLimitError(
                    f"rate limited at offset={offset} (attempt {attempt})"
                )
                continue

            if resp.status_code in (401, 403):
                raise DataGovAuthError(
                    f"API key rejected (HTTP {resp.status_code}). Check DATA_GOV_API_KEY."
                )

            if resp.status_code >= 500:
                last_error = DataGovAPIError(
                    f"server error HTTP {resp.status_code} at offset={offset}"
                )
                logger.warning(str(last_error))
                continue

            if resp.status_code == 200:
                try:
                    return resp.json()
                except Exception as exc:
                    last_error = exc
                    logger.warning("Malformed JSON at offset=%d: %s", offset, exc)
                    continue

            last_error = DataGovAPIError(
                f"unexpected HTTP {resp.status_code} at offset={offset}"
            )
            logger.warning(str(last_error))

        raise DataGovAPIError(
            f"offset={offset} failed after {self.max_retries} attempts: {last_error}"
        )

    def get_total(self, state=None):
        data = self.fetch_page(0, 1, state=state)
        try:
            return int(data.get("total") or 0)
        except (TypeError, ValueError):
            raise DataGovAPIError(f"missing total in API response: {data}")

    def close(self):
        self._client.close()


def write_page(run_dir, offset, data):
    run_dir.mkdir(parents=True, exist_ok=True)
    page_path = run_dir / f"page_{offset:06d}.json"
    with open(page_path, "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, indent=2)
    return page_path


def download_resource(
    client,
    run_dir,
    mode="full",
    state=None,
    page_size=500,
    rate_delay=0.4,
):
    """Download every page of the resource into `run_dir` (resumable).

    - full:      downloads every page (re-downloads existing pages).
    - incremental: skips pages already saved under `run_dir`, then imports
      once-only via the deterministic Mongo upsert.

    Returns (records_fetched, pages_saved, total).
    """
    run_dir = Path(run_dir)
    run_dir.mkdir(parents=True, exist_ok=True)

    # For incremental resumes, reuse the known total from the previous manifest
    # instead of issuing another probe request.
    total = None
    if mode == "incremental":
        manifest_path = run_dir / "manifest.json"
        if manifest_path.exists():
            try:
                with open(manifest_path, "r", encoding="utf-8") as fh:
                    total = int(json.load(fh).get("total") or 0)
            except (OSError, ValueError, TypeError):
                total = None
    if total is None:
        total = client.get_total(state=state)
    logger.info("Download start: total=%d state=%s mode=%s", total, state or "all", mode)

    offset = 0
    limit = page_size
    pages_saved = 0
    records_fetched = 0

    while offset < total:
        page_path = run_dir / f"page_{offset:06d}.json"

        if mode == "incremental" and page_path.exists():
            try:
                with open(page_path, "r", encoding="utf-8") as fh:
                    data = json.load(fh)
                recs = data.get("records") or []
                n = len(recs)
                if n and offset + n <= total:
                    if n < limit and offset + n < total:
                        limit = n
                    offset += n
                    records_fetched += n
                    pages_saved += 1
                    continue
            except (OSError, ValueError):
                logger.warning("Re-downloading corrupt page %s", page_path)

        data = client.fetch_page(offset, limit, state=state)
        recs = data.get("records") or []
        write_page(run_dir, offset, data)
        n = len(recs)
        pages_saved += 1
        records_fetched += n
        logger.info("Page offset=%d fetched=%d", offset, n)

        if n == 0:
            break
        if n < limit and offset + n < total:
            # The key caps records per request (sample key: 10). Shrink the page.
            limit = n
        offset += n
        if rate_delay > 0:
            time.sleep(rate_delay)

    manifest = {
        "resourceId": client.resource_id,
        "title": "Current Daily Price of Various Commodities from Various Markets (Mandi)",
        "source": "data.gov.in",
        "mode": mode,
        "stateFilter": state or "all",
        "total": total,
        "recordsFetched": records_fetched,
        "pagesSaved": pages_saved,
        "startedAt": None,
        "completedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
    }
    with open(run_dir / "manifest.json", "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=2)

    logger.info(
        "Download complete: pages=%d records=%d total=%d",
        pages_saved, records_fetched, total,
    )
    return records_fetched, pages_saved, total
