from fastapi import APIRouter, Depends, HTTPException, status
from typing import Dict, Any
from datetime import datetime
from app.core import database
from app.schemas.form_config import FormMasterConfig
from app.core.dependencies import RoleChecker

router = APIRouter()

@router.get("/config", response_model=FormMasterConfig)
async def get_active_config():
    """Returns the most recent active configuration for frontend renderers"""
    # Fetch latest active version
    config = await database.db["form_config"].find_one({"is_active": True}, sort=[("version", -1)])
    if not config:
        raise HTTPException(status_code=404, detail="No active form configuration found.")
    
    config["_id"] = str(config["_id"])
    return FormMasterConfig(**config)

@router.put("/config")
async def update_config(payload: FormMasterConfig, current_user=Depends(RoleChecker(["admin", "finance_exec"]))):
    """Allows Finance administrators to strictly overwrite the configuration matrix globally"""
    # Soft deprecate previous active configs
    await database.db["form_config"].update_many(
        {"is_active": True},
        {"$set": {"is_active": False}}
    )
    
    # Store new version
    db_entry = payload.dict()
    db_entry["updated_at"] = datetime.utcnow()
    db_entry["updated_by"] = current_user.id
    
    await database.db["form_config"].insert_one(db_entry)
    
    return {"message": "Form configuration matrix seamlessly updated."}
