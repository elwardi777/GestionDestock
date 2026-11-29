from fastapi import APIRouter, Depends
from app.database.connection import get_database
from app.core.jwt import require_permission
from app.utils.finance_service import (
    get_daily_revenue_chart,
    get_delivered_revenue_summary,
    get_period_start,
)

router = APIRouter()


@router.get("/summary")
async def get_finance_summary(
    period: str = "month",
    current_user=Depends(require_permission("finance", "view")),
    db=Depends(get_database)
):
    start = get_period_start(period)
    revenue, order_count = await get_delivered_revenue_summary(db, start)
    
    cost_pipeline = [
        {"$match": {"type": "in", "created_at": {"$gte": start}, "unit_cost": {"$exists": True, "$ne": None}}},
        {"$group": {"_id": None, "total_cost": {"$sum": {"$multiply": ["$quantity_change", "$unit_cost"]}}}}
    ]
    cost_result = await db.stock_movements.aggregate(cost_pipeline).to_list(1)
    total_cost = cost_result[0]["total_cost"] if cost_result else 0
    
    gross_profit = revenue - total_cost
    
    return {
        "period": period,
        "revenue": revenue,
        "total_cost": total_cost,
        "gross_profit": gross_profit,
        "order_count": order_count,
        "avg_order_value": revenue / order_count if order_count > 0 else 0,
    }


@router.get("/revenue-chart")
async def get_revenue_chart(
    days: int = 30,
    current_user=Depends(require_permission("finance", "view")),
    db=Depends(get_database)
):
    return await get_daily_revenue_chart(db, days)


@router.get("/top-products")
async def get_top_products(
    limit: int = 10,
    current_user=Depends(require_permission("finance", "view")),
    db=Depends(get_database)
):
    pipeline = [
        {"$match": {"status": "livree"}},
        {"$unwind": "$items"},
        {"$group": {
            "_id": "$items.product_name",
            "total_qty": {"$sum": "$items.quantity"},
            "total_revenue": {"$sum": "$items.line_total"},
        }},
        {"$sort": {"total_revenue": -1}},
        {"$limit": limit}
    ]
    result = await db.orders.aggregate(pipeline).to_list(limit)
    return result

