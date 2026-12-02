// Equivalente a SQL/DQL.sql con aggregation pipelines.
// Ejecutar (desde NoSQL/): docker exec mongo1 mongosh --quiet --eval "$(cat DQL.js)"
//
// Traducción general SQL → pipeline:
//   FROM / JOIN     → la colección del aggregate (+ $lookup si hace falta)
//   GROUP BY + SUM  → $group con $sum
//   SELECT          → $project
//   ORDER BY        → $sort        LIMIT → $limit
//
// Como cada registro ya trae estudiante.nombre (desnormalizado), las consultas con
// INNER JOIN salen de una sola colección. Las de LEFT JOIN necesitan partir de
// "estudiantes" para incluir a los que no tienen actividades → ahí sí hay $lookup.

db = db.getSiblingDB("oficio");

function mostrar(titulo, cursor) {
  print("\n=== " + titulo + " ===");
  cursor.forEach(doc => print(JSON.stringify(doc)));
}

// Expresión de "dinero por minuto" truncado a 2 decimales; null si no hay minutos
const gananciaPorMinuto = {
  $cond: [
    { $gt: ["$minutos", 0] },
    { $trunc: [{ $divide: ["$dinero", "$minutos"] }, 2] },
    null
  ]
};

// Top 10 estudiantes que más dinero han ganado (INNER JOIN → una sola colección)
mostrar("Top 10 por dinero ganado", db.registros_actividad.aggregate([
  { $group: { _id: "$estudiante._id", nombre: { $first: "$estudiante.nombre" }, cantidad_ganada: { $sum: "$precio" } } },
  { $sort: { cantidad_ganada: -1 } },
  { $limit: 10 },
  { $project: { _id: 0, top_10: "$nombre", cantidad_ganada: 1 } }
]));

// Top 10 estudiantes con más tiempo invertido (LEFT JOIN → parte de estudiantes + $lookup)
mostrar("Top 10 por tiempo invertido", db.estudiantes.aggregate([
  { $lookup: { from: "registros_actividad", localField: "_id", foreignField: "estudiante._id", as: "registros" } },
  { $project: { _id: 0, top_10: "$nombre", tiempo_min: { $sum: "$registros.duracion" } } },
  { $sort: { tiempo_min: -1 } },
  { $limit: 10 }
]));

// Top 10 estudiantes que más dinero ganan por minuto (LEFT JOIN)
mostrar("Top 10 por ganancia por minuto", db.estudiantes.aggregate([
  { $lookup: { from: "registros_actividad", localField: "_id", foreignField: "estudiante._id", as: "registros" } },
  { $project: { nombre: 1, dinero: { $sum: "$registros.precio" }, minutos: { $sum: "$registros.duracion" } } },
  { $project: { _id: 0, top_10: "$nombre", ganancia: gananciaPorMinuto } },
  { $sort: { ganancia: -1 } },
  { $limit: 10 }
]));

// Top 5 estudiantes más camelladores (más actividades)
mostrar("Top 5 más camelladores", db.registros_actividad.aggregate([
  { $group: {
      _id: "$estudiante._id",
      nombre: { $first: "$estudiante.nombre" },
      actividades: { $sum: 1 },              // COUNT(*)
      minutos: { $sum: "$duracion" }
  } },
  { $sort: { actividades: -1 } },
  { $limit: 5 },
  { $project: { _id: 0, nombre: 1, actividades: 1, minutos: 1 } }
]));

// Estudiantes según dinero recaudado (CASE → $switch)
const clasificacion = {
  $switch: {
    branches: [
      { case: { $lte: ["$precio", 10000] },  then: "sangano" },
      { case: { $lte: ["$precio", 100000] }, then: "Pa algo sirvio" },
      { case: { $lte: ["$precio", 500000] }, then: "Ese es el esclavo que necesito" }
    ],
    default: "Ingeniero Senior"
  }
};

mostrar("Clasificación por dinero recaudado", db.registros_actividad.aggregate([
  { $group: { _id: "$estudiante._id", nombre: { $first: "$estudiante.nombre" }, precio: { $sum: "$precio" } } },
  { $project: { _id: 0, nombre: 1, precio: 1, clasificacion: clasificacion } },
  { $sort: { precio: -1 } }
]));

// La versión "con CTE" de SQL no necesita traducción aparte: un pipeline ya es una
// cadena de pasos donde cada etapa consume el resultado de la anterior (como WITH ... AS).

// Top 10 estudiantes más vagos (LEFT JOIN, COALESCE(..., 0) → $ifNull)
mostrar("Top 10 más vagos", db.estudiantes.aggregate([
  { $lookup: { from: "registros_actividad", localField: "_id", foreignField: "estudiante._id", as: "registros" } },
  { $project: { nombre: 1, dinero: { $sum: "$registros.precio" }, minutos: { $sum: "$registros.duracion" } } },
  { $project: { _id: 0, top_10_vagos: "$nombre", ganancia: { $ifNull: [gananciaPorMinuto, 0] } } },
  { $sort: { ganancia: 1 } },
  { $limit: 10 }
]));
