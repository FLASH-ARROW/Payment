from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import Optional
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..ai.engine import (
    get_analytics_overview, get_spending_analytics,
    get_spending_heatmap, get_monthly_comparison,
    get_recurring_transactions,
)

router = APIRouter()


@router.get("/overview")
def overview(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_analytics_overview(db, current_user.id)


@router.get("/spending")
def spending(
    period: str = Query("month"),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_spending_analytics(db, current_user.id, period)


@router.get("/heatmap")
def heatmap(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_spending_heatmap(db, current_user.id)


@router.get("/comparison")
def comparison(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_monthly_comparison(db, current_user.id)


@router.get("/recurring")
def recurring(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_recurring_transactions(db, current_user.id)
