import uuid
from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from typing import Optional, List
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..schemas import BudgetOut

router = APIRouter()


def _compute_budget_stats(budget: models.Budget, db: Session, user_id: str) -> BudgetOut:
    now = datetime.utcnow()
    if budget.period == "monthly":
        period_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        import calendar
        last_day = calendar.monthrange(now.year, now.month)[1]
        days_remaining = last_day - now.day
    else:  # weekly
        from datetime import timedelta
        weekday = now.weekday()
        period_start = (now - datetime(1970, 1, 1).replace(tzinfo=None).__class__(
            *(now.timetuple()[:3]))).replace(hour=0, minute=0, second=0, microsecond=0)
        period_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        period_start = period_start - __import__('datetime').timedelta(days=weekday)
        days_remaining = 6 - weekday

    spent = db.query(func.sum(models.Transaction.amount)).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
        models.Transaction.category.ilike(f"%{budget.category}%"),
        models.Transaction.created_at >= period_start,
    ).scalar() or 0.0

    utilization_pct = min((spent / budget.amount * 100) if budget.amount > 0 else 0, 100)
    is_exceeded = spent > budget.amount

    return BudgetOut(
        id=budget.id,
        category=budget.category,
        amount=budget.amount,
        spent=spent,
        period=budget.period,
        utilization_pct=utilization_pct,
        is_exceeded=is_exceeded,
        days_remaining=max(0, days_remaining),
    )


@router.get("")
def get_budgets(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> List[BudgetOut]:
    budgets = db.query(models.Budget).filter(models.Budget.user_id == current_user.id).all()
    return [_compute_budget_stats(b, db, current_user.id) for b in budgets]


class CreateBudgetRequest(BaseModel):
    category: str
    amount: float
    period: str = "monthly"


@router.post("", status_code=201)
def create_budget(
    req: CreateBudgetRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> BudgetOut:
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    existing = db.query(models.Budget).filter(
        models.Budget.user_id == current_user.id,
        models.Budget.category == req.category,
        models.Budget.period == req.period,
    ).first()
    if existing:
        existing.amount = req.amount
        db.commit()
        return _compute_budget_stats(existing, db, current_user.id)

    budget = models.Budget(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        category=req.category,
        amount=req.amount,
        period=req.period,
    )
    db.add(budget)
    db.commit()
    db.refresh(budget)
    return _compute_budget_stats(budget, db, current_user.id)


class UpdateBudgetRequest(BaseModel):
    amount: Optional[float] = None
    period: Optional[str] = None


@router.patch("/{id}")
def update_budget(
    id: str,
    req: UpdateBudgetRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> BudgetOut:
    budget = db.query(models.Budget).filter(
        models.Budget.id == id, models.Budget.user_id == current_user.id
    ).first()
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")

    if req.amount is not None:
        budget.amount = req.amount
    if req.period is not None:
        budget.period = req.period

    db.commit()
    return _compute_budget_stats(budget, db, current_user.id)


@router.delete("/{id}", status_code=204)
def delete_budget(
    id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    budget = db.query(models.Budget).filter(
        models.Budget.id == id, models.Budget.user_id == current_user.id
    ).first()
    if not budget:
        raise HTTPException(status_code=404, detail="Budget not found")
    db.delete(budget)
    db.commit()
