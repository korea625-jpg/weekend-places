(() => {
  const DATA_URL = "data/places.json";

  const regionsEl = document.getElementById("regions");
  const cardsEl = document.getElementById("cards");
  const statusEl = document.getElementById("status");

  let data = { regions: [], places: [] };
  let selected = null;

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

  function placesOf(region) {
    return data.places.filter((place) => place.region === region);
  }

  function setStatus(message, kind) {
    statusEl.textContent = message;
    statusEl.className = "status" + (kind ? " " + kind : "");
    statusEl.hidden = !message;
  }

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

  function renderCards(region) {
    cardsEl.replaceChildren();
    placesOf(region).forEach((place) => {
      const card = make("li", "card");
      card.append(
        make("span", "kind", place.kind),
        make("h3", "", place.name),
        make("p", "", place.desc)
      );
      if (isHttpUrl(place.source)) {
        const link = make("a", "", "출처 보기 ↗");
        link.href = place.source;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        card.append(link);
      }
      cardsEl.append(card);
    });
  }

  function select(region) {
    selected = region;
    history.replaceState(null, "", "#" + encodeURIComponent(region));
    markSelected();

    const places = placesOf(region);
    renderCards(region);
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
    renderRegions();

    const fromHash = decodeURIComponent(location.hash.slice(1));
    if (data.regions.includes(fromHash)) {
      select(fromHash);
    } else {
      setStatus("위에서 지역을 고르면 가볼 만한 곳이 카드로 나와요.", "");
    }
  }

  function showError(error) {
    console.error(error);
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
