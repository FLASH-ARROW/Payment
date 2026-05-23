from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..schemas import UserOut

router = APIRouter()


class UpdateProfileRequest(BaseModel):
    name: Optional[str] = None
    currency: Optional[str] = None
    avatar: Optional[str] = None
    monthly_income: Optional[float] = None


@router.patch("/me")
def update_profile(
    req: UpdateProfileRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> UserOut:
    if req.name is not None:
        current_user.name = req.name
    if req.currency is not None:
        current_user.currency = req.currency
        if current_user.wallet:
            current_user.wallet.currency = req.currency
    if req.avatar is not None:
        current_user.avatar = req.avatar
    if req.monthly_income is not None:
        current_user.monthly_income = req.monthly_income

    db.commit()
    db.refresh(current_user)
    return UserOut.model_validate(current_user)
