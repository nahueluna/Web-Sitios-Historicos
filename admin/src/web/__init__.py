from flask import Flask
from flask import render_template, redirect, url_for
from flask_session import Session
from flask_jwt_extended import JWTManager
from datetime import timedelta
import os
from dotenv import load_dotenv
from src.web.controllers.tags import tags_bp
from src.web.handlers import error
from src.web.handlers.auth import is_authenticated, is_system_admin, is_admin, is_editor_or_admin
from src.web.controllers.user_controller import bp_user
from src.web.config import config, validate_env
from src.core import database
from src.web.controllers.historic_sites import historic_sites_bp
from src.web.controllers.historic_sites import render_index
from src.web.controllers.role_permission import role_bp
from src.web.controllers.google_login import bp_google_auth
import src.web.controllers.advanced_search
from src.web.controllers.review import review_bp
from src.web.controllers.auth import bp_auth
from src.web.controllers.feature_flag import feature_flag_bp
from src.web.api.sites import sites_api
from src.web.api.reviews import reviews_api
from src.web.api.auth import auth_api
from src.web.api.favorites import favorites_api
from src.web.api.tags import tags_api
from src.core.bcrypt import bcrypt
from flask_cors import CORS
from src.web.storage import storage
from src.web import constants
from src.web import context_processors
from src.core.models.auth import count_usuarios
from src.core.models.historic_sites import count_historic_sites
from src.core.models.review import count_reviews
from src.core.models.review.review import ReviewStatus
from src.core.models.search import count_tags


session = Session()
jwt = JWTManager()

def create_app(env='development', static_folder='../../static'):
    load_dotenv()

    # Validar variables de entorno requeridas antes de arrancar
    if env != 'testing':
        validate_env(env)
    
    app = Flask(__name__, static_folder=static_folder)
    app.config.from_object(config[env])

    database.init_app(app)  # Inicializar la base de datos

    session.init_app(app)

    bcrypt.init_app(app)

    jwt.init_app(app)

    ## Necesario para el OAuth2 con Google
    allowed_origins = [o.strip() for o in app.config["CORS_ALLOWED_ORIGINS"].split(",") if o.strip()]
    CORS(
        app, 
        allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
        origins=allowed_origins, 
        supports_credentials=True)
    app.secret_key = app.config["SECRET_KEY"]
    app.config["SESSION_COOKIE_SAMESITE"] = "None"
    app.config["SESSION_COOKIE_SECURE"] = True

    # Inicializar Storage
    storage.init_app(app)


    @app.route('/')
    def home():
        if not is_authenticated():
            return redirect(url_for("auth.login"))

        # Métricas del panel de inicio. Cada bloque se consulta solo si el
        # usuario tiene acceso a esa sección, para no gastar consultas en
        # datos que después no se muestran.
        metrics = []
        if is_editor_or_admin():
            metrics.append({
                "label": "Sitios históricos",
                "value": count_historic_sites(),
                "icon": "bi-bank",
                "endpoint": "historic_sites.render_admin_sites",
            })
            metrics.append({
                "label": "Reseñas pendientes",
                "value": count_reviews(ReviewStatus.PENDING),
                "icon": "bi-chat-square-text",
                "endpoint": "review.render_index",
            })
            metrics.append({
                "label": "Etiquetas",
                "value": count_tags(),
                "icon": "bi-tags",
                "endpoint": "tags.view_tags",
            })
        if is_admin():
            metrics.append({
                "label": "Usuarios activos",
                "value": count_usuarios(activos_only=True),
                "icon": "bi-people",
                "endpoint": "user.list_users",
            })

        return render_template('home.html', metrics=metrics)

    @app.route('/healthz')
    def healthz():
        """
        Endpoint de health check para el ping de keep-alive.

        No toca la base de datos ni la sesión: el objetivo es responder con el
        menor costo posible, ya que en el free tier de Render cada request
        consume horas de instancia.

        Retorna:
            200: Servicio activo
        """
        return {"status": "ok"}, 200

    app.register_error_handler(404, error.not_found)
    app.register_error_handler(401, error.unauthorized)
    app.register_error_handler(403, error.forbidden)
    app.register_error_handler(500, error.internal_server_error)
    app.register_error_handler(405, error.method_not_allowed)

    # Funciones globales disponibles en todas las plantillas
    app.jinja_env.globals['is_authenticated'] = is_authenticated
    app.jinja_env.globals['is_system_admin'] = is_system_admin
    app.jinja_env.globals['is_admin'] = is_admin
    app.jinja_env.globals['is_editor_or_admin'] = is_editor_or_admin

    # Constantes de dominio disponibles en las plantillas
    app.jinja_env.globals['PROVINCIAS'] = constants.PROVINCIAS
    app.jinja_env.globals['ORDER_DIRECTIONS'] = constants.ORDER_DIRECTIONS

    # Formato de fecha único en todo el panel. Antes cada pantalla elegía el
    # suyo: %Y-%m-%d %H:%M:%S en usuarios, %d/%m/%Y %H:%M:%S en reseñas.
    @app.template_filter('fecha')
    def formato_fecha(valor, formato='%d/%m/%Y %H:%M'):
        return valor.strftime(formato) if valor else '—'

    # Navegación, usuario actual y año, inyectados en cada render
    context_processors.register(app)

    app.register_blueprint(historic_sites_bp)
    app.register_blueprint(tags_bp)
    app.register_blueprint(bp_user)
    app.register_blueprint(role_bp)
    app.register_blueprint(bp_auth)
    app.register_blueprint(feature_flag_bp)
 
    app.register_blueprint(reviews_api)
    app.register_blueprint(sites_api)
    app.register_blueprint(auth_api)
    app.register_blueprint(favorites_api)
    app.register_blueprint(tags_api)
    
    app.register_blueprint(bp_google_auth)
    app.register_blueprint(review_bp)

    @app.cli.command("reset-db")
    def reset_db():
        database.reset_db()

    @app.cli.command("seed-db-user")
    def seed_db_user():
        database.seed_db_user()

    @app.cli.command("seed-db")
    def seed_db():
        database.seed_db()

    @app.cli.command("seed-images")
    def seed_images():
        database.seed_db_images()

    return app
