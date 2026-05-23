import uuid
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..schemas import SplitOut, SplitParticipantOut

router = APIRouter()


def _to_split_out(split: models.Split) -> SplitOut:
    return SplitOut(
        id=split.id,
        title=split.title,
        total_amount=split.total_amount,
        category=split.category,
        creator_id=split.creator_id,
        participants=[SplitParticipantOut.model_validate(p) for p in split.participants],
        created_at=split.created_at,
    )


@router.get("")
def get_splits(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> List[SplitOut]:
    splits = db.query(models.Split).filter(models.Split.creator_id == current_user.id).all()
    return [_to_split_out(s) for s in splits]


class ParticipantRequest(BaseModel):
    name: str
    email: Optional[str] = None
    amount_owed: float


class CreateSplitRequest(BaseModel):
    title: str
    total_amount: float
    category: str
    participants: List[ParticipantRequest]


@router.post("", status_code=201)
def create_split(
    req: CreateSplitRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> SplitOut:
    split = models.Split(
        id=str(uuid.uuid4()),
        creator_id=current_user.id,
        title=req.title,
        total_amount=req.total_amount,
        category=req.category,
    )
    db.add(split)
    db.flush()

    for p in req.participants:
        participant = models.SplitParticipant(
            id=str(uuid.uuid4()),
            split_id=split.id,
            name=p.name,
            email=p.email,
            amount_owed=p.amount_owed,
            is_settled=False,
        )
        db.add(participant)

    db.commit()
    db.refresh(split)
    return _to_split_out(split)


@router.get("/{id}")
def get_split(
    id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> SplitOut:
    split = db.query(models.Split).filter(
        models.Split.id == id, models.Split.creator_id == current_user.id
    ).first()
    if not split:
        raise HTTPException(status_code=404, detail="Split not found")
    return _to_split_out(split)


@router.delete("/{id}", status_code=204)
def delete_split(
    id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    split = db.query(models.Split).filter(
        models.Split.id == id, models.Split.creator_id == current_user.id
    ).first()
    if not split:
        raise HTTPException(status_code=404, detail="Split not found")
    db.delete(split)
    db.commit()


class SettleRequest(BaseModel):
    participant_name: str


@router.post("/{id}/settle")
def settle_split(
    id: str,
    req: SettleRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> SplitOut:
    split = db.query(models.Split).filter(
        models.Split.id == id, models.Split.creator_id == current_user.id
    ).first()
    if not split:
        raise HTTPException(status_code=404, detail="Split not found")

    for p in split.participants:
        if p.name == req.participant_name:
            p.is_settled = True

    db.commit()
    db.refresh(split)
    return _to_split_out(split)
