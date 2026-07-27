/**
 * Mapa de selección de coordenadas (Leaflet), compartido por el alta y la
 * edición de sitios históricos. Estaba escrito dos veces, con el mismo
 * comportamiento y distinta variante de botón.
 */
(function () {
  "use strict";

  var DEFAULT_LAT = -34.903698;
  var DEFAULT_LNG = -57.93771;
  var DEFAULT_ZOOM = 6;

  /**
   * @param {Object} [options]
   * @param {number} [options.lat] Latitud inicial.
   * @param {number} [options.lng] Longitud inicial.
   * @param {number} [options.zoom]
   * @returns {{setCoordinates: function, reset: function, map: Object}|null}
   */
  function initSiteMap(options) {
    options = options || {};
    var container = document.getElementById("map");
    if (!container || typeof L === "undefined") return null;

    var lat = options.lat !== undefined && options.lat !== null ? Number(options.lat) : DEFAULT_LAT;
    var lng = options.lng !== undefined && options.lng !== null ? Number(options.lng) : DEFAULT_LNG;
    var zoom = options.zoom || DEFAULT_ZOOM;

    var latField = document.getElementById("latitude");
    var lngField = document.getElementById("longitude");
    var latDisplay = document.getElementById("latitude-display");
    var lngDisplay = document.getElementById("longitude-display");

    var map = L.map(container).setView([lat, lng], zoom);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "Datos © OpenStreetMap contributors",
    }).addTo(map);

    var marker = L.marker([lat, lng], { draggable: true }).addTo(map);

    function setCoordinates(newLat, newLng) {
      if (latDisplay) latDisplay.textContent = newLat.toFixed(6);
      if (lngDisplay) lngDisplay.textContent = newLng.toFixed(6);
      if (latField) latField.value = newLat;
      if (lngField) lngField.value = newLng;
    }

    function moveTo(newLat, newLng, newZoom) {
      marker.setLatLng([newLat, newLng]);
      map.setView([newLat, newLng], newZoom || map.getZoom());
      setCoordinates(newLat, newLng);
    }

    setCoordinates(lat, lng);

    marker.on("move", function (event) {
      setCoordinates(event.latlng.lat, event.latlng.lng);
    });
    map.on("click", function (event) {
      marker.setLatLng(event.latlng);
      setCoordinates(event.latlng.lat, event.latlng.lng);
    });

    var resetButton = document.getElementById("reset-btn");
    if (resetButton) {
      resetButton.addEventListener("click", function () {
        moveTo(lat, lng, zoom);
      });
    }

    // El mapa se dibuja mal si su contenedor estaba oculto al inicializarlo,
    // que es el caso de la edición (el form aparece cuando llegan los datos).
    function refresh() {
      map.invalidateSize();
    }

    return { map: map, marker: marker, setCoordinates: setCoordinates, moveTo: moveTo, refresh: refresh };
  }

  window.initSiteMap = initSiteMap;
})();
