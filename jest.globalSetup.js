// Every test runs on a Paris clock: what the app shows must still be Boston time (CLAUDE.md, US conventions).
module.exports = async () => {
  process.env.TZ = "Europe/Paris";
};
