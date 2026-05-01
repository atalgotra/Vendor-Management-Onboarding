from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List
from datetime import datetime

# Available granular permissions that Super Admin can grant
AVAILABLE_PERMISSIONS = [
    "can_edit_vendor",       # Edit any vendor field
    "can_edit_documents",    # Re-upload vendor documents
    "can_approve_reject",    # Change vendor status
]

class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: str = Field(default="viewer", description="Roles: super_admin, finance_exec, viewer")
    is_active: bool = True
    permissions: List[str] = Field(default=[], description="Granular permissions granted by Super Admin")

class UserCreate(UserBase):
    password: str

class UserUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    is_active: Optional[bool] = None
    permissions: Optional[List[str]] = None

class UserPasswordReset(BaseModel):
    new_password: str

class UserInDB(UserBase):
    id: str = Field(alias="_id")
    password: str
    created_at: datetime
    updated_at: datetime

    class Config:
        populate_by_name = True

class UserResponse(UserBase):
    id: str = Field(alias="_id")
    created_at: datetime

    class Config:
        populate_by_name = True
