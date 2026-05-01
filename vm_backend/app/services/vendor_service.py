from fastapi import HTTPException, status
from typing import Optional, Any
from app.core import database

async def check_vendor_duplicate(
    pan_number: Optional[str] = None, 
    gstin: Optional[str] = None, 
    account_number: Optional[str] = None, 
    msme_number: Optional[str] = None,
    exclude_id: Optional[Any] = None
):
    """
    Checks if a vendor already exists based on Unique Constraints.
    Throws a 409 Conflict if duplicate conditions are met.
    """
    collection = database.db["vendors"]
    
    # We build an OR query since ANY of these indicating a match is a failure
    query_conditions = []
    
    if pan_number:
        query_conditions.append({"tax_info.pan_number": pan_number})
    if account_number:
        query_conditions.append({"bank_details.account_number": account_number})
    if gstin:
        query_conditions.append({"tax_info.gstin": gstin})
    if msme_number:
        query_conditions.append({"tax_info.msme_number": msme_number})
        
    if not query_conditions:
        return # Nothing to check
        
    query = {"$or": query_conditions}
    
    # EXCLUDE SELF: If an exclude_id is provided, ensure we don't collide with our own record
    if exclude_id:
        query = {"$and": [query, {"_id": {"$ne": exclude_id}}]}
    
    existing = await collection.find_one(query)
    
    if existing:
        # Determine specifically which field collided for accurate error message
        tax_info = existing.get("tax_info", {})
        bank_details = existing.get("bank_details", {})
        
        if pan_number and tax_info.get("pan_number") == pan_number:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"A vendor with PAN {pan_number} already exists.")
        if account_number and bank_details.get("account_number") == account_number:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"A vendor with Account Number {account_number} already exists.")
        if gstin and tax_info.get("gstin") == gstin:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"A vendor with GSTIN {gstin} already exists.")
        if msme_number and tax_info.get("msme_number") == msme_number:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=f"A vendor with MSME Number {msme_number} already exists.")
        
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Vendor details duplicate against an existing record.")
