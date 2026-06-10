# Leo 카카오톡 비서

매일 아침 카톡으로 할 일을 브리핑하고, 카톡으로 말 걸면 일정을 업데이트하는 비서.

```
[받기]  카톡 채널 → 챗봇(폴백 스킬) → Vercel /api/skill → Haiku 의도파싱 → Sheets
[보내기] Vercel Cron(매일 아침) → Sheets 읽기 → Claude 브리핑 → 카카오 "나에게 보내기"
```

- 저장소: Google Sheets (`tasks` 시트)
- 런타임: Vercel (24/7, PC 안 켜도 됨). ngrok+PC로도 대체 가능.
- 핵심 제약: 카카오 스킬 서버는 **5초 타임아웃 고정**. 그래서 의도 파싱은 Haiku로 빠르게 동기 응답.

---

## 1. Google Sheets 준비

1. 새 시트 생성 → 탭 이름을 `tasks`로.
2. 1행 헤더 입력: `id | title | due | status | created`
3. Google Cloud에서 **서비스 계정** 생성 → JSON 키 다운로드.
4. 시트를 서비스 계정 이메일(`...@....iam.gserviceaccount.com`)에 **편집자**로 공유.
5. 시트 URL의 `/d/` 와 `/edit` 사이 값이 `SHEET_ID`.

## 2. 카카오 "나에게 보내기" 토큰 (보내기)

1. https://developers.kakao.com → 앱 생성 → **REST API 키** 확보.
2. [카카오 로그인] 활성화, Redirect URI 등록(임시로 `https://localhost` 가능).
3. [동의항목]에서 **카카오톡 메시지 전송(talk_message)** 활성화.
4. 인가 코드 받기(브라우저 주소창):
   ```
   https://kauth.kakao.com/oauth/authorize?client_id={REST_API_KEY}&redirect_uri={REDIRECT_URI}&response_type=code&scope=talk_message
   ```
   동의 후 리다이렉트 URL의 `code=` 값 복사.
5. 토큰 발급(터미널):
   ```bash
   curl -X POST "https://kauth.kakao.com/oauth/token" \
     -d "grant_type=authorization_code" \
     -d "client_id={REST_API_KEY}" \
     -d "redirect_uri={REDIRECT_URI}" \
     -d "code={위에서_받은_code}"
   ```
   응답의 **`refresh_token`** 을 `KAKAO_REFRESH_TOKEN`에 저장.
   (access_token은 코드가 매번 자동 갱신하므로 저장 불필요)

> refresh_token은 약 2개월 유효, 사용할 때마다 연장됨. 갱신 응답에 새 refresh_token이 오면
> `lib/kakao.js`가 콘솔에 로그를 남기니 그때 환경변수만 교체하면 된다.

## 3. 카카오 챗봇 (받기)

1. [카카오톡 채널] 개설(비즈니스 채널).
2. https://chatbot.kakao.com (챗봇 관리자센터)에서 **카카오톡 챗봇** 생성 → 채널 연결.
3. [스킬] 메뉴 → 스킬 생성 → URL에 배포된 `https://<your-app>.vercel.app/api/skill` 입력.
4. [시나리오] → **폴백 블록** → 파라미터에서 위 스킬 선택 → 봇 응답을 **스킬 데이터**로 지정.
5. 챗봇 **배포**.
6. 내 카톡에서 채널을 친구추가 → 채널 채팅방에서 말 걸면 동작.

> 무거운 처리(5초 초과)가 필요해지면: 블록에 콜백 옵션 → `useCallback:true` 응답 후
> 1분 내 callbackUrl로 최종 응답 전송. 단 이 기능은 챗봇을 **"AI 챗봇" 전환 신청**(이메일)해야 열린다.

## 4. 배포

```bash
npm install
vercel            # 최초 배포
vercel env add ANTHROPIC_API_KEY        # .env.example 항목 모두 등록
# ... 나머지 env 모두 등록 후
vercel --prod
```

`vercel.json`의 크론 `0 22 * * *` = **UTC 22시 = 한국 아침 7시**. 시간 바꾸려면 KST-9시간으로 계산.
(Vercel Hobby 플랜 크론은 1일 1회, 약간의 지연 가능)

---

## 사용 예시 (카톡에 그냥 말하면 됨)

| 입력 | 동작 |
|---|---|
| `내일 10시 투닝몬 데모 점검 추가해줘` | 할 일 추가 |
| `투닝몬 데모 끝냈어` | 완료 처리 |
| `데이터 아키텍처 회의 금요일로 미뤄줘` | 일정 수정 |
| `오늘 할 일 뭐 있어?` | 목록 조회 |

## 대안: PC + ngrok
Vercel 대신 PC에서 돌리고 싶으면 `api/skill.js`를 작은 Express 서버로 감싸고
`ngrok http 3000`의 공개 URL을 스킬 URL로 등록하면 된다. 단 PC가 켜져 있어야 한다.
