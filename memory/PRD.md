# LegalFlow AI CRM — PRD (v2)

## Stack (sin cambios v1)
Expo SDK 54, FastAPI + MongoDB (motor), JWT auth, GPT-5.2 via Emergent Universal Key.

## Roles
admin, abogado, asistente, cliente (portal restringido).

## Colecciones MongoDB
users, leads, clients, cases, tasks, events, documents, notes, messages.
**v2 nueva**: `activity_log` (auditoría).
**v2 campos**: `clients.assigned_attorney_id`, `documents.file_size`, `documents.extracted_at`, `leads.converted_at`.

## Endpoints
**v1**: /api/auth/{login,register,me}, /api/dashboard, CRUD /api/leads /api/clients /api/cases /api/tasks /api/events /api/documents /api/notes /api/messages, /api/leads/{id}/convert, IA: /api/ai/{classify-lead/{id}, case-summary/{id}, draft-email, extract-document, summarize-notes, search}.

**v2 nuevos**:
- POST /api/documents/upload — recibe `{name, mime, content_b64, case_id?, client_id?, category?}`. Decodifica PDF/DOCX a texto, ejecuta extracción IA automática.
- GET /api/documents/{id}/download — devuelve content_b64 (cliente solo accede a los suyos).
- GET /api/cases/{id}/timeline — cronología enriquecida (estado + nota + documento + tarea + cita + mensaje).
- GET /api/activity-log — registro de auditoría (sólo admin).
- GET /api/metrics — KPIs operativos.
- GET /api/reports/monthly?year=&month= — reporte mensual.

## Permisos granulares (v2)
- Admin → acceso total.
- Abogado → casos con `lead_attorney_id == user.id`; clientes asignados o no asignados.
- Asistente → lectura, sin acciones de eliminar.
- Cliente → sólo `client.email == user.email`.

## Auditoría
`activity_log` registra: login, lead_create/delete/convert, case_create/update, document_upload, ai_classify_lead, ai_case_summary, message_send.

## Pantallas
**v1**: login, dashboard, leads (lista+detalle), clientes (lista+detalle), expedientes (lista+detalle 3 tabs), calendario, documentos, búsqueda IA, redactor IA, portal cliente, ajustes, más.

**v2**:
- **Documentos**: botón "Subir archivo" con expo-document-picker (PDF/DOCX/TXT, máx 6MB), extracción IA automática, datos sugeridos en cada card.
- **Expediente → Cronología**: timeline enriquecida (estado, notas, docs, tareas, citas, mensajes) con códigos de color.
- **Dashboard**: bloque "Conversión" con tasa, tiempo medio, tareas vencidas.
- **Portal**: hero card oscura con resumen, hitos visibles, mensajes claros.
- **Más**: entradas filtradas por rol.
- **Reportes** (nueva, admin/abogado): métricas + reporte mensual con navegador.
- **Auditoría** (nueva, sólo admin): registro tipado de acciones.

## IA
Toda salida con disclaimer "Borrador IA — revisar siempre". Ninguna recomendación legal automática.

## Cuentas seed
admin@legalflow.es / Admin123! · abogado@legalflow.es / Abogado123! · asistente@legalflow.es / Asistente123! · cliente@legalflow.es / Cliente123!
