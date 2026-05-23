import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
from typing import Optional
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..schemas import WalletOut, TransactionOut, TransactionResultOut
from .categories import CATEGORY_MAP

router = APIRouter()


def _get_wallet_with_stats(db: Session, user: models.User) -> dict:
    wallet = user.wallet
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found")

    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    spent = db.query(func.sum(models.Transaction.amount)).filter(
        models.Transaction.user_id == user.id,
        models.Transaction.type == "debit",
        models.Transaction.created_at >= month_start,
    ).scalar() or 0.0

    received = db.query(func.sum(models.Transaction.amount)).filter(
        models.Transaction.user_id == user.id,
        models.Transaction.type == "credit",
        models.Transaction.created_at >= month_start,
    ).scalar() or 0.0

    return {
        "id": wallet.id,
        "balance": wallet.balance,
        "currency": wallet.currency,
        "total_spent_month": spent,
        "total_received_month": received,
        "updated_at": wallet.updated_at or datetime.utcnow(),
    }


def _suggest_category(description: str, merchant: Optional[str] = None) -> str:
    text = f"{description} {merchant or ''}".lower()

    patterns = {
        "Food": ["swiggy", "zomato", "food", "restaurant", "cafe", "pizza", "burger", "eat",
                 "lunch", "dinner", "breakfast", "meal", "coffee", "tea", "bakery", "dominos",
                 "mcdonalds", "kfc", "subway"],
        "Travel": ["uber", "ola", "rapido", "cab", "taxi", "bus", "train", "metro", "flight",
                   "airline", "irctc", "petrol", "fuel", "travel", "trip", "redbus", "makemytrip"],
        "Shopping": ["amazon", "flipkart", "myntra", "shop", "store", "mart", "mall",
                     "meesho", "nykaa", "ajio", "cloth", "fashion", "apparel"],
        "Entertainment": ["netflix", "hotstar", "prime", "youtube", "spotify", "game", "cinema",
                          "movie", "theatre", "music", "disney", "zee5", "sonyliv"],
        "Subscriptions": ["subscription", "monthly plan", "annual plan", "membership", "renewal"],
        "Education": ["course", "udemy", "coursera", "college", "school", "book", "study",
                      "tuition", "fees", "exam", "lecture"],
        "Bills": ["electricity", "water", "gas", "bill", "recharge", "mobile", "internet",
                  "broadband", "jio", "airtel", "bsnl", "insurance"],
        "Healthcare": ["pharmacy", "doctor", "hospital", "medical", "medicine", "health",
                       "clinic", "apollo", "1mg", "netmeds"],
    }

    for category, keywords in patterns.items():
        if any(kw in text for kw in keywords):
            return category

    return "Miscellaneous"


@router.get("")
def get_wallet(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> WalletOut:
    stats = _get_wallet_with_stats(db, current_user)
    return WalletOut(**stats)


class TopUpRequest(BaseModel):
    amount: float
    source: str = "bank_transfer"


@router.post("/topup")
def top_up(
    req: TopUpRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> WalletOut:
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    wallet = current_user.wallet
    wallet.balance += req.amount

    txn = models.Transaction(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        type="credit",
        amount=req.amount,
        category="Income",
        description=f"Wallet top-up via {req.source}",
        merchant=req.source,
        is_recurring=False,
        is_impulsive=False,
    )
    db.add(txn)
    db.commit()
    db.refresh(wallet)

    stats = _get_wallet_with_stats(db, current_user)
    return WalletOut(**stats)


class SendMoneyRequest(BaseModel):
    recipient_email: str
    amount: float
    note: Optional[str] = None


@router.post("/send")
def send_money(
    req: SendMoneyRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> TransactionResultOut:
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    wallet = current_user.wallet
    if wallet.balance < req.amount:
        raise HTTPException(status_code=400, detail="Insufficient balance")

    recipient = db.query(models.User).filter(models.User.email == req.recipient_email).first()
    if not recipient:
        raise HTTPException(status_code=404, detail="Recipient not found")

    wallet.balance -= req.amount
    if recipient.wallet:
        recipient.wallet.balance += req.amount

    txn = models.Transaction(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        type="debit",
        amount=req.amount,
        category="Miscellaneous",
        description=req.note or f"Sent to {recipient.name}",
        merchant=recipient.name,
        is_recurring=False,
        is_impulsive=False,
    )
    db.add(txn)

    recv_txn = models.Transaction(
        id=str(uuid.uuid4()),
        user_id=recipient.id,
        type="credit",
        amount=req.amount,
        category="Income",
        description=f"Received from {current_user.name}",
        merchant=current_user.name,
        is_recurring=False,
        is_impulsive=False,
    )
    db.add(recv_txn)
    db.commit()
    db.refresh(wallet)
    db.refresh(txn)

    stats = _get_wallet_with_stats(db, current_user)
    return TransactionResultOut(
        transaction=TransactionOut.model_validate(txn),
        wallet=WalletOut(**stats),
    )


class PaymentRequest(BaseModel):
    merchant: str
    amount: float
    description: Optional[str] = None
    suggested_category: Optional[str] = None


@router.post("/pay")
def make_payment(
    req: PaymentRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> TransactionResultOut:
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    wallet = current_user.wallet
    if wallet.balance < req.amount:
        raise HTTPException(status_code=400, detail="Insufficient balance")

    suggested = _suggest_category(req.description or req.merchant, req.merchant)
    category = req.suggested_category or suggested

    wallet.balance -= req.amount

    txn = models.Transaction(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        type="debit",
        amount=req.amount,
        category=category,
        description=req.description or f"Payment to {req.merchant}",
        merchant=req.merchant,
        is_recurring=False,
        is_impulsive=False,
        ai_suggested_category=suggested,
    )
    db.add(txn)
    db.commit()
    db.refresh(wallet)
    db.refresh(txn)

    stats = _get_wallet_with_stats(db, current_user)

    ai_suggestion = {
        "category": suggested,
        "confidence": 0.85,
        "reason": f"Based on merchant name '{req.merchant}'",
    }

    return TransactionResultOut(
        transaction=TransactionOut.model_validate(txn),
        wallet=WalletOut(**stats),
        ai_suggestion=ai_suggestion,
    )
