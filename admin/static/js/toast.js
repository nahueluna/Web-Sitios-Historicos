/**
 * Notificaciones del panel.
 *
 * Reemplaza las seis copias de `window.alert = function (...)` repartidas por
 * los templates. Pisar window.alert rompía la API nativa del navegador: si
 * Leaflet, Choices.js o cualquier código de terceros llamaba a alert(), el
 * diálogo dejaba de ser bloqueante sin que nadie se enterara.
 *
 * Uso:  notify("Sitio creado", "success");
 */
(function () {
  "use strict";

  var CONTAINER_ID = "toast-container";
  var ICONS = {
    success: "bi-check-circle",
    danger: "bi-exclamation-octagon",
    warning: "bi-exclamation-triangle",
    info: "bi-info-circle",
  };

  // Las categorías de flash() del servidor no coinciden con las clases de
  // Bootstrap: "error" no existe como variante y "message" es el default de
  // Flask cuando no se pasa categoría.
  var ALIASES = { error: "danger", message: "info", primary: "info" };

  function normalize(type) {
    type = ALIASES[type] || type;
    return ICONS[type] ? type : "info";
  }

  function container() {
    var el = document.getElementById(CONTAINER_ID);
    if (!el) {
      el = document.createElement("div");
      el.id = CONTAINER_ID;
      el.className = "toast-container-admin";
      // Los mensajes se anuncian sin robar el foco.
      el.setAttribute("aria-live", "polite");
      el.setAttribute("aria-atomic", "false");
      document.body.appendChild(el);
    }
    return el;
  }

  /**
   * Muestra una notificación.
   *
   * @param {string} message Texto a mostrar.
   * @param {string} [type]  success | danger | warning | info.
   * @param {number} [timeout] ms antes de cerrarse solo; 0 la deja fija.
   */
  function notify(message, type, timeout) {
    type = normalize(type);
    // Los errores no se auto-cierran: el usuario tiene que poder leerlos.
    if (timeout === undefined) {
      timeout = type === "danger" ? 0 : 4000;
    }

    var toast = document.createElement("div");
    toast.className = "alert alert-" + type + " alert-dismissible shadow-sm d-flex align-items-start gap-2 mb-2";
    toast.setAttribute("role", type === "danger" ? "alert" : "status");

    var icon = document.createElement("i");
    icon.className = "bi " + (ICONS[type] || ICONS.info) + " flex-shrink-0";
    icon.setAttribute("aria-hidden", "true");

    // textContent, no innerHTML: el mensaje puede venir del servidor o de
    // contenido escrito por un usuario del portal.
    var text = document.createElement("span");
    text.className = "flex-grow-1";
    text.textContent = message;

    var close = document.createElement("button");
    close.type = "button";
    close.className = "btn-close";
    close.setAttribute("aria-label", "Cerrar notificación");
    close.addEventListener("click", function () {
      toast.remove();
    });

    toast.appendChild(icon);
    toast.appendChild(text);
    toast.appendChild(close);
    container().appendChild(toast);

    if (timeout > 0) {
      setTimeout(function () {
        toast.remove();
      }, timeout);
    }

    return toast;
  }

  /**
   * Convierte los flash() del servidor en toasts.
   *
   * El layout los emite como nodos ocultos y no como un <script> con el texto
   * interpolado: los mensajes incluyen emails, nombres de rol y mensajes de
   * excepción, así que pueden traer comillas que romperían el literal JS.
   */
  function hydrateServerFlashes() {
    var host = document.getElementById("server-flashes");
    if (!host) return;

    Array.prototype.forEach.call(host.children, function (node) {
      notify(node.textContent.trim(), node.dataset.flashCategory);
    });
    host.remove();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hydrateServerFlashes);
  } else {
    hydrateServerFlashes();
  }

  window.notify = notify;
})();
