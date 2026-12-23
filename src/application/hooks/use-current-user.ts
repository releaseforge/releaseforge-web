import { useQuery } from "@tanstack/react-query";
import { usersApi } from "@/data/api/resources";
import type { User } from "@/domain/types";

const currentUserKeys = {
  me: ["current-user"] as const,
};

export function useSessionUser() {
  return useQuery({
    queryKey: ["session-user"],
    queryFn: () => usersApi.me(),
  });
}

export function useCurrentUser() {
  return useQuery({
    queryKey: currentUserKeys.me,
    queryFn: async (): Promise<User> => {
      const me = await usersApi.me();
      return {
        id: me.userId,
        name: me.displayName ?? me.email,
        email: me.email,
        avatar: null,
        title: me.roles[0] ?? "Member",
        department: "",
      };
    },
  });
}
