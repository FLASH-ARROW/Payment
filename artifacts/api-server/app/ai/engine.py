from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session
from sqlalchemy import func, desc
import numpy as np
from collections import defaultdict
from .. import models


CATEGORY_COLORS = {
    "Food": "#f97316",
    "Travel": "#3b82f6",
    "Shopping": "#8b5cf6",
    "Entertainment": "#ec4899",
    "Education": "#10b981",
    "Bills": "#ef4444",
    "Subscriptions": "#6366f1",
    "Healthcare": "#f43f5e",
    "Miscellaneous": "#64748b",
    "Income": "#22c55e",
}


def get_month_transactions(db: Session, user_id: str, months_back: int = 0):
    now = datetime.utcnow()
    target = now.replace(day=1) - timedelta(days=months_back * 31)
    month_start = target.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    import calendar
    last_day = calendar.monthrange(month_start.year, month_start.month)[1]
    month_end = month_start.replace(day=last_day, hour=23, minute=59, second=59)

    return db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.created_at >= month_start,
        models.Transaction.created_at <= month_end,
    ).all()


def get_debits(transactions):
    return [t for t in transactions if t.type == "debit"]


def get_credits(transactions):
    return [t for t in transactions if t.type == "credit"]


def generate_insights(db: Session, user_id: str) -> List[Dict]:
    import uuid
    insights = []
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    curr_txns = get_month_transactions(db, user_id, 0)
    prev_txns = get_month_transactions(db, user_id, 1)
    curr_debits = get_debits(curr_txns)
    prev_debits = get_debits(prev_txns)

    curr_total = sum(t.amount for t in curr_debits)
    prev_total = sum(t.amount for t in prev_debits)

    if prev_total > 0 and curr_total > 0:
        pct_change = ((curr_total - prev_total) / prev_total) * 100
        if pct_change > 20:
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "warning",
                "message": f"Your spending increased by {pct_change:.0f}% compared to last month.",
                "detail": f"You spent {curr_total:.0f} this month vs {prev_total:.0f} last month.",
                "severity": "high" if pct_change > 40 else "medium",
                "category": None,
                "impact_amount": curr_total - prev_total,
            })

    cat_curr = defaultdict(float)
    cat_prev = defaultdict(float)
    for t in curr_debits:
        cat_curr[t.category] += t.amount
    for t in prev_debits:
        cat_prev[t.category] += t.amount

    for cat, amount in cat_curr.items():
        prev = cat_prev.get(cat, 0)
        if prev > 0:
            pct = ((amount - prev) / prev) * 100
            if pct > 30:
                insights.append({
                    "id": str(uuid.uuid4()),
                    "type": "warning",
                    "message": f"Your {cat} spending increased by {pct:.0f}% this month.",
                    "detail": f"You spent {amount:.0f} on {cat} vs {prev:.0f} last month.",
                    "severity": "medium",
                    "category": cat,
                    "impact_amount": amount - prev,
                })

    food_amount = cat_curr.get("Food", 0)
    if food_amount > 0:
        daily_food = food_amount / max(now.day, 1)
        monthly_save = daily_food * 30 - (daily_food * 0.7) * 30
        if daily_food > 200:
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "tip",
                "message": f"Reducing food delivery by 30% could save {monthly_save:.0f} monthly.",
                "detail": "Consider home cooking 2-3 times a week to cut food costs.",
                "severity": "low",
                "category": "Food",
                "impact_amount": monthly_save,
            })

    sub_amount = cat_curr.get("Subscriptions", 0)
    if sub_amount > 500:
        insights.append({
            "id": str(uuid.uuid4()),
            "type": "behavioral",
            "message": f"You spent {sub_amount:.0f} on subscriptions this month.",
            "detail": "Review your subscriptions. Cancel ones you rarely use.",
            "severity": "medium",
            "category": "Subscriptions",
            "impact_amount": sub_amount,
        })

    weekend_spend = 0.0
    weekday_spend = 0.0
    for t in curr_debits:
        if t.created_at.weekday() >= 5:
            weekend_spend += t.amount
        else:
            weekday_spend += t.amount

    if weekend_spend > weekday_spend * 0.4:
        insights.append({
            "id": str(uuid.uuid4()),
            "type": "behavioral",
            "message": "Most unnecessary purchases happen during weekends.",
            "detail": f"Weekend spending: {weekend_spend:.0f} — consider setting a weekend budget.",
            "severity": "medium",
            "category": None,
            "impact_amount": weekend_spend,
        })

    impulsive = [t for t in curr_debits if t.is_impulsive]
    if impulsive:
        imp_total = sum(t.amount for t in impulsive)
        insights.append({
            "id": str(uuid.uuid4()),
            "type": "warning",
            "message": f"You made {len(impulsive)} impulsive purchases worth {imp_total:.0f} this month.",
            "detail": "Track impulsive spending and wait 24 hours before making non-essential purchases.",
            "severity": "high" if imp_total > 2000 else "medium",
            "category": None,
            "impact_amount": imp_total,
        })

    budgets = db.query(models.Budget).filter(models.Budget.user_id == user_id).all()
    for budget in budgets:
        spent = db.query(func.sum(models.Transaction.amount)).filter(
            models.Transaction.user_id == user_id,
            models.Transaction.type == "debit",
            models.Transaction.category.ilike(f"%{budget.category}%"),
            models.Transaction.created_at >= month_start,
        ).scalar() or 0.0
        utilization = (spent / budget.amount * 100) if budget.amount > 0 else 0
        if utilization >= 80:
            insights.append({
                "id": str(uuid.uuid4()),
                "type": "warning",
                "message": f"You are approaching your {budget.category} budget limit ({utilization:.0f}% used).",
                "detail": f"Spent {spent:.0f} of {budget.amount:.0f} {budget.period} budget.",
                "severity": "high" if utilization >= 100 else "medium",
                "category": budget.category,
                "impact_amount": spent,
            })

    all_prev = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "credit",
    ).all()
    total_income = sum(t.amount for t in all_prev)
    total_expenses = sum(t.amount for t in db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
    ).all())

    if len(curr_txns) > 0:
        insights.append({
            "id": str(uuid.uuid4()),
            "type": "tip",
            "message": "Set up automatic savings to build your emergency fund consistently.",
            "detail": "Experts recommend saving 3-6 months of expenses as an emergency fund.",
            "severity": "low",
            "category": None,
            "impact_amount": None,
        })

    return insights[:10]


