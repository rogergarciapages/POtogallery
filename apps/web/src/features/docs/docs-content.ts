export type DocGroupId = "intro" | "git" | "storage" | "reference";

export interface DocCodeBlock {
  label: string;
  language: string;
  code: string;
}

export interface DocCallout {
  tone: "info" | "tip" | "warning";
  title: string;
  body: string;
}

export interface DocTable {
  headers: readonly string[];
  rows: readonly (readonly string[])[];
}

export interface DocSection {
  id: string;
  heading: string;
  paragraphs?: readonly string[];
  bullets?: readonly string[];
  codeBlocks?: readonly DocCodeBlock[];
  table?: DocTable;
  callout?: DocCallout;
  dynamicWidget?: "plans_table" | "aws_regions_table";
}

export interface DocPageDefinition {
  slug: string;
  group: DocGroupId;
  navTitle: string;
  title: string;
  subtitle: string;
  readTime: string;
  keywords: readonly string[];
  sections: readonly DocSection[];
}

export const DOC_GROUPS: readonly { id: DocGroupId; label: string }[] = [
  { id: "intro", label: "Introducción" },
  { id: "git", label: "Git en gitphoto" },
  { id: "storage", label: "Almacenamiento y Escalado" },
  { id: "reference", label: "API y Contratos" },
] as const;

