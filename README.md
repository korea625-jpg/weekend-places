# 주말 어디갈까

지역을 고르면 가볼 만한 곳을 **카드**와 **지도**로 보여 주는 주말 여행 앱입니다.

**공개 주소:** https://korea625-jpg.github.io/weekend-places/

## 이렇게 써요

1. 위에서 지역(서울, 부산, 강릉, 경주)을 고릅니다.
2. 그 지역의 대표 여행지가 카드로 나오고, 지도에 핀이 찍힙니다.
3. 카드의 **지도에서 보기**를 누르면 해당 핀으로 이동합니다. 핀을 눌러도 같은 카드가 강조됩니다.
4. 카드의 **출처 보기**에서 참고한 웹 페이지를 볼 수 있습니다.

제주도는 장소를 정리하는 중이라 아직 비어 있습니다.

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
  "lat": 35.8347,
  "lng": 129.2190,
  "source": "https://www.gyeongju.go.kr/webzine/GJstory/vol163/html/post/4206.html"
}
```

| 항목 | 설명 |
|---|---|
| `region` | `regions`에 있는 지역 이름 |
| `name` | 장소 이름 |
| `desc` | 한 줄 설명(30자 이내) |
| `kind` | 종류(한 단어, 예: 궁궐·해변·박물관) |
| `lat`, `lng` | 지도 핀 위치(위도, 경도). 없으면 카드만 나오고 지도에는 표시되지 않습니다. |
| `source` | 참고한 웹 주소 |

- 지역마다 장소는 1~10곳으로, 누구나 가는 대표 명소 위주로 담습니다.
- 영업시간·가격처럼 자주 바뀌는 정보는 넣지 않습니다. 가기 전에 공식 안내를 확인해 주세요.
- 새 지역을 추가하려면 `regions`에 이름을 넣고, 그 이름으로 `places`에 장소를 추가합니다.

## 사용한 것

- [Leaflet](https://leafletjs.com) 1.9.4 — 지도 라이브러리
- 지도 그림: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
- 장소 위치는 OpenStreetMap 데이터를 바탕으로 찾았습니다.

## 의견·버그

[Issues](https://github.com/korea625-jpg/weekend-places/issues)에 남겨 주세요.
