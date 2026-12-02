"""
End-to-end verification tests for the Achats (Procurement) module and integration
with Clients/Needs, Products, Stock, Orders, and RBAC permissions.
"""
import asyncio
from collections import deque
import copy
import re
import sys
import time
import unittest
from pathlib import Path
from typing import Any, Dict, List, Optional
from bson import ObjectId
import httpx

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.security import create_access_token
from app.database.connection import get_database
from app.main import app


class MiniLoop(asyncio.AbstractEventLoop):
    """Lightweight in-process event loop for ASGI testing without loopback sockets."""

    def __init__(self):
        self._q = deque()
        self._running = False

    def get_debug(self):
        return False

    def time(self):
        return time.monotonic()

    def call_soon(self, cb, *args, context=None):
        h = asyncio.Handle(cb, args, self, context)
        self._q.append(h)
        return h

    def call_soon_threadsafe(self, cb, *args, context=None):
        return self.call_soon(cb, *args, context=context)

    def call_later(self, delay, cb, *args, context=None):
        return self.call_soon(cb, *args, context=context)

    def create_future(self):
        return asyncio.Future(loop=self)

    def create_task(self, coro, *, name=None, context=None):
        return asyncio.Task(coro, loop=self, name=name, context=context)

    def run_in_executor(self, executor, func, *args):
        fut = self.create_future()
        try:
            fut.set_result(func(*args))
        except Exception as exc:
            fut.set_exception(exc)
        return fut

    def is_running(self):
        return self._running

    def is_closed(self):
        return False

    def run_until_complete(self, fut):
        fut = asyncio.ensure_future(fut, loop=self)
        self._running = True
        asyncio._set_running_loop(self)
        deadline = time.monotonic() + 10.0
        try:
            while not fut.done():
                if not self._q:
                    if time.monotonic() > deadline:
                        raise RuntimeError("Event loop timed out waiting on worker task")
                    time.sleep(0.001)
                    continue
                h = self._q.popleft()
                if not h._cancelled:
                    h._run()
            return fut.result()
        finally:
            self._running = False
            asyncio._set_running_loop(None)

    def close(self):
        pass


def _get_nested(doc: dict, dotted_key: str) -> Any:
    cur: Any = doc
    for part in dotted_key.split("."):
        if isinstance(cur, list):
            return [item.get(part) for item in cur if isinstance(item, dict)]
        if isinstance(cur, dict):
            cur = cur.get(part)
        else:
            return None
    return cur


def _set_nested(doc: dict, dotted_key: str, val: Any) -> None:
    parts = dotted_key.split(".")
    if "$" in parts:
        idx = parts.index("$")
        arr_key = ".".join(parts[:idx])
        field_key = ".".join(parts[idx + 1 :])
        arr = _get_nested(doc, arr_key)
        if isinstance(arr, list) and arr:
            # Update last or matched element; for test simplicity update matched element via _last_array_match
            target_idx = doc.pop("_matched_idx", len(arr) - 1)
            if 0 <= target_idx < len(arr) and isinstance(arr[target_idx], dict):
                arr[target_idx][field_key] = val
        return
    cur = doc
    for p in parts[:-1]:
        if p not in cur or not isinstance(cur[p], dict):
            cur[p] = {}
        cur = cur[p]
    cur[parts[-1]] = val


def _eval_expr(expr: Any, doc: dict) -> Any:
    if isinstance(expr, str) and expr.startswith("$"):
        return _get_nested(doc, expr[1:])
    if isinstance(expr, dict):
        if "$subtract" in expr:
            a, b = expr["$subtract"]
            return float(_eval_expr(a, doc) or 0) - float(_eval_expr(b, doc) or 0)
        if "$gte" in expr:
            a, b = expr["$gte"]
            return float(_eval_expr(a, doc) or 0) >= float(_eval_expr(b, doc) or 0)
        if "$gt" in expr:
            a, b = expr["$gt"]
            return float(_eval_expr(a, doc) or 0) > float(_eval_expr(b, doc) or 0)
        if "$lte" in expr:
            a, b = expr["$lte"]
            return float(_eval_expr(a, doc) or 0) <= float(_eval_expr(b, doc) or 0)
        if "$and" in expr:
            return all(_eval_expr(sub, doc) for sub in expr["$and"])
    return expr


