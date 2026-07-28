"""Constantes de dominio compartidas por las vistas.

Las provincias estaban hardcodeadas en tres templates (el listado y los dos
formularios de sitio), ~70 líneas cada uno. Acá quedan una sola vez.

El estado de conservación NO se define acá a propósito: vive en la tabla
historic_sites_states y se consulta con list_states(). Antes existían dos
fuentes de verdad — el filtro del listado los tenía hardcodeados mientras que
el formulario de alta los traía por fetch desde /state/get-all.
"""

PROVINCIAS = (
    "Buenos Aires",
    "Catamarca",
    "Chaco",
    "Chubut",
    "Córdoba",
    "Corrientes",
    "Entre Ríos",
    "Formosa",
    "Jujuy",
    "La Pampa",
    "La Rioja",
    "Mendoza",
    "Misiones",
    "Neuquén",
    "Río Negro",
    "Salta",
    "San Juan",
    "San Luis",
    "Santa Cruz",
    "Santa Fe",
    "Santiago del Estero",
    "Tierra del Fuego",
    "Tucumán",
)

#: Orden de las páginas de listado.
ORDER_DIRECTIONS = (
    ("asc", "Ascendente"),
    ("desc", "Descendente"),
)
