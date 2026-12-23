import { apiPost } from "./client";

export interface AssistantMessage {
  role: "user" | "assistant";
  content: string;
}

export const assistantApi = {
  chat: (question: string, history: AssistantMessage[]) =>
    apiPost<{ answer: string }>("/api/assistant/chat", { question, history }),
};