def get_financial_personality(db: Session, user_id: str) -> Dict:
    transactions = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id
    ).order_by(desc(models.Transaction.created_at)).limit(200).all()

    if not transactions:
        return {
            "type": "balanced_spender",
            "label": "Balanced Spender",
            "description": "You're just getting started! Add transactions to get a personalized personality analysis.",
            "traits": ["New user", "Starting journey"],
            "coaching_tips": ["Track every transaction", "Set your first budget", "Define a savings goal"],
            "score": 50.0,
        }

    debits = [t for t in transactions if t.type == "debit"]

    cat_totals = defaultdict(float)
    for t in debits:
        cat_totals[t.category] += t.amount
    total_spend = sum(cat_totals.values())

    impulsive_count = sum(1 for t in debits if t.is_impulsive)
    impulsive_ratio = impulsive_count / max(len(debits), 1)

    weekend_spend = sum(t.amount for t in debits if t.created_at.weekday() >= 5)
    total_debit_amount = sum(t.amount for t in debits)
    weekend_ratio = weekend_spend / max(total_debit_amount, 1)

    sub_ratio = cat_totals.get("Subscriptions", 0) / max(total_spend, 1)
    food_ratio = cat_totals.get("Food", 0) / max(total_spend, 1)

    credits = [t for t in transactions if t.type == "credit"]
    total_income = sum(t.amount for t in credits)
    savings_rate = max(0, (total_income - total_debit_amount) / max(total_income, 1))

    if impulsive_ratio > 0.3:
        personality_type = "impulsive_spender"
        label = "Impulsive Spender"
        description = "You tend to make spontaneous purchases. Your spending decisions are often driven by the moment."
        traits = ["Frequent impulse buys", "High weekend spending", "Emotional purchases"]
        tips = [
            "Use the 24-hour rule before non-essential purchases",
            "Set a monthly discretionary spending limit",
            "Track emotional triggers that lead to spending",
        ]
        score = 30.0
    elif savings_rate > 0.25:
        personality_type = "disciplined_saver"
        label = "Disciplined Saver"
        description = "You consistently save money and make thoughtful spending decisions. Keep it up!"
        traits = ["High savings rate", "Consistent budgeting", "Goal-oriented"]
        tips = [
            "Consider investing your savings for higher returns",
            "Diversify your savings across emergency fund and goals",
            "Explore passive income opportunities",
        ]
        score = 85.0
    elif weekend_ratio > 0.5:
        personality_type = "weekend_spender"
        label = "Weekend Spender"
        description = "Your spending peaks significantly on weekends, often on entertainment and dining."
        traits = ["High weekend spending", "Social spender", "Entertainment focused"]
        tips = [
            "Set a specific weekend budget",
            "Plan free or low-cost weekend activities",
            "Delay non-essential weekend purchases to Monday",
        ]
        score = 45.0
    elif sub_ratio > 0.2:
        personality_type = "subscription_addict"
        label = "Subscription Addict"
        description = "Subscriptions are eating a significant portion of your budget each month."
        traits = ["Multiple subscriptions", "Recurring charges", "Digital spender"]
        tips = [
            "Audit all subscriptions monthly",
            "Cancel subscriptions you haven't used in 2 weeks",
            "Share family plans where possible",
        ]
        score = 40.0
    elif total_spend > 0 and len(cat_totals) >= 3 and all(v / total_spend < 0.4 for v in cat_totals.values()):
        personality_type = "balanced_spender"
        label = "Balanced Spender"
        description = "You manage spending across categories well with no single category dominating your budget."
        traits = ["Diverse spending", "Balanced priorities", "Mindful purchases"]
        tips = [
            "Keep maintaining balance across categories",
            "Start investing the amount saved",
            "Increase your emergency fund to 3 months expenses",
        ]
        score = 70.0
    else:
        personality_type = "high_risk_spender"
        label = "High Risk Spender"
        description = "Your spending patterns suggest financial risk. Your expenses frequently outpace your income."
        traits = ["High expense ratio", "Low savings", "Budget overflows"]
        tips = [
            "Create a strict monthly budget immediately",
            "Cut non-essential subscriptions",
            "Set daily spending alerts",
            "Build an emergency fund of at least 1 month expenses",
        ]
        score = 20.0

    return {
        "type": personality_type,
        "label": label,
        "description": description,
        "traits": traits,
        "coaching_tips": tips,
        "score": score,
    }