def _matches(doc: dict, query: Optional[dict]) -> bool:
    if not query:
        return True
    for k, v in query.items():
        if k == "$or":
            if not any(_matches(doc, sub) for sub in v):
                return False
            continue
        if k == "$and":
            if not all(_matches(doc, sub) for sub in v):
                return False
            continue
        if k == "$expr":
            if not _eval_expr(v, doc):
                return False
            continue

        val = _get_nested(doc, k)
        if isinstance(v, dict):
            if "$regex" in v:
                flags = re.IGNORECASE if "i" in v.get("$options", "") else 0
                if not re.search(v["$regex"], str(val or ""), flags):
                    return False
            if "$ne" in v:
                if isinstance(val, list):
                    if v["$ne"] in val:
                        return False
                elif val == v["$ne"]:
                    return False
            if "$in" in v:
                if val not in v["$in"]:
                    return False
            if "$gte" in v:
                if val is None or val < v["$gte"]:
                    return False
            if "$lte" in v:
                if val is None or val > v["$lte"]:
                    return False
            if "$gt" in v:
                if val is None or val <= v["$gt"]:
                    return False
            if "$exists" in v:
                exists = val is not None
                if bool(v["$exists"]) != exists:
                    return False
        else:
            if "." in k and isinstance(val, list):
                # e.g. "receptions.id": reception_id
                try:
                    doc["_matched_idx"] = val.index(v)
                except ValueError:
                    return False
            elif val != v:
                return False
    return True


class FakeInsertResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class FakeUpdateResult:
    def __init__(self, matched_count, modified_count):
        self.matched_count = matched_count
        self.modified_count = modified_count


class FakeDeleteResult:
    def __init__(self, deleted_count):
        self.deleted_count = deleted_count


class FakeCursor:
    def __init__(self, docs: List[dict]):
        self._docs = docs
        self._skip = 0
        self._limit: Optional[int] = None

    def sort(self, field: str, direction: int = 1):
        self._docs.sort(
            key=lambda d: str(d.get(field) or ""),
            reverse=(direction < 0),
        )
        return self

    def skip(self, n: int):
        self._skip = n
        return self

    def limit(self, n: int):
        self._limit = n
        return self

    async def to_list(self, length: int = 100):
        sliced = self._docs[self._skip :]
        cap = self._limit if self._limit is not None else length
        return [copy.deepcopy(d) for d in sliced[:cap]]


