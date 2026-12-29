from __future__ import annotations

import os
from pathlib import Path
from typing import Any, cast, get_args

import yaml  # type: ignore[import-untyped]  # PyYAML does not ship typing metadata.
from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.models import AssetConfig, AssetType, GroupCategory, GroupConfig, ProviderName

MACRO_TAPE_GROUP_NAME = "MACRO_TAPE"
CRYPTO_GROUP_NAME = "HYPERLIQUID_NEW_CRYPTO"
XYZ_GROUP_NAME = "HYPERLIQUID_NEW_XYZ"
AUTO_GROUP_NAMES = frozenset({CRYPTO_GROUP_NAME, XYZ_GROUP_NAME})
RESERVED_GROUP_NAMES = frozenset({MACRO_TAPE_GROUP_NAME, *AUTO_GROUP_NAMES})


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    # Mutation and backup endpoints stay disabled until a token is configured.
    # Local open-mode requires an explicit opt-in; an omitted secret never fails open.
    edit_token: str = ""
    # Optional private read access; an empty pair retains public read access.
    read_username: str = ""
    read_password: str = ""
    allow_unsafe_edits: bool = False
    database_path: Path = Path("./data/market_board.sqlite3")
    # The repo seed warms daily-board metrics on first boot in any fresh
    # environment; existing runtime databases are never overwritten.
    database_seed_path: Path = Path("./config/market_board_seed.sqlite3")
    watchlist_path: Path = Path("./data/watchlists.yaml")
    watchlist_seed_path: Path = Path("./config/watchlists.yaml")
    quote_poll_seconds: int = Field(default=10, ge=5)
    history_refresh_seconds: int = Field(default=3600, ge=300)
    crypto_etf_flow_cache_seconds: int = Field(default=900, ge=60)
    hyperliquid_discovery_seconds: int = Field(default=300, ge=60, le=86_400)
    hyperliquid_discovery_group_limit: int = Field(default=25, ge=1, le=100)
    marketdata_token: str = ""
    marketdata_base_url: str = "https://api.marketdata.app"
    options_cache_seconds: int = Field(default=60, ge=15, le=900)
    computeprices_api_key: str = ""
    # SEC fair-access policy requires a descriptive User-Agent with a contact
    # address; the neocloud financing tracker sends it to data.sec.gov.
    sec_user_agent: str = "SectorTracker/0.1 (+AI market dashboard) contact@example.com"
    # TradingView economic-calendar enrichment for the Key Dates rail:
    # base cache TTL (drops to ~20s around scheduled releases) and the
    # comma-separated country filter sent to the calendar endpoint.
    econ_calendar_cache_seconds: int = Field(default=300, ge=30)
    econ_calendar_countries: str = "US,EU,DE,GB,JP,CN,CA,AU,NZ"
    # Public Telegram channels for the live news drawer, comma-separated
    # t.me handles. Polled every news_poll_seconds and pushed over the WS.
    news_telegram_channels: str = (
        "marketfeed,RetardFrens,tradehaven,AGGRNEWSWIRE,WalterBloomberg,"
        "StablewatchNews,cookiesreads,real_DonaldJTrump,ahboyashreads,thekobeissiletter"
    )
    news_poll_seconds: int = Field(default=15, ge=5)
    fortuna_api_key: str = ""
    fortuna_base_url: str = "https://social-api.fortuna.cc"
    fortuna_cache_seconds: int = Field(default=600, ge=60, le=86_400)
    enable_background_tasks: bool = True

    @field_validator("watchlist_path", mode="before")
    @classmethod
    def migrate_legacy_watchlist_path(cls, value: Any) -> Any:
        if Path(value) == Path("config/watchlists.yaml"):
            return Path("data/watchlists.yaml")
        return value

    @model_validator(mode="after")
    def validate_read_credentials(self) -> Settings:
        if bool(self.read_username) != bool(self.read_password):
            raise ValueError(
                "READ_USERNAME and READ_PASSWORD must both be configured or both empty"
            )
        if ":" in self.read_username:
            raise ValueError("READ_USERNAME must not contain ':' (HTTP Basic credential separator)")
        return self

    @property
    def news_channels(self) -> list[str]:
        return [
            channel.strip().lstrip("@")
            for channel in self.news_telegram_channels.split(",")
            if channel.strip()
        ]


