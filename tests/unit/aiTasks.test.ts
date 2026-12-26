import { describe, expect, it } from "vitest";
import { AI_TASK_LABELS } from "@/resources/ai";
import { AiTask } from "@/utils/enum";

// Every task the API meters (its AiTask enum): AI usage lists the runs of
// each, and must never show the code itself. Four were missing since 5c.
const API_TASKS = [
  "suggest_buyer_questions",
  "import_map_columns",
  "import_read_rows",
  "import_read_photo",
  "receipt_read_image",
  "receipt_read_text",
  "chat_read",
  "inspection_outcome",
  "draft_message",
];

describe("AI usage", () => {
  it.each(API_TASKS)("%s has a name a person can read", (task) => {
    expect(Object.values(AiTask) as string[]).toContain(task);
    expect(AI_TASK_LABELS[task as AiTask]).toMatch(/^[A-Z][a-z]/);
  });
});
