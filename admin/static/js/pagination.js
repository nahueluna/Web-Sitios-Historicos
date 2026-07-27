/**
 * Paginación de los listados que se cargan por fetch.
 *
 * Unifica dos implementaciones idénticas (sitios y reseñas) que solo
 * diferían en el nombre de la función de fetch, y agrega lo que ninguna
 * mostraba: total de páginas, total de resultados y salto a primera/última.
 *
 * Genera el mismo markup que la macro Jinja `pagination()`, para que las
 * pantallas server-side y las que cargan por fetch se vean igual.
 */
(function () {
  "use strict";

  function pageItem(label, page, opts) {
    opts = opts || {};
    var li = document.createElement("li");
    li.className = "page-item" + (opts.disabled ? " disabled" : "");

    var el = document.createElement(opts.disabled || opts.current ? "span" : "a");
    el.className = "page-link";
    el.textContent = label;

    if (opts.ariaLabel) {
      el.setAttribute("aria-label", opts.ariaLabel);
    }
    if (!opts.disabled && !opts.current) {
      el.href = "#";
      el.dataset.page = String(page);
    } else if (opts.disabled) {
      el.setAttribute("aria-disabled", "true");
    }

    li.appendChild(el);
    return li;
  }

  /**
   * Dibuja la paginación dentro de `container`.
   *
   * @param {HTMLElement|string} container Nodo o id del <nav> contenedor.
   * @param {{page:number, perPage:number, total:number}} state
   * @param {function(number)} onNavigate Se invoca con la página elegida.
   */
  function renderPagination(container, state, onNavigate) {
    var nav = typeof container === "string" ? document.getElementById(container) : container;
    if (!nav) return;

    nav.innerHTML = "";

    var page = state.page || 1;
    var perPage = state.perPage || 25;
    var total = state.total || 0;
    if (!total) return;

    var pages = Math.max(1, Math.ceil(total / perPage));

    var summary = document.createElement("p");
    summary.className = "text-body-secondary small mb-0";
    summary.textContent =
      total + " resultado" + (total !== 1 ? "s" : "") + " · página " + page + " de " + pages;
    nav.appendChild(summary);

    if (pages <= 1) return;

    var ul = document.createElement("ul");
    ul.className = "pagination pagination-sm mb-0";
    ul.appendChild(pageItem("«", 1, { disabled: page <= 1, ariaLabel: "Primera página" }));
    ul.appendChild(pageItem("Anterior", page - 1, { disabled: page <= 1 }));
    ul.appendChild(pageItem(page + " / " + pages, page, { disabled: true, current: true }));
    ul.appendChild(pageItem("Siguiente", page + 1, { disabled: page >= pages }));
    ul.appendChild(pageItem("»", pages, { disabled: page >= pages, ariaLabel: "Última página" }));
    nav.appendChild(ul);

    ul.querySelectorAll("a[data-page]").forEach(function (link) {
      link.addEventListener("click", function (event) {
        event.preventDefault();
        onNavigate(parseInt(link.dataset.page, 10));
      });
    });
  }

  window.renderPagination = renderPagination;
})();
