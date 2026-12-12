# 갈 때가지 가보자

지역을 고르면 가볼 만한 곳을 **카드**와 **지도**로 보여 주는 주말 여행 앱입니다.

**공개 주소:** https://korea625-jpg.github.io/weekend-places/

## 이렇게 써요

1. 위에서 지역(서울, 부산, 강릉, 경주, 제주도)을 고릅니다.
2. 그 지역의 대표 여행지가 카드로 나오고, 지도에 핀이 찍힙니다.
3. 카드의 **지도에서 보기**를 누르면 해당 핀으로 이동합니다. 핀을 눌러도 같은 카드가 강조됩니다.
4. 비 오는 날에는 **실내만** 버튼을 누르세요. 카드와 지도 핀이 실내 장소만 남고, 지역 버튼의 장소 수도 함께 바뀝니다. 실내 장소가 없는 지역에서는 안내가 나옵니다. (켜 두는 동안은 추천 동선 영역이 숨겨집니다.)
5. **추천 동선**을 고르면 카드가 방문 순서(1번, 2번, …)대로 나오고, 지도에는 번호 핀과 점선이 그려집니다. 총 직선거리도 함께 알려 줍니다. (동선이 있는 지역만)
6. 카드의 **출처 보기**에서 참고한 웹 페이지를 볼 수 있습니다.

서울 5곳, 부산 5곳, 강릉 6곳, 경주 9곳, 제주도 9곳이 들어 있습니다. 동선은 제주도를 뺀 네 지역에 있습니다. 실내 장소는 지금 박물관 2곳(국립중앙박물관, 국립경주박물관)뿐이라, 실내 장소를 더 추가하면 **실내만** 버튼이 더 쓸모 있어집니다.

## 내 컴퓨터에서 열기

서버나 데이터베이스 없이 HTML·CSS·JavaScript만으로 만들었습니다. 다만 브라우저 보안 때문에 `index.html`을 더블클릭해서 열면 `data/places.json`을 읽지 못합니다. 이 폴더에서 간단한 웹 서버를 켜서 여세요.

```
python -m http.server 8000
```

그다음 브라우저에서 http://localhost:8000 을 엽니다. 지도를 불러오려면 인터넷이 필요합니다.

## 데이터 (`data/places.json`)

`regions`(지역 목록)와 `places`(장소 목록)로 이루어져 있습니다. 장소 하나는 이런 모양입니다.

```json
{
  "region": "경주",
  "name": "첨성대",
  "desc": "신라 시대의 천문 관측소",
  "kind": "유적",
  "indoor": false,
  "lat": 35.8347,
  "lng": 129.2190,
  "image": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Cheomseongdae-1.jpg/500px-Cheomseongdae-1.jpg",
  "image_credit": "Zsinj · CC BY-SA 4.0",
  "image_source": "https://commons.wikimedia.org/wiki/File:Cheomseongdae-1.jpg",
  "source": "https://www.gyeongju.go.kr/webzine/GJstory/vol163/html/post/4206.html"
}
```

| 항목 | 설명 |
|---|---|
| `region` | `regions`에 있는 지역 이름 |
| `name` | 장소 이름 |
| `desc` | 한 줄 설명(30자 이내) |
| `kind` | 종류(한 단어, 예: 궁궐·해변·박물관) |
| `indoor` | 실내이면 `true`, 야외이거나 애매하면 `false`. **실내만** 버튼이 이 값을 씁니다. 값이 없으면 실내가 아닌 것으로 봅니다. |
| `lat`, `lng` | 지도 핀 위치(위도, 경도). 없으면 카드만 나오고 지도에는 표시되지 않습니다. |
| `image` | 장소 대표 사진의 **웹 주소**. 사진 파일은 이 저장소에 두지 않고 주소만 적습니다. 없거나 열리지 않으면 글만 나옵니다. |
| `image_credit` | 사진 저작자와 라이선스(예: `Zsinj · CC BY-SA 4.0`). 카드의 사진 아래에 그대로 보입니다. |
| `image_source` | 사진의 출처 페이지(Wikimedia Commons) 주소 |
| `source` | 참고한 웹 주소 |

- 지역마다 장소는 1~10곳으로, 누구나 가는 대표 명소 위주로 담습니다.
- 영업시간·가격처럼 자주 바뀌는 정보는 넣지 않습니다. 가기 전에 공식 안내를 확인해 주세요.
- 새 지역을 추가하려면 `regions`에 이름을 넣고, 그 이름으로 `places`에 장소를 추가합니다.

### 추천 동선 (`routes`)

`routes`에는 지역별 추천 동선을 적습니다. `stops`에는 같은 지역 `places`의 `name`을 **방문 순서대로** 적습니다.

```json
{
  "region": "경주",
  "title": "1일차 시내",
  "stops": ["황리단길", "대릉원", "교촌마을", "월정교", "첨성대", "동궁과 월지", "국립경주박물관"]
}
```

- 순서는 장소 좌표로 이동 거리가 짧은 순서를 계산한 뒤 하루에 묶기 좋게 다듬었습니다.
- 앱에 보이는 거리는 지도상 **직선거리**입니다. 실제 이동 시간은 교통편에 따라 달라지고, 영업시간·휴관일은 담지 않았으니 가기 전에 확인해 주세요.

## 사용한 것

- [Leaflet](https://leafletjs.com) 1.9.4 — 지도 라이브러리
- 지도 그림: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- 장소 위치는 OpenStreetMap 데이터를 바탕으로 찾았습니다.
- 장소 사진: [Wikimedia Commons](https://commons.wikimedia.org)의 자유 이용 사진(공공누리 제1유형, CC BY, CC BY-SA, CC0, 퍼블릭 도메인)입니다. 저작자와 라이선스는 카드의 사진 아래와 `data/places.json`에 적혀 있습니다. 사진은 Wikimedia가 제공하는 주소에서 불러오며, 주소가 바뀌어 열리지 않으면 그 카드는 글만 보여 줍니다.

## 의견·버그

[Issues](https://github.com/korea625-jpg/weekend-places/issues)에 남겨 주세요.