def get_spending_predictions(db: Session, user_id: str) -> Dict:
    import uuid
    from datetime import date
    now = datetime.utcnow()
    day_of_month = now.day
    import calendar
    days_in_month = calendar.monthrange(now.year, now.month)[1]

    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    curr_debits = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
        models.Transaction.created_at >= month_start,
    ).all()

    curr_total = sum(t.amount for t in curr_debits)
    daily_rate = curr_total / max(day_of_month, 1)
    predicted_month = daily_rate * days_in_month

    budgets = db.query(models.Budget).filter(
        models.Budget.user_id == user_id,
        models.Budget.period == "monthly",
    ).all()
    total_budget = sum(b.amount for b in budgets)

    overflow_risk = 0.0
    overflow_amount = None
    warning_message = None

    if total_budget > 0:
        overflow_risk = min(predicted_month / total_budget, 1.5)
        if predicted_month > total_budget:
            overflow_amount = predicted_month - total_budget
            warning_message = f"At your current spending rate, you may exceed your monthly budget by {overflow_amount:.0f}."
    else:
        prev_txns = get_month_transactions(db, user_id, 1)
        prev_total = sum(t.amount for t in get_debits(prev_txns))
        if prev_total > 0:
            overflow_risk = predicted_month / prev_total
            if predicted_month > prev_total * 1.1:
                overflow_amount = predicted_month - prev_total
                warning_message = f"You may spend {overflow_amount:.0f} more than last month."

    cat_curr = defaultdict(float)
    for t in curr_debits:
        cat_curr[t.category] += t.amount

    prev_debits = get_debits(get_month_transactions(db, user_id, 1))
    cat_prev = defaultdict(float)
    for t in prev_debits:
        cat_prev[t.category] += t.amount

    category_forecasts = []
    for cat in set(list(cat_curr.keys()) + list(cat_prev.keys())):
        current = cat_curr.get(cat, 0)
        prev = cat_prev.get(cat, 0)
        predicted = (current / max(day_of_month, 1)) * days_in_month
        change_pct = ((predicted - prev) / prev * 100) if prev > 0 else 0

        if predicted > prev * 1.05:
            trend = "increasing"
        elif predicted < prev * 0.95:
            trend = "decreasing"
        else:
            trend = "stable"

        category_forecasts.append({
            "category": cat,
            "current_spend": round(current, 2),
            "predicted_spend": round(predicted, 2),
            "trend": trend,
            "change_pct": round(change_pct, 1),
        })

    daily_forecast = []
    for day in range(1, days_in_month + 1):
        d = now.replace(day=day)
        date_str = d.strftime("%Y-%m-%d")
        if day <= day_of_month:
            actual = sum(t.amount for t in curr_debits if t.created_at.day == day)
            daily_forecast.append({"date": date_str, "actual": round(actual, 2), "predicted": round(daily_rate, 2)})
        else:
            daily_forecast.append({"date": date_str, "actual": None, "predicted": round(daily_rate, 2)})

    credits_month = db.query(func.sum(models.Transaction.amount)).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "credit",
        models.Transaction.created_at >= month_start,
    ).scalar() or 0.0
    savings_potential = max(0, credits_month - predicted_month)

    return {
        "predicted_month_total": round(predicted_month, 2),
        "budget_overflow_risk": round(min(overflow_risk, 1.5), 2),
        "overflow_amount": round(overflow_amount, 2) if overflow_amount else None,
        "category_forecasts": category_forecasts[:8],
        "savings_potential": round(savings_potential, 2),
        "warning_message": warning_message,
        "daily_forecast": daily_forecast,
    }


