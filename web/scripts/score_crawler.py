#!/usr/bin/env python3
"""
Legal score crawler for the Next.js app.

The crawler intentionally targets public-domain or source-authorized score
sources. It always emits a small local seed set, so the app has at least one
downloadable item even when external sites are slow, blocked, or rate-limited.
"""

from __future__ import annotations

import argparse
import hashlib
import html.parser
import json
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, asdict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable


WEB_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUTPUT = WEB_ROOT / "data" / "crawler_scores.json"
DEFAULT_QUERIES = [
    "Canon in D",
    "Fur Elise",
    "Minuet in G",
    "Mozart K545",
    "Bach Prelude",
    "Twinkle Twinkle Little Star",
]
DIRECT_FILE_RE = re.compile(r"\.(pdf|musicxml|xml|mxl|mid|midi)(?:$|[?#])", re.I)


@dataclass
class ScoreRecord:
    id: str
    title: str
    artist: str
    source: str
    sourceScoreId: str
    officialPageUrl: str
    format: str
    quality: str
    price: int
    currency: str
    license: str
    downloadable: bool
    copyrightNotice: str
    updatedAt: str
    previewUrl: str | None = None
    downloadUrl: str | None = None
    rightsScope: str | None = None
    territory: list[str] | None = None
    usageConstraints: list[str] | None = None
    providerHealth: str = "healthy"
    hasMusicXml: bool = False
    sourceSha: str | None = None
    canGenerateFrom: str = "none"


