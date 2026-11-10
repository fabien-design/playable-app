// Types for the file drizzle-kit generates next to this one (kept when migrations are regenerated).
declare const migrations: {
  journal: { entries: { idx: number; when: number; tag: string; breakpoints: boolean }[] };
  migrations: Record<string, string>;
};
export default migrations;
