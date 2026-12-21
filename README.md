# 반짝 그림판

아이용 그림 그리기 웹앱 (갤럭시 폰·탭 가로 화면용). 설치 없이 브라우저에서 열고, 홈 화면에 추가하면 전체화면 앱처럼 실행됩니다.

## 반짝 피아노 (/piano/)

6살 아이가 피아노에 흥미를 갖도록 만든 건반 놀이 웹앱. 주소: https://sihyungjo-byte.github.io/banjjak-drawing/piano/
- 자유 연주: 무지개 건반 8개(도~높은 도), 피아노·실로폰·고양이 소리
- 따라 치기: 칠 건반이 빛나고, 맞게 치면 곡이 이어짐 (반짝반짝 작은별, 나비야, 떴다 떴다 비행기 — 퍼블릭 도메인 선율, 가사 없음)
- 소리는 파일 없이 브라우저에서 합성. 업데이트 시 piano/sw.js 캐시 이름을 올릴 것

## 반짝 추억지도 (/map/)

아이와 다녀온 곳을 지도에 사진으로 남기는 웹앱. 주소: https://sihyungjo-byte.github.io/banjjak-drawing/map/
- 지구본(손가락으로 돌리기) → 우리나라(시·도 17개) → 서울(구 25개) → 실제 동네 지도(OpenStreetMap). 해외는 지구본에서 나라를 누르면 그 나라 지도
- 톡 누르거나 두 손가락으로 크게 벌리면 들어가고, 오므리면 한 단계 위로
- 사진 넣기: 사진 속 GPS 위치·찍은 날짜를 자동으로 읽음. 위치가 없으면 지도에서 찍기 / 장소 이름 찾기
- 다녀온 나라·시·도·구가 다녀온 순서대로 무지개색으로 칠해지고, 추억 1개마다 별 1개
- 사진은 기기 안(IndexedDB)에만 저장. 어른 메뉴(⚙️ 꾹 누르기)에서 백업 파일(.bjmap) 만들기·불러오기
- 지도 자료: Natural Earth(퍼블릭 도메인, world-atlas), 통계청 2013 행정구역 경계(southkorea-maps / seoul-maps, KOSTAT: free to share or remix), © OpenStreetMap 기여자. 라이브러리: Leaflet(BSD-2), d3-geo·d3-array·topojson-client(ISC)
- 업데이트 시 map/sw.js 캐시 이름을 올릴 것
