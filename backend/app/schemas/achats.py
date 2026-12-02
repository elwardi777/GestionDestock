from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class ChargeType(str, Enum):
    TRANSPORT = "transport"
    CARBURANT = "carburant"
    CHARGEMENT = "chargement"
    EMBALLAGE = "emballage"
    MAIN_OEUVRE = "main_oeuvre"
    AUTRES = "autres"


class PurchaseStatus(str, Enum):
    EN_COURS = "en_cours"
    PARTIELLEMENT_RECUE = "partiellement_recue"
    RECUE = "recue"
    ANNULEE = "annulee"


class SupplierCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    phone: str = Field(default="", max_length=50)
    address: str = Field(default="", max_length=250)
    contact_info: str = Field(default="", max_length=200)
    notes: str = Field(default="", max_length=1000)
    is_active: bool = True

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("Le nom du fournisseur est obligatoire")
        return cleaned


class SupplierUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    phone: Optional[str] = Field(default=None, max_length=50)
    address: Optional[str] = Field(default=None, max_length=250)
    contact_info: Optional[str] = Field(default=None, max_length=200)
    notes: Optional[str] = Field(default=None, max_length=1000)
    is_active: Optional[bool] = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = " ".join(v.strip().split())
        if not cleaned:
            raise ValueError("Le nom du fournisseur ne peut pas être vide")
        return cleaned


class PurchaseChargeInput(BaseModel):
    type: ChargeType = ChargeType.TRANSPORT
    amount: float = Field(..., ge=0)
    description: str = Field(default="", max_length=300)
    allocable: bool = True


class PurchaseCreateRequest(BaseModel):
    product_id: str = Field(..., min_length=1)
    quantity_ordered: float = Field(..., gt=0)
    unit_price: float = Field(..., ge=0)
    supplier_id: str = Field(..., min_length=1)
    purchase_date: str = Field(..., min_length=8, max_length=32)
    invoice_number: Optional[str] = Field(default="", max_length=100)
    invoice_url: Optional[str] = Field(default=None, max_length=500)
    notes: Optional[str] = Field(default="", max_length=1000)
    charges: List[PurchaseChargeInput] = Field(default_factory=list)
    linked_need_ids: List[str] = Field(default_factory=list)


class ConfirmReceptionRequest(BaseModel):
    quantity_received: float = Field(..., gt=0)
    notes: Optional[str] = Field(default="", max_length=500)
    idempotency_key: Optional[str] = Field(default=None, max_length=120)
