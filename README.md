# Lin2M Manager (React / TypeScript / PWA)

기존 Python 서버(macro_server_v2)의 모바일 우선 관리 화면이다. PyQt와 동시에 사용할 수 있으며 게임 클라이언트와 직접 통신하거나 자체 DB를 만들지 않는다.

- PC01~08, 캐릭터 선택, 현재 PC / 전체 PC 명령, 묶음, 던전 하위 그룹
- 1초 길게 누르기 / 데스크톱 우클릭 메뉴, 희귀분해 조건, 상태 확인 및 알림 설정
- 실행 이력 조회 및 수동 완료, 오류 표시 해제, 예약 던전 선택, 다이아 현황, 스크린샷
- 모바일은 화면 전체 메뉴, 데스크톱은 나란히 배치. PWA 설치 지원.

## 최초 실행 (Windows PowerShell)

웹앱 저장소:

```powershell
cd C:\Users\eunsu\Documents\node_js\lin2m-web
git pull
npm ci
npm run build
```

기존 Python 서버를 정상 종료(Ctrl+C)한 뒤 서버 저장소:

```powershell
cd C:\Users\eunsu\Documents\python\macro_server_v2
git pull
python server.py --web --web-dir "C:\Users\eunsu\Documents\node_js\lin2m-web\dist"
```

기존 PyQt는 다른 터미널에서 평소대로 실행한다. 브라우저에서 http://127.0.0.1:5002/ 를 열고 서버 PC에서 다음 명령으로 확인한 키를 입력한다.

```powershell
Get-Content "$HOME\.lin2m-web.token"
```

키는 저장소, 채팅 또는 다른 사람과 공유하지 않는다. 신뢰하는 개인 기기에서만 키 기억 옵션을 사용한다. 키를 재발급하려면 서버를 종료하고 해당 로컬 파일을 삭제한 후 재시작한다.

## 스마트폰에서 접속 / 설치

1. 서버 PC와 스마트폰에 Tailscale을 설치하고 동일한 tailnet에 연결한다.
2. 서버 PC에서 관리자 PowerShell을 열고 `tailscale serve --bg 5002` 를 실행한다. 처음에는 HTTPS 활성화 승인이 필요할 수 있다.
3. `tailscale serve status`에 표시된 HTTPS 주소로 스마트폰 Chrome에서 접속한다.
4. 키를 입력하고 Chrome 메뉴의 앱 설치 또는 홈 화면 추가를 선택한다.

Tailscale Serve는 tailnet 내부 연결만 제공한다. Funnel이나 공유기 포트 포워딩을 사용하지 않는다. 5002는 로컬 바인딩이며 기존 게임 서버 포트와 GUI 포트는 변경하지 않는다. 접속할 기기 및 사용자는 tailnet에서 별도로 관리한다.

앱의 오프라인 화면에서는 명령을 전송하지 않는다. 연결 실패/응답 시간 초과 시 작업이 이미 전송됐을 수도 있으므로 상태를 확인한 뒤 다시 실행한다. 현재 알림 ON/OFF는 기존 서버의 Windows 토스트 설정을 공유하며 스마트폰 푸시 알림은 별도 구현이다.

## 개발

기존 서버를 위와 같이 실행 후:

```powershell
npm run dev
```

http://localhost:5173/ 에서 개발한다. Vite가 /socket.io 요청을 로컬 5002로 프록시한다. 배포는 `npm run build` 결과를 Python 서버가 직접 제공하므로 별도의 Node.js 상시 실행은 필요 없다. `npm run lint`와 `npm run build`로 검증한다.

## JSON Editor

화면 이동의 JSON 메뉴에서 선택된 PC의 던전·루틴·세팅·묶음 버튼을 편집한다. 이름, 좌표, 범위, 충전석, 하위 그룹, 표시 이름과 묶음 실행 순서를 수정하고 행 추가·삭제·이동을 할 수 있다.

현재 PC 저장은 해당 PC의 기존 JSON 파일과 서버 설정을 갱신한다. 전체 PC에 복사는 확인 후 현재 PC의 설정을 모든 PC에 덮어쓴다. 저장은 루틴을 실행하지 않는다. 다른 화면에서 설정을 먼저 저장했다면 충돌 방지를 위해 다시 불러와야 한다. PyQt에서도 웹 저장 내용을 반영하므로 동시에 같은 설정을 편집하지 않는 것이 좋다.
