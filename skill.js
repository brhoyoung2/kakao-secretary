// api/skill.js
// 카카오 챗봇 스킬 서버 (받기 라인)
// 오픈빌더 폴백 블록에 이 URL을 스킬로 연결한다.
// 카카오 SLA: 5초 내 응답 필수 → 의도 파싱은 Haiku로 빠르게 처리하고 동기 응답.

import { parseIntent } from "../lib/claude.js";
import { addTask, completeTask, updateTask, deleteTask, listTasks } from "../lib/sheets.js";

// 카카오 스킬 응답 포맷
function reply(text) {
  return {
    version: "2.0",
    template: { outputs: [{ simpleText: { text: text } }] },
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(200).json(reply("작동 중입니다."));
  }

  try {
    const utterance = req.body?.userRequest?.utterance?.trim() || "";
    if (!utterance) return res.status(200).json(reply("메시지를 받지 못했어요."));

    const intent = await parseIntent(utterance);
    let text = intent.reply || "처리했어요.";

    switch (intent.action) {
      case "add": {
        await addTask(intent.title, intent.due || "");
        text = `📝 추가했어요: ${intent.title}${intent.due ? ` (${intent.due})` : ""}`;
        break;
      }
      case "done": {
        const t = await completeTask(intent.keyword || intent.title || "");
        text = t ? `✅ 완료 처리했어요: ${t.title}` : "해당 할 일을 못 찾았어요.";
        break;
      }
      case "update": {
        const t = await updateTask(intent.keyword || "", intent.title, intent.due);
        text = t ? `🔁 수정했어요: ${intent.title || t.title}` : "수정할 할 일을 못 찾았어요.";
        break;
      }
      case "delete": {
        const t = await deleteTask(intent.keyword || intent.title || "");
        text = t ? `🗑️ 삭제했어요: ${t.title}` : "삭제할 할 일을 못 찾았어요.";
        break;
      }
      case "list": {
        const tasks = await listTasks(true);
        text = tasks.length
          ? "오늘의 할 일\n" + tasks.map((t, i) => `${i + 1}. ${t.title}${t.due ? ` (${t.due})` : ""}`).join("\n")
          : "등록된 할 일이 없어요. 깔끔하네요 👍";
        break;
      }
      default:
        // chat: intent.reply 그대로 사용
        break;
    }

    return res.status(200).json(reply(text));
  } catch (err) {
    console.error(err);
    return res.status(200).json(reply("처리 중 오류가 났어요. 잠시 후 다시 시도해 주세요."));
  }
}
