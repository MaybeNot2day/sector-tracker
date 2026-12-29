"""Read-only AI and official-rate endpoints."""

from __future__ import annotations

from typing import cast

from fastapi import APIRouter, HTTPException, Query, Request

from app.services.ai_capex import AICapexError, AICapexService
from app.services.ai_data import AIDataError, AIDataService
from app.services.deribit_options import DeribitOptionsService
from app.services.fortuna import FortunaService
from app.services.gpu_compute import GPUComputeError, GPUComputeService
from app.services.macro_matrix import MacroMatrixService
from app.services.neocloud_finance import NeocloudFinanceError, NeocloudFinanceService
from app.services.options_calendar import options_calendar_payload
from app.services.sofr import SOFRError, SOFRService

router = APIRouter(prefix="/api")


@router.get("/ai/models")
async def ai_models(request: Request) -> dict[str, object]:
    try:
        service = cast(AIDataService, request.app.state.ai_data_service)
        return await service.get_models()
    except AIDataError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/ai/token-index")
async def ai_token_index(request: Request) -> dict[str, object]:
    try:
        service = cast(AIDataService, request.app.state.ai_data_service)
        return await service.get_token_index()
    except AIDataError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/ai/capex")
async def ai_capex(request: Request) -> dict[str, object]:
    try:
        service = cast(AICapexService, request.app.state.ai_capex_service)
        return await service.get_capex()
    except AICapexError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/ai/neoclouds")
async def ai_neoclouds(request: Request) -> dict[str, object]:
    try:
        service = cast(NeocloudFinanceService, request.app.state.neocloud_finance_service)
        return await service.get_financing()
    except NeocloudFinanceError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/ai/hardware")
async def ai_hardware(request: Request) -> dict[str, object]:
    try:
        service = cast(GPUComputeService, request.app.state.gpu_compute_service)
        return await service.get_hardware()
    except GPUComputeError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/sofr")
async def sofr(request: Request) -> dict[str, object]:
    try:
        service = cast(SOFRService, request.app.state.sofr_service)
        return await service.get_payload()
    except SOFRError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc


@router.get("/macro-matrix")
async def macro_matrix(request: Request) -> dict[str, object]:
    service = cast(MacroMatrixService, request.app.state.macro_matrix_service)
    return await service.get_matrix()


@router.get("/deribit-options")
async def deribit_options(
    request: Request,
    currency: str = Query(default="BTC"),
) -> dict[str, object]:
    service = cast(DeribitOptionsService, request.app.state.deribit_options_service)
    try:
        return await service.get_options(currency)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/options-calendar")
def options_calendar(
    months: int = Query(default=12, ge=1, le=24),
) -> dict[str, object]:
    return options_calendar_payload(months=months)


@router.get("/social/overview")
async def social_overview(
    request: Request,
    window: str = Query(default="24h"),
) -> dict[str, object]:
    service = cast(FortunaService, request.app.state.fortuna_service)
    return await service.get_overview(window=window)


@router.get("/social/symbol/{symbol}")
async def social_symbol(
    symbol: str,
    request: Request,
) -> dict[str, object]:
    service = cast(FortunaService, request.app.state.fortuna_service)
    return await service.get_symbol(symbol)
