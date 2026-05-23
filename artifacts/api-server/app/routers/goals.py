import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional, List
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..schemas import GoalOut

router = APIRouter()


def _to_goal_out(goal: models.Goal) -> GoalOut:
    progress = min((goal.current_amount / goal.target_amount * 100) if goal.target_amount > 0 else 0, 100)
    return GoalOut(
        id=goal.id,
        title=goal.title,
        target_amount=goal.target_amount,
        current_amount=goal.current_amount,
        progress_pct=progress,
        deadline=goal.deadline,
        category=goal.category,
        icon=goal.icon,
        is_completed=goal.is_completed,
        created_at=goal.created_at,
    )


@router.get("")
def get_goals(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> List[GoalOut]:
    goals = db.query(models.Goal).filter(models.Goal.user_id == current_user.id).all()
    return [_to_goal_out(g) for g in goals]


class CreateGoalRequest(BaseModel):
    title: str
    target_amount: float
    deadline: Optional[str] = None
    category: str
    icon: str = "Target"


@router.post("", status_code=201)
def create_goal(
    req: CreateGoalRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> GoalOut:
    goal = models.Goal(
        id=str(uuid.uuid4()),
        user_id=current_user.id,
        title=req.title,
        target_amount=req.target_amount,
        current_amount=0.0,
        deadline=req.deadline,
        category=req.category,
        icon=req.icon,
    )
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return _to_goal_out(goal)


class UpdateGoalRequest(BaseModel):
    title: Optional[str] = None
    target_amount: Optional[float] = None
    deadline: Optional[str] = None
    icon: Optional[str] = None


@router.patch("/{id}")
def update_goal(
    id: str,
    req: UpdateGoalRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> GoalOut:
    goal = db.query(models.Goal).filter(
        models.Goal.id == id, models.Goal.user_id == current_user.id
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    if req.title is not None:
        goal.title = req.title
    if req.target_amount is not None:
        goal.target_amount = req.target_amount
    if req.deadline is not None:
        goal.deadline = req.deadline
    if req.icon is not None:
        goal.icon = req.icon

    db.commit()
    db.refresh(goal)
    return _to_goal_out(goal)


@router.delete("/{id}", status_code=204)
def delete_goal(
    id: str,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    goal = db.query(models.Goal).filter(
        models.Goal.id == id, models.Goal.user_id == current_user.id
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    db.delete(goal)
    db.commit()


class ContributeRequest(BaseModel):
    amount: float


@router.post("/{id}/contribute")
def contribute(
    id: str,
    req: ContributeRequest,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
) -> GoalOut:
    goal = db.query(models.Goal).filter(
        models.Goal.id == id, models.Goal.user_id == current_user.id
    ).first()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")
    if req.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be positive")

    goal.current_amount = min(goal.current_amount + req.amount, goal.target_amount)
    if goal.current_amount >= goal.target_amount:
        goal.is_completed = True

    if current_user.wallet and current_user.wallet.balance >= req.amount:
        current_user.wallet.balance -= req.amount

    db.commit()
    db.refresh(goal)
    return _to_goal_out(goal)