def get_savings_advice(db: Session, user_id: str) -> Dict:
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    credits = db.query(func.sum(models.Transaction.amount)).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "credit",
        models.Transaction.created_at >= month_start,
    ).scalar() or 0.0

    debits = db.query(func.sum(models.Transaction.amount)).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
        models.Transaction.created_at >= month_start,
    ).scalar() or 0.0

    savings_rate = ((credits - debits) / credits * 100) if credits > 0 else 0
    recommended_rate = 20.0

    recommendations = []

    cat_debits = defaultdict(float)
    txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
        models.Transaction.created_at >= month_start,
    ).all()
    for t in txns:
        cat_debits[t.category] += t.amount

    if cat_debits.get("Food", 0) > 3000:
        recommendations.append({
            "title": "Reduce food delivery spending",
            "description": "Cook at home 3 more days per week to save significantly on food.",
            "potential_saving": cat_debits["Food"] * 0.3,
            "priority": "high",
        })

    if cat_debits.get("Subscriptions", 0) > 1000:
        recommendations.append({
            "title": "Audit your subscriptions",
            "description": "Cancel unused subscriptions. Review all monthly charges.",
            "potential_saving": cat_debits["Subscriptions"] * 0.4,
            "priority": "high",
        })

    if cat_debits.get("Entertainment", 0) > 2000:
        recommendations.append({
            "title": "Plan budget entertainment",
            "description": "Seek free events and set an entertainment monthly cap.",
            "potential_saving": cat_debits["Entertainment"] * 0.25,
            "priority": "medium",
        })

    recommendations.append({
        "title": "Build an emergency fund",
        "description": "Aim for 3-6 months of expenses in a liquid savings account.",
        "potential_saving": 0.0,
        "priority": "high",
    })

    if savings_rate < 10:
        recommendations.append({
            "title": "Automate monthly savings transfer",
            "description": "Set aside 10% of any income as soon as it arrives.",
            "potential_saving": credits * 0.1,
            "priority": "medium",
        })

    months_with_savings = db.query(func.count(models.Transaction.id)).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "credit",
    ).scalar() or 0
    streak = min(months_with_savings, 12)

    emergency_fund_status = "none"
    if debits > 0:
        total_savings = credits - debits
        months_covered = total_savings / (debits + 1)
        if months_covered >= 6:
            emergency_fund_status = "strong"
        elif months_covered >= 3:
            emergency_fund_status = "adequate"
        elif months_covered > 0:
            emergency_fund_status = "building"

    return {
        "monthly_savings_rate": round(savings_rate, 1),
        "recommended_savings_rate": recommended_rate,
        "recommendations": recommendations[:5],
        "savings_streak_months": streak,
        "emergency_fund_status": emergency_fund_status,
    }


