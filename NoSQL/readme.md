# MongoDB: Versión NoSQL del proyecto Oficio

Taller de **Bases de Datos Distribuidas**: conversión de base de datos relacional (CockroachDB/SQL) a documento (MongoDB), con la misma base de datos `oficio` y validación de esquema con JSON Schema.

## Integrantes

- Julián Cabrera
- Andrés Carvajal
- César Pulido
- Julián Celis

## Qué hay en esta carpeta

| Archivo | Contenido |
|---|---|
| `docker-compose.yml` | Contenedor MongoDB v7.0 con volumen persistente. |
| `DDL.js` | Crea base `oficio` con 3 colecciones (`estudiantes`, `hobbies`, `registros_actividad`), validación con `$jsonSchema`, índices únicos y compuestos. |
| `DML.js` | Inserta 540 documentos: 150 estudiantes, 40 hobbies (con recompensas embebidas), 300 registros de actividad con referencias extendidas. |
| `DQL.js` | 7 agregaciones: top 10 por dinero ganado, por tiempo invertido, por ganancia por minuto, top 5 "más camelladores", clasificación por dinero y top 10 "más vagos". |
| `MongoDB de SQL a NoSQL.pdf` | Documento que explica cambios de diseño SQL → NoSQL. |

## Arquitectura

**Cambios clave respecto a SQL:**

- **Sin transacciones distribuidas:** MongoDB soporta transacciones multi-documento, pero acá se usa inserción de un único documento.
- **Denormalización:** `hobbies` embebe `recompensas` (1:pocos). `registros_actividad` copia nombres de estudiante, hobbie y recompensa para evitar `$lookup`.
- **3 colecciones** en lugar de 4 tablas:
  - `estudiantes`: documento por estudiante (nombre, fecha_nacimiento).
  - `hobbies`: documento con `recompensas` como arreglo embebido (evita referencia externa).
  - `registros_actividad`: actividad con referencias extendidas (` {_id, nombre}` del estudiante y `{_id, hobbie_id, hobbie_nombre}` de recompensa).
- **Validación de esquema:** `$jsonSchema` con `bsonType`, campos requeridos, `maxLength`, `minimum` y restricciones de tipo (emula NOT NULL, CHECK, tipos de SQL).
- **Índices:** únicos en `hobbies.nombre` y `hobbies.recompensas._id`; compuestos en `registros_actividad.estudiante._id` y `registros_actividad.recompensa._id`.

| Campo | Tipo | Función |
|---|---|---|
| `estudiantes` | colección | Base con 150 docs, `{_id, nombre, fecha_nacimiento}`. |
| `hobbies` | colección | 40 docs, cada uno con arreglo de 1–2 `recompensas` (denormalizado). |
| `registros_actividad` | colección | 300 docs con copias de IDs y nombres para consultas sin joins. |

## Cómo ejecutarlo

**Levanta MongoDB:**
```bash
docker compose up -d
```

**Carga esquema y datos:**
```bash
# Conecta al contenedor
docker exec -it nosql-mongo mongosh

# Dentro del mongosh:
load("DDL.js")
load("DML.js")
```

**Verifica datos:**
```bash
db.estudiantes.countDocuments()      // 150
db.hobbies.countDocuments()          // 40
db.registros_actividad.countDocuments()  // 300
```

**Ejecuta las 7 consultas:**
```bash
# En una nueva terminal:
docker exec -i nosql-mongo mongosh < DQL.js
```

**Apaga MongoDB:**
```bash
docker compose down       # conserva datos
docker compose down -v    # borra volumen
```

## Diferencias SQL ↔ NoSQL

| Aspecto | SQL (CockroachDB) | NoSQL (MongoDB) |
|---|---|---|
| **Esquema** | Fijo, 4 tablas | Flexible, 3 colecciones con validación. |
| **Claves** | UUID en cada tabla | `_id` automático; UUIDs guardados manualmente en datos. |
| **1:N (hobbie → recompensa)** | Tabla separada `recompensa` | Arreglo embebido en `hobbies`. |
| **Consultas** | Joins (LEFT JOIN en hobbies). | Agregaciones ($group, $lookup si es necesario, pero acá sin joins). |
| **Transacciones** | ACID serializable, Raft. | Transacciones multi-doc (no usadas aquí). |
| **Replicación** | 3 nodos, consenso Raft. | Configuración de réplica set (no aplicada en Docker local). |

## Referencias

- [MongoDB Schema Validation](https://docs.mongodb.com/manual/core/schema-validation/)
- [MongoDB Aggregation Pipeline](https://docs.mongodb.com/manual/core/aggregation-pipeline/)
- Documento: `MongoDB de SQL a NoSQL.pdf`
