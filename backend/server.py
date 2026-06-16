from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGO = "HS256"
JWT_EXPIRE_HOURS = 24 * 7

EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="LegalFlow AI CRM")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

# ---------- helpers ----------
def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()

def new_id() -> str:
    return str(uuid.uuid4())

def hash_password(pw: str) -> str:
    return bcrypt.hashpw(pw.encode(), bcrypt.gensalt()).decode()

def verify_password(pw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(pw.encode(), hashed.encode())
    except Exception:
        return False

def create_token(user_id: str) -> str:
    payload = {"sub": user_id, "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRE_HOURS)}
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGO)

async def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> Dict[str, Any]:
    if not creds:
        raise HTTPException(status_code=401, detail="Token requerido")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGO])
        user_id = payload.get("sub")
    except Exception:
        raise HTTPException(status_code=401, detail="Token inválido")
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password_hash": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Usuario no encontrado")
    return user

# ---------- Models ----------
class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "abogado"  # admin | abogado | asistente | cliente

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class LeadIn(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    source: Optional[str] = "Web"
    matter_type: Optional[str] = None
    description: Optional[str] = None
    status: str = "nuevo"
    assigned_to: Optional[str] = None

class LeadUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    source: Optional[str] = None
    matter_type: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    assigned_to: Optional[str] = None
    notes: Optional[str] = None

class ClientIn(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None
    company: Optional[str] = None
    has_portal_access: bool = False

class CaseIn(BaseModel):
    title: str
    client_id: str
    matter_type: str
    status: str = "en_progreso"
    description: Optional[str] = None
    lead_attorney_id: Optional[str] = None
    next_deadline: Optional[str] = None

class TaskIn(BaseModel):
    title: str
    due_date: Optional[str] = None
    priority: str = "media"
    case_id: Optional[str] = None
    client_id: Optional[str] = None
    assigned_to: Optional[str] = None
    completed: bool = False

class EventIn(BaseModel):
    title: str
    datetime: str
    case_id: Optional[str] = None
    client_id: Optional[str] = None
    location: Optional[str] = None
    description: Optional[str] = None

class DocumentIn(BaseModel):
    name: str
    category: str = "general"
    case_id: Optional[str] = None
    client_id: Optional[str] = None
    content_b64: Optional[str] = None
    mime: Optional[str] = "text/plain"
    text_content: Optional[str] = None  # for AI extraction

class NoteIn(BaseModel):
    content: str
    case_id: Optional[str] = None
    client_id: Optional[str] = None

class MessageIn(BaseModel):
    content: str
    client_id: str

class AIDraftEmailIn(BaseModel):
    purpose: str
    client_name: Optional[str] = None
    context: Optional[str] = None
    tone: str = "formal"

class AISummarizeNotesIn(BaseModel):
    text: str

class AISearchIn(BaseModel):
    query: str

class AIExtractIn(BaseModel):
    text: str

# ---------- AI helper ----------
async def call_gpt(system_msg: str, user_msg: str) -> str:
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"legalflow-{new_id()}",
            system_message=system_msg,
        ).with_model("openai", "gpt-5.2")
        resp = await chat.send_message(UserMessage(text=user_msg))
        return str(resp)
    except Exception as e:
        logging.exception("AI call failed")
        return f"[Error IA] No se pudo generar la respuesta. Detalle técnico: {str(e)[:120]}"

DISCLAIMER = "\n\n⚠️ Borrador generado por IA. El profesional debe revisar siempre el contenido antes de usarlo."

# ---------- AUTH ----------
@api_router.post("/auth/register")
async def register(data: UserCreate):
    existing = await db.users.find_one({"email": data.email})
    if existing:
        raise HTTPException(400, "El email ya está registrado")
    if data.role not in ["admin", "abogado", "asistente", "cliente"]:
        raise HTTPException(400, "Rol inválido")
    user = {
        "id": new_id(),
        "email": data.email,
        "password_hash": hash_password(data.password),
        "name": data.name,
        "role": data.role,
        "created_at": now_iso(),
    }
    await db.users.insert_one(user)
    token = create_token(user["id"])
    return {"token": token, "user": {k: v for k, v in user.items() if k not in ["password_hash", "_id"]}}

@api_router.post("/auth/login")
async def login(data: LoginIn):
    user = await db.users.find_one({"email": data.email})
    if not user or not verify_password(data.password, user.get("password_hash", "")):
        raise HTTPException(401, "Credenciales inválidas")
    token = create_token(user["id"])
    user.pop("_id", None)
    user.pop("password_hash", None)
    return {"token": token, "user": user}

@api_router.get("/auth/me")
async def me(user=Depends(get_current_user)):
    return user

@api_router.get("/users")
async def list_users(user=Depends(get_current_user)):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).to_list(500)
    return users