def get_risk_score(db: Session, user_id: str) -> Dict:
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    all_txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id
    ).order_by(desc(models.Transaction.created_at)).limit(300).all()

    if not all_txns:
        return {
            "score": 50.0,
            "level": "moderate",
            "factors": [],
            "recommendation": "Start tracking your transactions to get a personalized risk assessment.",
        }

    debits = [t for t in all_txns if t.type == "debit"]
    credits = [t for t in all_txns if t.type == "credit"]

    total_income = sum(t.amount for t in credits)
    total_expenses = sum(t.amount for t in debits)
    expense_ratio = total_expenses / max(total_income, 1)

    impulsive_ratio = sum(1 for t in debits if t.is_impulsive) / max(len(debits), 1)

    budgets = db.query(models.Budget).filter(models.Budget.user_id == user_id).all()
    budget_violations = 0
    for b in budgets:
        spent = sum(t.amount for t in debits
                    if b.category.lower() in t.category.lower() and
                    t.created_at >= month_start)
        if spent > b.amount:
            budget_violations += 1

    factors = []
    score = 50.0

    if expense_ratio > 0.9:
        score -= 20
        factors.append({"factor": "High expense-to-income ratio", "impact": "negative",
                         "description": f"You spend {expense_ratio*100:.0f}% of your income."})
    elif expense_ratio < 0.7:
        score += 15
        factors.append({"factor": "Good savings rate", "impact": "positive",
                         "description": f"You save {(1-expense_ratio)*100:.0f}% of your income."})

    if impulsive_ratio > 0.2:
        score -= 15
        factors.append({"factor": "Frequent impulse spending", "impact": "negative",
                         "description": f"{impulsive_ratio*100:.0f}% of transactions are impulsive."})

    if budget_violations > 0:
        score -= budget_violations * 10
        factors.append({"factor": "Budget violations", "impact": "negative",
                         "description": f"You exceeded {budget_violations} budget(s) this month."})
    elif budgets:
        score += 10
        factors.append({"factor": "Budget adherence", "impact": "positive",
                         "description": "You are staying within your set budgets."})

    goals = db.query(models.Goal).filter(
        models.Goal.user_id == user_id,
        models.Goal.is_completed == False,
    ).count()
    if goals > 0:
        score += 10
        factors.append({"factor": "Active financial goals", "impact": "positive",
                         "description": f"You have {goals} active goal(s) — goal-setting is healthy."})

    score = max(0, min(100, score))

    if score >= 70:
        level = "low"
        recommendation = "Excellent financial habits! Keep maintaining your discipline and consider investing."
    elif score >= 45:
        level = "moderate"
        recommendation = "You're doing okay but there's room to improve. Focus on reducing impulsive spending."
    elif score >= 25:
        level = "high"
        recommendation = "Your spending patterns show financial risk. Set strict budgets and track daily."
    else:
        level = "critical"
        recommendation = "Critical spending risk detected. Seek financial guidance and cut non-essential spending immediately."

    return {
        "score": round(score, 1),
        "level": level,
        "factors": factors[:6],
        "recommendation": recommendation,
    }


def get_analytics_overview(db: Session, user_id: str) -> Dict:
    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    curr_txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.created_at >= month_start,
    ).all()

    prev_month_start = (month_start - timedelta(days=1)).replace(day=1)
    prev_txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.created_at >= prev_month_start,
        models.Transaction.created_at < month_start,
    ).all()

    curr_debits = get_debits(curr_txns)
    curr_credits = get_credits(curr_txns)
    prev_debits = get_debits(prev_txns)

    total_spent = sum(t.amount for t in curr_debits)
    total_income = sum(t.amount for t in curr_credits)
    prev_spent = sum(t.amount for t in prev_debits)

    savings = total_income - total_spent
    savings_rate = (savings / total_income * 100) if total_income > 0 else 0
    mom_change = ((total_spent - prev_spent) / prev_spent * 100) if prev_spent > 0 else 0

    cat_totals = defaultdict(float)
    for t in curr_debits:
        cat_totals[t.category] += t.amount
    top_cat = max(cat_totals, key=cat_totals.get) if cat_totals else "N/A"

    budgets = db.query(models.Budget).filter(
        models.Budget.user_id == user_id,
        models.Budget.period == "monthly",
    ).all()
    total_budget = sum(b.amount for b in budgets)
    budget_util = (total_spent / total_budget * 100) if total_budget > 0 else 0

    daily_avg = total_spent / max(now.day, 1)

    day_counts = defaultdict(float)
    for t in curr_debits:
        day_counts[t.created_at.strftime("%A")] += t.amount
    most_active = max(day_counts, key=day_counts.get) if day_counts else "Monday"

    return {
        "total_spent_month": round(total_spent, 2),
        "total_income_month": round(total_income, 2),
        "net_savings_month": round(savings, 2),
        "savings_rate_pct": round(savings_rate, 1),
        "top_category": top_cat,
        "transaction_count": len(curr_txns),
        "budget_utilization_pct": round(min(budget_util, 100), 1),
        "month_over_month_change_pct": round(mom_change, 1),
        "daily_average_spend": round(daily_avg, 2),
        "most_active_day": most_active,
    }


