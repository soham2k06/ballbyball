import type { PrismaClient } from "@prisma/client";

import { getServerSession } from "@/lib/auth/server";

export async function getValidatedUser() {
  const session = await getServerSession();
  if (!session?.user?.id) throw new Error("User not authenticated");
  return session.user.id;
}

export async function createOrUpdateWithUniqueName(
  name: string,
  schema: PrismaClient["player"] | PrismaClient["team"] | PrismaClient["match"],
  entityId?: string,
) {
  const userId = await getValidatedUser();

  if (!userId) throw new Error("User not authenticated");

  let newName = name;
  let counter = 0;
  let entityExists = true;

  if (entityId) {
    while (entityExists) {
      const existingEntity = await (schema as PrismaClient["player"]).findFirst(
        {
          where: {
            AND: [{ id: { not: entityId } }, { userId }, { name: newName }],
          },
        },
      );

      if (existingEntity) {
        counter++;
        newName = `${name} (${counter})`;
      } else {
        entityExists = false;
      }
    }
  } else {
    while (entityExists) {
      const existingEntity = await (schema as PrismaClient["player"]).findFirst(
        {
          where: {
            userId,
            name: newName,
          },
        },
      );

      if (existingEntity) {
        counter++;
        newName = `${name} (${counter})`;
      } else {
        entityExists = false;
      }
    }
  }

  return newName;
}

export function handleError(err: unknown) {
  if (err instanceof Error) throw new Error(err.message);
  else throw new Error("Something went wrong!");
}
