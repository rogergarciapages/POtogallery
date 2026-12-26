# POtoalbum (`RAMA-00`)

Álbum de fotos digital modular organizado por ramas funcionales (`RAMA-XX`) sobre una base común (`RAMA-00`), diseñado bajo el principio UX **"wow & pleasant"**: cero fricción para subir y revivir recuerdos en móvil y escritorio, con la capa técnica y de trazabilidad en la nube disponible bajo demanda.

## Stack de `RAMA-00`

- **Monorepo:** `pnpm` workspaces + TypeScript estricto
- **Contratos centrales:** `packages/album-schema` (`@potoalbum/album-schema`) con validación y serialización en Zod
- **App web (móvil y escritorio):** `apps/web` (`@potoalbum/web`) con Next.js (App Router), React 19 y Tailwind CSS v4
- **UI nativa y accesible:** `<dialog>` nativo para visores modales, carga prioritaria de imágenes (`fetchPriority` / `loading="lazy"`) y divulgación progresiva para metadatos técnicos

## Estructura modular

```text
.
├── packages/
│   └── album-schema/     # Contratos centrales: Trip, Album, MediaAsset, StorageLocation, Quotas, TransparencyAggregate
└── apps/
    └── web/              # Experiencia principal (/) y transparencia pública (/transparency)
```

## Reglas fijas de desarrollo por ramas

1. **Aislamiento por rama y carpeta:** cada nueva funcionalidad vive en `feat/rama-XX-[slug]` y modifica únicamente su `[carpeta destino]`.
2. **Contratos centrales:** todo modelo nuevo debe validar y serializar limpio contra `@potoalbum/album-schema`.
3. **Filtro UX "wow & pleasant":**
   - Flujo principal (subir y ver recuerdos en móvil y escritorio) sin pasos extra.
   - Capa técnica (EXIF, Git, venta, trazabilidad avanzada) oculta hasta que el usuario la solicite.
   - Calma visual: sin ruido visual, avisos invasivos ni botones innecesarios.
4. **Nube, trazabilidad y transparencia:**
   - Trazabilidad real de `StorageLocation` (GCP, AWS o sesión local).
   - Impacto desacoplado en las 6 cuotas independientes: `Almacenamiento`, `Retención`, `Ancho de banda`, `Compartir/TV`, `Tienda` y `Git Pro`.
   - Datos agregados y anónimos publicables en `/transparency` y pesos de referencia para `revenue-ledger`.

## Inicio rápido

```bash
pnpm install
pnpm test
pnpm dev
```
