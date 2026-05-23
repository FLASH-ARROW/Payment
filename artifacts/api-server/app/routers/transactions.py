import uuid
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import desc
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, date
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..schemas import TransactionOut, TransactionListResponse
from .wallet import _suggest_category

router = APIRouter()


@router.get("")
def get_transactions(
    category: Optional[str] = Query(None),
    type: Optional[str] = Query(None),
    from_date: Optional[date] = Query(None),
    to_date: Optional[date] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> TransactionListResponse:
    q = db.query(models.Transaction).filter(models.Transaction.user_id == current_user.id)

    if category:
        q = q.filter(models.Transaction.category.ilike(f"%{category}%"))
    if type:
        q = q.filter(models.Transaction.type == type)
    if from_date:
        q = q.filter(models.Transaction.created_at >= datetime.combine(from_date, datetime.min.time()))
    if to_date:
        q = q.filter(models.Transaction.created_at <= datetime.combine(to_date, datetime.max.time()))

    total = q.count()
    txns = q.order_by(desc(models.Transaction.created_at)).offset(offset).limit(limit).all()

    return TransactionListResponse(
        transactions=[TransactionOut.model_validate(t) for t in txns],
        total=total,
        has_more=(offset + limit) < total,
    )


@router.get("/{id}")
def get_transaction(
    id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> TransactionOut:
    txn = db.query(models.Transaction).filter(
        models.Transaction.id == id,
        models.Transaction.user_id == current_user.id,
    ).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return TransactionOut.model_validate(txn)


class UpdateCategoryRequest(BaseModel):
    category: str


@router.patch("/{id}/category")
def update_category(
    id: str,
    req: UpdateCategoryRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> TransactionOut:
    txn = db.query(models.Transaction).filter(
        models.Transaction.id == id,
        models.Transaction.user_id == current_user.id,
    ).first()
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found")
    txn.category = req.category
    db.commit()
    db.refresh(txn)
    return TransactionOut.model_validate(txn)


class CreateTransactionRequest(BaseModel):
    type: str
    amount: float
    category: str
    description: str
    merchant: Optional[str] = None
    is_recurring: bool = False
    is_impulsive: bool = False


@router.post("", status_code=201)
def create_transaction(
    req: CreateTransactionRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> TransactionOut:
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    suggested = _suggest_category(req.description, req.merchant)

    txn = models.Transaction(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        type=req.type,
        amount=req.amount,
        category=req.category,
        description=req.description,
        merchant=req.merchant,
        is_recurring=req.is_recurring,
        is_impulsive=req.is_impulsive,
        ai_suggested_category=suggested,
    )

    if req.type == "debit" and current_user.wallet:
        current_user.wallet.balance = max(0, current_user.wallet.balance - req.amount)
    elif req.type == "credit" and current_user.wallet:
        current_user.wallet.balance += req.amount

    db.add(txn)
    db.commit()
    db.refresh(txn)
    return TransactionOut.model_validate(txn)
