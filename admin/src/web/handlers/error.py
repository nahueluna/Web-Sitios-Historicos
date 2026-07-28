from dataclasses import dataclass
from flask import render_template

@dataclass
class HTTPError:
    code: int
    message: str
    description: str

def not_found(e):
    error = HTTPError (
        code = 404,
        message = "Página no encontrada",
        description = "Lo sentimos, la página que estás buscando no existe."
    )
    return render_template('error.html', error = error), 404

def unauthorized(e):
    error = HTTPError (
        code = 401,
        message = "Usuario no autenticado",
        description = "Asegúrese de autenticarse para acceder a la página."
    )
    return render_template('error.html', error = error), 401

def internal_server_error(e):
    error = HTTPError (
        code = 500,
        message = "Error interno en el servidor",
        description = "Lo sentimos, se ha producido un error en el servidor."
    )
    return render_template('error.html', error = error), 500

def method_not_allowed(e):
    error = HTTPError (
        code = 405,
        message = "Método no permitido",
        description = "Lo sentimos, la operación que intentas realizar no está permitida."
    )
    return render_template('error.html', error = error), 405

def forbidden(e):
    error = HTTPError (
        code = 403,
        message = "Acceso no autorizado",
        description = "No cuenta con los permisos necesarios para continuar."
    )
    # B-02: devolvía 401. Un 401 le dice al cliente "autenticate y reintentá",
    # cuando el usuario ya está autenticado y lo que falta es el permiso.
    return render_template('error.html', error = error), 403