# ---------- LEADS ----------
@api_router.get("/leads")
async def list_leads(user=Depends(get_current_user)):
    return await db.leads.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)

@api_router.post("/leads")
async def create_lead(data: LeadIn, user=Depends(get_current_user)):
    lead = data.dict()
    lead["id"] = new_id()
    lead["created_at"] = now_iso()
    lead["history"] = [{"at": now_iso(), "by": user["name"], "action": "Lead creado"}]
    lead["notes"] = ""
    lead["ai_priority"] = None
    lead["ai_priority_reason"] = None
    await db.leads.insert_one(lead)
    lead.pop("_id", None)
    return lead

@api_router.get("/leads/{lead_id}")
async def get_lead(lead_id: str, user=Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(404, "Lead no encontrado")
    return lead

@api_router.patch("/leads/{lead_id}")
async def update_lead(lead_id: str, data: LeadUpdate, user=Depends(get_current_user)):
    updates = {k: v for k, v in data.dict().items() if v is not None}
    if updates:
        await db.leads.update_one({"id": lead_id}, {"$set": updates, "$push": {"history": {"at": now_iso(), "by": user["name"], "action": "Lead actualizado"}}})
    return await db.leads.find_one({"id": lead_id}, {"_id": 0})

@api_router.delete("/leads/{lead_id}")
async def delete_lead(lead_id: str, user=Depends(get_current_user)):
    await db.leads.delete_one({"id": lead_id})
    return {"ok": True}

@api_router.post("/leads/{lead_id}/convert")
async def convert_lead(lead_id: str, user=Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(404, "Lead no encontrado")
    client_doc = {
        "id": new_id(),
        "name": lead["name"],
        "email": lead.get("email"),
        "phone": lead.get("phone"),
        "address": None,
        "company": None,
        "has_portal_access": False,
        "created_at": now_iso(),
        "from_lead_id": lead_id,
    }
    await db.clients.insert_one(client_doc)
    await db.leads.update_one({"id": lead_id}, {"$set": {"status": "cliente_ganado"}, "$push": {"history": {"at": now_iso(), "by": user["name"], "action": "Convertido a cliente"}}})
    client_doc.pop("_id", None)
    return client_doc

# ---------- CLIENTS ----------
@api_router.get("/clients")
async def list_clients(user=Depends(get_current_user)):
    return await db.clients.find({}, {"_id": 0}).sort("name", 1).to_list(1000)

@api_router.post("/clients")
async def create_client(data: ClientIn, user=Depends(get_current_user)):
    c = data.dict()
    c["id"] = new_id()
    c["created_at"] = now_iso()
    await db.clients.insert_one(c)
    c.pop("_id", None)
    return c

@api_router.get("/clients/{client_id}")
async def get_client(client_id: str, user=Depends(get_current_user)):
    c = await db.clients.find_one({"id": client_id}, {"_id": 0})
    if not c:
        raise HTTPException(404, "Cliente no encontrado")
    cases = await db.cases.find({"client_id": client_id}, {"_id": 0}).to_list(200)
    docs = await db.documents.find({"client_id": client_id}, {"_id": 0, "content_b64": 0}).to_list(200)
    c["cases"] = cases
    c["documents"] = docs
    return c

@api_router.patch("/clients/{client_id}")
async def update_client(client_id: str, data: ClientIn, user=Depends(get_current_user)):
    updates = {k: v for k, v in data.dict().items() if v is not None}
    await db.clients.update_one({"id": client_id}, {"$set": updates})
    return await db.clients.find_one({"id": client_id}, {"_id": 0})

# ---------- CASES ----------
@api_router.get("/cases")
async def list_cases(user=Depends(get_current_user)):
    cases = await db.cases.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    # enrich with client name
    client_ids = list({c.get("client_id") for c in cases if c.get("client_id")})
    clients = await db.clients.find({"id": {"$in": client_ids}}, {"_id": 0, "id": 1, "name": 1}).to_list(1000)
    cmap = {c["id"]: c["name"] for c in clients}
    for c in cases:
        c["client_name"] = cmap.get(c.get("client_id"), "—")
    return cases

@api_router.post("/cases")
async def create_case(data: CaseIn, user=Depends(get_current_user)):
    case = data.dict()
    case["id"] = new_id()
    case["code"] = f"EXP-{datetime.now().year}-{str(uuid.uuid4())[:6].upper()}"
    case["created_at"] = now_iso()
    case["timeline"] = [{"at": now_iso(), "by": user["name"], "action": "Expediente creado"}]
    case["ai_summary"] = None
    await db.cases.insert_one(case)
    case.pop("_id", None)
    return case

@api_router.get("/cases/{case_id}")
async def get_case(case_id: str, user=Depends(get_current_user)):
    case = await db.cases.find_one({"id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(404, "Expediente no encontrado")
    client = await db.clients.find_one({"id": case.get("client_id")}, {"_id": 0})
    notes = await db.notes.find({"case_id": case_id}, {"_id": 0}).sort("created_at", -1).to_list(200)
    docs = await db.documents.find({"case_id": case_id}, {"_id": 0, "content_b64": 0}).to_list(200)
    tasks = await db.tasks.find({"case_id": case_id}, {"_id": 0}).to_list(200)
    events = await db.events.find({"case_id": case_id}, {"_id": 0}).to_list(200)
    case["client"] = client
    case["notes"] = notes
    case["documents"] = docs
    case["tasks"] = tasks
    case["events"] = events
    return case

@api_router.patch("/cases/{case_id}")
async def update_case(case_id: str, data: CaseIn, user=Depends(get_current_user)):
    updates = {k: v for k, v in data.dict().items() if v is not None}
    await db.cases.update_one({"id": case_id}, {"$set": updates, "$push": {"timeline": {"at": now_iso(), "by": user["name"], "action": "Expediente actualizado"}}})
    return await db.cases.find_one({"id": case_id}, {"_id": 0})

# ---------- TASKS ----------
@api_router.get("/tasks")
async def list_tasks(user=Depends(get_current_user)):
    return await db.tasks.find({}, {"_id": 0}).sort("due_date", 1).to_list(1000)

@api_router.post("/tasks")
async def create_task(data: TaskIn, user=Depends(get_current_user)):
    t = data.dict()
    t["id"] = new_id()
    t["created_at"] = now_iso()
    await db.tasks.insert_one(t)
    t.pop("_id", None)
    return t

@api_router.patch("/tasks/{task_id}")
async def update_task(task_id: str, data: TaskIn, user=Depends(get_current_user)):
    updates = {k: v for k, v in data.dict().items() if v is not None}
    await db.tasks.update_one({"id": task_id}, {"$set": updates})
    return await db.tasks.find_one({"id": task_id}, {"_id": 0})

@api_router.delete("/tasks/{task_id}")
async def delete_task(task_id: str, user=Depends(get_current_user)):
    await db.tasks.delete_one({"id": task_id})
    return {"ok": True}

# ---------- EVENTS ----------
@api_router.get("/events")
async def list_events(user=Depends(get_current_user)):
    return await db.events.find({}, {"_id": 0}).sort("datetime", 1).to_list(1000)

@api_router.post("/events")
async def create_event(data: EventIn, user=Depends(get_current_user)):
    e = data.dict()
    e["id"] = new_id()
    e["created_at"] = now_iso()
    await db.events.insert_one(e)
    e.pop("_id", None)
    return e

# ---------- NOTES ----------
@api_router.post("/notes")
async def create_note(data: NoteIn, user=Depends(get_current_user)):
    n = data.dict()
    n["id"] = new_id()
    n["author_id"] = user["id"]
    n["author_name"] = user["name"]
    n["created_at"] = now_iso()
    await db.notes.insert_one(n)
    n.pop("_id", None)
    return n

# ---------- DOCUMENTS ----------
@api_router.get("/documents")
async def list_documents(user=Depends(get_current_user)):
    return await db.documents.find({}, {"_id": 0, "content_b64": 0}).sort("uploaded_at", -1).to_list(1000)

@api_router.post("/documents")
async def create_document(data: DocumentIn, user=Depends(get_current_user)):
    d = data.dict()
    d["id"] = new_id()
    d["uploaded_at"] = now_iso()
    d["uploaded_by"] = user["name"]
    d["extracted_data"] = None
    await db.documents.insert_one(d)
    d.pop("_id", None)
    d.pop("content_b64", None)
    return d

@api_router.get("/documents/{doc_id}")
async def get_document(doc_id: str, user=Depends(get_current_user)):
    d = await db.documents.find_one({"id": doc_id}, {"_id": 0})
    if not d:
        raise HTTPException(404, "Documento no encontrado")
    return d

# ---------- MESSAGES (client portal) ----------
@api_router.get("/messages/{client_id}")
async def list_messages(client_id: str, user=Depends(get_current_user)):
    return await db.messages.find({"client_id": client_id}, {"_id": 0}).sort("created_at", 1).to_list(500)

@api_router.post("/messages")
async def create_message(data: MessageIn, user=Depends(get_current_user)):
    m = data.dict()
    m["id"] = new_id()
    m["from_user_id"] = user["id"]
    m["from_name"] = user["name"]
    m["from_role"] = user["role"]
    m["created_at"] = now_iso()
    m["read"] = False
    await db.messages.insert_one(m)
    m.pop("_id", None)
    return m

# ---------- DASHBOARD ----------
@api_router.get("/dashboard")
async def dashboard(user=Depends(get_current_user)):
    n_leads = await db.leads.count_documents({})
    n_active_leads = await db.leads.count_documents({"status": {"$nin": ["cliente_ganado", "cerrado_perdido"]}})
    n_clients = await db.clients.count_documents({})
    n_active_cases = await db.cases.count_documents({"status": "en_progreso"})
    pending_tasks = await db.tasks.find({"completed": False}, {"_id": 0}).sort("due_date", 1).limit(5).to_list(5)
    upcoming_events = await db.events.find({}, {"_id": 0}).sort("datetime", 1).limit(5).to_list(5)
    recent_docs = await db.documents.find({}, {"_id": 0, "content_b64": 0}).sort("uploaded_at", -1).limit(5).to_list(5)
    high_prio_leads = await db.leads.find({"ai_priority": "alta"}, {"_id": 0}).limit(5).to_list(5)
    return {
        "metrics": {
            "leads_total": n_leads,
            "leads_activos": n_active_leads,
            "clientes": n_clients,
            "expedientes_activos": n_active_cases,
        },
        "tareas_pendientes": pending_tasks,
        "proximas_citas": upcoming_events,
        "documentos_recientes": recent_docs,
        "leads_prioridad_alta": high_prio_leads,
    }

# ---------- AI ENDPOINTS ----------
@api_router.post("/ai/classify-lead/{lead_id}")
async def ai_classify_lead(lead_id: str, user=Depends(get_current_user)):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(404, "Lead no encontrado")
    sys = "Eres un asistente para un despacho de abogados. Clasifica leads por prioridad. Responde SIEMPRE en JSON válido con esta forma exacta: {\"prioridad\": \"alta|media|baja\", \"razon\": \"motivo breve en español\"}. No incluyas texto fuera del JSON."
    user_msg = f"Lead:\nNombre: {lead.get('name')}\nTipo asunto: {lead.get('matter_type')}\nFuente: {lead.get('source')}\nDescripción: {lead.get('description')}\nEmail: {lead.get('email')}\nTeléfono: {lead.get('phone')}"
    raw = await call_gpt(sys, user_msg)
    # parse
    import re, json as _json
    prio = "media"
    reason = raw.strip()
    try:
        m = re.search(r"\{.*\}", raw, re.S)
        if m:
            parsed = _json.loads(m.group(0))
            prio = parsed.get("prioridad", "media").lower()
            if prio not in ["alta", "media", "baja"]:
                prio = "media"
            reason = parsed.get("razon", "")
    except Exception:
        pass
    await db.leads.update_one({"id": lead_id}, {"$set": {"ai_priority": prio, "ai_priority_reason": reason}})
    return {"prioridad": prio, "razon": reason, "disclaimer": "Sugerencia generada por IA. Revise siempre."}

@api_router.post("/ai/case-summary/{case_id}")
async def ai_case_summary(case_id: str, user=Depends(get_current_user)):
    case = await db.cases.find_one({"id": case_id}, {"_id": 0})
    if not case:
        raise HTTPException(404, "Expediente no encontrado")
    notes = await db.notes.find({"case_id": case_id}, {"_id": 0}).to_list(50)
    tasks = await db.tasks.find({"case_id": case_id}, {"_id": 0}).to_list(50)
    events = await db.events.find({"case_id": case_id}, {"_id": 0}).to_list(50)
    docs = await db.documents.find({"case_id": case_id}, {"_id": 0, "content_b64": 0}).to_list(50)
    ctx = f"Expediente: {case.get('title')} ({case.get('code')})\nTipo: {case.get('matter_type')}\nEstado: {case.get('status')}\nDescripción: {case.get('description')}\n\nNotas internas:\n"
    for n in notes:
        ctx += f"- [{n.get('created_at','')[:10]}] {n.get('content')}\n"
    ctx += "\nTareas:\n"
    for t in tasks:
        ctx += f"- {t.get('title')} (prio {t.get('priority')}, vence {t.get('due_date','—')}, {'completa' if t.get('completed') else 'pendiente'})\n"
    ctx += "\nEventos:\n"
    for e in events:
        ctx += f"- {e.get('datetime','')} {e.get('title')}\n"
    ctx += "\nDocumentos:\n"
    for d in docs:
        ctx += f"- {d.get('name')} ({d.get('category')})\n"
    sys = "Eres un asistente jurídico. Resume el expediente de forma clara, neutra y profesional en español. Estructura: 1) Situación actual, 2) Hechos relevantes, 3) Próximos pasos sugeridos, 4) Riesgos o puntos de atención. No des asesoramiento legal definitivo, solo sintetiza la información existente."
    summary = await call_gpt(sys, ctx)
    summary_final = summary + DISCLAIMER
    await db.cases.update_one({"id": case_id}, {"$set": {"ai_summary": summary_final, "ai_summary_at": now_iso()}})
    return {"summary": summary_final}

@api_router.post("/ai/draft-email")
async def ai_draft_email(data: AIDraftEmailIn, user=Depends(get_current_user)):
    sys = "Eres un asistente que redacta emails jurídicos en español. Tono formal, claro, prudente. NUNCA des asesoramiento legal definitivo: usa fórmulas como 'a reserva de revisión', 'según la documentación aportada'. Estructura: saludo, cuerpo, despedida, firma genérica '[Su firma]'. Devuelve únicamente el email."
    msg = f"Propósito: {data.purpose}\nCliente: {data.client_name or '—'}\nContexto: {data.context or '—'}\nTono: {data.tone}"
    draft = await call_gpt(sys, msg)
    return {"draft": draft + DISCLAIMER}

@api_router.post("/ai/extract-document")
async def ai_extract_document(data: AIExtractIn, user=Depends(get_current_user)):
    sys = "Eres un extractor de datos de documentos legales. Devuelve SIEMPRE JSON válido con esta forma: {\"nombres\":[...], \"fechas\":[...], \"entidades\":[...], \"importes\":[...], \"referencias\":[...]}. Si un campo no aplica, devuelve lista vacía."
    raw = await call_gpt(sys, data.text[:4000])
    import re, json as _json
    parsed = {"nombres": [], "fechas": [], "entidades": [], "importes": [], "referencias": []}
    try:
        m = re.search(r"\{.*\}", raw, re.S)
        if m:
            parsed = _json.loads(m.group(0))
    except Exception:
        pass
    parsed["disclaimer"] = "Datos sugeridos por IA — confirme manualmente antes de usar."
    return parsed

@api_router.post("/ai/summarize-notes")
async def ai_summarize_notes(data: AISummarizeNotesIn, user=Depends(get_current_user)):
    sys = "Eres un asistente. Resume notas de reuniones en español con esta estructura exacta:\n**Puntos clave:**\n- ...\n**Tareas pendientes:**\n- ...\n**Próximos pasos:**\n- ...\nUsa bullets concisos."
    summary = await call_gpt(sys, data.text[:5000])
    return {"summary": summary + DISCLAIMER}

@api_router.post("/ai/search")
async def ai_search(data: AISearchIn, user=Depends(get_current_user)):
    # gather corpus
    leads = await db.leads.find({}, {"_id": 0, "name": 1, "description": 1, "notes": 1, "id": 1}).to_list(500)
    clients = await db.clients.find({}, {"_id": 0, "name": 1, "company": 1, "id": 1}).to_list(500)
    cases = await db.cases.find({}, {"_id": 0, "title": 1, "description": 1, "code": 1, "id": 1}).to_list(500)
    notes = await db.notes.find({}, {"_id": 0, "content": 1, "case_id": 1, "id": 1}).to_list(500)
    docs = await db.documents.find({}, {"_id": 0, "name": 1, "category": 1, "text_content": 1, "id": 1}).to_list(500)

    corpus_lines = []
    for x in leads:
        corpus_lines.append(f"[lead:{x['id']}] {x.get('name','')} — {x.get('description','') or ''} {x.get('notes','') or ''}")
    for x in clients:
        corpus_lines.append(f"[cliente:{x['id']}] {x.get('name','')} {x.get('company','') or ''}")
    for x in cases:
        corpus_lines.append(f"[expediente:{x['id']}] {x.get('code','')} {x.get('title','')} — {x.get('description','') or ''}")
    for x in notes:
        corpus_lines.append(f"[nota:{x['id']}] {x.get('content','')[:300]}")
    for x in docs:
        corpus_lines.append(f"[doc:{x['id']}] {x.get('name','')} {x.get('category','')} {(x.get('text_content','') or '')[:300]}")
    corpus = "\n".join(corpus_lines)[:12000]
    sys = "Eres un buscador semántico interno del despacho. Recibes una consulta y un corpus con líneas etiquetadas [tipo:id]. Devuelve los 5 resultados más relevantes en JSON: {\"resultados\":[{\"tipo\":\"lead|cliente|expediente|nota|doc\", \"id\":\"...\", \"motivo\":\"breve justificación\"}]}. Si no hay nada relevante, devuelve lista vacía."
    msg = f"Consulta: {data.query}\n\nCorpus:\n{corpus}"
    raw = await call_gpt(sys, msg)
    import re, json as _json
    out = {"resultados": []}
    try:
        m = re.search(r"\{.*\}", raw, re.S)
        if m:
            out = _json.loads(m.group(0))
    except Exception:
        pass
    return out

# ---------- SEED ----------
@api_router.post("/seed")
async def seed_data():
    # idempotent: only seeds if no admin exists
    existing_admin = await db.users.find_one({"email": "admin@legalflow.es"})
    if existing_admin:
        return {"seeded": False, "reason": "Ya existe seed"}
    # Users
    users_seed = [
        {"id": new_id(), "email": "admin@legalflow.es", "password_hash": hash_password("Admin123!"), "name": "Carmen Vega", "role": "admin", "created_at": now_iso()},
        {"id": new_id(), "email": "abogado@legalflow.es", "password_hash": hash_password("Abogado123!"), "name": "Javier Ríos", "role": "abogado", "created_at": now_iso()},
        {"id": new_id(), "email": "asistente@legalflow.es", "password_hash": hash_password("Asistente123!"), "name": "Lucía Marín", "role": "asistente", "created_at": now_iso()},
        {"id": new_id(), "email": "cliente@legalflow.es", "password_hash": hash_password("Cliente123!"), "name": "Pablo Herrera", "role": "cliente", "created_at": now_iso()},
    ]
    await db.users.insert_many(users_seed)
    admin_id = users_seed[0]["id"]
    abog_id = users_seed[1]["id"]

    # Leads
    leads_seed = [
        {"id": new_id(), "name": "María González", "email": "maria.g@gmail.com", "phone": "+34 612 345 678", "source": "Web", "matter_type": "Civil — Herencia", "description": "Disputa hereditaria con dos hermanos. Inmueble en Madrid valorado 480.000€.", "status": "consulta_agendada", "assigned_to": abog_id, "created_at": now_iso(), "history": [{"at": now_iso(), "by": "Carmen Vega", "action": "Lead creado"}], "notes": "Llamada inicial el martes.", "ai_priority": "alta", "ai_priority_reason": "Asunto patrimonial de alto valor con urgencia familiar."},
        {"id": new_id(), "name": "Roberto Silva", "email": "rsilva@empresa.com", "phone": "+34 699 112 233", "source": "Referido", "matter_type": "Mercantil — Contratos", "description": "Revisión de contrato de distribución internacional.", "status": "propuesta_enviada", "assigned_to": abog_id, "created_at": now_iso(), "history": [], "notes": "Pendiente respuesta", "ai_priority": "media", "ai_priority_reason": "Asunto recurrente, valor medio."},
        {"id": new_id(), "name": "Ana Pérez", "email": "ana.perez@hotmail.com", "phone": "+34 645 778 990", "source": "LinkedIn", "matter_type": "Laboral — Despido", "description": "Despido improcedente, busca indemnización.", "status": "nuevo", "assigned_to": None, "created_at": now_iso(), "history": [], "notes": "", "ai_priority": None, "ai_priority_reason": None},
        {"id": new_id(), "name": "Carlos Méndez", "email": "carlos.m@gmail.com", "phone": "+34 611 222 333", "source": "Web", "matter_type": "Fiscal", "description": "Inspección de Hacienda en curso.", "status": "contactado", "assigned_to": abog_id, "created_at": now_iso(), "history": [], "notes": "", "ai_priority": "alta", "ai_priority_reason": "Plazo administrativo apremiante."},
    ]
    await db.leads.insert_many(leads_seed)

    # Clients
    clients_seed = [
        {"id": new_id(), "name": "Pablo Herrera", "email": "cliente@legalflow.es", "phone": "+34 600 111 222", "address": "C/ Serrano 45, Madrid", "company": "Herrera Consulting", "has_portal_access": True, "created_at": now_iso()},
        {"id": new_id(), "name": "Industrial Vega S.L.", "email": "legal@industrialvega.com", "phone": "+34 911 234 567", "address": "Pol. Ind. Las Mercedes, Madrid", "company": "Industrial Vega S.L.", "has_portal_access": False, "created_at": now_iso()},
        {"id": new_id(), "name": "Elena Castro", "email": "elena.castro@gmail.com", "phone": "+34 678 444 555", "address": "C/ Goya 22, Madrid", "company": None, "has_portal_access": True, "created_at": now_iso()},
    ]
    await db.clients.insert_many(clients_seed)
    pablo_id = clients_seed[0]["id"]
    industrial_id = clients_seed[1]["id"]
    elena_id = clients_seed[2]["id"]

    # Cases
    cases_seed = [
        {"id": new_id(), "code": "EXP-2026-A1B2C3", "title": "Reclamación impago cliente CorpX", "client_id": pablo_id, "matter_type": "Mercantil", "status": "en_progreso", "description": "Reclamación de 32.500€ por servicios prestados.", "lead_attorney_id": abog_id, "next_deadline": "2026-06-15", "created_at": now_iso(), "timeline": [{"at": now_iso(), "by": "Javier Ríos", "action": "Expediente abierto"}, {"at": now_iso(), "by": "Javier Ríos", "action": "Requerimiento extrajudicial enviado"}], "ai_summary": None},
        {"id": new_id(), "code": "EXP-2026-D4E5F6", "title": "Defensa inspección Hacienda", "client_id": industrial_id, "matter_type": "Fiscal", "status": "en_progreso", "description": "Procedimiento de inspección IVA ejercicios 2023-2024.", "lead_attorney_id": abog_id, "next_deadline": "2026-05-30", "created_at": now_iso(), "timeline": [{"at": now_iso(), "by": "Javier Ríos", "action": "Expediente abierto"}], "ai_summary": None},
        {"id": new_id(), "code": "EXP-2026-G7H8I9", "title": "Divorcio contencioso", "client_id": elena_id, "matter_type": "Familia", "status": "espera", "description": "Divorcio con menores, custodia compartida en discusión.", "lead_attorney_id": abog_id, "next_deadline": "2026-07-10", "created_at": now_iso(), "timeline": [{"at": now_iso(), "by": "Javier Ríos", "action": "Expediente abierto"}], "ai_summary": None},
    ]
    await db.cases.insert_many(cases_seed)
    case1_id = cases_seed[0]["id"]
    case2_id = cases_seed[1]["id"]

    # Tasks
    tasks_seed = [
        {"id": new_id(), "title": "Preparar demanda monitoria", "due_date": "2026-06-01", "priority": "alta", "case_id": case1_id, "assigned_to": abog_id, "completed": False, "created_at": now_iso()},
        {"id": new_id(), "title": "Recopilar facturas pendientes", "due_date": "2026-05-28", "priority": "media", "case_id": case1_id, "assigned_to": users_seed[2]["id"], "completed": False, "created_at": now_iso()},
        {"id": new_id(), "title": "Preparar alegaciones IVA 2023", "due_date": "2026-05-25", "priority": "alta", "case_id": case2_id, "assigned_to": abog_id, "completed": False, "created_at": now_iso()},
        {"id": new_id(), "title": "Llamar a cliente Pablo H.", "due_date": "2026-05-22", "priority": "baja", "case_id": case1_id, "assigned_to": abog_id, "completed": True, "created_at": now_iso()},
    ]
    await db.tasks.insert_many(tasks_seed)

    # Events
    events_seed = [
        {"id": new_id(), "title": "Vista oral — Reclamación CorpX", "datetime": "2026-06-15T10:00:00", "case_id": case1_id, "location": "Juzgado de lo Mercantil nº4 Madrid", "description": "Audiencia previa", "created_at": now_iso()},
        {"id": new_id(), "title": "Reunión con Pablo Herrera", "datetime": "2026-05-23T17:00:00", "client_id": pablo_id, "case_id": case1_id, "location": "Despacho", "description": "Revisión estrategia", "created_at": now_iso()},
        {"id": new_id(), "title": "Comparecencia Hacienda", "datetime": "2026-05-30T09:30:00", "case_id": case2_id, "location": "Agencia Tributaria Madrid", "description": "Alegaciones IVA", "created_at": now_iso()},
    ]
    await db.events.insert_many(events_seed)

    # Notes
    notes_seed = [
        {"id": new_id(), "content": "Cliente confirma que CorpX ya ha sido requerida 2 veces sin respuesta.", "case_id": case1_id, "author_id": abog_id, "author_name": "Javier Ríos", "created_at": now_iso()},
        {"id": new_id(), "content": "Hacienda solicita documentación adicional para 4 trimestres.", "case_id": case2_id, "author_id": abog_id, "author_name": "Javier Ríos", "created_at": now_iso()},
    ]
    await db.notes.insert_many(notes_seed)

    # Documents
    docs_seed = [
        {"id": new_id(), "name": "Contrato_Servicios_CorpX.pdf", "category": "contrato", "case_id": case1_id, "client_id": pablo_id, "mime": "application/pdf", "uploaded_at": now_iso(), "uploaded_by": "Javier Ríos", "extracted_data": None, "text_content": "Contrato de prestación de servicios entre Pablo Herrera (Herrera Consulting) y CorpX S.A. Importe 32.500€. Vencimiento 30/01/2026."},
        {"id": new_id(), "name": "Requerimiento_Hacienda.pdf", "category": "notificación", "case_id": case2_id, "client_id": industrial_id, "mime": "application/pdf", "uploaded_at": now_iso(), "uploaded_by": "Lucía Marín", "extracted_data": None, "text_content": "Requerimiento de la Agencia Tributaria para aportar documentación IVA ejercicios 2023 y 2024."},
        {"id": new_id(), "name": "Acta_Reunion_Mayo.docx", "category": "acta", "client_id": pablo_id, "mime": "application/docx", "uploaded_at": now_iso(), "uploaded_by": "Carmen Vega", "extracted_data": None, "text_content": "Acta de reunión con cliente, acuerdos sobre próximos pasos."},
    ]
    await db.documents.insert_many(docs_seed)

    # Messages portal
    msgs_seed = [
        {"id": new_id(), "content": "Buenos días Pablo, hemos enviado el requerimiento a CorpX. Le mantendremos informado.", "client_id": pablo_id, "from_user_id": abog_id, "from_name": "Javier Ríos", "from_role": "abogado", "created_at": now_iso(), "read": True},
    ]
    await db.messages.insert_many(msgs_seed)

    return {"seeded": True, "users": 4, "leads": len(leads_seed), "clients": len(clients_seed), "cases": len(cases_seed)}

@api_router.get("/")
async def root():
    return {"app": "LegalFlow AI CRM", "status": "ok"}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    # auto-seed on startup if empty
    count = await db.users.count_documents({})
    if count == 0:
        logger.info("Seeding initial data...")
        try:
            await seed_data()
        except Exception as e:
            logger.exception(f"Seed failed: {e}")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
