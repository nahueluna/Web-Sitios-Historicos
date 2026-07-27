/**
 * Serialización y limpieza de la toolbar de filtros, e inicialización de
 * Choices.js. Compartido por los listados de sitios y reseñas, que tenían
 * este código copiado con divergencias arbitrarias.
 */
(function () {
  "use strict";

  var CHOICES_DEFAULTS = {
    searchEnabled: true,
    shouldSort: false,
    itemSelectText: "",
    noResultsText: "No se encontraron resultados",
  };

  /**
   * Convierte el formulario de filtros en query params.
   *
   * @param {HTMLFormElement} form
   * @param {{page:number, multiValue:string[], skipEmpty:boolean}} [opts]
   * @returns {URLSearchParams}
   */
  function serialize(form, opts) {
    opts = opts || {};
    var multiValue = opts.multiValue || [];
    var params = new URLSearchParams();
    var formData = new FormData(form);

    formData.forEach(function (value, key) {
      if (multiValue.indexOf(key) !== -1) return;
      if (opts.skipEmpty && value === "") return;
      params.append(key, value);
    });

    // Los selects múltiples viajan como una sola clave con valores separados
    // por coma, que es lo que espera el backend.
    multiValue.forEach(function (key) {
      var values = formData.getAll(key);
      params.delete(key);
      params.append(key, values.length ? values.join(",") : "");
    });

    // Un checkbox sin marcar no aparece en FormData, pero si el navegador
    // restauró el valor hay que quitarlo explícitamente.
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.type === "checkbox" && !el.checked) params.delete(el.name);
    });

    if (opts.page) params.set("page", String(opts.page));
    return params;
  }

  /**
   * Vacía el formulario y sus instancias de Choices, y avisa al llamador.
   */
  function reset(form, choicesInstances) {
    form.reset();

    form.querySelectorAll('input[type="search"], input[type="text"], input[type="date"], input[type="email"]')
      .forEach(function (input) {
        input.value = "";
      });
    form.querySelectorAll("select").forEach(function (select) {
      select.selectedIndex = 0;
    });
    form.querySelectorAll('input[type="checkbox"]').forEach(function (checkbox) {
      checkbox.checked = false;
    });

    // Antes se destruía y reconstruía cada instancia de Choices en cada
    // limpieza, lo que perdía las opciones cargadas por fetch.
    (choicesInstances || []).forEach(function (instance) {
      if (!instance) return;
      if (typeof instance.removeActiveItems === "function") instance.removeActiveItems();
      if (typeof instance.setChoiceByValue === "function") instance.setChoiceByValue("");
    });
  }

  /**
   * Inicializa Choices.js sobre un select, si existe en la página.
   */
  function initChoices(selector, options) {
    var el = typeof selector === "string" ? document.querySelector(selector) : selector;
    if (!el || typeof Choices === "undefined") return null;
    return new Choices(el, Object.assign({}, CHOICES_DEFAULTS, options || {}));
  }

  window.AdminFilters = {
    serialize: serialize,
    reset: reset,
    initChoices: initChoices,
  };
})();
