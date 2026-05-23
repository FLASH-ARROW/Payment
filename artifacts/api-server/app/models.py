import uuid
from datetime import datetime
from sqlalchemy import (
    Column, String, Float, Boolean, DateTime, Integer, Text,
    ForeignKey, Enum as SAEnum, UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from .database import Base


def gen_uuid():
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=gen_uuid)
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    name = Column(String, nullable=False)
    currency = Column(String, default="INR", nullable=False)
    avatar = Column(String, nullable=True)
    monthly_income = Column(Float, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    wallet = relationship("Wallet", back_populates="user", uselist=False)
    transactions = relationship("Transaction", back_populates="user")
    budgets = relationship("Budget", back_populates="user")
    goals = relationship("Goal", back_populates="user")
    ai_insights = relationship("AIInsight", back_populates="user")
    gamification = relationship("Gamification", back_populates="user", uselist=False)
    user_badges = relationship("UserBadge", back_populates="user")
    splits_created = relationship("Split", back_populates="creator")
    notifications = relationship("Notification", back_populates="user")


class Wallet(Base):
    __tablename__ = "wallets"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, unique=True)
    balance = Column(Float, default=0.0, nullable=False)
    currency = Column(String, default="INR", nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="wallet")


class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(SAEnum("credit", "debit", name="transaction_type"), nullable=False)
    amount = Column(Float, nullable=False)
    category = Column(String, nullable=False, default="Miscellaneous")
    description = Column(String, nullable=False)
    merchant = Column(String, nullable=True)
    is_recurring = Column(Boolean, default=False)
    is_impulsive = Column(Boolean, default=False)
    split_id = Column(String, ForeignKey("splits.id"), nullable=True)
    ai_suggested_category = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User", back_populates="transactions")
    split = relationship("Split", back_populates="transactions")


class Budget(Base):
    __tablename__ = "budgets"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    category = Column(String, nullable=False)
    amount = Column(Float, nullable=False)
    period = Column(SAEnum("weekly", "monthly", name="budget_period"), nullable=False, default="monthly")
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="budgets")
    __table_args__ = (UniqueConstraint("user_id", "category", "period", name="uq_user_category_period"),)


class Goal(Base):
    __tablename__ = "goals"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String, nullable=False)
    target_amount = Column(Float, nullable=False)
    current_amount = Column(Float, default=0.0, nullable=False)
    deadline = Column(String, nullable=True)
    category = Column(String, nullable=False)
    icon = Column(String, nullable=False, default="Target")
    is_completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="goals")


class AIInsight(Base):
    __tablename__ = "ai_insights"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(SAEnum("warning", "tip", "achievement", "prediction", "behavioral", name="insight_type"), nullable=False)
    message = Column(String, nullable=False)
    detail = Column(Text, nullable=True)
    severity = Column(SAEnum("low", "medium", "high", name="insight_severity"), nullable=False, default="low")
    category = Column(String, nullable=True)
    impact_amount = Column(Float, nullable=True)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="ai_insights")


class Gamification(Base):
    __tablename__ = "gamification"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, unique=True)
    exp = Column(Integer, default=0)
    level = Column(Integer, default=1)
    discipline_score = Column(Float, default=50.0)
    savings_streak = Column(Integer, default=0)
    financial_health_score = Column(Float, default=50.0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="gamification")


class Badge(Base):
    __tablename__ = "badges"

    id = Column(String, primary_key=True, default=gen_uuid)
    name = Column(String, nullable=False)
    description = Column(String, nullable=False)
    icon = Column(String, nullable=False)
    category = Column(String, nullable=False)

    user_badges = relationship("UserBadge", back_populates="badge")


class UserBadge(Base):
    __tablename__ = "user_badges"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False)
    badge_id = Column(String, ForeignKey("badges.id"), nullable=False)
    earned_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="user_badges")
    badge = relationship("Badge", back_populates="user_badges")

    __table_args__ = (UniqueConstraint("user_id", "badge_id", name="uq_user_badge"),)


class Split(Base):
    __tablename__ = "splits"

    id = Column(String, primary_key=True, default=gen_uuid)
    creator_id = Column(String, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    total_amount = Column(Float, nullable=False)
    category = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    creator = relationship("User", back_populates="splits_created")
    participants = relationship("SplitParticipant", back_populates="split", cascade="all, delete-orphan")
    transactions = relationship("Transaction", back_populates="split")


class SplitParticipant(Base):
    __tablename__ = "split_participants"

    id = Column(String, primary_key=True, default=gen_uuid)
    split_id = Column(String, ForeignKey("splits.id"), nullable=False)
    name = Column(String, nullable=False)
    email = Column(String, nullable=True)
    amount_owed = Column(Float, nullable=False)
    is_settled = Column(Boolean, default=False)

    split = relationship("Split", back_populates="participants")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String, primary_key=True, default=gen_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=False, index=True)
    type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    message = Column(String, nullable=False)
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="notifications")