def get_spending_analytics(db: Session, user_id: str, period: str = "month") -> Dict:
    now = datetime.utcnow()
    if period == "week":
        start = now - timedelta(days=7)
    elif period == "month":
        start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    elif period == "quarter":
        start = now - timedelta(days=90)
    else:
        start = now - timedelta(days=365)

    txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
        models.Transaction.created_at >= start,
    ).all()

    total = sum(t.amount for t in txns) or 1

    cat_data = defaultdict(lambda: {"amount": 0.0, "count": 0})
    for t in txns:
        cat_data[t.category]["amount"] += t.amount
        cat_data[t.category]["count"] += 1

    category_breakdown = []
    for cat, data in sorted(cat_data.items(), key=lambda x: -x[1]["amount"]):
        category_breakdown.append({
            "category": cat,
            "amount": round(data["amount"], 2),
            "pct": round(data["amount"] / total * 100, 1),
            "transaction_count": data["count"],
            "color": CATEGORY_COLORS.get(cat, "#64748b"),
        })

    daily_data = defaultdict(lambda: {"amount": 0.0, "count": 0})
    for t in txns:
        day_key = t.created_at.strftime("%Y-%m-%d")
        daily_data[day_key]["amount"] += t.amount
        daily_data[day_key]["count"] += 1

    daily_trend = [
        {"date": k, "amount": round(v["amount"], 2), "count": v["count"]}
        for k, v in sorted(daily_data.items())
    ]

    weekday_data = defaultdict(lambda: {"amount": 0.0, "count": 0})
    for t in txns:
        day_name = t.created_at.strftime("%A")
        weekday_data[day_name]["amount"] += t.amount
        weekday_data[day_name]["count"] += 1

    day_order = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
    weekly_pattern = []
    for day in day_order:
        data = weekday_data.get(day, {"amount": 0.0, "count": 0})
        avg = data["amount"] / max(data["count"], 1)
        weekly_pattern.append({
            "day": day,
            "amount": round(data["amount"], 2),
            "avg_per_transaction": round(avg, 2),
        })

    return {
        "period": period,
        "category_breakdown": category_breakdown[:10],
        "daily_trend": daily_trend,
        "weekly_pattern": weekly_pattern,
    }


def get_spending_heatmap(db: Session, user_id: str) -> Dict:
    txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
        models.Transaction.created_at >= datetime.utcnow() - timedelta(days=90),
    ).all()

    heatmap = defaultdict(float)
    for t in txns:
        key = (t.created_at.weekday(), t.created_at.hour)
        heatmap[key] += t.amount

    data = []
    for day in range(7):
        for hour in range(24):
            val = heatmap.get((day, hour), 0.0)
            data.append({"day": day, "hour": hour, "value": round(val, 2)})

    max_val = max((d["value"] for d in data), default=1.0)
    return {"data": data, "max_value": round(max_val, 2)}


def get_monthly_comparison(db: Session, user_id: str) -> Dict:
    now = datetime.utcnow()
    months = []

    for i in range(5, -1, -1):
        target = now.replace(day=1) - timedelta(days=i * 31)
        m_start = target.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
        import calendar
        last_day = calendar.monthrange(m_start.year, m_start.month)[1]
        m_end = m_start.replace(day=last_day, hour=23, minute=59, second=59)

        txns = db.query(models.Transaction).filter(
            models.Transaction.user_id == user_id,
            models.Transaction.created_at >= m_start,
            models.Transaction.created_at <= m_end,
        ).all()

        spent = sum(t.amount for t in txns if t.type == "debit")
        income = sum(t.amount for t in txns if t.type == "credit")
        months.append({
            "month": m_start.strftime("%b %Y"),
            "total_spent": round(spent, 2),
            "total_income": round(income, 2),
            "savings": round(income - spent, 2),
        })

    all_txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
    ).all()

    cat_by_month = defaultdict(lambda: defaultdict(float))
    for t in all_txns:
        m_key = t.created_at.strftime("%b %Y")
        cat_by_month[t.category][m_key] += t.amount

    month_labels = [m["month"] for m in months]
    top_cats = sorted(cat_by_month.keys(),
                      key=lambda c: sum(cat_by_month[c].values()),
                      reverse=True)[:5]

    category_trends = [
        {
            "category": cat,
            "months": [round(cat_by_month[cat].get(m, 0), 2) for m in month_labels],
        }
        for cat in top_cats
    ]

    return {"months": months, "category_trends": category_trends}


