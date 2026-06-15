# El Visualizador — Plataforma de Diagnóstico de Procesos

![Python](https://img.shields.io/badge/Python-3.12-3776AB?style=flat&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.111-009688?style=flat&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.4-3178C6?style=flat&logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?style=flat&logo=postgresql&logoColor=white)
![Claude](https://img.shields.io/badge/Anthropic-Claude_Sonnet-D97757?style=flat&logo=anthropic&logoColor=white)

> Plataforma web interactiva que muestra a directivos de PYMEs cuánto dinero pierden sus procesos ineficientes — y cuánto pueden recuperar.

---

## Descripción general

**El Visualizador** reemplaza el informe PDF de consultoría tradicional con una experiencia visual e interactiva. El consultor de Apralize Innovations sube los datos del diagnóstico desde el **Portal Admin** y el cliente accede al **Portal Cliente** para explorar sus resultados.

El portal cliente tiene dos modos:

- **Modo Explorador** — Dashboard libre con 7 pestañas donde el cliente navega a su ritmo, prueba combinaciones en el simulador y profundiza donde quiera.
- **Modo Presentación** — Flujo guiado tipo slideshow que el consultor usa en reuniones de venta para contar la historia de los datos de forma secuencial.

---

## Funcionalidades principales

- 🤖 **Importación Inteligente con IA** — Pegás la transcripción de una reunión de consultoría y Claude extrae automáticamente procesos, pasos, personas, herramientas, fugas de ingreso y oportunidades de mejora.
- 🗺️ **Mapas de proceso interactivos** — Construidos con React Flow, con nodos y edges custom y toggle animado AS-IS / TO-BE para mostrar el estado actual vs. el estado objetivo.
- 💰 **Simulador de ROI** — El cliente activa y desactiva oportunidades y ve en tiempo real cómo cambian el ahorro anual, el revenue uplift, la inversión y el payback.
- 📊 **Dashboard con 7 pestañas** — Resumen, Mapa de Procesos, Análisis de Personas, Fugas de Ingreso, Cascada de Errores, Simulador ROI y Ops Canvas.
- 🎯 **Modo Presentación** — Slideshow fullscreen con navegación por teclado (← →, ESC), configurable por el admin para cada cliente.
- 🔐 **Sistema de roles Admin / Cliente** — Autenticación con JWT. El admin ve todas las empresas; el cliente solo ve su diagnóstico.

---

## Stack tecnológico

| Capa | Tecnología |
|---|---|
| **Frontend** | React 18 + Vite + TypeScript + Tailwind CSS |
| **Backend** | Python 3.12 + FastAPI + SQLAlchemy + Alembic |
| **Base de datos** | PostgreSQL 16 |
| **Mapas de proceso** | React Flow (nodos y edges custom) |
| **Gráficos** | Recharts + Nivo (heatmaps, funnels, áreas) |
| **Animaciones** | Framer Motion |
| **IA** | Anthropic Claude Sonnet (`claude-sonnet-4-6`) |
| **Exportación PDF** | WeasyPrint |
| **State management** | Zustand |
| **Validación** | Pydantic v2 (backend) + Zod + React Hook Form (frontend) |
| **Hosting** | Vercel (frontend) + VPS con Docker (backend) |

---

## Arquitectura

```
Browser (React + Vite)
       │
       │  REST API (JSON)
       ▼
FastAPI (Python)
  ├── Auth (JWT)
  ├── CRUD de entidades
  ├── Motor de cálculo ROI
  ├── Generador de PDF (WeasyPrint)
  └── Servicio de IA (ai_extractor.py)
            │
            ├── PostgreSQL (datos del diagnóstico)
            └── Anthropic Claude API (extracción de transcripciones)
```

El frontend consume la API REST del backend. El backend gestiona la autenticación, los cálculos de ROI y la comunicación con Claude. PostgreSQL es la única fuente de verdad para los datos.

---

## Importación Inteligente con IA

La funcionalidad más sofisticada del sistema está en [`backend/app/services/ai_extractor.py`](backend/app/services/ai_extractor.py).

El consultor pega una o varias transcripciones de reuniones de consultoría y el sistema extrae automáticamente toda la estructura del diagnóstico usando Claude Sonnet.

### Flujo de extracción

**1. Chunking automático**
Si la transcripción supera los 22.000 caracteres, se divide en fragmentos respetando marcadores de timestamp y saltos de párrafo, para no cortar frases a la mitad.

**2. 3 llamadas paralelas a Claude por chunk**

Cada fragmento se procesa con tres llamadas independientes y especializadas:

| Llamada | Extrae |
|---|---|
| Call 1 | Procesos de negocio, pasos, flujos de datos entre pasos |
| Call 2a | Aplicaciones / herramientas, entrevistados y pain points |
| Call 2b | Oportunidades de mejora, fugas de ingresos |

Cada llamada tiene su propio system prompt con el rol de "Arquitecto de Procesos Senior" y reglas estrictas contra la alucinación: si un dato numérico no está dicho explícitamente en el texto, se omite.

**3. Merging y deduplicación**
Los resultados de todos los chunks se consolidan en una sola estructura. La deduplicación es por nombre normalizado (sin artículos, sin mayúsculas) para detectar el mismo proceso mencionado con distintas palabras.

**4. Consolidación semántica (4ª llamada)**
Si el resultado tiene más de 6 procesos, se hace una llamada final a Claude con toda la lista para fusionar procesos equivalentes con nombres distintos ("Gestión de presupuestos" + "Elaboración de presupuestos" → uno solo) y absorber sub-procesos como pasos del proceso padre. El resultado final tiene un máximo de 12 procesos.

### Resultado

El sistema devuelve un objeto estructurado que el consultor revisa en un wizard de 5 pasos antes de confirmar la importación. Cada entidad tiene un badge de confianza (`high` / `medium` / `low`) según si el dato fue dicho literalmente, calculado o inferido.

---

## Cómo correr el proyecto localmente

### Requisitos previos

- Node.js 20+
- Python 3.12+
- PostgreSQL 16+
- Una clave de API de Anthropic (para las funciones de IA)

### Instalación

```bash
# 1. Clonar el repositorio
git clone https://github.com/tu-usuario/el-visualizador.git
cd el-visualizador

# 2. Configurar variables de entorno del backend
cp backend/.env.example backend/.env
# Editar backend/.env con tus credenciales

# 3. Instalar dependencias del backend
cd backend
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

# 4. Crear la base de datos y correr migraciones
alembic upgrade head

# 5. Levantar el backend
uvicorn app.main:app --reload --port 8000

# 6. En otra terminal — configurar variables del frontend
cd ../frontend
cp .env.local.example .env.local
# Editar .env.local con la URL del backend

# 7. Instalar dependencias del frontend
npm install

# 8. Levantar el frontend
npm run dev
```

La app estará disponible en `http://localhost:5173`.

---

## Estructura del proyecto

```
el-visualizador/
├── .env.example                  ← variables para Docker / producción
├── Dockerfile
│
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── alembic/
│   │   └── versions/             ← migraciones de base de datos
│   └── app/
│       ├── api/
│       │   ├── deps.py           ← dependencias inyectadas (auth, DB)
│       │   └── routes/           ← 16 routers, uno por entidad
│       ├── core/                 ← config, seguridad, conexión DB
│       ├── models/               ← modelos SQLAlchemy (16 entidades)
│       ├── schemas/              ← schemas Pydantic
│       └── services/
│           ├── ai_extractor.py   ← extracción con Claude (IA)
│           ├── roi_engine.py     ← cálculo de ROI y payback
│           ├── insight_engine.py ← generación de insights automáticos
│           ├── pdf_generator.py  ← exportación de informes
│           └── email.py          ← emails de bienvenida a clientes
│
└── frontend/
    ├── .env.local.example
    ├── package.json
    └── src/
        ├── components/
        │   ├── charts/           ← RevenueFunnel, ErrorCascade
        │   ├── flow/             ← nodos, edges y panels de React Flow
        │   ├── layout/           ← AppShell, Header, Sidebar
        │   ├── presentation/     ← SlideWrapper, TeleprompterBar
        │   └── ui/               ← design system (Button, Badge, KPICard…)
        ├── pages/
        │   ├── admin/
        │   │   ├── companies/    ← CRUD empresas
        │   │   ├── diagnostics/  ← CRUD diagnósticos + wizard IA (5 pasos)
        │   │   └── processes/    ← editor visual de procesos
        │   └── client/
        │       └── explorer/
        │           └── tabs/     ← 7 tabs del portal cliente
        ├── store/                ← estado global con Zustand
        └── types/                ← tipos TypeScript compartidos
```

---

## Desarrollado por

**Pablo Boria** — Full Stack Developer @ Apralize Innovations

[![GitHub](https://img.shields.io/badge/GitHub-pabloboria-181717?style=flat&logo=github)](https://github.com/pabloboria)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-pablo--boria-0A66C2?style=flat&logo=linkedin)](https://linkedin.com/in/pablo-boria-1a635b268)
