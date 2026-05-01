from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime
from enum import Enum

class VendorStatus(str, Enum):
    draft = "draft"
    submitted = "submitted"
    under_review = "under_review"
    approved = "approved"
    rejected = "rejected"

class BasicInfo(BaseModel):
    vendor_name: str = Field(..., description="Name of the vendor")
    vendor_type: str = Field(..., description="Mapped from Legal Entity")
    contact_person: Optional[str] = None
    email: EmailStr
    phone: str

class AddressDetails(BaseModel):
    address_line: Optional[str] = None
    city: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    country: Optional[str] = "India"

class TaxInfo(BaseModel):
    pan_number: str = Field(
        ...,
        pattern="^[A-Z]{5}[0-9]{4}[A-Z]{1}$",
        description="Must be valid 10-digit PAN format (e.g., ABCDE1234F)"
    )
    gst_vendor_class: str = Field(..., description="Registered, Not Registered, etc.")
    gstin: Optional[str] = Field(
        None,
        pattern="^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[A-Z0-9]{1}Z[A-Z0-9]{1}$",
        description="Optional but must match exactly GSTIN standard if provided"
    )
    msme_applicable: Optional[str] = None
    msme_number: Optional[str] = None

class BankDetails(BaseModel):
    account_holder_name: Optional[str] = None
    account_number: str
    ifsc_code: str = Field(
        ...,
        pattern="^[A-Z]{4}0[A-Z0-9]{6}$",
        description="Standard 11 character alphanumeric IFSC (fifth char is 0)"
    )
    bank_name: Optional[str] = None
    branch_name: Optional[str] = None
    bank_verified: bool = False

class VendorDocuments(BaseModel):
    pan_file_url: Optional[str] = None
    gst_file_url: Optional[str] = None
    cheque_file_url: Optional[str] = None
    msme_undertaking_url: Optional[str] = None
    msme_certificate_url: Optional[str] = None

class ActivityLog(BaseModel):
    action: str = Field(..., description="e.g. created, updated, approved, rejected")
    performed_by: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    notes: Optional[str] = None

# ----------------------------
# Master Schemas
# ----------------------------

class VendorBase(BaseModel):
    basic_info: BasicInfo
    address_details: AddressDetails
    tax_info: TaxInfo
    bank_details: BankDetails
    documents: VendorDocuments = Field(default_factory=VendorDocuments)
    extra_metadata: dict = Field(default_factory=dict)

class VendorCreateSchema(VendorBase):
    onboarding_token: Optional[str] = None
    token_expiry: Optional[datetime] = None
    status: VendorStatus = VendorStatus.draft

# Helper to automatically make all nested fields optional for an Update
class VendorUpdateSchema(BaseModel):
    basic_info: Optional[BasicInfo] = None
    address_details: Optional[AddressDetails] = None
    tax_info: Optional[TaxInfo] = None
    bank_details: Optional[BankDetails] = None
    documents: Optional[VendorDocuments] = None
    extra_metadata: Optional[dict] = None
    status: Optional[VendorStatus] = None
    rejection_reason: Optional[str] = None

class VendorResponseSchema(VendorBase):
    id: str = Field(alias="_id")
    status: VendorStatus
    rejection_reason: Optional[str] = None
    onboarding_token: Optional[str] = None
    token_expiry: Optional[datetime] = None
    
    created_at: datetime
    updated_at: datetime
    created_by: str
    updated_by: Optional[str] = None
    
    logs: List[ActivityLog] = []

    class Config:
        populate_by_name = True