def load_watchlists(path: Path) -> list[GroupConfig]:
    raw = yaml.safe_load(path.read_text(encoding="utf-8"))
    if not isinstance(raw, dict) or "groups" not in raw:
        raise ValueError("watchlist YAML must contain top-level 'groups'")
    if not isinstance(raw["groups"], list):
        raise ValueError("watchlist YAML 'groups' must be a list")

    groups: list[GroupConfig] = []
    for group_raw in raw["groups"]:
        if not isinstance(group_raw, dict):
            raise ValueError("each group must be a mapping")
        assets_raw = group_raw.get("assets", [])
        if not isinstance(assets_raw, list):
            raise ValueError(f"group {group_raw.get('name', '<unknown>')} assets must be a list")
        group_name = str(group_raw.get("name", "<unknown>"))
        assets = [_parse_asset(asset_raw, group_name) for asset_raw in assets_raw]
        category_raw = group_raw.get("category")
        if category_raw is not None and category_raw not in get_args(GroupCategory):
            raise ValueError(f"group {group_name}: unknown category {category_raw!r}")
        groups.append(
            GroupConfig(
                name=str(group_raw["name"]),
                assets=assets,
                category=cast(GroupCategory | None, category_raw),
            )
        )
    validate_watchlist_identities(groups)
    return groups


def save_watchlists(path: Path, groups: list[GroupConfig]) -> None:
    validate_watchlist_identities(groups)

    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "groups": [
            {
                "name": group.name,
                **({"category": group.category} if group.category else {}),
                "assets": [
                    {
                        key: value
                        for key, value in {
                            "symbol": asset.symbol,
                            "type": asset.type,
                            "source": asset.source,
                            "exchange": asset.exchange,
                            "name": asset.name,
                        }.items()
                        if value is not None
                    }
                    for asset in group.assets
                ],
            }
            for group in groups
        ]
    }
    # Write-then-rename: a crash mid-write must never leave a truncated
    # watchlist YAML behind (os.replace is atomic on the same filesystem).
    tmp_path = path.with_name(path.name + ".tmp")
    tmp_path.write_text(yaml.safe_dump(payload, sort_keys=False), encoding="utf-8")
    os.replace(tmp_path, path)


def validate_watchlist_identities(groups: list[GroupConfig]) -> None:
    """A symbol may repeat across groups only with identical quote semantics."""
    seen: dict[str, tuple[AssetType, ProviderName, str | None]] = {}
    for group in groups:
        for asset in group.assets:
            identity = (
                asset.type,
                asset.source,
                asset.exchange.upper() if asset.exchange else None,
            )
            previous = seen.setdefault(asset.symbol, identity)
            if previous != identity:
                raise ValueError(
                    f"symbol {asset.symbol} has conflicting type/source/exchange configurations"
                )


def find_group(groups: list[GroupConfig], name: str) -> GroupConfig | None:
    wanted = _normalize_group_name(name)
    for group in groups:
        if _normalize_group_name(group.name) == wanted:
            return group
    return None


def _parse_asset(raw: dict[str, Any], group: str) -> AssetConfig:
    if not isinstance(raw, dict):
        raise ValueError("asset entries must be mappings")
    symbol = str(raw["symbol"]).upper()
    # cast() was a no-op here: a hand-edited YAML with e.g. source: binance
    # parsed fine and then silently never quoted. Check the Literal values.
    asset_type_raw = raw.get("type")
    if asset_type_raw not in get_args(AssetType):
        raise ValueError(f"group {group} asset {symbol}: unknown type {asset_type_raw!r}")
    asset_type = cast(AssetType, asset_type_raw)
    source_raw = raw.get("source")
    if source_raw not in get_args(ProviderName):
        raise ValueError(f"group {group} asset {symbol}: unknown source {source_raw!r}")
    source = cast(ProviderName, source_raw)
    return AssetConfig(
        symbol=symbol,
        type=asset_type,
        source=source,
        exchange=str(raw["exchange"]) if raw.get("exchange") else None,
        name=str(raw["name"]) if raw.get("name") else None,
    )


def _normalize_group_name(name: str) -> str:
    return " ".join(name.strip().split()).casefold()
