from fastapi import APIRouter
from ..schemas import CategoryOut

router = APIRouter()

CATEGORIES = [
    CategoryOut(id="food", name="Food", icon="UtensilsCrossed", color="#f97316"),
    CategoryOut(id="travel", name="Travel", icon="Plane", color="#3b82f6"),
    CategoryOut(id="shopping", name="Shopping", icon="ShoppingBag", color="#8b5cf6"),
    CategoryOut(id="entertainment", name="Entertainment", icon="Gamepad2", color="#ec4899"),
    CategoryOut(id="education", name="Education", icon="BookOpen", color="#10b981"),
    CategoryOut(id="bills", name="Bills", icon="FileText", color="#ef4444"),
    CategoryOut(id="subscriptions", name="Subscriptions", icon="RefreshCw", color="#6366f1"),
    CategoryOut(id="healthcare", name="Healthcare", icon="Heart", color="#f43f5e"),
    CategoryOut(id="miscellaneous", name="Miscellaneous", icon="MoreHorizontal", color="#64748b"),
    CategoryOut(id="income", name="Income", icon="TrendingUp", color="#22c55e"),
]

CATEGORY_MAP = {c.name.lower(): c for c in CATEGORIES}


@router.get("")
def get_categories():
    return CATEGORIES
