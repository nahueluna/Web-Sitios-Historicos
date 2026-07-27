/**
 * Lógica compartida por el alta y la edición de sitios históricos: carga de
 * los selects por fetch, inicialización de Choices.js para etiquetas y
 * validación del formulario.
 */
(function () {
  "use strict";

  /** Llena un <select> con [{value, label}]. */
  function fillSelect(select, items, selectedValue) {
    if (!select) return;
    select.innerHTML = "";
    items.forEach(function (item) {
      var option = document.createElement("option");
      option.value = item.value;
      option.textContent = item.label;
      if (selectedValue !== undefined && String(item.value) === String(selectedValue)) {
        option.selected = true;
      }
      select.appendChild(option);
    });
  }

  /**
   * Carga estados de conservación, categorías y etiquetas.
   *
   * @param {Object} [selected] {status, category, tags:[]} para preseleccionar.
   * @returns {Promise<{tagChoices: Object}>}
   */
  function loadCatalogs(selected) {
    selected = selected || {};

    var tagChoices = window.AdminFilters.initChoices("#tags", {
      removeItemButton: true,
      searchPlaceholderValue: "Buscar…",
      placeholderValue: "Etiquetas",
    });

    var states = fetch("/sitios-historicos/state/get-all")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        fillSelect(
          document.getElementById("conservation-status"),
          data.map(function (s) { return { value: s.id, label: s.state }; }),
          selected.status
        );
      });

    var categories = fetch("/sitios-historicos/category/get-all")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        fillSelect(
          document.getElementById("category"),
          data.map(function (c) { return { value: c.id, label: c.category }; }),
          selected.category
        );
      });

    var tags = fetch("/sitios-historicos/tags/get-all")
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!tagChoices) return;
        tagChoices.setChoices(
          data.map(function (tag) { return { value: tag.id, label: tag.name }; }),
          "value",
          "label",
          true
        );
        if (selected.tags && selected.tags.length) {
          tagChoices.setChoiceByValue(selected.tags.map(String));
        }
      });

    return Promise.all([states, categories, tags])
      .then(function () {
        return { tagChoices: tagChoices };
      })
      .catch(function (error) {
        console.error("Error al cargar los catálogos del formulario:", error);
        window.notify("No se pudieron cargar las opciones del formulario.", "danger");
        return { tagChoices: tagChoices };
      });
  }

  window.AdminSiteForm = {
    fillSelect: fillSelect,
    loadCatalogs: loadCatalogs,
    // La validación es la misma para todos los formularios del panel.
    validate: window.AdminForms.validate,
  };
})();