def get_gamification_stats(db: Session, user: models.User) -> Dict:
    LEVEL_TITLES = {
        1: "Beginner Saver", 2: "Budget Starter", 3: "Smart Tracker", 4: "Frugal Finder",
        5: "Budget Explorer", 7: "Savings Scout", 10: "Smart Spender", 15: "Financial Navigator",
        20: "Financial Strategist", 30: "Wealth Builder", 40: "Investment Sage", 50: "Money Master",
    }

    gami = user.gamification
    if not gami:
        return {
            "level": 1, "level_title": "Beginner Saver", "exp": 0, "exp_to_next_level": 100,
            "exp_progress_pct": 0.0, "discipline_score": 50.0, "savings_streak": 0,
            "financial_health_score": 50.0, "total_badges": 15, "badges_earned": 0,
            "recent_achievements": [],
        }

    exp_for_level = gami.level * 100
    exp_progress = (gami.exp % 100) / 100 * 100

    level_title = "Beginner Saver"
    for lvl in sorted(LEVEL_TITLES.keys(), reverse=True):
        if gami.level >= lvl:
            level_title = LEVEL_TITLES[lvl]
            break

    now = datetime.utcnow()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user.id,
        models.Transaction.created_at >= month_start,
    ).all()

    debits = sum(t.amount for t in txns if t.type == "debit")
    credits = sum(t.amount for t in txns if t.type == "credit")
    if credits > 0:
        savings_rate = (credits - debits) / credits
        health_score = min(100, 50 + savings_rate * 100)
    else:
        health_score = gami.financial_health_score

    total_badges = 15
    earned_badges = db.query(models.UserBadge).filter(models.UserBadge.user_id == user.id).count()

    return {
        "level": gami.level,
        "level_title": level_title,
        "exp": gami.exp,
        "exp_to_next_level": exp_for_level,
        "exp_progress_pct": round(exp_progress, 1),
        "discipline_score": round(gami.discipline_score, 1),
        "savings_streak": gami.savings_streak,
        "financial_health_score": round(health_score, 1),
        "total_badges": total_badges,
        "badges_earned": earned_badges,
        "recent_achievements": [],
    }


ALL_BADGES = [
    {"id": "first_budget", "name": "Budget Beginner", "description": "Set your first budget", "icon": "Target", "category": "budgeting"},
    {"id": "first_goal", "name": "Goal Setter", "description": "Created your first financial goal", "icon": "Flag", "category": "goals"},
    {"id": "week_streak", "name": "Week Warrior", "description": "Tracked expenses for 7 consecutive days", "icon": "Flame", "category": "streak"},
    {"id": "no_impulse", "name": "Impulse Control", "description": "No impulse purchases for 30 days", "icon": "Shield", "category": "discipline"},
    {"id": "saver_100", "name": "First Savings", "description": "Saved your first 100", "icon": "PiggyBank", "category": "savings"},
    {"id": "budget_master", "name": "Budget Master", "description": "Stayed under budget for a full month", "icon": "Award", "category": "budgeting"},
    {"id": "goal_complete", "name": "Goal Achiever", "description": "Completed a financial goal", "icon": "Star", "category": "goals"},
    {"id": "food_saver", "name": "Food Saver", "description": "Reduced food spending by 20%", "icon": "Salad", "category": "savings"},
    {"id": "sub_auditor", "name": "Subscription Auditor", "description": "Cancelled 3 unused subscriptions", "icon": "Scissors", "category": "discipline"},
    {"id": "explorer", "name": "Financial Explorer", "description": "Used all major app features", "icon": "Compass", "category": "general"},
    {"id": "streak_30", "name": "Monthly Champion", "description": "Tracked every expense for 30 days", "icon": "Trophy", "category": "streak"},
    {"id": "wallet_loaded", "name": "Wallet Loaded", "description": "Reached 10,000 balance", "icon": "Wallet", "category": "savings"},
    {"id": "splitter", "name": "Fair Splitter", "description": "Split expenses with friends 3 times", "icon": "Users", "category": "social"},
    {"id": "insight_reader", "name": "Insight Seeker", "description": "Read all AI insights", "icon": "Brain", "category": "ai"},
    {"id": "level_5", "name": "Budget Explorer", "description": "Reached Level 5", "icon": "Zap", "category": "level"},
]


