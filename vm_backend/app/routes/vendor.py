import uuid
import os
import shutil
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, HTTPException, UploadFile, File, BackgroundTasks, Depends
from typing import Dict, Any

from app.core import database
from app.core.aws import upload_file_to_s3, generate_presigned_url
from app.utils.mapping import map_form_to_schema
from app.schemas.vendor import VendorCreateSchema, VendorUpdateSchema, VendorStatus
from app.services.vendor_service import check_vendor_duplicate

router = APIRouter()

# Directory for file storage
UPLOAD_DIR = "uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

@router.post("/generate-link")
async def generate_onboarding_link():
    """Finance specific command to trigger an invite link"""
    token = str(uuid.uuid4())
    expiry = datetime.now(timezone.utc) + timedelta(hours=48)
    
    # Pre-register a skeleton vendor document holding the draft token securely
    draft_record = {
        "status": VendorStatus.draft.value,
        "onboarding_token": token,
        "token_expiry": expiry,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
        "created_by": "finance",
        "basic_info": {},
        "address_details": {},
        "tax_info": {},
        "bank_details": {},
        "documents": {}
    }
    
    await database.db["vendors"].insert_one(draft_record)
    
    # Note: Returning just the path suffix so frontend manages absolute DNS
    return {"link": f"/submit/{token}", "expires_at": expiry}


@router.get("/form/{token}")
async def get_form_configuration(token: str):
    """Public route providing dynamic fields AND draft states"""
    vendor = await database.db["vendors"].find_one({"onboarding_token": token})
    
    if not vendor:
        raise HTTPException(status_code=404, detail="Link invalid or does not exist.")

    # Block vendors from accessing form once submitted
    locked_statuses = ["submitted", "under_review", "approved", "rejected"]
    if vendor.get("status") in locked_statuses:
        raise HTTPException(
            status_code=403,
            detail="This form has already been submitted. Please contact the Finance team for any changes."
        )
        
    # Standard token expiration check resolving timezone
    if vendor.get("token_expiry") and vendor["token_expiry"].replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(status_code=400, detail="This secure link has expired.")

    # Flatten existing info natively for the React frontend state to map implicitly
    flat_draft_data = {}
    if vendor.get("basic_info"): flat_draft_data.update(vendor["basic_info"])
    if vendor.get("address_details"): flat_draft_data.update(vendor["address_details"])
    if vendor.get("tax_info"): flat_draft_data.update(vendor["tax_info"])
    if vendor.get("bank_details"): flat_draft_data.update(vendor["bank_details"])
    if vendor.get("documents"):
        for key, value in vendor["documents"].items():
            if isinstance(value, str):
                flat_draft_data[key] = generate_presigned_url(value)
            else:
                flat_draft_data[key] = value

    # Fetch the active, dynamic configuration exclusively from the MongoDB database
    active_config = await database.db["form_config"].find_one({"is_active": True})
    
    # Strip MongoDB _id explicitly before throwing downstream
    if active_config:
        del active_config["_id"]

    return {
        "form_config": active_config["sections"] if active_config else [],
        "prefilled_data": flat_draft_data
    }


@router.post("/save-draft/{token}")
async def save_draft(token: str, payload: Dict[str, Any]):
    """Partial save ignoring strict Pydantic restrictions"""
    vendor = await database.db["vendors"].find_one({"onboarding_token": token})
    if not vendor:
        raise HTTPException(status_code=404, detail="Invalid token.")

    # Block saving draft if already submitted
    locked_statuses = ["submitted", "under_review", "approved", "rejected"]
    if vendor.get("status") in locked_statuses:
        raise HTTPException(status_code=403, detail="This vendor application has already been submitted.")

    # Convert flat front-end JSON into Mongo nested blobs safely
    mapped_data = map_form_to_schema(payload)
    mapped_data["updated_at"] = datetime.utcnow()
    
    # PROACTIVE DUPLICATE CHECK: Catch collisions before hitting the database
    tax_info = mapped_data.get("tax_info", {})
    bank_details = mapped_data.get("bank_details", {})
    
    await check_vendor_duplicate(
        pan_number=tax_info.get("pan_number"),
        gstin=tax_info.get("gstin"),
        account_number=bank_details.get("account_number"),
        msme_number=tax_info.get("msme_number"),
        exclude_id=vendor["_id"]
    )
    
    # We use $set to cleanly override specific sub-dictionaries cleanly
    await database.db["vendors"].update_one(
        {"onboarding_token": token},
        {"$set": mapped_data}
    )
    
    return {"message": "Draft saved successfully."}


@router.post("/submit/{token}")
async def submit_vendor(token: str, payload: Dict[str, Any]):
    """Final strict validation gate prior to Finance intervention"""
    vendor = await database.db["vendors"].find_one({"onboarding_token": token})
    if not vendor:
        raise HTTPException(status_code=404, detail="Invalid token.")

    mapped_data = map_form_to_schema(payload)
    
    # 1. Pydantic Strict Check
    try:
        # Validate through our schema natively (will error if PAN formatting is broken)
        validated_schema = VendorCreateSchema(**mapped_data)
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Validation failed: {str(e)}")
        
    # 2. Duplicate Collision Native Check
    bank_details_acc = validated_schema.bank_details.account_number if validated_schema.bank_details else None
    tax_info_pan = validated_schema.tax_info.pan_number if validated_schema.tax_info else None
    tax_info_gstin = validated_schema.tax_info.gstin if validated_schema.tax_info else None
    
    if tax_info_pan and bank_details_acc:
        await check_vendor_duplicate(
            pan_number=tax_info_pan,
            gstin=tax_info_gstin,
            account_number=bank_details_acc,
            exclude_id=vendor["_id"]
        )
    
    # 3. Apply Submission Metadata — status moves to under_review automatically
    db_update = validated_schema.dict(exclude_unset=True)
    db_update["status"] = VendorStatus.under_review.value
    db_update["updated_at"] = datetime.utcnow()
    db_update["submitted_at"] = datetime.utcnow()
    db_update["created_by"] = "vendor"
    
    # Append activity log natively
    log_entry = {
        "action": "submitted",
        "performed_by": "vendor",
        "timestamp": datetime.utcnow(),
        "notes": "Vendor finalized multi-step form."
    }
    
    await database.db["vendors"].update_one(
        {"onboarding_token": token},
        {
            "$set": db_update,
            "$push": {"logs": log_entry}
        }
    )
    
    return {"message": "Vendor application submitted successfully."}


@router.post("/upload/file")
async def upload_document(file: UploadFile = File(...), token: str = "temp"):
    """
    Hands off explicitly to Boto3 natively routing Vendor IDs
    """
    
    # Extract the true vendor ID natively to segment the S3 folder cleanly 
    vendor = await database.db["vendors"].find_one({"onboarding_token": token})
    vendor_id = str(vendor["_id"]) if vendor else "anonymous"
    
    # Push to S3 bucket seamlessly
    s3_url = await upload_file_to_s3(file, vendor_id, "document")
    
    return {"url": s3_url}