export const DOC_PAGES: readonly DocPageDefinition[] = [
  {
    slug: "inicio",
    group: "intro",
    navTitle: "Visión general",
    title: "Documentación técnica de gitphoto",
    subtitle:
      "Guía oficial de docs.gitphoto.com para versionar álbumes y viajes con Git, gestionar almacenamiento multi-región AWS S3 y escalar o reducir cuotas sin sorpresas.",
    readTime: "3 min",
    keywords: ["inicio", "arquitectura", "docs", "gitphoto.com", "resumen"],
    sections: [
      {
        id: "como-funciona",
        heading: "Arquitectura en dos capas",
        paragraphs: [
          "gitphoto separa la experiencia visual serena (galerías limpias, Bento/Mosaico y visor a pantalla completa sin anuncios) de una capa técnica verificable pensada para fotógrafos y desarrolladores.",
          "Git versiona siempre la estructura del viaje, el orden, los pies de foto y las notas tipográficas en Markdown, mientras que los archivos multimedia (JPEG, PNG, WebP, AVIF, MP4) se deduplican mediante SHA-256 y se suben directamente al bucket de almacenamiento mediante URLs prefirmadas.",
        ],
        callout: {
          tone: "info",
          title: "Sin inflar tu repositorio .git ni pagar doble almacenamiento",
          body: "Al separar manifiesto y binarios mediante URLs prefirmadas, los commits siguen siendo ligeros e instantáneos incluso con galerías de cientos de fotografías en alta resolución.",
        },
      },
      {
        id: "mapa-documentacion",
        heading: "Qué encontrarás en esta biblioteca",
        table: {
          headers: ["Guía", "Contenido técnico cubierto"],
          rows: [
            [
              "Repositorios y viajes con Git",
              "Crear un repo, añadir/actualizar fotos y notas, borrar archivos con --prune, validar con --dry-run y revocar tokens.",
            ],
            [
              "CLI, Hooks y GitHub Actions",
              "Script gitphoto-sync.mjs sin dependencias, hook .git/hooks/pre-push, workflow CI y webhook HMAC.",
            ],
            [
              "Almacenamiento y AWS S3",
              "StorageLocation, 6 regiones AWS S3, clases STANDARD / STANDARD_IA / GLACIER_IR, Lifecycle XML y privacidad EXIF.",
            ],
            [
              "Escalar y reducir cuotas",
              "Tabla exacta de planes, ampliación por viaje, downsizing seguro sin pérdida de datos y alertas CDN al 80 %.",
            ],
            [
              "API y Contratos Zod",
              "Endpoints /api/git/*, Stripe Connect Direct Charges, balance_transaction real y fondo de colaboradores.",
            ],
          ],
        },
      },
      {
        id: "requisitos",
        heading: "Requisitos rápidos para empezar",
        bullets: [
          "Cuenta en gitphoto.com (puedes iniciar sesión en 1 clic con GitHub o con correo).",
          "Node.js 20 o superior si utilizas el CLI local gitphoto-sync.mjs (cero dependencias externas).",
          "Un Personal Access Token generado en /account?tab=git (almacenado únicamente como hash SHA-256).",
        ],
      },
    ],
  },
  {
    slug: "git-repositorios",
    group: "git",
    navTitle: "Crear, actualizar y borrar con Git",
    title: "Crear, actualizar y borrar repositorios y viajes con Git",
    subtitle:
      "Ciclo de vida completo de un repositorio fotográfico en gitphoto: inicialización, creación de ramas, sincronización incremental, borrado seguro (--prune) y eliminación de viajes o tokens.",
    readTime: "6 min",
    keywords: [
      "crear repo",
      "borrar",
      "actualizar",
      "prune",
      "dry-run",
      "token",
      "git checkout",
      "commit",
    ],
    sections: [
      {
        id: "crear-repo",
        heading: "1. Crear un repositorio fotográfico desde cero",
        paragraphs: [
          "Puedes usar cualquier repositorio Git local o alojado en GitHub/GitLab. Recomendamos organizar cada viaje o galería dentro de una carpeta bajo albums/<trip-slug>/ con un archivo opcional trip.json, tus fotografías y notas en Markdown (.md).",
        ],
        codeBlocks: [
          {
            label: "Inicializar repositorio y estructura recomendada",
            language: "bash",
            code: `mkdir mis-viajes-gitphoto && cd mis-viajes-gitphoto
git init
mkdir -p albums/islandia-norte

# Descarga el CLI portable de gitphoto (Node 20+, cero dependencias)
curl -fsSL https://gitphoto.com/api/git/script -o .git/gitphoto-sync.mjs

# Crea el manifiesto descriptivo opcional del viaje
cat <<'EOF' > albums/islandia-norte/trip.json
{
  "title": "Islandia · Luz del norte",
  "destination": "Stokksnes y Snæfellsnes, Islandia",
  "summary": "Siete días de costa negra, hielo y luz rasante.",
  "visibility": "shared"
}
EOF`,
          },
        ],
      },
      {
        id: "generar-token",
        heading: "2. Generar un token personal (PAT)",
        paragraphs: [
          "Accede a gitphoto.com/account?tab=git y pulsa «Generar token». Recibirás una credencial con prefijo poto_git_... que solo se muestra una única vez (en base de datos únicamente guardamos su hash SHA-256 con Row-Level Security).",
        ],
        codeBlocks: [
          {
            label: "Exportar el token en tu shell local (nunca lo subas a Git)",
            language: "bash",
            code: `export GITPHOTO_GIT_TOKEN="poto_git_TU_TOKEN_AQUI"
export GITPHOTO_API_URL="https://gitphoto.com"`,
          },
        ],
        callout: {
          tone: "warning",
          title: "Seguridad de credenciales",
          body: "Añade .env o scripts locales con tokens a tu .gitignore. Si sospechas una filtración, revoca el token inmediatamente desde /account?tab=git (DELETE /api/git/tokens/[id]); queda invalidado al instante.",
        },
      },
      {
        id: "crear-viaje-rama",
        heading: "3. Crear un viaje nuevo y probar con --dry-run",
        paragraphs: [
          "Trabaja cada viaje o entrega en su propia rama (por ejemplo trip/islandia-norte). Antes de escribir datos reales, ejecuta --dry-run para validar el manifiesto contra @potoalbum/album-schema y revisar el recuento de archivos.",
        ],
        codeBlocks: [
          {
            label: "Rama nueva, prueba en seco y primera sincronización",
            language: "bash",
            code: `git checkout -b trip/islandia-norte
cp ~/Exports/islandia/*.jpg albums/islandia-norte/

# Añade una nota editorial en Markdown
cat <<'EOF' > albums/islandia-norte/diario.md
# Amanecer en Stokksnes
La marea baja refleja las aristas de Vestrahorn antes de salir el sol.
EOF

git add albums/islandia-norte/
git commit -m "feat(trip): añadir selección inicial de Islandia"

# 1) Validación sin modificar datos remotos
node .git/gitphoto-sync.mjs --trip islandia-norte --dir ./albums/islandia-norte --dry-run

# 2) Subida real (deduplica SHA-256 y elimina coordenadas GPS por defecto)
node .git/gitphoto-sync.mjs --trip islandia-norte --dir ./albums/islandia-norte`,
          },
        ],
      },
      {
        id: "actualizar-viaje",
        heading: "4. Actualizar fotos, metadatos y notas existentes",
        paragraphs: [
          "Cuando añades nuevas fotos, editas diario.md o cambias el título/visibilidad en trip.json, vuelve a hacer commit y sincroniza. El endpoint POST /api/git/presign compara los hashes SHA-256 con trip_memories.content_sha256 y omite automáticamente las fotos sin cambios (status: already_exists).",
        ],
        bullets: [
          "Nuevas fotografías: reciben URL prefirmada individual y se suben directo a Storage.",
          "Fotografías ya presentes con mismo SHA-256: no se vuelven a transferir; solo se actualizan orden, pie de foto o visibilidad si cambiaron.",
          "Notas Markdown (.md): se actualizan in-place manteniendo su posición en la galería.",
          "Privacidad GPS: se elimina automáticamente salvo que pases explícitamente --keep-gps.",
        ],
      },
      {
        id: "borrar-archivos-y-repos",
        heading: "5. Borrar fotos, limpiar viajes (--prune) o desconectar un repo",
        paragraphs: [
          "Por seguridad, una sincronización normal es estrictamente aditiva: si borras una foto de tu disco local, gitphoto NO la elimina en remoto a menos que indiques el flag --prune.",
        ],
        codeBlocks: [
          {
            label: "Eliminar en remoto las fotos borradas en el último commit",
            language: "bash",
            code: `git rm albums/islandia-norte/descarte-04.jpg
git commit -m "chore(trip): retirar descarte 04"

# --prune sincroniza las eliminaciones de forma exacta
node .git/gitphoto-sync.mjs --trip islandia-norte --dir ./albums/islandia-norte --prune`,
          },
        ],
        bullets: [
          "Borrar una fotografía puntual: elimínala en tu rama y sincroniza con --prune, o bórrala desde el menú de la foto en la vista de edición del viaje.",
          "Desconectar o borrar un repositorio Git: revoca su Personal Access Token en /account?tab=git (o borra el archivo .github/workflows/gitphoto-sync.yml en GitHub). Las fotos ya publicadas en gitphoto permanecen intactas hasta que tú decidas eliminarlas.",
          "Eliminar un viaje completo y liberar su almacenamiento: accede a /dashboard o a la configuración avanzada del viaje para borrar sus recuerdos y liberar la cuota al instante.",
        ],
      },
    ],
  },
  {
    slug: "git-automatizacion",
    group: "git",
    navTitle: "CLI, Hooks y GitHub Actions",
    title: "CLI portable, Git Hooks y GitHub Actions",
    subtitle:
      "Automatiza la publicación de tus galerías en cada git push sin mantener servidores Git propios, combinando el script gitphoto-sync.mjs con hooks locales o CI de GitHub.",
    readTime: "5 min",
    keywords: [
      "cli",
      "hook",
      "pre-push",
      "github actions",
      "webhook",
      "hmac",
      "automatizacion",
    ],
    sections: [
      {
        id: "flags-cli",
        heading: "Referencia de flags de gitphoto-sync.mjs",
        table: {
          headers: ["Flag / Variable", "Obligatorio", "Descripción"],
          rows: [
            ["--trip <slug>", "Sí", "Identificador único del viaje (minúsculas, números y guiones)."],
            ["--dir <ruta>", "No (`.`)", "Carpeta que contiene las fotografías, notas .md y trip.json."],
            ["--title <texto>", "No", "Sobrescribe el título del viaje definido en trip.json."],
            ["--visibility <modo>", "No", "private, shared o public (por defecto private)."],
            ["--dry-run", "No", "Valida contra Zod y registra auditoría dry_run sin modificar el viaje."],
            ["--prune", "No", "Elimina en gitphoto los archivos que ya no existan en la carpeta local."],
            ["--keep-gps", "No", "Conserva metadatos GPS (por defecto stripGps = true)."],
            ["GITPHOTO_GIT_TOKEN", "Sí (env)", "Token personal poto_git_... generado en /account?tab=git."],
            ["GITPHOTO_API_URL", "No (env)", "Endpoint base (por defecto https://gitphoto.com)."],
          ],
        },
      },
      {
        id: "hook-local",
        heading: "Automatización local con .git/hooks/pre-push",
        paragraphs: [
          "Si prefieres publicar automáticamente cada vez que ejecutas git push desde tu equipo, añade un hook pre-push ligero:",
        ],
        codeBlocks: [
          {
            label: ".git/hooks/pre-push",
            language: "bash",
            code: `#!/bin/sh
set -e
if [ -n "$GITPHOTO_GIT_TOKEN" ]; then
  node .git/gitphoto-sync.mjs --trip islandia-norte --dir ./albums/islandia-norte
fi`,
          },
          {
            label: "Activar permisos de ejecución",
            language: "bash",
            code: `chmod +x .git/hooks/pre-push`,
          },
        ],
      },
      {
        id: "github-actions",
        heading: "Sincronización automática con GitHub Actions",
        paragraphs: [
          "Para equipos o flujos completamente en la nube, guarda tu token en GitHub (Settings → Secrets and variables → Actions → GITPHOTO_GIT_TOKEN) y añade este workflow:",
        ],
        codeBlocks: [
          {
            label: ".github/workflows/gitphoto-sync.yml",
            language: "yaml",
            code: `name: gitphoto Git Sync
on:
  push:
    branches: [main, "trip/*"]
    paths:
      - "albums/**"

jobs:
  sync:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - name: Descargar gitphoto Sync CLI
        run: curl -fsSL https://gitphoto.com/api/git/script -o gitphoto-sync.mjs
      - name: Sincronizar viaje con gitphoto
        env:
          GITPHOTO_GIT_TOKEN: \${{ secrets.GITPHOTO_GIT_TOKEN }}
          GITPHOTO_API_URL: https://gitphoto.com
        run: node gitphoto-sync.mjs --trip islandia-norte --dir ./albums/islandia-norte`,
          },
        ],
      },
      {
        id: "webhook-github",
        heading: "Webhook directo de GitHub (X-Hub-Signature-256)",
        paragraphs: [
          "Si deseas monitorizar cambios en repositorios desde GitHub Webhooks, apunta el evento push a https://gitphoto.com/api/git/webhook/github. El servidor verifica la firma criptográfica X-Hub-Signature-256 (HMAC-SHA256 con comparación en tiempo constante) y reporta los archivos multimedia añadidos, modificados o eliminados.",
        ],
      },
    ],
  },
  {
    slug: "almacenamiento",
    group: "storage",
    navTitle: "Especificaciones de almacenamiento",
    title: "Especificaciones técnicas de almacenamiento y AWS S3",
    subtitle:
      "Arquitectura modular StorageLocation (Powered by Google & AWS), 6 regiones AWS S3 seleccionables, clases de retención automáticas y privacidad EXIF.",
    readTime: "5 min",
    keywords: [
      "aws",
      "s3",
      "regiones",
      "storage",
      "almacenamiento",
      "standard_ia",
      "glacier",
      "exif",
      "formatos",
    ],
    sections: [
      {
        id: "storage-location",
        heading: "Trazabilidad verificable por objeto (StorageLocation)",
        paragraphs: [
          "Cada fotografía, vídeo o nota sincronizada en gitphoto registra un contrato StorageLocation validado con Zod que documenta su proveedor (local, gcp o aws), bucket, región exacta, clave de objeto, clase de almacenamiento, peso real en bytes y traceId.",
          "Los totales agregados y 100 % anónimos se publican en tiempo real en gitphoto.com/transparency.",
        ],
      },
      {
        id: "regiones-aws",
        heading: "Regiones AWS S3 disponibles (6 zonas)",
        paragraphs: [
          "Puedes definir tu región AWS por defecto en /account?tab=storage (para todos los viajes nuevos) o elegir una zona específica por viaje desde el gestor de límites del dashboard. Las tarifas reflejan el coste real de cada región:",
        ],
        dynamicWidget: "aws_regions_table",
      },
      {
        id: "clases-s3",
        heading: "Clases de almacenamiento y ciclo de vida (S3 Lifecycle)",
        paragraphs: [
          "Al escalar la retención de un viaje, el motor AWS de gitphoto (firma nativa AWS Signature v4) selecciona automáticamente la clase S3 óptima y genera una regla Lifecycle con prefijo aislado ${userId}/${tripId}/:",
        ],
        table: {
          headers: ["Clase AWS S3", "Cuándo se aplica", "Ventaja operativa"],
          rows: [
            [
              "STANDARD",
              "Retención corta (hasta 30 días / entregas rápidas)",
              "Acceso inmediato de baja latencia sin permanencia mínima.",
            ],
            [
              "STANDARD_IA",
              "Retención media y anual (90 a 365 días)",
              "Reduce drásticamente el coste por GB-mes manteniendo entrega instantánea.",
            ],
            [
              "GLACIER_IR",
              "Archivo a largo plazo (multi-año, 3 a 10 años)",
              "Coste ultra competitivo de preservación con recuperación instantánea en milisegundos.",
            ],
          ],
        },
      },
      {
        id: "formatos-y-limites",
        heading: "Formatos admitidos, tamaños máximos y privacidad",
        bullets: [
          "Imágenes soportadas: JPEG (.jpg, .jpeg), PNG (.png), WebP (.webp) y AVIF (.avif).",
          "Vídeos soportados: MP4 (.mp4), QuickTime (.mov) y WebM (.webm).",
          "Notas editoriales: Markdown (.md) hasta 4.000 caracteres por archivo en sincronización Git.",
          "Tamaño máximo por archivo en /api/git/presign: 250 MB por objeto individual y hasta 200 archivos por lote presign (500 activos por manifiesto).",
          "Deduplicación: hash SHA-256 por viaje para evitar consumo duplicado al re-sincronizar.",
          "Privacidad EXIF: las coordenadas GPS se eliminan por defecto (gpsRedacted: true) en subidas web y Git.",
        ],
      },
    ],
  },
  {
    slug: "escalado-cuotas",
    group: "storage",
    navTitle: "Escalar y reducir cuotas",
    title: "Cómo escalar, reducir y controlar almacenamiento y CDN",
    subtitle:
      "Guía operativa para ampliar capacidad por viaje en AWS S3, subir de plan, reducir espacio de forma segura sin pérdida de recuerdos y controlar el tráfico mensual de CDN.",
    readTime: "6 min",
    keywords: [
      "escalar",
      "reducir",
      "cuotas",
      "planes",
      "cdn",
      "downsizing",
      "retencion",
      "stripe",
    ],
    sections: [
      {
        id: "catalogo-planes",
        heading: "Cuotas oficiales por plan (PLAN_CATALOG)",
        paragraphs: [
          "Todos los planes garantizan cero anuncios (adsEnabled: false) y cuotas medidas de forma independiente. El plan Archivo se factura exclusivamente de forma anual para evitar 12 comisiones fijas de pasarela y mantener margen positivo incluso al 100 % de ocupación:",
        ],
        dynamicWidget: "plans_table",
      },
      {
        id: "como-escalar",
        heading: "Cómo escalar almacenamiento y retención",
        paragraphs: [
          "Dispones de dos mecanismos complementarios según si necesitas capacidad puntual para un solo viaje o ampliar toda tu cuenta:",
        ],
        bullets: [
          "Escalado puntual por viaje (en /dashboard → Gestor de límites): elige el tamaño objetivo, la retención (desde días hasta años) y la región AWS S3. Tras confirmar el pago en Stripe (/api/quotas/upgrade y /api/quotas/confirm), gitphoto aplica automáticamente la regla S3 Lifecycle y actualiza storage_limit_bytes, retention_days y aws_storage_class.",
          "Cambio a un plan superior (Archivo 200 GB, Fotógrafo + Git 450 GB o Estudio 1 TB): desde la tabla de planes o /transparency mediante POST /api/subscriptions/checkout. El servidor valida siempre el ciclo permitido por plan (rechazando cobro mensual en Archivo).",
        ],
      },
      {
        id: "como-reducir",
        heading: "Cómo reducir almacenamiento o bajar de plan (downsizing seguro)",
        paragraphs: [
          "gitphoto nunca aplica borrados sorpresa. Si quieres reducir espacio ocupado, recortar retención o pasar a un plan inferior, sigue este procedimiento ordenado:",
        ],
        bullets: [
          "1. Audita el espacio real por viaje: revisa en /dashboard qué viajes o galerías ocupan más MB/GB y verifica cuánto espacio libre necesitas respecto al tope del plan destino (por ejemplo, <= 1 GB para Gratis o <= 200 GB para Archivo).",
          "2. Respalda localmente antes de borrar: si gestionas tus viajes con Git, tu carpeta local ya conserva el historial; para viajes subidos por web, descarga previamente los originales que quieras archivar fuera de la nube.",
          "3. Elimina descartes o archivos pesados: usa la selección múltiple con borrado en grupo dentro de la galería, o ejecuta gitphoto-sync.mjs --prune tras retirar archivos del repositorio.",
          "4. Ajusta la retención o cambia de ciclo/plan: al reducir retención en un viaje, la regla Lifecycle se reprograma con el nuevo horizonte sin tocar las fotos vigentes hasta su expiración.",
        ],
        callout: {
          tone: "tip",
          title: "Optimiza tamaño sin perder nitidez",
          body: "Convertir exportaciones web a WebP o AVIF antes de ejecutar gitphoto-sync.mjs puede reducir el peso en almacenamiento y consumo mensual de CDN entre un 45 % y un 70 % manteniendo calidad visual editorial.",
        },
      },
      {
        id: "trafico-cdn",
        heading: "Control de tráfico CDN mensual y alertas al 80 %",
        paragraphs: [
          "Cada plan incluye una cuota mensual de transferencia CDN equilibrada con su almacenamiento (5 GB en Gratis, 200 GB en Archivo, 450 GB en Fotógrafo + Git y 1 TB en Estudio).",
          "Cuando un viaje compartido o público alcanza el 80 % de su cuota mensual de tráfico CDN (CDN_ALERT_THRESHOLD_PERCENT = 80), el sistema levanta una alerta preventiva para que puedas optimizar entregas, limitar descargas directas o escalar de plan antes de saturar el límite.",
        ],
      },
    ],
  },
  {
    slug: "api-y-esquemas",
    group: "reference",
    navTitle: "API, Stripe y Contratos",
    title: "Referencia de API, contratos Zod y transparencia",
    subtitle:
      "Resumen técnico de los endpoints de gitphoto, reglas de validación en @potoalbum/album-schema, cobros con Stripe Connect y fórmula del fondo de colaboradores.",
    readTime: "4 min",
    keywords: [
      "api",
      "endpoints",
      "zod",
      "stripe",
      "connect",
      "webhook",
      "colaboradores",
      "escrow",
    ],
    sections: [
      {
        id: "endpoints-api",
        heading: "Mapa de endpoints REST",
        table: {
          headers: ["Método y ruta", "Autenticación", "Propósito"],
          rows: [
            ["GET /api/git/script", "Pública", "Descarga el CLI portable gitphoto-sync.mjs (Node 20+)."],
            ["GET / POST /api/git/tokens", "Sesión web", "Lista o crea tokens personales (devuelve secreto 1 sola vez)."],
            ["DELETE /api/git/tokens/[id]", "Sesión web", "Revoca un token personal inmediatamente."],
            ["POST /api/git/presign", "Bearer PAT / Sesión", "Deduplica por SHA-256 y devuelve URLs firmadas solo para nuevos archivos."],
            ["POST /api/git/sync", "Bearer PAT / Sesión", "Valida el manifiesto Zod, sincroniza fotos/notas y registra el commit."],
            ["POST /api/git/webhook/github", "Firma HMAC", "Procesa eventos push de GitHub verificando X-Hub-Signature-256."],
            ["POST /api/subscriptions/checkout", "Sesión web", "Crea Stripe Checkout validando ciclos permitidos por plan."],
            ["POST /api/marketplace/connect-checkout", "Sesión web", "Crea Stripe Connect Direct Charge (>= 10 €, fee 8 % o 3 %)."],
            ["POST /api/webhooks/stripe", "Firma Stripe", "Lee fee y fee_details reales desde balance_transaction."],
          ],
        },
      },
      {
        id: "reglas-marketplace-fondo",
        heading: "Invariantes económicos validados por esquema",
        bullets: [
          "Precio mínimo en Marketplace: 10 € (MARKETPLACE_MIN_PRICE_EUR = 10 / 1.000 céntimos) en copias, packs, licencias, merchandising y equipo P2P.",
          "Comisión de plataforma (application_fee_amount): 8 % en Gratis y Archivo; 3 % en Fotógrafo + Git y Estudio, con cobro directo en cuenta conectada (Stripe Connect Direct Charges).",
          "Fondo de colaboradores sobre margen bruto real: margenBruto = ingresosSuscripciones - comisionesRealesStripe - costeAlmacenamiento - costeCDN. Aplica 15 % base (0–500 suscriptores de pago) y sube automáticamente al 20 % al superar 500 suscriptores de pago activos, con suelo estricto de 0 € y liquidación mínima de 50 €.",
          "Prioridad de insignias (calculada siempre en servidor): Core Dev > Estudio > Fotógrafo + Git > Archivo > Comunidad.",
        ],
      },
    ],
  },
] as const;

export function getDocPageBySlug(slug: string): DocPageDefinition | null {
  return DOC_PAGES.find((page) => page.slug === slug) ?? null;
}

export function getDocHref(slug: string, isDocsSubdomain = false): string {
  if (isDocsSubdomain) {
    return slug === "inicio" ? "/" : `/${slug}`;
  }
  return slug === "inicio" ? "/docs" : `/docs/${slug}`;
}
