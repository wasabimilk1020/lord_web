# LORDNINE Manager (React / TypeScript / PWA)

Lord_server의 모바일 우선 관리 화면이다. 게임 클라이언트와 직접 통신하거나 자체 DB를 만들지 않는다. 버튼 및 PC 목록은 서버 JSON 설정을 사용한다.

- PC01~03, 캐릭터 선택, 현재 PC / 전체 PC 명령, 묶음, 던전 하위 그룹
- 아스트라 ON/OFF, 1초 길게 누르기 / 데스크톱 우클릭 메뉴
- 오전·저녁 라탄 예약(11:50~11:55 / 19:50~19:55), 상태 확인 및 알림 설정
- 실행 이력, 전체표, 수동 완료, 오류 표시 해제, 다이아 현황, 스크린샷, JSON Editor
- 모바일 PC 탭은 한 줄 최대 4개, PWA 설치 지원.

## 최초 실행 (Windows PowerShell)

웹앱 저장소(경로는 실제 설치 위치에 맞게 변경):

```powershell
cd C:\Users\eunsu\Documents\node_js\lord_web
git pull
npm ci
npm run build
```

기존 Lord_server를 정상 종료(Ctrl+C)한 뒤 서버 저장소:

```powershell
cd C:\Users\eunsu\Documents\python\Lord_server
python -m pip install -r requirements.txt
python server.py --web --web-dir "C:\Users\eunsu\Documents\node_js\lord_web\dist"
```

브라우저에서 http://127.0.0.1:5012/ 를 열고 서버 PC에서 다음 명령으로 확인한 키를 입력한다.

```powershell
Get-Content "$HOME\.lord-web.token"
```

키는 저장소, 채팅 또는 다른 사람과 공유하지 않는다. 신뢰하는 개인 기기에서만 키 기억 옵션을 사용한다. 키를 재발급하려면 서버를 종료하고 해당 로컬 파일을 삭제한 후 재시작한다.

## 스마트폰에서 접속 / 설치

1. 서버 PC와 스마트폰에 Tailscale을 설치하고 동일한 tailnet에 연결한다.
2. Lin2M과 다른 HTTPS 포트를 사용한다. 예를 들어 8443이 비어 있다면 서버 관리자 PowerShell에서 `tailscale serve --bg --https=8443 http://127.0.0.1:5012`를 실행한다. 기존 Lin2M 매핑은 변경하거나 초기화하지 않는다.
3. `tailscale serve status`에 표시된 LORDNINE HTTPS 주소(포트 포함)로 스마트폰 Chrome에서 접속한다.
4. 키를 입력하고 Chrome 메뉴의 앱 설치 또는 홈 화면 추가를 선택한다.

Tailscale Serve는 tailnet 내부 연결만 제공한다. Funnel이나 공유기 포트 포워딩을 사용하지 않는다. LORDNINE은 게임 5010, 웹 5012(로컬 바인딩)를 사용한다. 기존 Lin2M 서버와 별개이다.

앱의 오프라인 화면에서는 명령을 전송하지 않는다. 연결 실패/응답 시간 초과 시 작업이 이미 전송됐을 수도 있으므로 상태를 확인한 뒤 다시 실행한다. PC 알림 ON/OFF는 서버의 Windows 토스트 설정이다. 모바일 푸시와는 독립적이다.

## 모바일 푸시 알림

모바일 화면의 서버 제어 → 모바일 알림에서 기기별 일반/무음/OFF를 선택한다. HTTPS 접속 및 알림 권한이 필요하다. 신규 오류만 푸시하며 기존 오류나 재접속 시에는 중복 알림을 보내지 않는다. 테스트 알림으로 수신을 확인한다. 무음 동작은 기기의 OS 및 브라우저 정책에 따른다. 데스크톱 화면에는 모바일 알림 메뉴를 표시하지 않는다.

## 개발

기존 Lord_server를 위와 같이 실행 후:

```powershell
npm run dev
```

http://localhost:5173/ 에서 개발한다. Vite가 /socket.io 요청을 로컬 5012로 프록시한다. 배포는 `npm run build` 결과를 Python 서버가 직접 제공하므로 별도의 Node.js 상시 실행은 필요 없다. `npm run lint`, `npm run build`, `node --test tests/*.test.mjs`로 검증한다.

## JSON Editor

화면 이동의 JSON 메뉴에서 선택된 PC의 던전·루틴·세팅·묶음 버튼을 편집한다. 이름(실제 명령의 대소문자 유지), 좌표, 범위, charging 값, 하위 그룹, 표시 이름과 묶음 실행 순서를 수정하고 행 추가·삭제·이동을 할 수 있다.

현재 PC 저장은 해당 PC의 기존 JSON 파일과 서버 설정을 갱신한다. 전체 PC에 복사는 확인 후 현재 PC의 설정을 모든 PC에 덮어쓴다. 저장은 루틴을 실행하지 않는다. 다른 화면에서 설정을 먼저 저장했다면 충돌 방지를 위해 다시 불러와야 한다. 
