import { useMutation } from "@tanstack/react-query";
import { assistantApi, type AssistantMessage } from "@/data/api/assistant";

export function useAskAssistant() {
  return useMutation({
    mutationFn: ({
      question,
      history,
    }: {
      question: string;
      history: AssistantMessage[];
    }) => assistantApi.chat(question, history),
  });
}