class FakeCollection:
    def __init__(self, name: str):
        self.name = name
        self.docs: List[dict] = []

    async def create_index(self, *args, **kwargs):
        return None

    def find(self, query: Optional[dict] = None, projection: Optional[dict] = None):
        matched = [copy.deepcopy(d) for d in self.docs if _matches(d, query)]
        return FakeCursor(matched)

    async def find_one(self, query: Optional[dict] = None):
        for d in self.docs:
            if _matches(d, query):
                d.pop("_matched_idx", None)
                return copy.deepcopy(d)
        return None

    async def insert_one(self, doc: dict):
        new_doc = copy.deepcopy(doc)
        if "_id" not in new_doc:
            new_doc["_id"] = ObjectId()
        self.docs.append(new_doc)
        return FakeInsertResult(new_doc["_id"])

    async def count_documents(self, query: Optional[dict] = None) -> int:
        return sum(1 for d in self.docs if _matches(d, query))

    def _apply_update(self, doc: dict, update: dict):
        if "$inc" in update:
            for k, delta in update["$inc"].items():
                cur = float(_get_nested(doc, k) or 0)
                _set_nested(doc, k, cur + delta)
        if "$set" in update:
            for k, val in update["$set"].items():
                _set_nested(doc, k, copy.deepcopy(val))
        if "$push" in update:
            for k, val in update["$push"].items():
                arr = _get_nested(doc, k)
                if not isinstance(arr, list):
                    arr = []
                    _set_nested(doc, k, arr)
                if isinstance(val, dict) and "$each" in val:
                    arr.extend(copy.deepcopy(val["$each"]))
                else:
                    arr.append(copy.deepcopy(val))
        if "$pull" in update:
            for k, cond in update["$pull"].items():
                arr = _get_nested(doc, k)
                if isinstance(arr, list):
                    _set_nested(doc, k, [x for x in arr if not _matches(x, cond)])
        doc.pop("_matched_idx", None)

    async def update_one(self, query: dict, update: dict, upsert: bool = False):
        for d in self.docs:
            if _matches(d, query):
                self._apply_update(d, update)
                return FakeUpdateResult(1, 1)
        if upsert:
            doc = copy.deepcopy(query)
            if "_id" not in doc:
                doc["_id"] = ObjectId()
            self._apply_update(doc, update)
            self.docs.append(doc)
            return FakeUpdateResult(1, 1)
        return FakeUpdateResult(0, 0)

    async def find_one_and_update(self, query: dict, update: dict, return_document=None):
        for d in self.docs:
            if _matches(d, query):
                self._apply_update(d, update)
                return copy.deepcopy(d)
        return None

    async def delete_one(self, query: dict):
        for idx, d in enumerate(self.docs):
            if _matches(d, query):
                self.docs.pop(idx)
                return FakeDeleteResult(1)
        return FakeDeleteResult(0)

    def aggregate(self, pipeline: List[dict]):
        rows = [copy.deepcopy(d) for d in self.docs]
        for stage in pipeline:
            if "$match" in stage:
                rows = [r for r in rows if _matches(r, stage["$match"])]
            elif "$group" in stage:
                spec = stage["$group"]
                key_expr = spec["_id"]
                groups: Dict[Any, dict] = {}
                for r in rows:
                    gkey = _eval_expr(key_expr, r) if isinstance(key_expr, str) else key_expr
                    if gkey not in groups:
                        groups[gkey] = {"_id": gkey}
                        for field_name in spec:
                            if field_name != "_id":
                                groups[gkey][field_name] = 0
                    for field_name, agg_op in spec.items():
                        if field_name == "_id":
                            continue
                        if "$sum" in agg_op:
                            expr = agg_op["$sum"]
                            if expr == 1:
                                groups[gkey][field_name] += 1
                            elif isinstance(expr, dict) and "$cond" in expr:
                                cond, t_val, f_val = expr["$cond"]
                                ok = False
                                if "$in" in cond:
                                    val_e, arr_e = cond["$in"]
                                    ok = _eval_expr(val_e, r) in arr_e
                                groups[gkey][field_name] += t_val if ok else f_val
                            elif isinstance(expr, str) and expr.startswith("$"):
                                groups[gkey][field_name] += float(_get_nested(r, expr[1:]) or 0)
                rows = list(groups.values())
        return FakeCursor(rows)


class FakeDB:
    def __init__(self):
        self._cols: Dict[str, FakeCollection] = {}

    def __getattr__(self, name: str) -> FakeCollection:
        if name.startswith("_"):
            raise AttributeError(name)
        if name not in self._cols:
            self._cols[name] = FakeCollection(name)
        return self._cols[name]


