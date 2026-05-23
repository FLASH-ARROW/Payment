import uuid
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..ai.engine import (
    generate_insights, get_financial_personality, get_spending_predictions,
    get_savings_advice, get_risk_score
)
from ..schemas import AIInsightOut
from .wallet import _suggest_category

router = APIRouter()


@router.get("/insights")
def get_insights(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> List[AIInsightOut]:
    raw_insights = generate_insights(db, current_user.id)

    db.query(models.AIInsight).filter(
        models.AIInsight.user_id == current_user.id
    ).delete()

    for ins in raw_insights:
        record = models.AIInsight(
            id=ins["id"],
            user_id=current_user.id,
            type=ins["type"],
            message=ins["message"],
            detail=ins.get("detail"),
            severity=ins["severity"],
            category=ins.get("category"),
            impact_amount=ins.get("impact_amount"),
            is_read=False,
        )
        db.add(record)
    db.commit()

    records = db.query(models.AIInsight).filter(
        models.AIInsight.user_id == current_user.id
    ).all()
    return [AIInsightOut.model_validate(r) for r in records]


class SuggestCategoryRequest(BaseModel):
    description: str
    merchant: Optional[str] = None
    amount: Optional[float] = None


@router.post("/suggest-category")
def suggest_category(
    req: SuggestCategoryRequest,
    current_user: models.User = Depends(get_current_user),
):
    category = _suggest_category(req.description, req.merchant)
    return {
        "category": category,
        "confidence": 0.85,
        "reason": f"Based on description '{req.description}' and merchant patterns",
    }


@router.get("/personality")
def personality(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_financial_personality(db, current_user.id)


@router.get("/predictions")
def predictions(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_spending_predictions(db, current_user.id)


@router.get("/savings-advice")
def savings_advice(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_savings_advice(db, current_user.id)


@router.get("/risk-score")
def risk_score(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_risk_score(db, current_user.id)
