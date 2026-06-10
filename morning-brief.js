// api/morning-brief.js
// 아침 브리핑 (보내기 라인) - Vercel Cron이 매일 호출
// Sheets 할 일을 읽어 Claude로 브리핑을 만들고 카카오 "나에게 보내기"로 전송.
// (Google Calendar 연동은 선택: events 배열을 채우면 브리핑에 포함된다.)

import { listTasks } from "../lib/sheets.js";
import { generateBrief } from "../lib/claude.js";
import { sendToSelf } from "../lib/kakao.js";

export default async function handler(req, res) {
  // Vercel Cron 호출 보호: CRON_SECRET 헤더 검증(선택)
  if (process.env.CRON_SECRET) {
    const auth = req.headers["authorization"];
    if (auth !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ error: "unauthorized" });
    }
  }

  try {
    const tasks = await listTasks(true);
    const events = []; // TODO: Google Calendar 연동 시 [{time, title}, ...] 채우기
    const brief = await generateBrief(tasks, events);
    await sendToSelf(brief);
    return res.status(200).json({ ok: true, sent: brief });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ ok: false, error: String(err) });
  }
}