class AchatsWorkflowTest(unittest.TestCase):
    def setUp(self):
        self.loop = MiniLoop()
        self.db = FakeDB()
        app.dependency_overrides[get_database] = lambda: self.db
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url="http://testserver",
        )

        # Seed users: admin, acheteur, acheteur_restricted, commercial, client_user
        self.admin_id = ObjectId()
        self.acheteur_id = ObjectId()
        self.acheteur_no_sup_id = ObjectId()
        self.commercial_id = ObjectId()
        self.client_user_id = ObjectId()

        pw = "hashed-in-test"
        self.db.users.docs.extend([
            {
                "_id": self.admin_id,
                "full_name": "Admin DFL",
                "email": "admin@test.ma",
                "password_hash": pw,
                "role": "administrator",
                "permissions": {},
                "is_active": True,
            },
            {
                "_id": self.acheteur_id,
                "full_name": "Youssef Acheteur",
                "email": "acheteur@test.ma",
                "password_hash": pw,
                "role": "acheteur",
                "permissions": {},
                "is_active": True,
            },
            {
                "_id": self.acheteur_no_sup_id,
                "full_name": "Acheteur Restreint",
                "email": "acheteur2@test.ma",
                "password_hash": pw,
                "role": "acheteur",
                "permissions": {
                    "achats": {"view": True, "create": True, "update": True, "delete": False},
                    "fournisseurs": {"view": True, "create": False, "update": False, "delete": False},
                },
                "is_active": True,
            },
            {
                "_id": self.commercial_id,
                "full_name": "Salma Commercial",
                "email": "commercial@test.ma",
                "password_hash": pw,
                "role": "commercial",
                "quartiers": ["Maarif"],
                "cities": ["Casablanca"],
                "visibility_mode": "own_only",
                "permissions": {},
                "is_active": True,
            },
            {
                "_id": self.client_user_id,
                "full_name": "Client Store",
                "email": "client@test.ma",
                "password_hash": pw,
                "role": "client",
                "permissions": {},
                "is_active": True,
            },
        ])

        # Seed products
        self.cat_id = ObjectId()
        self.db.categories.docs.append({"_id": self.cat_id, "name": "Légumes", "slug": "legumes", "is_active": True, "order": 1})

        self.tomato_id = ObjectId()
        self.potato_id = ObjectId()
        self.onion_id = ObjectId()
        self.db.products.docs.extend([
            {
                "_id": self.tomato_id,
                "name_fr": "Tomates",
                "category_id": str(self.cat_id),
                "purchase_price": 4.5,
                "selling_price": 8.0,
                "unit": "kg",
                "quantity": 10.0,  # Physical stock = 10 kg
                "stock_threshold": 5.0,
                "is_active": True,
                "is_visible": True,
            },
            {
                "_id": self.potato_id,
                "name_fr": "Pommes de terre",
                "category_id": str(self.cat_id),
                "purchase_price": 3.0,
                "selling_price": 6.0,
                "unit": "kg",
                "quantity": 0.0,  # Out of stock = 0 kg
                "stock_threshold": 10.0,
                "is_active": True,
                "is_visible": True,
            },
            {
                "_id": self.onion_id,
                "name_fr": "Oignons",
                "category_id": str(self.cat_id),
                "purchase_price": 3.5,
                "selling_price": 7.0,
                "unit": "kg",
                "quantity": 50.0,  # Plenty of stock
                "stock_threshold": 10.0,
                "is_active": True,
                "is_visible": True,
            },
        ])

    def tearDown(self):
        self.loop.run_until_complete(self.client.aclose())
        app.dependency_overrides.clear()

    def _headers(self, user_id: ObjectId, role: str) -> dict:
        token = create_access_token({"sub": str(user_id), "role": role})
        return {"Authorization": f"Bearer {token}"}

    def test_full_procurement_workflow_and_permissions(self):
        self.loop.run_until_complete(self._run_full_workflow())

    async def _run_full_workflow(self):
        comm_h = self._headers(self.commercial_id, "commercial")
        ach_h = self._headers(self.acheteur_id, "acheteur")
        ach_rest_h = self._headers(self.acheteur_no_sup_id, "acheteur")
        admin_h = self._headers(self.admin_id, "administrator")
        cli_h = self._headers(self.client_user_id, "client")

        # 1. Commercial creates two clients & submits needs (including out-of-stock & exceeding stock)
        r_c1 = await self.client.post(
            "/api/clients/",
            json={"name": "Café Atlas", "activity_type": "cafe", "quartier": "Maarif", "city": "Casablanca"},
            headers=comm_h,
        )
        self.assertEqual(r_c1.status_code, 200, r_c1.text)
        c1_id = r_c1.json()["id"]

        r_c2 = await self.client.post(
            "/api/clients/",
            json={"name": "Resto Marina", "activity_type": "restaurant", "quartier": "Maarif", "city": "Casablanca"},
            headers=comm_h,
        )
        self.assertEqual(r_c2.status_code, 200, r_c2.text)
        c2_id = r_c2.json()["id"]

        # Add an existing ACHETE need on Tomates for 4 kg (reserved stock = 4 kg -> available = 10 - 4 = 6 kg)
        self.db.clients.docs[0]["needs"].append({
            "id": "reserved-need-1",
            "product_id": str(self.tomato_id),
            "produit": "Tomates",
            "quantite_kg": 4.0,
            "unit": "kg",
            "status": "ACHETE",
            "stock_deducted": False,
        })

        # Commercial requests:
        # - Cafe Atlas: 12 kg Tomates + 20 kg Pommes de terre (rupture) + 15 kg Oignons (covered by 50 kg stock)
        r_n1 = await self.client.post(
            f"/api/clients/{c1_id}/needs/batch",
            json={
                "items": [
                    {"product_id": str(self.tomato_id), "produit": "Tomates", "quantite_kg": 12, "unit": "kg"},
                    {"product_id": str(self.potato_id), "produit": "Pommes de terre", "quantite_kg": 20, "unit": "kg"},
                    {"product_id": str(self.onion_id), "produit": "Oignons", "quantite_kg": 15, "unit": "kg"},
                ]
            },
            headers=comm_h,
        )
        self.assertEqual(r_n1.status_code, 200, r_n1.text)

        # - Resto Marina: 8 kg Tomates
        r_n2 = await self.client.post(
            f"/api/clients/{c2_id}/needs",
            json={"product_id": str(self.tomato_id), "produit": "Tomates", "quantite_kg": 8, "unit": "kg"},
            headers=comm_h,
        )
        self.assertEqual(r_n2.status_code, 200, r_n2.text)

        # Verify Commercial cannot see purchase_price in catalog or access /api/achats
        r_cat = await self.client.get("/api/clients/products-catalog", headers=comm_h)
        self.assertEqual(r_cat.status_code, 200)
        for prod in r_cat.json()["products"]:
            self.assertNotIn("purchase_price", prod)

        self.assertEqual((await self.client.get("/api/achats/needs", headers=comm_h)).status_code, 403)
        self.assertEqual((await self.client.post("/api/fournisseurs/", json={"name": "Test"}, headers=comm_h)).status_code, 403)
        self.assertEqual((await self.client.get("/api/achats/needs", headers=cli_h)).status_code, 403)

        # 2. Acheteur sees Commercial-created needs automatically with reserved vs available stock
        r_needs = await self.client.get("/api/achats/needs", headers=ach_h)
        self.assertEqual(r_needs.status_code, 200, r_needs.text)
        needs_data = r_needs.json()
        summary = needs_data["summary"]

        # Tomates: requested = 12 + 8 = 20, physical = 10, reserved = 4, available = 6, to_purchase = 14
        # Pommes de terre: requested = 20, physical = 0, reserved = 0, available = 0, to_purchase = 20
        # Oignons: requested = 15, physical = 50, reserved = 0, available = 50, to_purchase = 0
        self.assertEqual(summary["besoins_a_acheter"], 2)
        self.assertEqual(summary["produits_en_rupture"], 1)  # Pommes de terre
        self.assertEqual(summary["commandes_en_cours"], 0)

        by_pid = {item["product_id"]: item for item in needs_data["items"]}
        tom = by_pid[str(self.tomato_id)]
        self.assertEqual(tom["total_requested"], 20.0)
        self.assertEqual(tom["physical_stock"], 10.0)
        self.assertEqual(tom["reserved_stock"], 4.0)
        self.assertEqual(tom["available_stock"], 6.0)
        self.assertEqual(tom["to_purchase"], 14.0)
        self.assertEqual(tom["clients_count"], 2)
        client_qtys = {c["client_name"]: c["quantity"] for c in tom["clients"]}
        self.assertEqual(client_qtys, {"Café Atlas": 12.0, "Resto Marina": 8.0})

        pot = by_pid[str(self.potato_id)]
        self.assertEqual(pot["to_purchase"], 20.0)

        oni = by_pid[str(self.onion_id)]
        self.assertEqual(oni["to_purchase"], 0.0)

        # 3. Supplier permissions & creation
        self.assertEqual(
            (await self.client.post("/api/fournisseurs/", json={"name": "Ferme X"}, headers=ach_rest_h)).status_code,
            403,
        )
        r_sup = await self.client.post(
            "/api/fournisseurs/",
            json={"name": "Ferme Al Baraka", "phone": "0612345678", "address": "Casablanca", "contact_info": "Hassan", "notes": "Primeur"},
            headers=ach_h,
        )
        self.assertEqual(r_sup.status_code, 200, r_sup.text)
        sup_id = r_sup.json()["id"]

        # 4. Create purchase with optional charges (allocable + non-allocable) -> MUST NOT increase stock!
        r_po = await self.client.post(
            "/api/achats/",
            json={
                "product_id": str(self.tomato_id),
                "quantity_ordered": 14,
                "unit_price": 5.0,
                "supplier_id": sup_id,
                "purchase_date": "2026-12-01",
                "invoice_number": "FAC-001",
                "notes": "Qualité extra",
                "charges": [
                    {"type": "transport", "amount": 28.0, "description": "Camion", "allocable": True},
                    {"type": "autres", "amount": 14.0, "description": "Frais généraux", "allocable": False},
                ],
                "linked_need_ids": tom["need_ids"],
            },
            headers=ach_h,
        )
        self.assertEqual(r_po.status_code, 200, r_po.text)
        po = r_po.json()
        self.assertEqual(po["subtotal"], 70.0)           # 14 * 5
        self.assertEqual(po["total_charges"], 42.0)      # 28 + 14
        self.assertEqual(po["total_cost"], 112.0)        # 70 + 42
        self.assertEqual(po["effective_unit_cost"], 7.0) # (70 + 28) / 14 = 7.0 (excludes non-allocable 14)
        self.assertEqual(po["status"], "en_cours")
        self.assertEqual(po["quantity_received"], 0.0)
        self.assertEqual(po["quantity_remaining"], 14.0)

        # CRITICAL: Verify physical stock did NOT change when creating the purchase
        tomato_doc = next(p for p in self.db.products.docs if p["_id"] == self.tomato_id)
        self.assertEqual(tomato_doc["quantity"], 10.0)
        self.assertEqual(len(self.db.stock_movements.docs), 0)

        # Purchase without any charges also works
        r_po2 = await self.client.post(
            "/api/achats/",
            json={
                "product_id": str(self.potato_id),
                "quantity_ordered": 20,
                "unit_price": 3.0,
                "supplier_id": sup_id,
                "purchase_date": "2026-12-01",
            },
            headers=ach_h,
        )
        self.assertEqual(r_po2.status_code, 200, r_po2.text)
        self.assertEqual(r_po2.json()["total_charges"], 0.0)
        self.assertEqual(r_po2.json()["total_cost"], 60.0)

        # 5. Partial reception on Tomates (receive 8 of 14, then remaining 6 of 14) + idempotency check
        r_rec1 = await self.client.post(
            f"/api/achats/{po['id']}/receive",
            json={"quantity_received": 8, "notes": "Lot matin", "idempotency_key": "idem-key-1"},
            headers=ach_h,
        )
        self.assertEqual(r_rec1.status_code, 200, r_rec1.text)
        po_after_1 = r_rec1.json()["purchase"]
        self.assertEqual(po_after_1["status"], "partiellement_recue")
        self.assertEqual(po_after_1["quantity_received"], 8.0)
        self.assertEqual(po_after_1["quantity_remaining"], 6.0)
        self.assertEqual(tomato_doc["quantity"], 18.0) # 10 + 8
        self.assertEqual(len(self.db.stock_movements.docs), 1)
        self.assertEqual(self.db.stock_movements.docs[0]["type"], "in")
        self.assertEqual(self.db.stock_movements.docs[0]["quantity_change"], 8.0)
        self.assertEqual(self.db.stock_movements.docs[0]["unit_cost"], 7.0)

        # Duplicate call with same idempotency_key MUST NOT update stock a second time
        r_rec1_dup = await self.client.post(
            f"/api/achats/{po['id']}/receive",
            json={"quantity_received": 8, "notes": "Lot matin", "idempotency_key": "idem-key-1"},
            headers=ach_h,
        )
        self.assertEqual(r_rec1_dup.status_code, 200, r_rec1_dup.text)
        self.assertEqual(tomato_doc["quantity"], 18.0)
        self.assertEqual(len(self.db.stock_movements.docs), 1)

        # Over-receiving (> remaining 6) MUST fail with 400
        r_over = await self.client.post(
            f"/api/achats/{po['id']}/receive",
            json={"quantity_received": 7, "idempotency_key": "idem-over"},
            headers=ach_h,
        )
        self.assertEqual(r_over.status_code, 400)
        self.assertEqual(tomato_doc["quantity"], 18.0)

        # Confirm remaining 6 kg
        r_rec2 = await self.client.post(
            f"/api/achats/{po['id']}/receive",
            json={"quantity_received": 6, "notes": "Lot soir", "idempotency_key": "idem-key-2"},
            headers=ach_h,
        )
        self.assertEqual(r_rec2.status_code, 200, r_rec2.text)
        po_after_2 = r_rec2.json()["purchase"]
        self.assertEqual(po_after_2["status"], "recue")
        self.assertEqual(po_after_2["quantity_received"], 14.0)
        self.assertEqual(po_after_2["quantity_remaining"], 0.0)
        self.assertEqual(tomato_doc["quantity"], 24.0) # 18 + 6
        self.assertEqual(len(self.db.stock_movements.docs), 2)

        # Subsequent receive on completed purchase MUST fail with 400
        r_rec3 = await self.client.post(
            f"/api/achats/{po['id']}/receive",
            json={"quantity_received": 1, "idempotency_key": "idem-key-3"},
            headers=ach_h,
        )
        self.assertEqual(r_rec3.status_code, 400)

        # Covered Tomates needs (12 + 8 = 20 kg) should now be ACHETE; reserved stock = 4 + 20 = 24 = physical 24 -> available = 0
        r_needs_after = (await self.client.get("/api/achats/needs", headers=ach_h)).json()
        by_pid_after = {item["product_id"]: item for item in r_needs_after["items"]}
        self.assertNotIn(str(self.tomato_id), by_pid_after)

        # 6. Admin can also inspect history, delete supplier blocked if linked purchases exist
        r_hist = await self.client.get("/api/achats/", headers=admin_h)
        self.assertEqual(r_hist.status_code, 200)
        self.assertEqual(r_hist.json()["total"], 2)

        r_del_sup = await self.client.delete(f"/api/fournisseurs/{sup_id}", headers=admin_h)
        self.assertEqual(r_del_sup.status_code, 409)

        # 7. Existing Stock & Orders endpoints still work properly
        r_stock = await self.client.get("/api/stock/", headers=admin_h)
        self.assertEqual(r_stock.status_code, 200)
        r_orders = await self.client.get("/api/orders/", headers=admin_h)
        self.assertEqual(r_orders.status_code, 200)

    def test_cancel_delete_invoice_delivery_and_finance_integration(self):
        self.loop.run_until_complete(self._run_edge_cases())

    async def _run_edge_cases(self):
        ach_h = self._headers(self.acheteur_id, "acheteur")
        admin_h = self._headers(self.admin_id, "administrator")
        comm_h = self._headers(self.commercial_id, "commercial")

        # Supplier CRUD (create -> update -> delete unused)
        r_s = await self.client.post(
            "/api/fournisseurs/",
            json={"name": "Souss Primeurs", "phone": "0600000001"},
            headers=ach_h,
        )
        self.assertEqual(r_s.status_code, 200)
        sup_id = r_s.json()["id"]

        r_s_upd = await self.client.put(
            f"/api/fournisseurs/{sup_id}",
            json={"address": "Agadir", "notes": "Tomates & agrumes"},
            headers=ach_h,
        )
        self.assertEqual(r_s_upd.status_code, 200)
        self.assertEqual(r_s_upd.json()["address"], "Agadir")

        # Invalid invoice extension rejected
        r_bad_inv = await self.client.post(
            "/api/achats/upload-invoice",
            files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
            headers=ach_h,
        )
        self.assertEqual(r_bad_inv.status_code, 400)

        # Create a purchase and cancel it before any reception
        r_po = await self.client.post(
            "/api/achats/",
            json={
                "product_id": str(self.onion_id),
                "quantity_ordered": 10,
                "unit_price": 4.0,
                "supplier_id": sup_id,
                "purchase_date": "2026-12-01",
            },
            headers=ach_h,
        )
        self.assertEqual(r_po.status_code, 200)
        po_id = r_po.json()["id"]

        r_cancel = await self.client.patch(f"/api/achats/{po_id}/cancel", headers=ach_h)
        self.assertEqual(r_cancel.status_code, 200)
        self.assertEqual(r_cancel.json()["status"], "annulee")

        # Receiving a cancelled purchase must fail
        r_rec_cancelled = await self.client.post(
            f"/api/achats/{po_id}/receive",
            json={"quantity_received": 5},
            headers=ach_h,
        )
        self.assertEqual(r_rec_cancelled.status_code, 400)

        # Acheteur without delete permission cannot delete purchase; Admin can delete unreceived purchase
        self.assertEqual((await self.client.delete(f"/api/achats/{po_id}", headers=ach_h)).status_code, 403)
        self.assertEqual((await self.client.delete(f"/api/achats/{po_id}", headers=admin_h)).status_code, 200)

        # Unused supplier can now be deleted by Admin
        self.assertEqual((await self.client.delete(f"/api/fournisseurs/{sup_id}", headers=admin_h)).status_code, 200)

        # Commercial delivering a need directly without enough physical stock (Pommes de terre = 0 kg) must fail cleanly
        r_cli = await self.client.post(
            "/api/clients/",
            json={"name": "Bistro Nord", "activity_type": "restaurant", "quartier": "Maarif", "city": "Casablanca"},
            headers=comm_h,
        )
        cli_id = r_cli.json()["id"]
        r_need = await self.client.post(
            f"/api/clients/{cli_id}/needs",
            json={"product_id": str(self.potato_id), "produit": "Pommes de terre", "quantite_kg": 5, "unit": "kg"},
            headers=comm_h,
        )
        self.assertEqual(r_need.status_code, 200)
        need_id = r_need.json()["needs"][0]["id"]

        r_deliv_fail = await self.client.patch(
            f"/api/clients/{cli_id}/needs/{need_id}",
            json={"status": "LIVRE"},
            headers=comm_h,
        )
        self.assertEqual(r_deliv_fail.status_code, 400)


if __name__ == "__main__":
    unittest.main()
