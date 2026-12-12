(() => {
  const DATA_URL = "data/places.json";
  const KOREA_CENTER = [36.3, 127.8];
  const KOREA_ZOOM = 7;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const regionsEl = document.getElementById("regions");
  const cardsEl = document.getElementById("cards");
  const statusEl = document.getElementById("status");
  const layoutEl = document.getElementById("layout");
  const mapWrapEl = document.getElementById("map-wrap");
  const mapEl = document.getElementById("map");
  const mapNoteEl = document.getElementById("map-note");

  let data = { regions: [], places: [] };
  let selected = null;
  let activeId = null;

  let map = null;
  let pinLayer = null;
  const markers = new Map(); // 장소 번호 → 지도 핀
  const cardEls = new Map(); // 장소 번호 → 카드

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function isHttpUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }

  function hasCoords(place) {
    return Number.isFinite(place.lat) && Number.isFinite(place.lng);
  }

  function placesOf(region) {
    return data.places.filter((place) => place.region === region);
  }

  function setStatus(message, kind) {
    statusEl.textContent = message;
    statusEl.className = "status" + (kind ? " " + kind : "");
    statusEl.hidden = !message;
  }

  /* ---------- 지도 ---------- */

  function initMap() {
    if (!window.L) {
      // 지도 라이브러리를 불러오지 못하면(인터넷 없음 등) 카드만 보여 준다.
      layoutEl.classList.add("no-map");
      return;
    }
    map = L.map(mapEl, { scrollWheelZoom: false }).setView(KOREA_CENTER, KOREA_ZOOM);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
    }).addTo(map);
    pinLayer = L.layerGroup().addTo(map);
  }

  function pinIcon(active) {
    return L.divIcon({
      className: "pin" + (active ? " pin--active" : ""),
      html: "<span></span>",
      iconSize: [28, 28],
      iconAnchor: [14, 14],
      popupAnchor: [0, -16],
    });
  }

  function popupContent(place) {
    const box = make("div", "popup");
    box.append(make("span", "kind", place.kind), make("h3", "", place.name), make("p", "", place.desc));
    return box;
  }

  function fitTo(points) {
    if (!map) return;
    const options = { animate: !reduceMotion };
    if (points.length === 0) {
      map.setView(KOREA_CENTER, KOREA_ZOOM, options);
    } else if (points.length === 1) {
      map.setView(points[0], 14, options);
    } else {
      map.fitBounds(points, { padding: [40, 40], maxZoom: 15, animate: !reduceMotion });
    }
  }

  function renderPins(places) {
    if (!map) return;
    pinLayer.clearLayers();
    markers.clear();

    const points = [];
    places.filter(hasCoords).forEach((place) => {
      const marker = L.marker([place.lat, place.lng], {
        icon: pinIcon(false),
        title: place.name,
        riseOnHover: true,
      });
      marker.bindPopup(popupContent(place));
      marker.on("click", () => setActive(place._id, { scroll: true }));
      marker.addTo(pinLayer);
      markers.set(place._id, marker);
      points.push([place.lat, place.lng]);
    });
    fitTo(points);

    const missing = places.length - points.length;
    mapNoteEl.hidden = missing === 0;
    mapNoteEl.textContent = missing > 0 ? "위치 정보가 없어 지도에 표시되지 않은 장소가 " + missing + "곳 있어요." : "";
  }

  function setActive(id, options = {}) {
    if (activeId !== null) {
      const previous = cardEls.get(activeId);
      if (previous) previous.classList.remove("is-active");
      const previousMarker = markers.get(activeId);
      if (previousMarker) previousMarker.setIcon(pinIcon(false));
    }
    activeId = id;

    const card = cardEls.get(id);
    if (card) card.classList.add("is-active");
    const marker = markers.get(id);
    if (marker) marker.setIcon(pinIcon(true));

    if (options.scroll && card) {
      card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    }
    if (options.showOnMap && marker) {
      mapWrapEl.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14), { animate: !reduceMotion });
      marker.openPopup();
    }
  }

  /* ---------- 지역 버튼·카드 ---------- */

  function renderRegions() {
    regionsEl.replaceChildren();
    data.regions.forEach((region) => {
      const button = make("button", "chip");
      button.type = "button";
      button.dataset.region = region;
      button.setAttribute("aria-pressed", "false");
      button.append(make("span", "", region), make("span", "count", String(placesOf(region).length)));
      button.addEventListener("click", () => select(region));
      regionsEl.append(button);
    });
  }

  // 버튼을 다시 그리지 않고 선택 표시만 바꿔서 키보드 포커스를 유지한다.
  function markSelected() {
    regionsEl.querySelectorAll(".chip").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.region === selected));
    });
  }

  function renderCards(places) {
    cardsEl.replaceChildren();
    cardEls.clear();
    places.forEach((place) => {
      const card = make("li", "card");
      card.append(make("span", "kind", place.kind), make("h3", "", place.name), make("p", "", place.desc));

      const actions = make("div", "card-actions");
      if (isHttpUrl(place.source)) {
        const link = make("a", "", "출처 보기 ↗");
        link.href = place.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        actions.append(link);
      }
      if (map && hasCoords(place)) {
        const button = make("button", "map-btn", "지도에서 보기");
        button.type = "button";
        button.addEventListener("click", () => setActive(place._id, { showOnMap: true }));
        actions.append(button);
      }
      card.append(actions);

      cardEls.set(place._id, card);
      cardsEl.append(card);
    });
  }

  function select(region) {
    selected = region;
    activeId = null;
    history.replaceState(null, "", "#" + encodeURIComponent(region));
    markSelected();

    const places = placesOf(region);
    renderCards(places);
    renderPins(places);

    if (places.length === 0) {
      setStatus(region + " 장소는 아직 정리 중이에요. 곧 채워질 예정이에요.", "empty");
    } else {
      setStatus(region + " 가볼 만한 곳 " + places.length + "곳", "");
    }
  }

  function init(json) {
    if (!Array.isArray(json.regions) || !Array.isArray(json.places)) {
      throw new Error("places.json 형식이 올바르지 않아요.");
    }
    data = json;
    data.places.forEach((place, index) => { place._id = index; });

    initMap();
    renderRegions();

    const fromHash = decodeURIComponent(location.hash.slice(1));
    if (data.regions.includes(fromHash)) {
      select(fromHash);
    } else {
      renderPins(data.places); // 지역을 고르기 전에는 전체 장소를 한눈에 보여 준다.
      setStatus("위에서 지역을 고르면 가볼 만한 곳이 카드로 나와요.", "");
    }
  }

  function showError(error) {
    console.error(error);
    layoutEl.classList.add("no-map");
    setStatus(
      "여행지 데이터를 불러오지 못했어요.\n" +
        "파일을 더블클릭해서 열면 브라우저 보안 때문에 data/places.json을 읽을 수 없어요.\n" +
        "폴더에서 간단한 웹 서버로 열어 주세요. (예: python -m http.server)",
      "error"
    );
  }

  fetch(DATA_URL)
    .then((response) => {
      if (!response.ok) throw new Error("HTTP " + response.status);
      return response.json();
    })
    .then(init)
    .catch(showError);
})();
