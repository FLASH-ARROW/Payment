import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel, EmailStr
from typing import Optional
from ..database import get_db
from .. import models
from ..auth import hash_password, verify_password, create_access_token, get_current_user
from ..schemas import UserOut, AuthResponse

router = APIRouter()


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str
    name: str
    currency: str = "INR"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


def _ensure_wallet_and_gamification(db: Session, user: models.User):
    if not user.wallet:
        wallet = models.Wallet(
            id=str(uuid.uuid4()),
            user_id=user.id,
            balance=0.0,
            currency=user.currency,
        )
        db.add(wallet)

    if not user.gamification:
        gami = models.Gamification(
            id=str(uuid.uuid4()),
            user_id=user.id,
            exp=0,
            level=1,
            discipline_score=50.0,
            savings_streak=0,
            financial_health_score=50.0,
        )
        db.add(gami)

    db.commit()


@router.post("/register", status_code=201)
def register(req: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    existing = db.query(models.User).filter(models.User.email == req.email).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    user = models.User(
        id=str(uuid.uuid4()),
        email=req.email,
        password_hash=hash_password(req.password),
        name=req.name,
        currency=req.currency,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    _ensure_wallet_and_gamification(db, user)
    db.refresh(user)

    token = create_access_token(user.id)
    return AuthResponse(token=token, user=UserOut.model_validate(user))


@router.post("/login")
def login(req: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    user = db.query(models.User).filter(models.User.email == req.email).first()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    _ensure_wallet_and_gamification(db, user)
    db.refresh(user)

    token = create_access_token(user.id)
    return AuthResponse(token=token, user=UserOut.model_validate(user))


@router.get("/me")
def me(current_user: models.User = Depends(get_current_user)) -> UserOut:
    return UserOut.model_validate(current_user)
