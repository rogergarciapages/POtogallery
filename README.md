# POtoalbum

**POtoalbum** es un álbum de fotos digital diseñado para guardar, organizar y revivir recuerdos sin fricción ni ruido visual, tanto en móvil como en escritorio.

Su filosofía combina una **experiencia serena y directa** para el día a día con una **capa técnica transparente y bajo demanda** para quienes quieren saber exactamente dónde viven sus fotos, cuánto ocupan y qué costes generan.

## Filosofía del proyecto

- **Cero fricción en lo esencial:** abrir un álbum, añadir fotos y ver tus recuerdos funciona al instante desde móvil o escritorio, sin configuraciones previas ni pasos innecesarios.
- **Calma visual:** la interfaz cede todo el protagonismo a las fotografías, evitando avisos invasivos, botones redundantes o sobrecarga visual.
- **Capa avanzada bajo demanda:** opciones técnicas como metadatos EXIF, trazabilidad de almacenamiento en nube, versionado Git o gestión de tienda permanecen ocultas hasta que decides consultarlas.
- **Transparencia real:** métricas agregadas y anónimas públicas en `/transparency` sobre uso de almacenamiento, distribución en nube y reparto de costes.

## Funcionalidades principales

### Experiencia de álbum (móvil y escritorio)
- **Organización por viajes y álbumes:** estructura clara pensada para agrupar recuerdos por momentos y destinos (`Trip` y `Album`).
- **Carga inmediata de recuerdos:** selección múltiple desde móvil o escritorio y soporte de arrastrar y soltar.
- **Visor a pantalla completa accesible:** navegación fluida con teclado y gestos sobre `<dialog>` nativo, optimizado para carga rápida de imágenes.
- **Inspector técnico bajo demanda:** panel desplegable dentro de cada foto para consultar metadatos EXIF (con privacidad de GPS), ubicación de almacenamiento y datos del esquema.

### Nube, cuotas independientes y transparencia
- **Trazabilidad de almacenamiento (`StorageLocation`):** registro claro de proveedor (`local`, Google Cloud o AWS), región, bucket, clase de almacenamiento y peso real de cada recuerdo.
- **Seis cuotas independientes:** seguimiento desacoplado para no mezclar usos distintos:
  - **Almacenamiento**
  - **Retención**
  - **Ancho de banda**
  - **Compartir / TV**
  - **Tienda**
  - **Git Pro**
- **Portal público `/transparency`:** vista abierta con datos estrictamente agregados y anónimos, distribución regional en nube y pesos de referencia para el libro de atribución de costes (`revenue-ledger`).

### Contratos y arquitectura modular
- **Esquema central validado (`packages/album-schema`):** todos los álbumes, viajes, fotografías, ubicaciones en nube y reportes de transparencia se validan y serializan de forma estricta con TypeScript y Zod.
- **Diseño modular extensible:** preparado para crecer con nuevas capacidades independientes (sincronización cloud, proyección en TV, tienda de copias/licencias o versionado Git avanzado) sin afectar al flujo principal.

## Stack técnico

- **Monorepo:** `pnpm` workspaces + TypeScript estricto
- **Esquema y validación:** `@potoalbum/album-schema` (Zod)
- **Aplicación web:** Next.js (App Router), React 19 y Tailwind CSS v4

## Estructura del repositorio

```text
.
├── packages/
│   └── album-schema/   # Tipos, validación y serialización central
└── apps/
    └── web/            # Aplicación web principal (/) y portal público (/transparency)
```

## Desarrollo local

```bash
pnpm install
pnpm test
pnpm dev
```

Abre `http://localhost:3000` para explorar el álbum y `http://localhost:3000/transparency` para ver el panel de transparencia.
