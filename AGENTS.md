# POtoalbum — Reglas de proyecto (RAMA-00)

Este repositorio implementa la base común **RAMA-00** de POtoalbum.

## Stack técnico de RAMA-00
- **Gestor:** `pnpm` workspaces
- **Lenguaje:** TypeScript estricto (`tsconfig.base.json`)
- **Esquema central:** `packages/album-schema` (`@potoalbum/album-schema`, Zod)
- **Web App:** `apps/web` (`@potoalbum/web`, Next.js App Router + Tailwind CSS v4)

## Reglas fijas
1. **Aislamiento por rama y carpeta:** desarrollar cada funcionalidad en `feat/rama-XX-[slug]` tocando únicamente su `[carpeta destino]`. No invadir carpetas de otras ramas ni añadir dependencias innecesarias.
2. **Contratos centrales:** respetar los tipos y esquemas de `packages/album-schema` (`Trip`, `Album`, `MediaAsset`, `StorageLocation`, `QuotaCategory`, `TransparencyAggregate`, `RevenueLedgerWeight`). Todo código nuevo debe validar y serializar limpio contra ellos.
3. **Filtro UX "wow & pleasant":**
   - Subir y ver recuerdos en móvil y escritorio sin pasos extra.
   - Ocultar opciones técnicas (EXIF, Git, venta, trazabilidad o gestión avanzada) bajo demanda.
   - Mantener calma visual sin avisos invasivos ni ruido visual.
4. **Nube, trazabilidad y transparencia:**
   - Mantener trazabilidad real en `StorageLocation` cuando intervengan Google Cloud (GCP) o AWS.
   - Considerar las 6 cuotas independientes: `Almacenamiento`, `Retención`, `Ancho de banda`, `Compartir/TV`, `Tienda`, `Git Pro`.
   - Publicar únicamente datos agregados y anónimos en `/transparency` y mantener referencias de peso para `revenue-ledger`.
5. **Criterio de cierre (Prompt v1 / v2):**
   - Flujo básico verificado en móvil y escritorio.
   - Validación limpia con `packages/album-schema` (`pnpm test`, `pnpm typecheck`, `pnpm build`).
   - Aislamiento de carpetas respetado.
