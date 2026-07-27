/**
 * Validación de formularios del panel.
 *
 * Activa la validación nativa del navegador sobre cualquier formulario con
 * `.needs-validation`, que es lo que esperan las macros de _macros/forms.html:
 * el `.invalid-feedback` que generan solo se muestra cuando el formulario
 * tiene `.was-validated` o el campo `.is-invalid`. Sin este archivo, los
 * mensajes por campo existen en el HTML pero no aparecen nunca.
 *
 * Los formularios que envían por fetch (sitios, feature flags) manejan su
 * propio submit y solo usan `markInvalid` / `focusFirstInvalid`.
 */
(function () {
  "use strict";

  /** Lleva el foco al primer campo inválido y lo nombra en un toast. */
  function focusFirstInvalid(form) {
    var invalid = form.querySelector(":invalid");
    if (!invalid) return null;

    // El campo puede estar dentro de un <details> colapsado (barra de
    // filtros) o de una pestaña oculta: enfocar algo invisible no le dice
    // nada al usuario.
    var details = invalid.closest("details");
    if (details) details.open = true;

    invalid.focus();
    if (typeof invalid.scrollIntoView === "function") {
      invalid.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    return invalid;
  }

  /** Etiqueta legible de un campo, para nombrarlo en el mensaje de error. */
  function labelFor(field) {
    var label = field.id && document.querySelector('label[for="' + field.id + '"]');
    if (label) {
      // El asterisco de obligatorio y el "(obligatorio)" para lectores de
      // pantalla no forman parte del nombre del campo.
      return label.textContent.replace(/\(obligatorio\)/g, "").replace(/\*/g, "").trim();
    }
    return field.name || "un campo";
  }

  function validate(form) {
    if (form.checkValidity()) {
      form.classList.remove("was-validated");
      return true;
    }

    form.classList.add("was-validated");
    var first = focusFirstInvalid(form);
    if (first && window.notify) {
      window.notify("Revisá el campo «" + labelFor(first) + "».", "warning");
    }
    return false;
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll("form.needs-validation").forEach(function (form) {
      // Los formularios que envían por fetch ya tienen su propio listener y
      // llaman a validate() ellos mismos.
      if (form.dataset.customSubmit === "true") return;

      form.addEventListener("submit", function (event) {
        if (!validate(form)) {
          event.preventDefault();
          event.stopPropagation();
        }
      });
    });
  });

  window.AdminForms = {
    validate: validate,
    focusFirstInvalid: focusFirstInvalid,
    labelFor: labelFor,
  };
})();