def get_badges(db: Session, user_id: str):
    earned = {ub.badge_id for ub in db.query(models.UserBadge).filter(models.UserBadge.user_id == user_id).all()}
    earned_at_map = {
        ub.badge_id: ub.earned_at
        for ub in db.query(models.UserBadge).filter(models.UserBadge.user_id == user_id).all()
    }

    result = []
    for b in ALL_BADGES:
        is_earned = b["id"] in earned
        result.append({
            "id": b["id"],
            "name": b["name"],
            "description": b["description"],
            "icon": b["icon"],
            "earned": is_earned,
            "earned_at": earned_at_map.get(b["id"]),
            "category": b["category"],
        })
    return result


def get_recurring_transactions(db: Session, user_id: str) -> Dict:
    """
    Detect recurring charges by finding merchants that appear across 2+ distinct months.
    Returns a ranked summary sorted by estimated monthly cost.
    """
    txns = db.query(models.Transaction).filter(
        models.Transaction.user_id == user_id,
        models.Transaction.type == "debit",
    ).order_by(desc(models.Transaction.created_at)).all()

    if not txns:
        return {
            "total_monthly_recurring": 0.0,
            "recurring_count": 0,
            "merchants": [],
            "savings_potential": 0.0,
        }

    # Group by normalised merchant name → {month_key: [amounts]}
    from collections import defaultdict
    merchant_months: Dict[str, Dict[str, list]] = defaultdict(lambda: defaultdict(list))
    merchant_categories: Dict[str, str] = {}
    merchant_last_charged: Dict[str, datetime] = {}

    for t in txns:
        merchant = (t.merchant or t.description or "Unknown").strip()
        month_key = t.created_at.strftime("%Y-%m")
        merchant_months[merchant][month_key].append(t.amount)
        merchant_categories[merchant] = t.category
        if merchant not in merchant_last_charged or t.created_at > merchant_last_charged[merchant]:
            merchant_last_charged[merchant] = t.created_at

    # A merchant is recurring if it appears in ≥ 2 distinct months
    recurring = []
    for merchant, months in merchant_months.items():
        if len(months) < 2:
            continue

        # Average monthly charge across all months this merchant was seen
        monthly_totals = [sum(amounts) for amounts in months.values()]
        avg_monthly = sum(monthly_totals) / len(monthly_totals)

        recurring.append({
            "merchant": merchant,
            "category": merchant_categories.get(merchant, "Miscellaneous"),
            "avg_monthly_amount": round(avg_monthly, 2),
            "months_detected": len(months),
            "last_charged": merchant_last_charged[merchant].isoformat(),
        })

    # Sort by estimated monthly cost descending
    recurring.sort(key=lambda x: x["avg_monthly_amount"], reverse=True)

    total_monthly = sum(r["avg_monthly_amount"] for r in recurring)

    # Savings potential: cancelling bottom-third rarely-used subscriptions
    low_value = sorted(recurring, key=lambda x: x["months_detected"])[:max(1, len(recurring) // 3)]
    savings_potential = sum(r["avg_monthly_amount"] for r in low_value)

    return {
        "total_monthly_recurring": round(total_monthly, 2),
        "recurring_count": len(recurring),
        "merchants": recurring[:15],
        "savings_potential": round(savings_potential, 2),
    }


def award_exp_and_check_badges(db: Session, user: models.User, action: str):
    import uuid
    EXP_MAP = {
        "transaction_created": 5,
        "budget_created": 20,
        "goal_created": 25,
        "goal_contributed": 15,
        "budget_under": 50,
        "insight_read": 2,
    }

    exp_gain = EXP_MAP.get(action, 5)
    gami = user.gamification
    if not gami:
        return

    gami.exp += exp_gain
    if gami.exp >= gami.level * 100:
        gami.level += 1
        gami.exp = 0

    if action == "budget_created" and not db.query(models.UserBadge).filter(
        models.UserBadge.user_id == user.id,
        models.UserBadge.badge_id == "first_budget",
    ).first():
        db.add(models.UserBadge(
            id=str(uuid.uuid4()),
            user_id=user.id,
            badge_id="first_budget",
        ))

    if action == "goal_created" and not db.query(models.UserBadge).filter(
        models.UserBadge.user_id == user.id,
        models.UserBadge.badge_id == "first_goal",
    ).first():
        db.add(models.UserBadge(
            id=str(uuid.uuid4()),
            user_id=user.id,
            badge_id="first_goal",
        ))

    db.commit()
