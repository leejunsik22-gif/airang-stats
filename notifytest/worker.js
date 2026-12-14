// 232: 효숲 문의 알림 실제 발송 시험용(운영과 분리). 고정 문구 1통만 보내고, 작업이 끝나면 지운다.
import { EmailMessage } from "cloudflare:email";
export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.searchParams.get("k") !== env.ONE_TIME_KEY) return new Response("no", { status: 403 });
    const subj = "[효숲] 새로운 문의가 접수되었습니다 (시험)";
    const body = "효숲 문의 알림 실제 발송 시험입니다.\n문의 내용은 메일에 넣지 않습니다. 관리자 화면에서 확인하세요.\nhttps://admin.hyoforest.com/\n";
    const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s)));
    const mime = [
      "From: 효숲 알림 <noreply@hyoforest.com>".replace("효숲 알림", "=?UTF-8?B?" + b64("효숲 알림") + "?="),
      "To: hyoforest.kr@gmail.com",
      "Subject: =?UTF-8?B?" + b64(subj) + "?=",
      "Message-ID: <" + crypto.randomUUID() + "@hyoforest.com>",
      "Date: " + new Date().toUTCString(),
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      b64(body),
    ].join("\r\n");
    try {
      await env.NOTIFY.send(new EmailMessage("noreply@hyoforest.com", "hyoforest.kr@gmail.com", mime));
      return new Response("sent");
    } catch (e) { return new Response("error: " + (e && e.message), { status: 500 }); }
  },
};
