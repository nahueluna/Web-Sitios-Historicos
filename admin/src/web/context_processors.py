"""Variables inyectadas en todas las plantillas del panel.

Concentra acá lo que antes se recalculaba en cada template: la navegación
(que estaba escrita dos veces en layout.html) y la identidad del usuario.

El usuario se resuelve una sola vez por request y se cachea en `g`. Antes
cada llamada a is_admin() / is_editor_or_admin() / is_system_admin() desde
un template disparaba su propia consulta.
"""
from datetime import datetime

from flask import g, request, session

from src.core.models.auth import get_usuario_by_email
from src.core.models.auth.user import RolUsuario


def current_user():
    """Usuario autenticado, o None. Cacheado por request."""
    if not session.get("user"):
        return None
    if "current_user" not in g:
        g.current_user = get_usuario_by_email(session["user"])
    return g.current_user


def _access(user):
    """Nivel de acceso derivado del usuario, sin volver a la base."""
    if user is None:
        return {"admin": False, "editor": False, "system_admin": False}

    system_admin = bool(user.system_admin)
    return {
        "admin": user.rol == RolUsuario.ADMIN or system_admin,
        "editor": user.rol in (RolUsuario.ADMIN, RolUsuario.EDITOR) or system_admin,
        "system_admin": system_admin,
    }


def role_label(user):
    """Etiqueta legible del rol, para mostrar en la barra superior."""
    if user is None:
        return ""
    if user.system_admin:
        return "Administrador del sistema"
    return user.rol.value


def _nav_sections(access):
    """Menú del panel como estructura de datos.

    `match` lista los endpoints que marcan el ítem como activo. Una entrada
    terminada en punto ('tags.') matchea el blueprint completo.
    """
    return [
        {
            "label": None,
            "items": [
                {
                    "endpoint": "home",
                    "label": "Inicio",
                    "icon": "bi-house-door",
                    "match": ("home",),
                    "visible": True,
                },
            ],
        },
        {
            "label": "Contenido",
            "items": [
                {
                    "endpoint": "historic_sites.render_admin_sites",
                    "label": "Sitios históricos",
                    "icon": "bi-bank",
                    "match": (
                        "historic_sites.render_admin_sites",
                        "historic_sites.render_admin_management",
                        "historic_sites.render_index",
                        "historic_sites.render_detail",
                        "historic_sites.render_site_form",
                        "historic_sites.render_edite_site_form",
                    ),
                    "visible": access["editor"],
                },
                {
                    "endpoint": "historic_sites.render_admin_categories",
                    "label": "Categorías",
                    "icon": "bi-collection",
                    "match": (
                        "historic_sites.render_admin_categories",
                        "historic_sites.render_category_form",
                    ),
                    "visible": access["admin"],
                },
                {
                    "endpoint": "tags.view_tags",
                    "label": "Etiquetas",
                    "icon": "bi-tags",
                    "match": ("tags.",),
                    "visible": access["editor"],
                },
                {
                    "endpoint": "review.render_index",
                    "label": "Moderación de reseñas",
                    "icon": "bi-chat-square-text",
                    "match": ("review.",),
                    "visible": access["editor"],
                },
            ],
        },
        {
            "label": "Administración",
            "items": [
                {
                    "endpoint": "user.list_users",
                    "label": "Usuarios",
                    "icon": "bi-people",
                    "match": ("user.",),
                    "visible": access["admin"],
                },
                {
                    "endpoint": "role.index",
                    "label": "Roles y permisos",
                    "icon": "bi-shield-lock",
                    "match": ("role.",),
                    "visible": access["system_admin"],
                },
                {
                    "endpoint": "feature_flag.get_feature_flags",
                    "label": "Feature flags",
                    "icon": "bi-toggles",
                    "match": ("feature_flag.",),
                    "visible": access["system_admin"],
                },
            ],
        },
    ]


def _is_active(item, endpoint):
    if not endpoint:
        return False
    return any(
        endpoint.startswith(m) if m.endswith(".") else endpoint == m
        for m in item["match"]
    )


def register(app):
    """Registra los context processors en la app."""

    @app.context_processor
    def inject_layout():
        user = current_user()
        access = _access(user)
        endpoint = request.endpoint

        sections = []
        active_label = None
        for section in _nav_sections(access):
            items = []
            for item in section["items"]:
                if not item["visible"]:
                    continue
                item = dict(item, active=_is_active(item, endpoint))
                if item["active"]:
                    active_label = item["label"]
                items.append(item)
            if items:
                sections.append({"label": section["label"], "items": items})

        return {
            "nav_sections": sections,
            "current_section": active_label,
            "current_user": user,
            "current_role_label": role_label(user),
            "current_year": datetime.now().year,
        }
