from fastapi import APIRouter, HTTPException, Depends, Query
from typing import Optional
from bson import ObjectId

from app.core import database
from app.core.dependencies import get_current_active_user
from app.schemas.user import UserResponse

router = APIRouter()

from app.core.aws import generate_presigned_url

def serialize_vendor(vendor: dict) -> dict:
    """Convert MongoDB document to JSON-serializable dict and hydrate S3 URLs."""
    vendor["id"] = str(vendor.pop("_id"))
    for key in ["created_at", "updated_at", "token_expiry", "submitted_at"]:
        if key in vendor and vendor[key]:
            vendor[key] = vendor[key].isoformat()
            
    # Hydrate Documents with Presigned URLs
    if "documents" in vendor:
        for key, value in vendor["documents"].items():
            if isinstance(value, str):
                vendor["documents"][key] = generate_presigned_url(value)
                
    # Serialize nested log timestamps
    for log in vendor.get("logs", []):
        if "timestamp" in log:
            log["timestamp"] = log["timestamp"].isoformat()
    return vendor


@router.get("/vendors")
async def list_vendors(
    current_user: UserResponse = Depends(get_current_active_user),
    status: Optional[str] = Query(None, description="Filter by status"),
    search: Optional[str] = Query(None, description="Search by vendor name or PAN"),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100)
):
    """List all vendors with optional filters. Accessible to all Finance users."""
    query = {}

    if status:
        query["status"] = status

    if search:
        query["$or"] = [
            {"basic_info.vendor_name": {"$regex": search, "$options": "i"}},
            {"tax_info.pan_number": {"$regex": search, "$options": "i"}},
        ]

    skip = (page - 1) * limit
    total = await database.db["vendors"].count_documents(query)
    
    cursor = database.db["vendors"].find(query).sort("created_at", -1).skip(skip).limit(limit)
    vendors = []
    async for v in cursor:
        vendors.append(serialize_vendor(v))

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "pages": (total + limit - 1) // limit,
        "vendors": vendors
    }


@router.get("/vendors/{vendor_id}")
async def get_vendor_detail(
    vendor_id: str,
    current_user: UserResponse = Depends(get_current_active_user)
):
    """Get full vendor detail. Accessible to all Finance users."""
    try:
        oid = ObjectId(vendor_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid vendor ID format.")

    vendor = await database.db["vendors"].find_one({"_id": oid})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found.")

    return serialize_vendor(vendor)
