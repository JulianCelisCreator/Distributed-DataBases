// Equivalente a SQL/DDL.sql para MongoDB.
// Mongo no exige esquema, pero con $jsonSchema se pueden validar los documentos
// (el equivalente a NOT NULL, CHECK y tipos de columna).

db = db.getSiblingDB("oficio");
db.dropDatabase();   // DROP DATABASE IF EXISTS oficio

// --- estudiantes ---------------------------------------------------------
db.createCollection("estudiantes", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["nombre", "fecha_nacimiento"],
      properties: {
        nombre:           { bsonType: "string", maxLength: 255 },
        fecha_nacimiento: { bsonType: "date" }
      }
    }
  }
});

// --- hobbies (con sus recompensas embebidas) -----------------------------
// En SQL: hobbie 1 ── N recompensa. Cada hobbie tiene 1 o 2 recompensas
// (básica y, a veces, avanzada), así que es 1:pocos → se embeben como arreglo.
db.createCollection("hobbies", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["nombre", "recompensas"],
      properties: {
        nombre: { bsonType: "string", maxLength: 255 },
        recompensas: {
          bsonType: "array",
          items: {
            bsonType: "object",
            required: ["_id", "precio"],
            properties: {
              _id:    { bsonType: "string" },
              nivel:  { enum: ["basico", "avanzado"] },
              precio: { bsonType: "number", minimum: 0, exclusiveMinimum: true }   // CHECK (precio > 0)
            }
          }
        }
      }
    }
  }
});
db.hobbies.createIndex({ nombre: 1 }, { unique: true });            // nombre_hobbie UNIQUE
db.hobbies.createIndex({ "recompensas._id": 1 }, { unique: true });  // buscar un hobbie por id de recompensa

// --- registros_actividad -------------------------------------------------
// Crece sin límite → colección propia (no se embebe en el estudiante).
// Referencia extendida: además del _id se copian los nombres que usan las consultas,
// así el top de estudiantes sale de UNA sola colección, sin $lookup.
db.createCollection("registros_actividad", {
  validator: {
    $jsonSchema: {
      bsonType: "object",
      required: ["duracion", "precio", "estudiante", "recompensa"],
      properties: {
        duracion: { bsonType: "number", minimum: 0, exclusiveMinimum: true }, // CHECK (duracion > 0)
        precio:   { bsonType: "number", minimum: 0, exclusiveMinimum: true },  // CHECK (precio > 0)
        estudiante: {
          bsonType: "object",
          required: ["_id", "nombre"],
          properties: { _id: { bsonType: "string" }, nombre: { bsonType: "string" } }
        },
        recompensa: {
          bsonType: "object",
          required: ["_id", "hobbie_id", "hobbie_nombre"],
          properties: {
            _id:           { bsonType: "string" },
            hobbie_id:     { bsonType: "string" },
            hobbie_nombre: { bsonType: "string" }
          }
        }
      }
    }
  }
});
// Mismos índices que en SQL, sobre los campos de referencia
db.registros_actividad.createIndex({ "estudiante._id": 1 });
db.registros_actividad.createIndex({ "recompensa._id": 1 });

print("DDL aplicado: colecciones " + db.getCollectionNames().join(", "));
