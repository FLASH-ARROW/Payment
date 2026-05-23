from pydantic import BaseModel, EmailStr, field_validator
from typing import Optional, List, Any
from datetime import datetime


class UserOut(BaseModel):
    id: str
    email: str
    name: str
    currency: str
    avatar: Optional[str] = None
    monthly_income: Optional[float] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class AuthResponse(BaseModel):
    token: str
    user: UserOut


class WalletOut(BaseModel):
    id: str
    balance: float
    currency: str
    total_spent_month: float = 0
    total_received_month: float = 0
    updated_at: datetime

    model_config = {"from_attributes": True}


class TransactionOut(BaseModel):
    id: str
    user_id: str
    type: str
    amount: float
    category: str
    description: str
    merchant: Optional[str] = None
    is_recurring: bool
    is_impulsive: bool
    split_id: Optional[str] = None
    ai_suggested_category: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class TransactionListResponse(BaseModel):
    transactions: List[TransactionOut]
    total: int
    has_more: bool


class TransactionResultOut(BaseModel):
    transaction: TransactionOut
    wallet: WalletOut
    ai_suggestion: Optional[Any] = None


class BudgetOut(BaseModel):
    id: str
    category: str
    amount: float
    spent: float
    period: str
    utilization_pct: float
    is_exceeded: bool
    days_remaining: int

    model_config = {"from_attributes": True}


class GoalOut(BaseModel):
    id: str
    title: str
    target_amount: float
    current_amount: float
    progress_pct: float
    deadline: Optional[str] = None
    category: str
    icon: str
    is_completed: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class AIInsightOut(BaseModel):
    id: str
    type: str
    message: str
    detail: Optional[str] = None
    severity: str
    category: Optional[str] = None
    impact_amount: Optional[float] = None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class CategoryOut(BaseModel):
    id: str
    name: str
    icon: str
    color: str


class GamificationOut(BaseModel):
    level: int
    level_title: str
    exp: int
    exp_to_next_level: int
    exp_progress_pct: float
    discipline_score: float
    savings_streak: int
    financial_health_score: float
    total_badges: int
    badges_earned: int
    recent_achievements: List[Any]


class BadgeOut(BaseModel):
    id: str
    name: str
    description: str
    icon: str
    earned: bool
    earned_at: Optional[datetime] = None
    category: str


class LeaderboardEntryOut(BaseModel):
    rank: int
    user_id: str
    name: str
    discipline_score: float
    level: int
    is_current_user: bool


class SplitParticipantOut(BaseModel):
    name: str
    email: Optional[str] = None
    amount_owed: float
    is_settled: bool

    model_config = {"from_attributes": True}


class SplitOut(BaseModel):
    id: str
    title: str
    total_amount: float
    category: str
    creator_id: str
    participants: List[SplitParticipantOut]
    created_at: datetime

    model_config = {"from_attributes": True}


class NotificationOut(BaseModel):
    id: str
    type: str
    title: str
    message: str
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class SuccessResponse(BaseModel):
    success: bool
    message: str = ""
