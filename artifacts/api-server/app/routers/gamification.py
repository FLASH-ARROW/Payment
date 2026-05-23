from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import List
from ..database import get_db
from .. import models
from ..auth import get_current_user
from ..ai.engine import get_gamification_stats, get_badges

router = APIRouter()


@router.get("")
def gamification_stats(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_gamification_stats(db, current_user)


@router.get("/badges")
def badges(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    return get_badges(db, current_user.id)


@router.get("/leaderboard")
def leaderboard(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user),
):
    gamis = (
        db.query(models.Gamification, models.User)
        .join(models.User, models.Gamification.user_id == models.User.id)
        .order_by(models.Gamification.discipline_score.desc())
        .limit(20)
        .all()
    )

    result = []
    for i, (gami, user) in enumerate(gamis):
        result.append({
            "rank": i + 1,
            "user_id": user.id,
            "name": user.name,
            "discipline_score": round(gami.discipline_score, 1),
            "level": gami.level,
            "is_current_user": user.id == current_user.id,
        })

    return result