class LinkCollector(html.parser.HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self._href: str | None = None
        self._text: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag.lower() == "a":
            attr_map = dict(attrs)
            self._href = attr_map.get("href")
            self._text = []

    def handle_data(self, data: str) -> None:
        if self._href:
            self._text.append(data)

    def handle_endtag(self, tag: str) -> None:
        if tag.lower() == "a" and self._href:
            text = " ".join(part.strip() for part in self._text if part.strip())
            self.links.append((self._href, text))
            self._href = None
            self._text = []


class HttpClient:
    def __init__(self, timeout: float, retries: int) -> None:
        self.timeout = timeout
        self.retries = retries
        self.headers = {
            "User-Agent": "ScoreCrawler/1.0 (+local development; legal public-domain index)",
            "Accept": "application/json,text/html,application/xml;q=0.9,*/*;q=0.8",
        }

    def fetch_bytes(self, url: str) -> bytes:
        last_error: Exception | None = None
        for attempt in range(self.retries + 1):
            request = urllib.request.Request(url, headers=self.headers)
            try:
                with urllib.request.urlopen(request, timeout=self.timeout) as response:
                    return response.read()
            except urllib.error.HTTPError as error:
                last_error = error
                if error.code not in {408, 429, 500, 502, 503, 504}:
                    break
            except (TimeoutError, urllib.error.URLError) as error:
                last_error = error
            if attempt < self.retries:
                time.sleep(0.35 * (2**attempt))
        raise RuntimeError(f"fetch failed for {url}: {last_error}")

    def fetch_text(self, url: str) -> str:
        return self.fetch_bytes(url).decode("utf-8", errors="replace")

    def fetch_json(self, url: str) -> Any:
        return json.loads(self.fetch_text(url))


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def slug(value: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9]+", "-", value).strip("-").lower()
    return cleaned or "score"


def stable_id(prefix: str, *parts: str) -> str:
    digest = hashlib.sha1("::".join(parts).encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def file_format(url: str) -> tuple[str, bool, str]:
    lower = urllib.parse.urlparse(url).path.lower()
    if lower.endswith((".musicxml", ".xml", ".mxl")):
        return "musicxml", True, "musicxml"
    if lower.endswith((".mid", ".midi")):
        return "midi", False, "none"
    return "pdf", False, "none"


def title_from_url(url: str, fallback: str) -> str:
    name = Path(urllib.parse.urlparse(url).path).name
    if not name:
        return fallback
    title = re.sub(r"\.[^.]+$", "", name)
    title = re.sub(r"[-_]+", " ", title).strip()
    return title or fallback


def make_record(
    *,
    prefix: str,
    title: str,
    artist: str,
    source: str,
    official_url: str,
    download_url: str | None,
    license_type: str,
    notice: str,
    rights_scope: str,
    constraints: list[str],
    health: str = "healthy",
) -> ScoreRecord:
    fmt, has_musicxml, can_generate = file_format(download_url or official_url)
    score_id = stable_id(prefix, title, artist, download_url or official_url)
    return ScoreRecord(
        id=score_id,
        title=title,
        artist=artist,
        source=source,
        sourceScoreId=score_id,
        previewUrl=download_url,
        downloadUrl=download_url,
        officialPageUrl=official_url,
        format=fmt,
        quality="hd",
        price=0,
        currency="USD",
        license=license_type,
        downloadable=bool(download_url),
        copyrightNotice=notice,
        rightsScope=rights_scope,
        territory=["GLOBAL"],
        usageConstraints=constraints,
        providerHealth=health,
        updatedAt=now_iso(),
        hasMusicXml=has_musicxml,
        sourceSha=hashlib.sha1((download_url or official_url).encode("utf-8")).hexdigest()[:16],
        canGenerateFrom=can_generate,
    )


def seed_records() -> list[ScoreRecord]:
    public_notice = "Public-domain or locally authored legal seed for reliable testing."
    return [
        make_record(
            prefix="python-local",
            title="Twinkle Twinkle Little Star",
            artist="Traditional",
            source="Python Crawler Seed",
            official_url="/crawler-seeds/twinkle-twinkle.musicxml",
            download_url="/crawler-seeds/twinkle-twinkle.musicxml",
            license_type="public_domain",
            notice=public_notice,
            rights_scope="Public domain melody / local MusicXML seed",
            constraints=["Safe fallback item for development and smoke tests"],
        ),
        make_record(
            prefix="python-mutopia",
            title="Canon in D",
            artist="Johann Pachelbel",
            source="Mutopia",
            official_url="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=5",
            download_url="https://www.mutopiaproject.org/ftp/PachelbelJ/CanonInD/CanonInD-a4.pdf",
            license_type="public_domain",
            notice="Mutopia distributes public-domain or freely licensed editions. Check source terms.",
            rights_scope="Public domain / Mutopia source terms",
            constraints=["Follow the source license on the Mutopia detail page"],
        ),
        make_record(
            prefix="python-mutopia",
            title="Fur Elise",
            artist="Ludwig van Beethoven",
            source="Mutopia",
            official_url="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=931",
            download_url="https://www.mutopiaproject.org/ftp/BeethovenLv/WoO59/fur_Elise_WoO59/fur_Elise_WoO59-a4.pdf",
            license_type="public_domain",
            notice="Mutopia distributes public-domain or freely licensed editions. Check source terms.",
            rights_scope="Public domain / Mutopia source terms",
            constraints=["Follow the source license on the Mutopia detail page"],
        ),
        make_record(
            prefix="python-mutopia",
            title="Minuet in G major, BWV Anh.114",
            artist="J.S. Bach",
            source="Mutopia",
            official_url="https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=695",
            download_url="https://www.mutopiaproject.org/ftp/BachJS/BWVAnh114/anna-magdalena-04/anna-magdalena-04-a4.pdf",
            license_type="public_domain",
            notice="Mutopia distributes public-domain or freely licensed editions. Check source terms.",
            rights_scope="Public domain / Mutopia source terms",
            constraints=["Follow the source license on the Mutopia detail page"],
        ),
    ]


def crawl_mutopia(client: HttpClient, query: str, limit: int) -> list[ScoreRecord]:
    params = urllib.parse.urlencode({"searchingfor": query, "only": "all"})
    url = f"https://www.mutopiaproject.org/cgibin/make-table.cgi?{params}"
    html = client.fetch_text(url)
    parser = LinkCollector()
    parser.feed(html)
    records: list[ScoreRecord] = []
    for href, label in parser.links:
        absolute = urllib.parse.urljoin(url, href)
        if not DIRECT_FILE_RE.search(absolute):
            continue
        title = label.strip() if label.strip() and len(label.strip()) > 3 else title_from_url(absolute, query)
        records.append(
            make_record(
                prefix="python-mutopia-crawl",
                title=title,
                artist="Unknown",
                source="Mutopia",
                official_url=url,
                download_url=absolute,
                license_type="public_domain",
                notice="Mutopia result. Verify the individual score license on the source page.",
                rights_scope="Public domain / Mutopia source terms",
                constraints=["Verify the source score page before redistribution"],
            )
        )
        if len(records) >= limit:
            break
    return records


def crawl_mediawiki_opensearch(
    client: HttpClient,
    *,
    endpoint: str,
    source: str,
    query: str,
    limit: int,
) -> list[ScoreRecord]:
    params = urllib.parse.urlencode(
        {
            "action": "opensearch",
            "search": query,
            "limit": str(limit),
            "namespace": "0",
            "format": "json",
        }
    )
    payload = client.fetch_json(f"{endpoint}?{params}")
    if not isinstance(payload, list) or len(payload) < 4:
        return []
    titles = payload[1] if isinstance(payload[1], list) else []
    descriptions = payload[2] if isinstance(payload[2], list) else []
    urls = payload[3] if isinstance(payload[3], list) else []
    records: list[ScoreRecord] = []
    for index, title in enumerate(titles[:limit]):
        if not isinstance(title, str):
            continue
        page_url = urls[index] if index < len(urls) and isinstance(urls[index], str) else endpoint
        desc = descriptions[index] if index < len(descriptions) and isinstance(descriptions[index], str) else ""
        records.append(
            make_record(
                prefix=f"python-{slug(source)}",
                title=title,
                artist=desc or "Unknown",
                source=source,
                official_url=page_url,
                download_url=None,
                license_type="public_domain",
                notice=f"{source} search result. Download only from files explicitly allowed by the source.",
                rights_scope="Public domain or source-authorized use",
                constraints=["Open the source page and follow its license and jurisdiction rules"],
                health="degraded",
            )
        )
    return records


def crawl_github_tree(client: HttpClient, repo: str, query: str, limit: int) -> list[ScoreRecord]:
    repo_url = f"https://api.github.com/repos/{repo}"
    repo_meta = client.fetch_json(repo_url)
    branch = repo_meta.get("default_branch", "main") if isinstance(repo_meta, dict) else "main"
    tree_url = f"https://api.github.com/repos/{repo}/git/trees/{urllib.parse.quote(branch)}?recursive=1"
    payload = client.fetch_json(tree_url)
    tree = payload.get("tree", []) if isinstance(payload, dict) else []
    query_norm = query.lower().replace(" ", "")
    records: list[ScoreRecord] = []
    for node in tree:
        if not isinstance(node, dict) or node.get("type") != "blob":
            continue
        path = str(node.get("path", ""))
        if not DIRECT_FILE_RE.search(path):
            continue
        normalized_path = path.lower().replace(" ", "")
        if query_norm and query_norm not in normalized_path and len(records) >= 1:
            continue
        raw_url = f"https://raw.githubusercontent.com/{repo}/{branch}/{urllib.parse.quote(path)}"
        title = title_from_url(path, query)
        records.append(
            make_record(
                prefix="python-github",
                title=title,
                artist=path.split("/")[0].replace("_", " ") if "/" in path else "Unknown",
                source="GitHub Public Corpus",
                official_url=f"https://github.com/{repo}/blob/{branch}/{urllib.parse.quote(path)}",
                download_url=raw_url,
                license_type="public_domain",
                notice="GitHub corpus result. License follows repository and score-level declarations.",
                rights_scope="Repository-declared license only",
                constraints=["Audit repository license before commercial use"],
            )
        )
        if len(records) >= limit:
            break
    return records


def crawl_internet_archive(client: HttpClient, query: str, limit: int) -> list[ScoreRecord]:
    search = urllib.parse.urlencode(
        {
            "q": f'title:("{query}") AND mediatype:(texts)',
            "fl[]": ["identifier", "title", "creator", "licenseurl"],
            "rows": str(limit),
            "output": "json",
        },
        doseq=True,
    )
    payload = client.fetch_json(f"https://archive.org/advancedsearch.php?{search}")
    docs = payload.get("response", {}).get("docs", []) if isinstance(payload, dict) else []
    records: list[ScoreRecord] = []
    for doc in docs:
        if not isinstance(doc, dict):
            continue
        identifier = str(doc.get("identifier", ""))
        if not identifier:
            continue
        license_url = str(doc.get("licenseurl", ""))
        allows_download = "creativecommons.org" in license_url or "publicdomain" in license_url.lower()
        download_url = None
        if allows_download:
            try:
                meta = client.fetch_json(f"https://archive.org/metadata/{urllib.parse.quote(identifier)}")
                files = meta.get("files", []) if isinstance(meta, dict) else []
                for file_info in files:
                    name = str(file_info.get("name", "")) if isinstance(file_info, dict) else ""
                    if name.lower().endswith(".pdf"):
                        download_url = f"https://archive.org/download/{identifier}/{urllib.parse.quote(name)}"
                        break
            except Exception:
                download_url = None
        title = str(doc.get("title") or query)
        creator = doc.get("creator")
        artist = creator[0] if isinstance(creator, list) and creator else str(creator or "Unknown")
        records.append(
            make_record(
                prefix="python-archive",
                title=title,
                artist=artist,
                source="Internet Archive",
                official_url=f"https://archive.org/details/{identifier}",
                download_url=download_url,
                license_type="public_domain" if allows_download else "official_free",
                notice="Internet Archive result. Direct download is enabled only when the metadata exposes a public license.",
                rights_scope="Public license metadata required for redistribution",
                constraints=["Verify item metadata and local copyright rules"],
                health="healthy" if download_url else "degraded",
            )
        )
    return records


def dedupe(records: Iterable[ScoreRecord]) -> list[ScoreRecord]:
    seen: set[str] = set()
    output: list[ScoreRecord] = []
    for record in records:
        key = f"{record.title.lower()}::{record.artist.lower()}::{record.downloadUrl or record.officialPageUrl}"
        if key in seen:
            continue
        seen.add(key)
        output.append(record)
    return output


def run(args: argparse.Namespace) -> dict[str, Any]:
    client = HttpClient(timeout=args.timeout, retries=args.retries)
    records: list[ScoreRecord] = seed_records()
    errors: list[dict[str, str]] = []

    if not args.seed_only:
        for query in args.query:
            for name, crawler in [
                ("mutopia", lambda: crawl_mutopia(client, query, args.per_source_limit)),
                (
                    "imslp",
                    lambda: crawl_mediawiki_opensearch(
                        client,
                        endpoint="https://imslp.org/w/api.php",
                        source="IMSLP",
                        query=query,
                        limit=args.per_source_limit,
                    ),
                ),
                (
                    "cpdl",
                    lambda: crawl_mediawiki_opensearch(
                        client,
                        endpoint="https://www.cpdl.org/wiki/api.php",
                        source="CPDL",
                        query=query,
                        limit=args.per_source_limit,
                    ),
                ),
                ("github-openscore-lieder", lambda: crawl_github_tree(client, "OpenScore/Lieder", query, args.per_source_limit)),
                ("internet-archive", lambda: crawl_internet_archive(client, query, args.per_source_limit)),
            ]:
                try:
                    records.extend(crawler())
                except Exception as error:
                    errors.append({"source": name, "query": query, "error": str(error)})

    output_records = dedupe(records)
    payload = {
        "generatedAt": now_iso(),
        "sourceCount": len({record.source for record in output_records}),
        "itemCount": len(output_records),
        "items": [asdict(record) for record in output_records],
        "errors": errors[:50],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    return payload


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Crawl legal public-domain score sources.")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--query", action="append", default=None, help="Search query. Can be repeated.")
    parser.add_argument("--per-source-limit", type=int, default=5)
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--retries", type=int, default=2)
    parser.add_argument("--seed-only", action="store_true", help="Only write local/direct seed records.")
    args = parser.parse_args()
    args.query = args.query or DEFAULT_QUERIES
    return args


if __name__ == "__main__":
    result = run(parse_args())
    print(
        f"Wrote {result['itemCount']} score records from {result['sourceCount']} sources "
        f"to {DEFAULT_OUTPUT.relative_to(WEB_ROOT)}"
    )
