import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { AnalyzeImageBody, AnalyzeTextBody } from "@workspace/api-zod";

const router = Router();

router.post("/ai/analyze-image", async (req, res) => {
  const parseResult = AnalyzeImageBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const rawBase64 = parseResult.data.imageBase64;
  const mimeType = parseResult.data.mimeType;

  // Strip whitespace/newlines that break OpenAI's base64 decoder
  const imageBase64 = rawBase64.replace(/[\s\r\n]/g, "");

  req.log.info(
    { rawLen: rawBase64.length, cleanLen: imageBase64.length, mime: mimeType },
    "analyze-image received"
  );

  if (imageBase64.length < 100) {
    req.log.warn({ cleanLen: imageBase64.length }, "base64 too short");
    res.status(400).json({ error: "Dữ liệu hình ảnh không hợp lệ hoặc bị trống" });
    return;
  }

  // Determine a safe MIME type OpenAI accepts
  const safeMime = ["image/jpeg", "image/png", "image/gif", "image/webp"].includes(mimeType)
    ? mimeType
    : "image/jpeg";

  try {
    const systemPrompt = `Bạn là một chuyên gia ngôn ngữ Trung-Việt. Hãy phân tích hình ảnh và trả về JSON với cấu trúc sau. QUAN TRỌNG: Chỉ trả về JSON thuần túy, không có markdown.

Cấu trúc JSON yêu cầu:
{
  "rawText": "toàn bộ văn bản tiếng Trung trong ảnh",
  "translation": "bản dịch đầy đủ sang tiếng Việt",
  "words": [
    {
      "hanzi": "字",
      "pinyin": "zì",
      "vietnamese": "chữ",
      "hskLevel": 1,
      "partOfSpeech": "danh từ",
      "examples": [
        {
          "chinese": "这个字很难写。",
          "pinyin": "Zhège zì hěn nán xiě.",
          "vietnamese": "Chữ này rất khó viết."
        },
        {
          "chinese": "请写下你的名字。",
          "pinyin": "Qǐng xiě xià nǐ de míngzì.",
          "vietnamese": "Hãy viết tên của bạn."
        }
      ],
      "strokeDescription": "Bộ thủ: 子 (tử). Viết từ trên xuống dưới, nét ngang trước nét dọc.",
      "radical": "子",
      "similarChars": [
        {
          "hanzi": "学",
          "pinyin": "xué",
          "vietnamese": "học",
          "reason": "Cùng chứa bộ 子, dễ nhầm lẫn"
        }
      ]
    }
  ]
}

Quy tắc:
- Chỉ lấy các từ/cụm từ có nghĩa quan trọng (danh từ, động từ, tính từ), bỏ hư từ đơn giản
- HSK level 1-9 (1=dễ nhất, 9=khó nhất)
- Mỗi từ phải có đúng 2 câu ví dụ
- similarChars: 2-3 chữ có bộ thủ gần giống HOẶC nghĩa tương tự
- strokeDescription: mô tả bộ thủ chính và thứ tự nét ngắn gọn bằng tiếng Việt`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: {
                url: `data:${safeMime};base64,${imageBase64}`,
                detail: "high",
              },
            },
            {
              type: "text",
              text: systemPrompt,
            },
          ],
        },
      ],
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      res.status(500).json({ error: "AI không trả về kết quả" });
      return;
    }

    const result = JSON.parse(content);

    if (!result.rawText || !result.translation || !Array.isArray(result.words)) {
      res.status(500).json({ error: "Định dạng kết quả AI không hợp lệ" });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log?.error({ err }, "AI analyze-image failed");
    res.status(500).json({ error: "Lỗi phân tích hình ảnh" });
  }
});

const TEXT_SYSTEM_PROMPT = `Bạn là một chuyên gia ngôn ngữ Trung-Việt. Hãy phân tích đoạn văn bản tiếng Trung và trả về JSON với cấu trúc sau. QUAN TRỌNG: Chỉ trả về JSON thuần túy, không có markdown.

Cấu trúc JSON yêu cầu:
{
  "rawText": "toàn bộ văn bản tiếng Trung gốc",
  "translation": "bản dịch đầy đủ sang tiếng Việt",
  "words": [
    {
      "hanzi": "字",
      "pinyin": "zì",
      "vietnamese": "chữ",
      "hskLevel": 1,
      "partOfSpeech": "danh từ",
      "examples": [
        {
          "chinese": "这个字很难写。",
          "pinyin": "Zhège zì hěn nán xiě.",
          "vietnamese": "Chữ này rất khó viết."
        },
        {
          "chinese": "请写下你的名字。",
          "pinyin": "Qǐng xiě xià nǐ de míngzì.",
          "vietnamese": "Hãy viết tên của bạn."
        }
      ],
      "strokeDescription": "Bộ thủ: 子 (tử). Viết từ trên xuống dưới.",
      "radical": "子",
      "similarChars": [
        {
          "hanzi": "学",
          "pinyin": "xué",
          "vietnamese": "học",
          "reason": "Cùng chứa bộ 子, dễ nhầm lẫn"
        }
      ]
    }
  ]
}

Quy tắc:
- Chỉ lấy các từ/cụm từ có nghĩa quan trọng (danh từ, động từ, tính từ), bỏ hư từ đơn giản
- HSK level 1-9 (1=dễ nhất, 9=khó nhất)
- Mỗi từ phải có đúng 2 câu ví dụ
- similarChars: 2-3 chữ có bộ thủ gần giống HOẶC nghĩa tương tự
- strokeDescription: mô tả bộ thủ chính và thứ tự nét ngắn gọn bằng tiếng Việt`;

router.post("/ai/analyze-text", async (req, res) => {
  const parseResult = AnalyzeTextBody.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: "Invalid request body" });
    return;
  }

  const { text } = parseResult.data;

  if (!text.trim() || text.trim().length < 1) {
    res.status(400).json({ error: "Văn bản không được để trống" });
    return;
  }

  req.log.info({ textLen: text.length }, "analyze-text received");

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      messages: [
        {
          role: "user",
          content: `${TEXT_SYSTEM_PROMPT}\n\nVăn bản cần phân tích:\n${text}`,
        },
      ],
      max_completion_tokens: 8192,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      res.status(500).json({ error: "AI không trả về kết quả" });
      return;
    }

    const result = JSON.parse(content);

    if (!result.rawText || !result.translation || !Array.isArray(result.words)) {
      res.status(500).json({ error: "Định dạng kết quả AI không hợp lệ" });
      return;
    }

    res.json(result);
  } catch (err) {
    req.log?.error({ err }, "AI analyze-text failed");
    res.status(500).json({ error: "Lỗi phân tích văn bản" });
  }
});

export default router;
