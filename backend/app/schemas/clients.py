from pydantic import BaseModel, Field
from typing import List, Optional


class CreateClientRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    activity_type: str = Field(..., min_length=1, max_length=80)
    phone: str = ""
    address: str = ""
    city: Optional[str] = ""
    quartier: Optional[str] = ""


class CreateClientNeedRequest(BaseModel):
    product_id: Optional[str] = None
    produit: str = Field(..., min_length=1, max_length=150)
    quantite_kg: float = Field(..., gt=0)
    unit: Optional[str] = None
    quantity_requested: Optional[float] = Field(default=None, gt=0)
    unit_requested: Optional[str] = None
    kg_per_unit_snapshot: Optional[float] = Field(default=None, gt=0)
    status: str = "EN_ATTENTE_ACHAT"


class CreateClientNeedsBatchRequest(BaseModel):
    items: List[CreateClientNeedRequest] = Field(..., min_length=1)


class UpdateClientNeedRequest(BaseModel):
    produit: Optional[str] = Field(default=None, min_length=1, max_length=150)
    quantite_kg: Optional[float] = Field(default=None, gt=0)
    status: Optional[str] = None
