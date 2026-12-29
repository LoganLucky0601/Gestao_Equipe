import { sqliteTable, text, integer, primaryKey, uniqueIndex } from "drizzle-orm/sqlite-core";
export const professionals = sqliteTable("professionals", {
  owner: text("owner").notNull(),
  id: text("id").notNull(),
  nameKey: text("name_key").notNull(),
  payload: text("payload").notNull(),
  revision: integer("revision").notNull().default(1),
  updatedAt: text("updated_at").notNull()
}, t => [primaryKey({columns:[t.owner,t.id]}),uniqueIndex("professionals_owner_name").on(t.owner,t.nameKey)]);
export const initialized = sqliteTable("initialized",{
  owner: text("owner").primaryKey().notNull()
});
