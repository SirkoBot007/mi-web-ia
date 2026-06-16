# LegalFlow AI CRM — PRD

## Objetivo
CRM jurídico móvil (Expo) con IA para abogados independientes y despachos boutique. Interfaz en español, diseño legal-tech premium (azul oscuro #1E3A8A, gris, blanco, acentos champagne).

## Stack
- **Frontend**: Expo SDK 54, expo-router (tabs + stack), React Native, expo-image, expo-linear-gradient, SafeAreaProvider.
- **Backend**: FastAPI + MongoDB (motor async).
- **Auth**: Email/password con JWT (bcrypt). 4 roles: admin, abogado, asistente, cliente.
- **IA**: OpenAI GPT-5.2 vía `emergentintegrations` + Emergent Universal Key.

## Roles
admin · abogado · asistente · cliente (portal restringido)

## Modelos MongoDB
users, leads, clients, cases, tasks, events, documents, notes, messages.

## Endpoints principales
- /api/auth/{login,register,me}
- /api/dashboard
- CRUD /api/leads /api/clients /api/cases /api/tasks /api/events /api/documents /api/notes /api/messages
- POST /api/leads/{id}/convert — convierte lead a cliente
- IA: /api/ai/classify-lead/{id}, /api/ai/case-summary/{id}, /api/ai/draft-email, /api/ai/extract-document, /api/ai/summarize-notes, /api/ai/search

## Pantallas implementadas (Fase 1-5)
login, dashboard, leads (lista+detalle+crear+pipeline), clientes (lista+detalle), expedientes (lista+detalle con tabs Resumen/Cronología/Docs), calendario, documentos, búsqueda IA, redactor de emails IA, portal del cliente (mensajería), ajustes, más.

## Funciones IA (todas con disclaimer "Borrador IA — revisar siempre")
1. Clasificación de lead (alta/media/baja + razón)
2. Resumen de expediente (situación, hechos, próximos pasos, riesgos)
3. Redactor de emails jurídicos (tono formal/cordial/directo)
4. Extracción de datos de documentos (nombres, fechas, entidades, importes, referencias)
5. Resumen de notas/reuniones (puntos clave, tareas, próximos pasos)
6. Búsqueda semántica interna en clientes/leads/expedientes/notas/docs

## Cuentas seed
admin@legalflow.es / Admin123!  
abogado@legalflow.es / Abogado123!  
asistente@legalflow.es / Asistente123!  
cliente@legalflow.es / Cliente123!

## Pendiente / Próximas fases
- Upload de archivos reales (actualmente sólo texto)
- Roles/permisos granulares más allá del split cliente↔staff
- Notificaciones push (no solicitadas)
- Calendario interactivo con creación visual de citas
