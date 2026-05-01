from fastapi import APIRouter, HTTPException, Depends
from typing import Dict, Any
from datetime import datetime
from bson import ObjectId

from app.core import database
from app.core.dependencies import get_current_active_user, RoleChecker, PermissionChecker
from app.core.security import get_password_hash
from app.schemas.user import UserCreate, UserUpdate, UserPasswordReset, UserResponse, AVAILABLE_PERMISSIONS
from app.schemas.vendor import VendorStatus

router = APIRouter()

def serialize_vendor(vendor: dict) -> dict:
    vendor["id"] = str(vendor.pop("_id"))
    for key in ["created_at", "updated_at", "token_expiry", "submitted_at"]:
        if key in vendor and vendor[key]:
            vendor[key] = vendor[key].isoformat()
    for log in vendor.get("logs", []):
        if "timestamp" in log:
            log["timestamp"] = log["timestamp"].isoformat()
    return vendor

# ─────────────────────────────────────────
# VENDOR MANAGEMENT
# ─────────────────────────────────────────

@router.put("/vendors/{vendor_id}")
async def edit_vendor(
    vendor_id: str,
    payload: Dict[str, Any],
    current_user: UserResponse = Depends(PermissionChecker("can_edit_vendor"))
):
    """Edit vendor fields. Requires super_admin or can_edit_vendor permission."""
    try:
        oid = ObjectId(vendor_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid vendor ID.")

    vendor = await database.db["vendors"].find_one({"_id": oid})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found.")

    payload["updated_at"] = datetime.utcnow()
    log_entry = {
        "action": "edited",
        "performed_by": current_user.email,
        "timestamp": datetime.utcnow(),
        "notes": f"Fields updated via Finance portal by {current_user.name}."
    }

    await database.db["vendors"].update_one(
        {"_id": oid},
        {"$set": payload, "$push": {"logs": log_entry}}
    )
    return {"message": "Vendor updated successfully."}


@router.put("/vendors/{vendor_id}/status")
async def update_vendor_status(
    vendor_id: str,
    payload: Dict[str, Any],
    current_user: UserResponse = Depends(PermissionChecker("can_approve_reject"))
):
    """Change vendor status. Requires super_admin or can_approve_reject permission."""
    try:
        oid = ObjectId(vendor_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid vendor ID.")

    new_status = payload.get("status")
    allowed = [s.value for s in VendorStatus]
    if new_status not in allowed:
        raise HTTPException(status_code=400, detail=f"Invalid status. Must be one of: {allowed}")

    update = {
        "status": new_status,
        "updated_at": datetime.utcnow()
    }
    if payload.get("rejection_reason"):
        update["rejection_reason"] = payload["rejection_reason"]

    log_entry = {
        "action": f"status_changed_to_{new_status}",
        "performed_by": current_user.email,
        "timestamp": datetime.utcnow(),
        "notes": payload.get("rejection_reason", "")
    }

    await database.db["vendors"].update_one(
        {"_id": oid},
        {"$set": update, "$push": {"logs": log_entry}}
    )
    return {"message": f"Vendor status updated to {new_status}."}


@router.post("/vendors/generate-link")
async def generate_onboarding_link(
    current_user: UserResponse = Depends(RoleChecker(["super_admin", "admin"]))
):
    """Generate a new vendor onboarding link. Super Admin only."""
    import uuid
    from datetime import timedelta, timezone
    token = str(uuid.uuid4())
    expiry = datetime.now(timezone.utc) + timedelta(hours=48)

    draft_record = {
        "status": VendorStatus.draft.value,
        "onboarding_token": token,
        "token_expiry": expiry,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "created_by": current_user.email,
        "basic_info": {},
        "address_details": {},
        "tax_info": {},
        "bank_details": {},
        "documents": {}
    }

    await database.db["vendors"].insert_one(draft_record)
    return {"link": f"/submit/{token}", "expires_at": expiry.isoformat()}


# ─────────────────────────────────────────
# USER MANAGEMENT (Super Admin only)
# ─────────────────────────────────────────

@router.get("/users")
async def list_users(
    current_user: UserResponse = Depends(RoleChecker(["super_admin", "admin"]))
):
    users = []
    async for u in database.db["users"].find():
        u["_id"] = str(u["_id"])
        u.pop("password", None)
        for key in ["created_at", "updated_at"]:
            if key in u and u[key]:
                u[key] = u[key].isoformat()
        users.append(u)
    return {"users": users}


@router.post("/users")
async def create_user(
    payload: UserCreate,
    current_user: UserResponse = Depends(RoleChecker(["super_admin", "admin"]))
):
    existing = await database.db["users"].find_one({"email": payload.email})
    if existing:
        raise HTTPException(status_code=400, detail="A user with this email already exists.")

    hashed = get_password_hash(payload.password)
    user_doc = {
        "name": payload.name,
        "email": payload.email,
        "role": payload.role,
        "is_active": payload.is_active,
        "permissions": payload.permissions,
        "password": hashed,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    result = await database.db["users"].insert_one(user_doc)
    return {"message": "User created successfully.", "id": str(result.inserted_id)}


@router.put("/users/{user_id}")
async def update_user(
    user_id: str,
    payload: UserUpdate,
    current_user: UserResponse = Depends(RoleChecker(["super_admin", "admin"]))
):
    try:
        oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user ID.")

    # Validate permissions
    if payload.permissions is not None:
        invalid = [p for p in payload.permissions if p not in AVAILABLE_PERMISSIONS]
        if invalid:
            raise HTTPException(status_code=400, detail=f"Invalid permissions: {invalid}")

    update_data = {k: v for k, v in payload.dict().items() if v is not None}
    update_data["updated_at"] = datetime.utcnow()

    result = await database.db["users"].update_one({"_id": oid}, {"$set": update_data})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"message": "User updated successfully."}


@router.put("/users/{user_id}/password")
async def reset_user_password(
    user_id: str,
    payload: UserPasswordReset,
    current_user: UserResponse = Depends(RoleChecker(["super_admin", "admin"]))
):
    try:
        oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user ID.")

    hashed = get_password_hash(payload.new_password)
    result = await database.db["users"].update_one(
        {"_id": oid},
        {"$set": {"password": hashed, "updated_at": datetime.utcnow()}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found.")
    return {"message": "Password reset successfully."}


@router.delete("/users/{user_id}")
async def deactivate_user(
    user_id: str,
    current_user: UserResponse = Depends(RoleChecker(["super_admin", "admin"]))
):
    try:
        oid = ObjectId(user_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid user ID.")

    # Prevent self-deactivation
    user = await database.db["users"].find_one({"_id": oid})
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    if str(user["_id"]) == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot deactivate your own account.")

    await database.db["users"].update_one(
        {"_id": oid},
        {"$set": {"is_active": False, "updated_at": datetime.utcnow()}}
    )
    return {"message": "User deactivated successfully."}
