/**
 * Controlador de los listados que se llenan por fetch (sitios y reseñas).
 *
 * Unifica el ciclo buscar → renderizar → paginar, que estaba escrito dos
 * veces casi idéntico, y agrega el estado de carga (skeleton) que faltaba:
 * en el free tier de Render el cold start dejaba la pantalla en blanco
 * varios segundos.
 *
 * Las tarjetas se construyen con createElement/textContent. Antes se armaban
 * con template strings interpolando datos del servidor dentro de innerHTML:
 * el contenido de una reseña lo escribe un usuario público del portal, así
 * que un <img src=x onerror=...> se ejecutaba en la pantalla del moderador.
 */
(function () {
  "use strict";

  /** Crea un elemento con clase y texto. El texto nunca se interpreta como HTML. */
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  /**
   * Formatea una fecha de la API como dd/mm/aaaa hh:mm, igual que el filtro
   * Jinja `fecha`. Los listados por fetch imprimían el string crudo, así que
   * la misma fecha se veía distinta según si la pantalla era SSR o no.
   */
  function formatDate(value) {
    if (!value) return "—";
    var date = new Date(value);
    if (isNaN(date.getTime())) return String(value);

    function pad(n) {
      return n < 10 ? "0" + n : String(n);
    }
    return (
      pad(date.getDate()) + "/" + pad(date.getMonth() + 1) + "/" + date.getFullYear() +
      " " + pad(date.getHours()) + ":" + pad(date.getMinutes())
    );
  }

  /** Párrafo "Etiqueta: valor" de una tarjeta. */
  function cardRow(label, value) {
    var p = el("p", "card-text mb-1");
    p.appendChild(el("strong", null, label + ": "));
    p.appendChild(document.createTextNode(value === undefined || value === null ? "—" : String(value)));
    return p;
  }

  /**
   * Estado vacío accionable, con el mismo markup que la macro `empty_state`.
   *
   * @param {Object} options {icon, title, message, actionHref, actionLabel}.
   */
  function emptyState(options) {
    var wrapper = el("div", "col-12");
    var box = el("div", "text-center py-5");

    var icon = el("i", "bi " + (options.icon || "bi-inbox") + " fs-1 text-body-secondary");
    icon.setAttribute("aria-hidden", "true");
    box.appendChild(icon);

    box.appendChild(el("p", "h5 mt-2 mb-2", options.title));
    if (options.message) {
      box.appendChild(el("p", "text-body-secondary mb-3", options.message));
    }
    if (options.actionHref) {
      var action = el("a", "btn btn-outline-secondary", options.actionLabel || "Limpiar filtros");
      action.href = options.actionHref;
      box.appendChild(action);
    }

    wrapper.appendChild(box);
    return wrapper;
  }

  /**
   * @param {Object} config
   * @param {string} config.formId        Id del formulario de filtros.
   * @param {string} config.containerId   Id del contenedor de resultados.
   * @param {string} config.paginationId  Id del <nav> de paginación.
   * @param {string} config.counterId     Id del párrafo de conteo.
   * @param {string} config.searchUrl     Endpoint de búsqueda.
   * @param {string} config.historyUrl    URL para replaceState.
   * @param {string} config.itemsKey      Clave del array en la respuesta.
   * @param {function} config.renderItem  (item) => HTMLElement de la tarjeta.
   * @param {string[]} [config.multiValue] Campos de selección múltiple.
   * @param {boolean} [config.skipEmpty]  Omitir filtros vacíos en la query.
   * @param {Object} [config.empty]       Opciones del estado vacío.
   * @param {function} [config.onRendered] (data) => void.
   */
  function createListing(config) {
    var form = document.getElementById(config.formId);
    var container = document.getElementById(config.containerId);
    var counter = config.counterId ? document.getElementById(config.counterId) : null;
    var skeleton = container ? container.innerHTML : "";
    // Últimos filtros aplicados. B-04: antes vivían en window.params, un
    // global que la exportación a CSV leía a ciegas; si el listado todavía no
    // había buscado, exportaba el catálogo entero sin filtrar.
    var lastParams = null;

    function setCounter(text) {
      if (counter) counter.textContent = text;
    }

    function showMessage(message, variant) {
      container.innerHTML = "";
      var wrapper = el("div", "col-12");
      var alert = el("div", "alert alert-" + variant + " text-center", message);
      alert.setAttribute("role", "alert");
      wrapper.appendChild(alert);
      container.appendChild(wrapper);
    }

    function fetchPage(page) {
      var params = window.AdminFilters.serialize(form, {
        page: page || 1,
        multiValue: config.multiValue,
        skipEmpty: config.skipEmpty,
      });
      lastParams = params;

      // Skeleton mientras viaja la petición, en vez de un contenedor vacío.
      container.innerHTML = skeleton;
      setCounter("");

      fetch(config.searchUrl + "?" + params.toString())
        .then(function (response) {
          if (!response.ok) {
            return response
              .json()
              .catch(function () {
                return {};
              })
              .then(function (body) {
                throw { status: response.status, message: body.error };
              });
          }
          return response.json();
        })
        .then(function (data) {
          render(data);
          window.renderPagination(
            config.paginationId,
            { page: data.page || 1, perPage: data.per_page || 25, total: data.total || 0 },
            fetchPage
          );
          window.history.replaceState({}, "", config.historyUrl + "?" + params.toString());
          if (config.onRendered) config.onRendered(data);
        })
        .catch(function (error) {
          console.error("Error al cargar el listado:", error);
          var msg = config.errorMessage || "Ocurrió un error al cargar los datos.";
          if (error.status === 400 && error.message) {
            msg = String(error.message).indexOf("date") !== -1
              ? "La fecha de fin no puede ser anterior a la fecha de inicio."
              : "El formato de los filtros enviados es inválido.";
          }
          setCounter("");
          showMessage(msg, "danger");
        });
    }

    function render(data) {
      container.innerHTML = "";
      var items = data[config.itemsKey] || [];

      if (!data.total) {
        setCounter("");
        container.appendChild(
          emptyState(config.empty || { title: "No se encontraron resultados" })
        );
        return;
      }

      setCounter(
        data.total === 1 ? "Se encontró 1 resultado." : "Se encontraron " + data.total + " resultados."
      );

      items.forEach(function (item) {
        container.appendChild(config.renderItem(item));
      });
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      fetchPage(1);
    });

    var clearButton = document.getElementById("clear-filters");
    if (clearButton) {
      clearButton.addEventListener("click", function () {
        window.AdminFilters.reset(form, config.choices ? config.choices() : []);
        fetchPage(1);
      });
    }

    return {
      fetchPage: fetchPage,
      /** Filtros de la última búsqueda, como query string. */
      query: function () {
        return lastParams ? lastParams.toString() : "";
      },
      el: el,
      cardRow: cardRow,
    };
  }

  window.AdminListing = {
    create: createListing,
    el: el,
    cardRow: cardRow,
    formatDate: formatDate,
    emptyState: emptyState,
  };
})();
