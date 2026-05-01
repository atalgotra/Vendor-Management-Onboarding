from pydantic import BaseModel, Field
from typing import List, Optional, Any
from datetime import datetime

class FieldConfig(BaseModel):
    label: str
    name: str
    type: str # text, number, email, dropdown, file
    required: bool = True
    enabled: bool = True
    options: Optional[List[str]] = None
    regex: Optional[str] = None
    allowed_types: Optional[List[str]] = None
    max_size_mb: Optional[int] = None
    note: Optional[str] = None
    depends_on: Optional[dict] = None

class SectionConfig(BaseModel):
    section: str
    fields: List[FieldConfig]

class FormMasterConfig(BaseModel):
    version: int = 1
    sections: List[SectionConfig]
    is_active: bool = True
    updated_by: Optional[str] = None
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    class Config:
        populate_by_name = True
