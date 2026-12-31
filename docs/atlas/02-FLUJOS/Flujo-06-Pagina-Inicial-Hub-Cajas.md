---
titulo: "Flujo 06 — Página Inicial (Hub de Cajas Bento)"
tipo_nota: flujo
rol: todos
salud: saludable
friccion: baja
rutas_principales:
  - "Tab Inicio (App.tsx)"
actualizado: 2026-12-30
tags:
  - atlas/flujo
---

# Flujo 06 — Página Inicial (Hub de Cajas Bento)

## Resumen
Punto de entrada por defecto al abrir o iniciar sesión en **WJGEEKS 3D PRO** (sin afectar deep-links `?tab=`, `?ot=`, `?cot=`, `?portal=cliente` ni `?draft_review=`). Presenta un bloque superior de **6 Accesos Rápidos**, **4 micro-métricas vivas clicables**, buscador de apartados, filtro sticky por área y los **5 Hubs completos** (`Ventas`, `Taller`, `Finanzas`, `Gestión`, `Herramientas`) con acceso en 1 toque a las **23 pestañas operativas** (**24 pestañas totales** contando `inicio`, incluyendo **Seguimiento Comercial** `radar_comercial` y **Envíos Nacionales** `envios`). Cobertura verificada al 100% con `@playwright/mcp` en `1440×900`, `390×844` y móvil extremo `360×780` (Claro + Oscuro, `0` errores consola, `0` overflow).

## Diagrama de recorrido

```mermaid
flowchart TD
    A["Usuario inicia sesión o abre WJGEEKS"] --> B{"¿URL tiene deep-link (?tab, ?ot, ?cot, ?portal)?"}
    B -->|"Sí"| C["Abre el módulo o portal solicitado"]
    B -->|"No"| D["HomeHubView.tsx (activeTab = 'inicio')"]
    D --> E["buildHomeHubMetrics.ts (lee estado en memoria de App.tsx)"]
    E --> F["Hero 4 métricas + Buscador + 6 Accesos Rápidos + 5 Hubs (23 pestañas)"]
    F --> G{"¿useAuthorization permite Hub y Tab?"}
    G -->|"Sí"| H["Navega en 1 toque (setActiveHub + setActiveTab)"]
    G -->|"No"| I["Caja visible deshabilitada (candado + aria-disabled + toast)"]
```

## Paso a paso y mapeo técnico

| Paso | Qué ocurre | Archivo / Componente | Servicio / Helper | Datos / Origen |
| --- | --- | --- | --- | --- |
| 1 | Entrada y retorno global | `src/App.tsx`, `src/components/ui/HeaderMinimal.tsx`, `src/components/ui/BottomNavBar.tsx` | `useAuthorization.ts` | Estado React + sesión |
| 2 | Cálculo de KPIs en vivo (solo lectura) | `src/features/homeHub/utils/buildHomeHubMetrics.ts` | `alertSystem.ts`, `orderClosureHelper.ts`, `seguimientoComercialHelper.ts`, `enviosService.ts` | Memoria `App.tsx` + caché local envíos (cero cambios SQL) |
| 3 | Renderizado Bento dual tema + motion seguro | `src/features/homeHub/components/HomeHubView.tsx` | `src/index.css` (`.wjg-home-*`) | Props vivas |
| 4 | Pruebas unitarias de cobertura y métricas | `src/features/homeHub/utils/buildHomeHubMetrics.test.ts` | Vitest | Mocks en memoria |
