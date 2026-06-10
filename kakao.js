// lib/kakao.js
// 카카오 "나에게 보내기" + access token 자동 갱신
// 나에게 보내기는 단방향(보내기 전용). access token은 수 시간이면 만료되므로
// refresh_token으로 매번 새로 발급받아 사용한다. refresh_token은 약 2개월 유효하며
// 사용할 때마다 만료 시점이 연장된다.

const KAUTH = "https://kauth.kakao.com/oauth/token";
const KAPI_MEMO = "https://kapi.kakao.com/v2/api/talk/memo/default/send";

// refresh_token으로 새 access_token 발급
export async function refreshAccessToken() {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    client_id: process.env.KAKAO_REST_API_KEY,
    refresh_token: process.env.KAKAO_REFRESH_TOKEN,
  });
  // client_secret을 켜둔 앱이면 함께 전송
  if (process.env.KAKAO_CLIENT_SECRET) {
    body.append("client_secret", process.env.KAKAO_CLIENT_SECRET);
  }

  const res = await fetch(KAUTH, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body,
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error("카카오 토큰 갱신 실패: " + JSON.stringify(data));
  }
  // 주의: 응답에 refresh_token이 함께 오면(갱신 임박 시) 그 값으로 교체해야 한다.
  // Vercel은 stateless라 자동 저장이 안 되므로, 이 로그를 보고 환경변수를 갱신하거나
  // refresh_token도 Sheets에 저장하는 방식으로 확장할 수 있다.
  if (data.refresh_token) {
    console.log("[kakao] 새 refresh_token 발급됨 → 환경변수 갱신 필요:", data.refresh_token);
  }
  return data.access_token;
}

// "나와의 채팅방"으로 텍스트 메시지 전송
export async function sendToSelf(text, link) {
  const accessToken = await refreshAccessToken();

  const templateObject = {
    object_type: "text",
    text: text.slice(0, 2000), // 텍스트 템플릿 최대 2000자
    link: link || { web_url: "https://tooning.io", mobile_web_url: "https://tooning.io" },
    button_title: "확인",
  };

  const body = new URLSearchParams({ template_object: JSON.stringify(templateObject) });

  const res = await fetch(KAPI_MEMO, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
      Authorization: "Bearer " + accessToken,
    },
    body,
  });
  const data = await res.json();
  if (!res.ok) throw new Error("나에게 보내기 실패: " + JSON.stringify(data));
  return data;
}
