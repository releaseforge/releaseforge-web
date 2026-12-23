import { toUser } from "@/data/api/mappers";
import { usersApi } from "@/data/api/resources";
import type { User } from "@/domain/types";

export const userRepository = {
  async getAll(): Promise<User[]> {
    return (await usersApi.list()).map(toUser);
  },
};
