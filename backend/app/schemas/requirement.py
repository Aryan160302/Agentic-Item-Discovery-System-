from __future__ import annotations
from pydantic import BaseModel, Field

class RequirementSchema(BaseModel):
    part_name: str
    part_number: str | None = None
    oem_brand: str | None = None
    machine_model: str | None = None
    category: str | None = None
    material: str | None = None
    dimensions: dict | None = None
    quality_standard: str | None = None
    quantity: int = 1
    urgency: str | None = None
    budget_max: float | None = None
    currency: str = "INR"
    additional_specs: dict | None = None
