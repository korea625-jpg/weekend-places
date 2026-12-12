(() => {
  const DATA_URL = "data/places.json";
  const KOREA_CENTER = [36.3, 127.8];
  const KOREA_ZOOM = 7;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const regionsEl = document.getElementById("regions");
  const routesSectionEl = document.getElementById("routes-section");
  const routesEl = document.getElementById("routes");
  const cardsEl = document.getElementById("cards");
  const statusEl = document.getElementById("status");
  const layoutEl = document.getElementById("layout");
  const mapWrapEl = document.getElementById("map-wrap");
  const mapEl = document.getElementById("map");
  const mapNoteEl = document.getElementById("map-note");
  const indoorBtn = document.getElementById("indoor-toggle");

  let data = { regions: [], places: [], routes: [] };
  let selected = null;   // 고른 지역
  let routeIndex = null; // 고른 동선(null이면 전체 장소)
  let indoorOnly = false; // '실내만' 버튼이 켜져 있나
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

  // 장소 사진: 주소만 가리키고(파일은 저장소에 없다), 화면에 보일 때 불러온다.
  // 사진이 없거나 못 불러오면 사진 칸을 통째로 없애고 글만 보여 준다.
  function photoOf(place) {
    if (!isHttpUrl(place.image)) return null;
    const media = make("div", "card-media");
    const frame = make("div", "card-photo");
    const img = document.createElement("img");
    img.alt = place.name + " 대표 사진";
    img.loading = "lazy";
    img.decoding = "async";
    img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => media.remove());
    img.src = place.image;
    frame.append(img);
    media.append(frame);

    // 저작자·라이선스를 사진 바로 아래에 적고, 출처 페이지로 이어 준다.
    if (place.image_credit) {
      const text = "사진: " + place.image_credit;
      if (isHttpUrl(place.image_source)) {
        const credit = make("a", "photo-credit", text + " ↗");
        credit.href = place.image_source;
        credit.target = "_blank";
        credit.rel = "noopener noreferrer";
        media.append(credit);
      } else {
        media.append(make("span", "photo-credit", text));
      }
    }
    return media;
  }

  function placesOf(region) {
    return data.places.filter((place) => place.region === region);
  }

  // indoor가 true인 장소만 실내로 본다. 값이 없거나 애매하면 실내가 아닌 것으로 친다.
  function isIndoor(place) {
    return place.indoor === true;
  }

  // '실내만'이 켜져 있으면 실내 장소만 남긴다.
  function shown(places) {
    return indoorOnly ? places.filter(isIndoor) : places;
  }

  function routesOf(region) {
    return data.routes.filter((route) => route.region === region);
  }

  // 동선에 적힌 장소 이름을 실제 장소로 바꾼다. 없는 이름은 건너뛴다.
  function stopsOf(route) {
    return route.stops
      .map((name) => data.places.find((place) => place.region === route.region && place.name === name))
      .filter(Boolean);
  }

  // 두 장소 사이의 직선거리(km)
  function distanceKm(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }

  function formatKm(value) {
    return value < 100 ? value.toFixed(1) : String(Math.round(value));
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

  function pinIcon(active, label) {
    const numbered = label !== undefined && label !== null;
    return L.divIcon({
      className: "pin" + (numbered ? " pin--num" : "") + (active ? " pin--active" : ""),
      html: "<span>" + (numbered ? String(Number(label)) : "") + "</span>",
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

  // 동선 선은 CSS의 진한 스카이 블루를 그대로 가져와서 색을 통일한다.
  // (밝은 스카이 블루는 지도 위에서 잘 안 보여서 진한 쪽을 쓴다.)
  function routeColor() {
    return getComputedStyle(document.documentElement).getPropertyValue("--blue-dark").trim() || "#0369a1";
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

  // options.route가 true면 방문 순서대로 번호를 붙이고 점선으로 잇는다.
  function renderPins(places, options = {}) {
    if (!map) return;
    pinLayer.clearLayers();
    markers.clear();

    const points = [];
    places.forEach((place, index) => {
      if (!hasCoords(place)) return;
      const label = options.route ? index + 1 : null;
      const marker = L.marker([place.lat, place.lng], {
        icon: pinIcon(false, label),
        title: place.name,
        riseOnHover: true,
        label,
      });
      marker.bindPopup(popupContent(place));
      marker.on("click", () => setActive(place._id, { scroll: true }));
      marker.addTo(pinLayer);
      markers.set(place._id, marker);
      points.push([place.lat, place.lng]);
    });

    if (options.route && points.length > 1) {
      L.polyline(points, {
        color: routeColor(),
        weight: 4,
        opacity: 0.85,
        dashArray: "8 8",
        interactive: false,
      }).addTo(pinLayer);
    }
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
      if (previousMarker) previousMarker.setIcon(pinIcon(false, previousMarker.options.label));
    }
    activeId = id;

    const card = cardEls.get(id);
    if (card) card.classList.add("is-active");
    const marker = markers.get(id);
    if (marker) marker.setIcon(pinIcon(true, marker.options.label));

    if (options.scroll && card) {
      card.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
    }
    if (options.showOnMap && marker) {
      mapWrapEl.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest" });
      map.setView(marker.getLatLng(), Math.max(map.getZoom(), 14), { animate: !reduceMotion });
      marker.openPopup();
    }
  }

  /* ---------- 지역·동선 버튼 ---------- */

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

  // 지역 버튼의 장소 수를 지금 보이는 기준('실내만' 여부)에 맞춘다.
  function updateCounts() {
    regionsEl.querySelectorAll(".chip").forEach((button) => {
      const count = button.querySelector(".count");
      if (count) count.textContent = String(shown(placesOf(button.dataset.region)).length);
    });
  }

  // 버튼을 다시 그리지 않고 선택 표시만 바꿔서 키보드 포커스를 유지한다.
  function markSelected() {
    regionsEl.querySelectorAll(".chip").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.region === selected));
    });
  }

  function renderRoutes(region) {
    const routes = routesOf(region);
    routesEl.replaceChildren();
    // '실내만'을 켜면 동선 대신 실내 장소 목록을 보여 주므로 동선 영역을 숨긴다.
    routesSectionEl.hidden = routes.length === 0 || indoorOnly;
    if (routesSectionEl.hidden) return;

    const all = make("button", "chip");
    all.type = "button";
    all.dataset.route = "all";
    all.append(make("span", "", "전체 장소"), make("span", "count", String(placesOf(region).length) + "곳"));
    all.addEventListener("click", () => selectRoute(null));
    routesEl.append(all);

    routes.forEach((route, index) => {
      const button = make("button", "chip");
      button.type = "button";
      button.dataset.route = String(index);
      button.append(make("span", "", route.title), make("span", "count", String(stopsOf(route).length) + "곳"));
      button.addEventListener("click", () => selectRoute(index));
      routesEl.append(button);
    });
    markRouteSelected();
  }

  function markRouteSelected() {
    const current = routeIndex === null ? "all" : String(routeIndex);
    routesEl.querySelectorAll(".chip").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.route === current));
    });
  }

  /* ---------- 카드 ---------- */

  // options.numbered가 true면 방문 순서 번호와 앞 장소와의 직선거리를 보여 준다.
  function renderCards(places, options = {}) {
    cardsEl.replaceChildren();
    cardEls.clear();
    cardsEl.classList.toggle("cards--route", Boolean(options.numbered));

    places.forEach((place, index) => {
      const card = make("li", "card");
      const top = make("div", "card-top");
      if (options.numbered) top.append(make("span", "order", String(index + 1)));
      top.append(make("span", "kind", place.kind));
      if (isIndoor(place)) top.append(make("span", "indoor-tag", "실내"));
      card.append(top, make("h3", "", place.name), make("p", "", place.desc));

      if (options.numbered && index > 0 && hasCoords(place) && hasCoords(places[index - 1])) {
        const km = distanceKm(places[index - 1], place);
        card.append(make("p", "leg", "앞 장소에서 직선 약 " + formatKm(km) + "km"));
      }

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

      const photo = photoOf(place);
      if (photo) card.prepend(photo);

      cardEls.set(place._id, card);
      cardsEl.append(card);
    });
  }

  /* ---------- 화면 전환 ---------- */

  function showAll(region) {
    const all = placesOf(region);
    const places = shown(all);
    renderCards(places);
    renderPins(places);
    if (all.length === 0) {
      setStatus(region + " 장소는 아직 정리 중이에요. 곧 채워질 예정이에요.", "empty");
    } else if (places.length === 0) {
      setStatus(region + "에는 실내 장소가 아직 없어요. '실내만'을 끄면 전체 장소를 볼 수 있어요.", "empty");
    } else if (indoorOnly) {
      setStatus(region + " 실내 장소 " + places.length + "곳", "");
    } else {
      setStatus(region + " 가볼 만한 곳 " + places.length + "곳", "");
    }
  }

  function selectRoute(index) {
    routeIndex = index;
    activeId = null;
    markRouteSelected();

    if (index === null) {
      showAll(selected);
      return;
    }
    const route = routesOf(selected)[index];
    const stops = stopsOf(route);
    renderCards(stops, { numbered: true });
    renderPins(stops, { route: true });

    let total = 0;
    for (let i = 1; i < stops.length; i += 1) {
      if (hasCoords(stops[i - 1]) && hasCoords(stops[i])) total += distanceKm(stops[i - 1], stops[i]);
    }
    const distance = stops.length > 1 ? ", 직선거리 약 " + formatKm(total) + "km" : "";
    setStatus(selected + " · " + route.title + " — " + stops.length + "곳" + distance, "");
  }

  function select(region) {
    selected = region;
    routeIndex = null;
    activeId = null;
    history.replaceState(null, "", "#" + encodeURIComponent(region));
    markSelected();
    renderRoutes(region);
    showAll(region);
  }

  // 지역을 고르기 전에는 전체 장소를 지도에 한눈에 보여 준다.
  function showOverview() {
    const places = shown(data.places);
    renderPins(places);
    setStatus(
      indoorOnly
        ? "실내 장소 " + places.length + "곳이 지도에 표시돼요. 지역을 고르면 카드로 볼 수 있어요."
        : "위에서 지역을 고르면 가볼 만한 곳이 카드로 나와요.",
      ""
    );
  }

  // '실내만' 버튼: 카드와 지도 핀, 지역 버튼의 장소 수가 함께 바뀐다.
  function toggleIndoor() {
    indoorOnly = !indoorOnly;
    indoorBtn.setAttribute("aria-pressed", String(indoorOnly));
    activeId = null;
    updateCounts();
    if (selected === null) {
      showOverview();
      return;
    }
    routeIndex = null;
    renderRoutes(selected);
    showAll(selected);
  }

  function init(json) {
    if (!Array.isArray(json.regions) || !Array.isArray(json.places)) {
      throw new Error("places.json 형식이 올바르지 않아요.");
    }
    data = { regions: json.regions, places: json.places, routes: Array.isArray(json.routes) ? json.routes : [] };
    data.places.forEach((place, index) => { place._id = index; });

    initMap();
    renderRegions();
    indoorBtn.querySelector(".count").textContent = data.places.filter(isIndoor).length + "곳";
    indoorBtn.addEventListener("click", toggleIndoor);
    indoorBtn.disabled = false; // 데이터를 불러온 뒤에만 누를 수 있다.

    const fromHash = decodeURIComponent(location.hash.slice(1));
    if (data.regions.includes(fromHash)) {
      select(fromHash);
    } else {
      showOverview();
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
